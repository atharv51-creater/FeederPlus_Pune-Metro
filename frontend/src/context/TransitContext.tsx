import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { SEEDED_RECOMMENDATIONS, SEEDED_STATIONS } from "../data/puneMetroData";
import {
  analyzeFrameApi,
  fetchTransitState,
  resetDemoStateApi,
  sendDispatchActionApi,
  sendDriverAcceptApi,
  sendDriverCompleteApi,
  sendRiderDestinationApi,
  sendRiderJoinPoolApi,
} from "../services/api";
import type {
  ActiveDriverDispatch,
  AnalyzeFrameResponse,
  DispatchRecommendation,
  LineId,
  StationState,
  TransitSnapshot,
} from "../types/transit";

const PRIMARY_STATION_BY_LINE: Record<LineId, string> = {
  pink: "balewadi",
  purple: "swargate",
  aqua: "ramwadi",
};

interface TransitContextValue {
  stations: StationState[];
  recommendations: DispatchRecommendation[];
  activeStationId: string;
  setActiveStationId: (stationId: string) => void;
  activeLineFilter: LineId | "all";
  selectLineFilter: (filter: LineId | "all") => void;
  activeStation: StationState;
  activeDriverStationId: string;
  activeDriverDispatch: ActiveDriverDispatch | null;
  latestAnalysis: AnalyzeFrameResponse | null;
  isAnalyzing: boolean;
  backendOnline: boolean;
  lastSyncAt: string;
  runFrameAnalysis: (stationId: string, file?: File, simulate?: boolean) => Promise<AnalyzeFrameResponse>;
  handleDispatchDecision: (
    stationId: string,
    recommendationId: string,
    decision: "accept" | "dismiss"
  ) => Promise<void>;
  acceptDriverPickup: (stationId: string, etaMinutes?: number, corridor?: string) => Promise<void>;
  completeDriverTrip: (stationId: string) => Promise<void>;
  signalRiderDestination: (stationId: string, destination: string) => Promise<void>;
  joinAutoPool: (stationId: string, destination?: string, leave?: boolean) => Promise<void>;
  resetDemoState: () => Promise<void>;
}

const TransitContext = createContext<TransitContextValue | null>(null);
const CHANNEL_NAME = "feederpulse-sync-v1";

function normalizeSplits(splits: Record<string, number>, chosen: string): Record<string, number> {
  const next = { ...splits };
  next[chosen] = (next[chosen] ?? 10) + 12;
  const total = Object.values(next).reduce((acc, v) => acc + v, 0);
  const keys = Object.keys(next);
  const out: Record<string, number> = {};
  let running = 0;
  keys.forEach((k, idx) => {
    if (idx === keys.length - 1) {
      out[k] = Math.max(1, 100 - running);
    } else {
      const val = Math.max(1, Math.round((next[k] / total) * 100));
      out[k] = val;
      running += val;
    }
  });
  return out;
}

export const TransitProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [stations, setStations] = useState<StationState[]>(() => structuredClone(SEEDED_STATIONS));
  const [recommendations, setRecommendations] = useState<DispatchRecommendation[]>(() =>
    structuredClone(SEEDED_RECOMMENDATIONS)
  );
  const [activeStationId, setActiveStationId] = useState<string>("balewadi");
  const [activeLineFilter, setActiveLineFilter] = useState<LineId | "all">("pink");
  const [activeDriverStationId, setActiveDriverStationId] = useState<string>("balewadi");
  const [activeDriverDispatch, setActiveDriverDispatch] = useState<ActiveDriverDispatch | null>(null);
  const [latestAnalysis, setLatestAnalysis] = useState<AnalyzeFrameResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [backendOnline, setBackendOnline] = useState(true);
  const [lastSyncAt, setLastSyncAt] = useState<string>(() => new Date().toISOString());

  const channelRef = useRef<BroadcastChannel | null>(null);
  const lastBackendSyncRef = useRef<string | null>(null);

  const applySnapshot = useCallback((snap: TransitSnapshot) => {
    setStations(snap.stations);
    setRecommendations(snap.recommendations);
    if (lastBackendSyncRef.current !== null && lastBackendSyncRef.current !== snap.last_sync_at) {
      setActiveDriverStationId(snap.active_driver_station_id);
    }
    lastBackendSyncRef.current = snap.last_sync_at;
    setActiveDriverDispatch(snap.active_driver_dispatch);
    setLastSyncAt(snap.last_sync_at);
  }, []);

  const broadcastSnapshot = useCallback((snap: TransitSnapshot) => {
    try {
      channelRef.current?.postMessage({ type: "SNAPSHOT", payload: snap });
    } catch {
      // Ignore BroadcastChannel errors in restricted browsers
    }
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event) => {
        if (event.data?.type === "SNAPSHOT" && event.data?.payload) {
          applySnapshot(event.data.payload as TransitSnapshot);
        }
      };
      return () => {
        channel.close();
        channelRef.current = null;
      };
    }
  }, [applySnapshot]);

  useEffect(() => {
    let mounted = true;
    const sync = async () => {
      const { snapshot, backendOnline: online } = await fetchTransitState();
      if (!mounted) return;
      setBackendOnline(online);
      if (online) {
        applySnapshot(snapshot);
      }
    };
    sync();
    const timer = window.setInterval(sync, 2000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [applySnapshot]);

  const selectStationSynced = useCallback((stationId: string) => {
    setActiveStationId(stationId);
    setActiveDriverStationId(stationId);
  }, []);

  const activeStation = useMemo(() => {
    return stations.find((s) => s.id === activeStationId) ?? stations[0];
  }, [stations, activeStationId]);

  const selectLineFilter = useCallback(
    (filter: LineId | "all") => {
      setActiveLineFilter(filter);
      if (filter !== "all") {
        const current = stations.find((s) => s.id === activeStationId);
        if (!current || current.line_id !== filter) {
          const nextStationId = PRIMARY_STATION_BY_LINE[filter];
          setActiveStationId(nextStationId);
          setActiveDriverStationId(nextStationId);
        }
      }
    },
    [stations, activeStationId]
  );

  const runFrameAnalysis = useCallback(
    async (stationId: string, file?: File, simulate = false) => {
      setIsAnalyzing(true);
      const target = stations.find((s) => s.id === stationId) ?? stations[0];
      try {
        const { result, backendOnline: online } = await analyzeFrameApi({
          station: target,
          file,
          simulate,
        });
        setBackendOnline(online);
        setLatestAnalysis(result);
        setActiveStationId(stationId);
        setActiveDriverStationId(stationId);
        if (activeLineFilter !== "all" && target.line_id !== activeLineFilter) {
          setActiveLineFilter(target.line_id);
        }

        const nextStations = stations.map((s) =>
          s.id === stationId
            ? {
                ...s,
                surge_level: result.forecast.surge_level,
                baseline_exits: result.forecast.predicted_exiting_passengers,
              }
            : s
        );
        const nextRecs = [
          result.recommendation,
          ...recommendations.filter(
            (r) =>
              r.id !== result.recommendation.id &&
              !(r.station_id === stationId && r.status === "pending")
          ),
        ];
        const now = new Date().toISOString();
        setStations(nextStations);
        setRecommendations(nextRecs);
        setLastSyncAt(now);

        broadcastSnapshot({
          stations: nextStations,
          recommendations: nextRecs,
          active_driver_station_id: stationId,
          active_driver_dispatch: activeDriverDispatch,
          last_sync_at: now,
        });

        return result;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [stations, recommendations, activeDriverDispatch, activeLineFilter, broadcastSnapshot]
  );

  const handleDispatchDecision = useCallback(
    async (stationId: string, recommendationId: string, decision: "accept" | "dismiss") => {
      const targetRec = recommendations.find((r) => r.id === recommendationId);
      const targetStation = stations.find((s) => s.id === stationId);
      const now = new Date().toISOString();

      // Optimistic local state update for zero-latency demo responsiveness
      const nextRecs = recommendations.map((r) =>
        r.id === recommendationId
          ? { ...r, status: decision === "accept" ? ("accepted" as const) : ("dismissed" as const) }
          : r
      );

      let nextStations = stations;
      let nextDriverDispatch = activeDriverDispatch;
      let nextDriverStationId = activeDriverStationId;

      if (decision === "accept") {
        nextStations = stations.map((s) =>
          s.id === stationId
            ? {
                ...s,
                surge_level: "optimal",
                feeder_bus: {
                  ...s.feeder_bus,
                  held_for_train: true,
                  hold_minutes: targetRec?.hold_minutes ?? 3,
                },
              }
            : s
        );
        nextDriverStationId = stationId;
        nextDriverDispatch = {
          station_id: stationId,
          station_name: targetStation?.name ?? stationId,
          corridor: targetStation?.auto_pool.corridor ?? "Baner",
          eta_minutes: targetRec?.next_train_eta_min ?? targetStation?.next_train_eta_min ?? 8,
          driver_accepted: false,
          accepted_drivers: targetStation?.auto_pool.incoming_drivers ?? 1,
          recommendation_id: recommendationId,
        };
      }

      setRecommendations(nextRecs);
      setStations(nextStations);
      setActiveDriverStationId(nextDriverStationId);
      setActiveDriverDispatch(nextDriverDispatch);
      setLastSyncAt(now);

      broadcastSnapshot({
        stations: nextStations,
        recommendations: nextRecs,
        active_driver_station_id: nextDriverStationId,
        active_driver_dispatch: nextDriverDispatch,
        last_sync_at: now,
      });

      const res = await sendDispatchActionApi(stationId, recommendationId, decision);
      setBackendOnline(res.backendOnline);
      if (res.state) {
        applySnapshot(res.state);
        broadcastSnapshot(res.state);
      }
    },
    [
      recommendations,
      stations,
      activeDriverDispatch,
      activeDriverStationId,
      applySnapshot,
      broadcastSnapshot,
    ]
  );

  const acceptDriverPickup = useCallback(
    async (stationId: string, etaMinutes = 8, corridor?: string) => {
      const now = new Date().toISOString();
      const targetStation = stations.find((s) => s.id === stationId);
      const nextCount = (targetStation?.auto_pool.incoming_drivers ?? 0) + 1;
      const nextCorridor = corridor ?? targetStation?.auto_pool.corridor ?? "Baner";

      const nextStations = stations.map((s) =>
        s.id === stationId
          ? {
              ...s,
              auto_pool: {
                ...s.auto_pool,
                incoming_drivers: nextCount,
                corridor: nextCorridor,
              },
            }
          : s
      );
      const nextDispatch: ActiveDriverDispatch = {
        station_id: stationId,
        station_name: targetStation?.name ?? stationId,
        corridor: nextCorridor,
        eta_minutes: etaMinutes,
        driver_id: "MH12-AU-4821",
        driver_accepted: true,
        accepted_drivers: nextCount,
        accepted_at: now,
      };

      setStations(nextStations);
      setActiveDriverStationId(stationId);
      setActiveDriverDispatch(nextDispatch);
      setLastSyncAt(now);

      broadcastSnapshot({
        stations: nextStations,
        recommendations,
        active_driver_station_id: stationId,
        active_driver_dispatch: nextDispatch,
        last_sync_at: now,
      });

      const res = await sendDriverAcceptApi(stationId, etaMinutes, nextCorridor);
      setBackendOnline(res.backendOnline);
      if (res.state) {
        applySnapshot(res.state);
        broadcastSnapshot(res.state);
      }
    },
    [stations, recommendations, applySnapshot, broadcastSnapshot]
  );

  const signalRiderDestination = useCallback(
    async (stationId: string, destination: string) => {
      const now = new Date().toISOString();
      const nextStations = stations.map((s) =>
        s.id === stationId
          ? {
              ...s,
              destination_splits: normalizeSplits(s.destination_splits, destination),
              auto_pool: {
                ...s.auto_pool,
                corridor: destination,
              },
            }
          : s
      );
      setStations(nextStations);
      setLastSyncAt(now);

      broadcastSnapshot({
        stations: nextStations,
        recommendations,
        active_driver_station_id: activeDriverStationId,
        active_driver_dispatch: activeDriverDispatch,
        last_sync_at: now,
      });

      const res = await sendRiderDestinationApi(stationId, destination);
      setBackendOnline(res.backendOnline);
      if (res.state) {
        applySnapshot(res.state);
        broadcastSnapshot(res.state);
      }
    },
    [
      stations,
      recommendations,
      activeDriverStationId,
      activeDriverDispatch,
      applySnapshot,
      broadcastSnapshot,
    ]
  );

  const joinAutoPool = useCallback(
    async (stationId: string, destination?: string, leave = false) => {
      const now = new Date().toISOString();
      const nextStations = stations.map((s) => {
        if (s.id !== stationId) return s;
        const filled = leave
          ? Math.max(0, s.auto_pool.seats_filled - 1)
          : Math.min(s.auto_pool.seats_total, s.auto_pool.seats_filled + 1);
        return {
          ...s,
          auto_pool: {
            ...s.auto_pool,
            corridor: destination ?? s.auto_pool.corridor,
            seats_filled: filled,
          },
        };
      });
      setStations(nextStations);
      setLastSyncAt(now);

      broadcastSnapshot({
        stations: nextStations,
        recommendations,
        active_driver_station_id: activeDriverStationId,
        active_driver_dispatch: activeDriverDispatch,
        last_sync_at: now,
      });

      const res = await sendRiderJoinPoolApi(stationId, destination, leave);
      setBackendOnline(res.backendOnline);
      if (res.state) {
        applySnapshot(res.state);
        broadcastSnapshot(res.state);
      }
    },
    [
      stations,
      recommendations,
      activeDriverStationId,
      activeDriverDispatch,
      applySnapshot,
      broadcastSnapshot,
    ]
  );

  const completeDriverTrip = useCallback(
    async (stationId: string) => {
      const now = new Date().toISOString();
      const nextStations = stations.map((s) =>
        s.id === stationId
          ? {
              ...s,
              auto_pool: {
                ...s.auto_pool,
                incoming_drivers: Math.max(1, s.auto_pool.incoming_drivers - 1),
              },
            }
          : s
      );
      setStations(nextStations);
      setActiveDriverDispatch(null);
      setLastSyncAt(now);

      broadcastSnapshot({
        stations: nextStations,
        recommendations,
        active_driver_station_id: stationId,
        active_driver_dispatch: null,
        last_sync_at: now,
      });

      const res = await sendDriverCompleteApi(stationId);
      setBackendOnline(res.backendOnline);
      if (res.state) {
        applySnapshot(res.state);
        broadcastSnapshot(res.state);
      }
    },
    [stations, recommendations, applySnapshot, broadcastSnapshot]
  );

  const resetDemoState = useCallback(async () => {
    const defaultStations = structuredClone(SEEDED_STATIONS);
    const defaultRecs = structuredClone(SEEDED_RECOMMENDATIONS);
    const now = new Date().toISOString();

    setStations(defaultStations);
    setRecommendations(defaultRecs);
    setActiveLineFilter("pink");
    setActiveStationId("balewadi");
    setActiveDriverStationId("balewadi");
    setActiveDriverDispatch(null);
    setLatestAnalysis(null);
    setLastSyncAt(now);

    broadcastSnapshot({
      stations: defaultStations,
      recommendations: defaultRecs,
      active_driver_station_id: "balewadi",
      active_driver_dispatch: null,
      last_sync_at: now,
    });

    const res = await resetDemoStateApi();
    setBackendOnline(res.backendOnline);
    if (res.state) {
      applySnapshot(res.state);
      broadcastSnapshot(res.state);
    }
  }, [applySnapshot, broadcastSnapshot]);

  const value: TransitContextValue = {
    stations,
    recommendations,
    activeStationId,
    setActiveStationId: selectStationSynced,
    activeLineFilter,
    selectLineFilter,
    activeStation,
    activeDriverStationId,
    activeDriverDispatch,
    latestAnalysis,
    isAnalyzing,
    backendOnline,
    lastSyncAt,
    runFrameAnalysis,
    handleDispatchDecision,
    acceptDriverPickup,
    completeDriverTrip,
    signalRiderDestination,
    joinAutoPool,
    resetDemoState,
  };

  return <TransitContext.Provider value={value}>{children}</TransitContext.Provider>;
};

export function useTransit(): TransitContextValue {
  const ctx = useContext(TransitContext);
  if (!ctx) throw new Error("useTransit must be used inside TransitProvider");
  return ctx;
}
