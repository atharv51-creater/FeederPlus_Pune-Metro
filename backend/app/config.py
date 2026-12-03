from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from google import genai

# Load backend/.env if present
_ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=_ENV_PATH, override=False)
load_dotenv(override=False)


@dataclass(frozen=True)
class GeminiSettings:
    api_key: Optional[str]
    reasoning_model: str
    vision_model: str
    tts_model: str


def get_gemini_settings() -> GeminiSettings:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip() or None
    if api_key == "your_gemini_api_key_here":
        api_key = None

    return GeminiSettings(
        api_key=api_key,
        reasoning_model=os.getenv("GEMINI_REASONING_MODEL", "gemini-3.8-flash").strip(),
        vision_model=os.getenv("GEMINI_VISION_MODEL", "gemini-3.5-flash-lite").strip(),
        tts_model=os.getenv("GEMINI_TTS_MODEL", "gemini-3.8-flash-lite-tts").strip(),
    )


def get_genai_client() -> Optional[genai.Client]:
    settings = get_gemini_settings()
    if not settings.api_key:
        return None
    return genai.Client(api_key=settings.api_key)
