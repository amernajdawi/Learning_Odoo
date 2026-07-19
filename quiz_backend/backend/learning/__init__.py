"""Learning tutor package — personal teacher with Ollama tools.

Import from submodules for clarity:
  modes, prompts, tools, service
"""

from backend.learning.modes import (
    DEFAULT_MODE,
    MODE_LABELS,
    UNDERSTANDING_MODES,
    mode_info,
    normalize_mode,
)
from backend.learning.prompts import initial_mode

__all__ = [
    "DEFAULT_MODE",
    "MODE_LABELS",
    "UNDERSTANDING_MODES",
    "initial_mode",
    "mode_info",
    "normalize_mode",
]
