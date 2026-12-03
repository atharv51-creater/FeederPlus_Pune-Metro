from __future__ import annotations

import copy
from datetime import datetime, timezone
import logging
import os
from pathlib import Path
from typing import Any, Dict, Optional
import uuid

from fastapi import FastAPI, File, Form, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.agents.comms import generate_driver_alerts, synthesize_driver_tts
from app.agents.forecast import build_surge_forecast
from app.agents.perception import analyze_platform_frame
from app.config import get_gemini_settings
from app.data.pune_metro import STATIONS
from app.models import (
    AnalyzeFrameResponse,
    DispatchActionRequest,
    DispatchRecommendation,
    DriverAcceptRequest,
    DriverCompleteRequest,
    ForecastWindow,
    RiderDestinationRequest,
    RiderJoinPoolRequest,
    TtsRequest,
)
from app.services.fallback import get_cached_analysis_fallback, get_initial_recommendations

logger = logging.getLogger("uvicorn.error")

app = FastAPI(
    title="FeederPulse API",
    description="Train-synced last-mile dispatch backend for Pune Metro",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class _TransitState:
    def __init__(self) -> None:
        self.stations: Dict[str, Dict[str, Any]] = copy.deepcopy(STATIONS)
        self.recommendations: Dict[str, DispatchRecommendation] = get_initial_recommendations()
        self.active_driver_station_id: str = "balewadi"
        self.active_driver_dispatch: Optional[Dict[str, Any]] = None
        self.last_sync_at: str = datetime.now(timezone.utc).isoformat()

    def touch(self) -> None:
        self.last_sync_at = datetime.now(timezone.utc).isoformat()

    def add_recommendation(self, rec: DispatchRecommendation) -> None:
        stale_ids = [
            rid
            for rid, existing in self.recommendations.items()
            if existing.station_id == rec.station_id and existing.status == "pending"
        ]
        for rid in stale_ids:
            self.recommendations.pop(rid, None)
        self.recommendations[rec.id] = rec

    def snapshot(self) -> Dict[str, Any]:
        recs = sorted(
            self.recommendations.values(),
            key=lambda r: r.created_at,
            reverse=True,
        )
        return {
            "stations": list(self.stations.values()),
            "recommendations": [r.model_dump() for r in recs],
            "active_driver_station_id": self.active_driver_station_id,
            "active_driver_dispatch": self.active_driver_dispatch,
            "last_sync_at": self.last_sync_at,
        }


state = _TransitState()


@app.get("/api/health")
def health() -> Dict[str, Any]:
    settings = get_gemini_settings()
    return {
        "status": "ok",
        "service": "feederpulse-api",
        "gemini_configured": bool(settings.api_key),
        "models": {
            "vision": settings.vision_model,
            "reasoning": settings.reasoning_model,
            "tts": settings.tts_model,
        },
    }


@app.get("/api/state")
def get_state() -> Dict[str, Any]:
    return state.snapshot()


@app.post("/api/analyze-frame", response_model=AnalyzeFrameResponse)
async def analyze_frame(
    station_id: str = Form("hinjawadi-phase-2"),
    simulate: bool = Form(False),
    scenario: str = Form("office_rush"),
    image: Optional[UploadFile] = File(None),
) -> AnalyzeFrameResponse:
    if station_id not in state.stations:
        raise HTTPException(status_code=404, detail=f"Unknown station_id: {station_id}")

    station = state.stations[station_id]
    settings = get_gemini_settings()

    if simulate or image is None:
        reason = "simulate=true" if simulate else "no_image_uploaded"
        logger.info("[FeederPulse] /api/analyze-frame -> FALLBACK (station=%s, reason=%s)", station_id, reason)
        result = get_cached_analysis_fallback(station_id, scenario=scenario)
        rec = result.recommendation
        rec.id = f"rec-{station_id}-{uuid.uuid4().hex[:6]}"
        rec.source = "simulated" if simulate else "live_schedule"
        state.add_recommendation(rec)
        station["surge_level"] = result.forecast.surge_level
        station["baseline_exits"] = result.forecast.predicted_exiting_passengers
        state.active_driver_station_id = station_id
        state.touch()
        result.is_fallback = True
        result.used_fallback = True
        return result

    image_bytes = await image.read()
    mime_type = image.content_type or "image/jpeg"

    perception = analyze_platform_frame(
        image_bytes=image_bytes,
        mime_type=mime_type,
        station_name=station["name"],
        line_name=station["line_name"],
    )

    if perception is None:
        reason = "missing_api_key" if not settings.api_key else "gemini_vision_error"
        logger.warning("[FeederPulse] /api/analyze-frame -> FALLBACK (station=%s, reason=%s)", station_id, reason)
        fallback = get_cached_analysis_fallback(station_id, scenario=scenario)
        rec = fallback.recommendation
        rec.id = f"rec-{station_id}-{uuid.uuid4().hex[:6]}"
        rec.source = "gemini_vision"
        state.add_recommendation(rec)
        station["surge_level"] = fallback.forecast.surge_level
        station["baseline_exits"] = fallback.forecast.predicted_exiting_passengers
        state.active_driver_station_id = station_id
        state.touch()
        return AnalyzeFrameResponse(
            station_id=station_id,
            perception=fallback.perception,
            forecast=fallback.forecast,
            recommendation=rec,
            is_fallback=True,
            used_fallback=True,
            model_used="cached-fallback",
        )

    plan = build_surge_forecast(station, perception)
    forecast = ForecastWindow.model_validate(plan["forecast"])
    top_corridor = forecast.top_corridors[0] if forecast.top_corridors else station["auto_pool"]["corridor"]

    alerts = generate_driver_alerts(
        station_short_name=station["short_name"],
        eta_min=forecast.next_train_eta_min,
        top_corridor=top_corridor,
        severity=forecast.surge_level,
    )

    rec = DispatchRecommendation(
        id=f"rec-{station_id}-{uuid.uuid4().hex[:6]}",
        station_id=station_id,
        station_name=station["name"],
        line_id=station["line_id"],
        severity=forecast.surge_level,
        title=plan["title"],
        rationale=plan["rationale"],
        action_type=plan["action_type"],  # type: ignore[arg-type]
        bus_route=station["feeder_bus"]["route"],
        hold_minutes=plan.get("hold_minutes"),
        extra_autos=plan.get("extra_autos", 2),
        synced_badge_text=plan["synced_badge_text"],
        estimated_exits=forecast.predicted_exiting_passengers,
        next_train_eta_min=forecast.next_train_eta_min,
        context_tags=perception.context_tags,
        status="pending",
        source="gemini_vision",
        driver_alerts=alerts,
        created_at=datetime.now(timezone.utc).isoformat(),
    )

    state.add_recommendation(rec)
    station["surge_level"] = forecast.surge_level
    station["baseline_exits"] = forecast.predicted_exiting_passengers
    state.active_driver_station_id = station_id
    state.touch()

    logger.info(
        "[FeederPulse] /api/analyze-frame -> LIVE GEMINI (station=%s, vision=%s, reasoning=%s, exits=%s)",
        station_id,
        settings.vision_model,
        settings.reasoning_model,
        forecast.predicted_exiting_passengers,
    )

    return AnalyzeFrameResponse(
        station_id=station_id,
        perception=perception,
        forecast=forecast,
        recommendation=rec,
        is_fallback=False,
        used_fallback=False,
        model_used=settings.vision_model,
    )


@app.post("/api/tts")
def text_to_speech(payload: TtsRequest) -> Response:
    audio_result = synthesize_driver_tts(text=payload.text, lang=payload.lang)
    if audio_result is None:
        raise HTTPException(
            status_code=503,
            detail="Gemini TTS unavailable; fall back to browser speechSynthesis",
        )
    audio_bytes, mime_type = audio_result
    return Response(content=audio_bytes, media_type=mime_type)


@app.post("/api/reset")
def reset_demo_state() -> Dict[str, Any]:
    state.stations = copy.deepcopy(STATIONS)
    state.recommendations = get_initial_recommendations()
    state.active_driver_station_id = "balewadi"
    state.active_driver_dispatch = None
    state.touch()
    logger.info("[FeederPulse] /api/reset -> Demo state restored to defaults")
    return {
        "status": "reset",
        "state": state.snapshot(),
    }


@app.post("/api/dispatch/{station_id}/action")
def dispatch_action(station_id: str, payload: DispatchActionRequest) -> Dict[str, Any]:
    if station_id not in state.stations:
        raise HTTPException(status_code=404, detail=f"Unknown station_id: {station_id}")

    rec = state.recommendations.get(payload.recommendation_id)
    if rec is None:
        raise HTTPException(status_code=404, detail="Recommendation not found")

    station = state.stations[station_id]

    if payload.resolved_decision == "accept":
        rec.status = "accepted"
        station["feeder_bus"]["held_for_train"] = True
        station["feeder_bus"]["hold_minutes"] = rec.hold_minutes or 3
        station["surge_level"] = "optimal"
        state.active_driver_station_id = station_id
        state.active_driver_dispatch = {
            "station_id": station_id,
            "station_name": station["name"],
            "corridor": station["auto_pool"]["corridor"],
            "eta_minutes": rec.next_train_eta_min,
            "driver_accepted": False,
            "accepted_drivers": 0,
            "recommendation_id": rec.id,
        }
    else:
        rec.status = "dismissed"

    state.touch()
    return {
        "recommendation": rec.model_dump(),
        "station": station,
        "state": state.snapshot(),
    }


@app.post("/api/driver/accept")
def driver_accept(payload: DriverAcceptRequest) -> Dict[str, Any]:
    if payload.station_id not in state.stations:
        raise HTTPException(status_code=404, detail=f"Unknown station_id: {payload.station_id}")

    station = state.stations[payload.station_id]
    station["auto_pool"]["incoming_drivers"] += 1
    if payload.corridor:
        station["auto_pool"]["corridor"] = payload.corridor

    state.active_driver_station_id = payload.station_id
    state.active_driver_dispatch = {
        "station_id": payload.station_id,
        "station_name": station["name"],
        "corridor": station["auto_pool"]["corridor"],
        "eta_minutes": payload.eta_minutes,
        "driver_id": payload.driver_id,
        "driver_accepted": True,
        "accepted_drivers": station["auto_pool"]["incoming_drivers"],
        "accepted_at": datetime.now(timezone.utc).isoformat(),
    }
    state.touch()
    return {
        "station": station,
        "active_driver_dispatch": state.active_driver_dispatch,
        "state": state.snapshot(),
    }


@app.post("/api/driver/complete")
def driver_complete(payload: DriverCompleteRequest) -> Dict[str, Any]:
    if payload.station_id not in state.stations:
        raise HTTPException(status_code=404, detail=f"Unknown station_id: {payload.station_id}")

    station = state.stations[payload.station_id]
    station["auto_pool"]["incoming_drivers"] = max(1, station["auto_pool"]["incoming_drivers"] - 1)
    if (
        state.active_driver_dispatch
        and state.active_driver_dispatch.get("station_id") == payload.station_id
    ):
        state.active_driver_dispatch = None

    state.touch()
    return {
        "station": station,
        "active_driver_dispatch": state.active_driver_dispatch,
        "state": state.snapshot(),
    }


@app.post("/api/rider/destination")
def rider_destination(payload: RiderDestinationRequest) -> Dict[str, Any]:
    if payload.station_id not in state.stations:
        raise HTTPException(status_code=404, detail=f"Unknown station_id: {payload.station_id}")

    station = state.stations[payload.station_id]
    splits: Dict[str, int] = station["destination_splits"]

    if payload.destination not in splits:
        splits[payload.destination] = 10
    else:
        splits[payload.destination] += 12

    total = sum(splits.values())
    normalized: Dict[str, int] = {}
    running = 0
    keys = list(splits.keys())
    for idx, k in enumerate(keys):
        if idx == len(keys) - 1:
            normalized[k] = max(1, 100 - running)
        else:
            val = max(1, round((splits[k] / total) * 100))
            normalized[k] = val
            running += val

    station["destination_splits"] = normalized
    station["auto_pool"]["corridor"] = payload.destination
    state.touch()
    return {
        "station": station,
        "state": state.snapshot(),
    }


@app.post("/api/rider/join-pool")
def rider_join_pool(payload: RiderJoinPoolRequest) -> Dict[str, Any]:
    if payload.station_id not in state.stations:
        raise HTTPException(status_code=404, detail=f"Unknown station_id: {payload.station_id}")

    station = state.stations[payload.station_id]
    pool = station["auto_pool"]
    if payload.destination:
        pool["corridor"] = payload.destination

    if payload.leave:
        pool["seats_filled"] = max(0, pool["seats_filled"] - 1)
    elif pool["seats_filled"] < pool["seats_total"]:
        pool["seats_filled"] += 1

    state.touch()
    return {
        "station": station,
        "state": state.snapshot(),
    }


# ---------------------------------------------------------------------------
# Single-URL Production SPA Static File Serving (serves frontend/dist on port)
# ---------------------------------------------------------------------------
def _resolve_frontend_dist() -> Optional[Path]:
    env_dir = os.getenv("FRONTEND_DIST")
    candidates = [
        Path(env_dir) if env_dir else None,
        Path("/app/frontend/dist"),
        Path(__file__).resolve().parents[2] / "frontend" / "dist",
        Path(__file__).resolve().parents[1] / "frontend" / "dist",
    ]
    for path in candidates:
        if path and (path / "index.html").is_file():
            return path.resolve()
    return None


FRONTEND_DIST = _resolve_frontend_dist()

if FRONTEND_DIST is not None:
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str) -> FileResponse:
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")

        if full_path:
            candidate = (FRONTEND_DIST / full_path).resolve()
            if str(candidate).startswith(str(FRONTEND_DIST)) and candidate.is_file():
                return FileResponse(candidate)

        return FileResponse(FRONTEND_DIST / "index.html")
