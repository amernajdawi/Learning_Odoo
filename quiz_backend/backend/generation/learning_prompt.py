"""Deprecated shim — prompts live in backend.learning.prompts."""

from backend.learning.modes import (  # noqa: F401
    DEFAULT_MODE,
    MODE_LABELS,
    UNDERSTANDING_MODES,
    mode_info as mode_public_info,
    normalize_mode,
)
from backend.learning.prompts import (  # noqa: F401
    build_system_prompt as build_teaching_system_prompt,
    initial_mode as select_initial_mode,
)
