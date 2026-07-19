"""Understanding levels for the personal Learning tutor."""

from __future__ import annotations

from typing import Dict, Optional

UNDERSTANDING_MODES = ("foundation", "guided", "practice", "mastery")
DEFAULT_MODE = "foundation"

MODE_LABELS: Dict[str, str] = {
    "foundation": "Foundation — building basics",
    "guided": "Guided — step-by-step learning",
    "practice": "Practice — apply & check",
    "mastery": "Mastery — deepen & challenge",
}


def normalize_mode(mode: Optional[str]) -> str:
    if not mode:
        return DEFAULT_MODE
    cleaned = mode.strip().lower()
    if cleaned in UNDERSTANDING_MODES:
        return cleaned
    for key in UNDERSTANDING_MODES:
        if key in cleaned:
            return key
    return DEFAULT_MODE


def mode_info(mode: Optional[str] = None) -> Dict[str, object]:
    active = normalize_mode(mode)
    return {
        "mode": active,
        "label": MODE_LABELS[active],
        "modes": {k: MODE_LABELS[k] for k in UNDERSTANDING_MODES},
    }
