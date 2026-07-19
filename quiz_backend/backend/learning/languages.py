"""Supported teaching / voice languages for Learning."""

from __future__ import annotations

from typing import Dict, Optional

SUPPORTED_LANGUAGES = ("en", "de")
DEFAULT_LANGUAGE = "en"

LANGUAGE_LABELS: Dict[str, str] = {
    "en": "English",
    "de": "Deutsch",
}

# Browser SpeechRecognition / speechSynthesis locale codes
VOICE_LOCALES: Dict[str, str] = {
    "en": "en-US",
    "de": "de-DE",
}


def normalize_language(lang: Optional[str]) -> str:
    if not lang:
        return DEFAULT_LANGUAGE
    cleaned = lang.strip().lower().replace("_", "-")
    if cleaned in SUPPORTED_LANGUAGES:
        return cleaned
    if cleaned.startswith("de"):
        return "de"
    if cleaned.startswith("en"):
        return "en"
    return DEFAULT_LANGUAGE


def language_label(lang: Optional[str]) -> str:
    return LANGUAGE_LABELS[normalize_language(lang)]


def voice_locale(lang: Optional[str]) -> str:
    return VOICE_LOCALES[normalize_language(lang)]
