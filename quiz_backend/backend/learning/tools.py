"""Learning tutor tools — schemas + simple handlers (one job each)."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from backend.learning.languages import (
    LANGUAGE_LABELS,
    SUPPORTED_LANGUAGES,
    language_label,
    normalize_language,
)
from backend.learning.modes import MODE_LABELS, UNDERSTANDING_MODES, normalize_mode
from backend.learning.security import sanitize_untrusted_text

logger = logging.getLogger(__name__)

# Ollama tool schemas
TOOL_SCHEMAS: List[Dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "set_understanding_mode",
            "description": (
                "Switch teaching mode to match the student's understanding. "
                "Use only when evidence is clear. Modes: foundation, guided, practice, mastery."
            ),
            "parameters": {
                "type": "object",
                "required": ["mode"],
                "properties": {
                    "mode": {
                        "type": "string",
                        "enum": list(UNDERSTANDING_MODES),
                        "description": "Target understanding mode",
                    },
                    "reason": {
                        "type": "string",
                        "description": "Short reason for the switch",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_teaching_language",
            "description": (
                "Set the teaching language. Use 'de' for German (Deutsch) and 'en' for English "
                "when the learner switches language or asks to learn in German/English."
            ),
            "parameters": {
                "type": "object",
                "required": ["language"],
                "properties": {
                    "language": {
                        "type": "string",
                        "enum": list(SUPPORTED_LANGUAGES),
                        "description": "en or de",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "save_memory_note",
            "description": (
                "Save a short note to the personal teacher notebook "
                "(goals, struggles, covered topics, promises). Keep notes brief."
            ),
            "parameters": {
                "type": "object",
                "required": ["note"],
                "properties": {
                    "note": {
                        "type": "string",
                        "description": "One short memory note to append",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_lesson_step",
            "description": "Track the current lesson step (e.g. Step 2 of 5 — Key idea).",
            "parameters": {
                "type": "object",
                "required": ["step_label"],
                "properties": {
                    "step_label": {
                        "type": "string",
                        "description": "Current step label",
                    },
                    "total_steps": {
                        "type": "integer",
                        "description": "Total steps in the plan if known",
                    },
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "create_mindmap",
            "description": (
                "Create a simple easy mind map for the student screen. "
                "Use short branch names."
            ),
            "parameters": {
                "type": "object",
                "required": ["central_idea", "branches"],
                "properties": {
                    "central_idea": {"type": "string"},
                    "branches": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "required": ["name"],
                            "properties": {
                                "name": {"type": "string"},
                                "details": {
                                    "type": "array",
                                    "items": {"type": "string"},
                                },
                            },
                        },
                    },
                },
            },
        },
    },
]


@dataclass
class ToolState:
    """Mutable teaching state updated by tools during one turn."""

    mode: str = "foundation"
    language: str = "en"
    memory: str = ""
    lesson_step: str = ""
    mindmaps: List[str] = field(default_factory=list)
    mode_changed: bool = False
    language_changed: bool = False
    notes_added: List[str] = field(default_factory=list)


def _format_mindmap(central_idea: str, branches: List[Dict[str, Any]]) -> str:
    lines = ["MINDMAP:", central_idea.strip() or "Topic"]
    clean_branches = [b for b in branches if isinstance(b, dict)][:6]
    for i, branch in enumerate(clean_branches):
        name = str(branch.get("name") or "Idea").strip()
        connector = "└──" if i == len(clean_branches) - 1 else "├──"
        lines.append(f"{connector} {name}")
        details = branch.get("details") or []
        if not isinstance(details, list):
            details = []
        details = [str(d).strip() for d in details if str(d).strip()][:4]
        for j, detail in enumerate(details):
            prefix = "    " if i == len(clean_branches) - 1 else "│   "
            d_conn = "└──" if j == len(details) - 1 else "├──"
            lines.append(f"{prefix}{d_conn} {detail}")
    return "\n".join(lines)


def run_tool(name: str, arguments: Dict[str, Any], state: ToolState) -> str:
    """Execute one tool and update state. Returns a short result string for the model."""
    args = arguments or {}

    if name == "set_understanding_mode":
        new_mode = normalize_mode(str(args.get("mode") or state.mode))
        reason = str(args.get("reason") or "").strip()
        if new_mode != state.mode:
            state.mode = new_mode
            state.mode_changed = True
        label = MODE_LABELS[state.mode]
        return f"Mode set to {state.mode} ({label}). {reason}".strip()

    if name == "set_teaching_language":
        new_lang = normalize_language(str(args.get("language") or state.language))
        if new_lang != state.language:
            state.language = new_lang
            state.language_changed = True
        return f"Teaching language set to {new_lang} ({language_label(new_lang)})."

    if name == "save_memory_note":
        note = str(args.get("note") or "").strip()
        if not note:
            return "Empty note ignored."
        note = sanitize_untrusted_text(note)[:400]
        if not note:
            return "Empty note ignored."
        state.notes_added.append(note)
        # Keep notebook compact
        existing = [line for line in (state.memory or "").splitlines() if line.strip()]
        existing.append(f"- {note}")
        state.memory = "\n".join(existing[-40:])
        return "Memory note saved."

    if name == "set_lesson_step":
        step = str(args.get("step_label") or "").strip()
        total = args.get("total_steps")
        if total:
            state.lesson_step = f"{step} (of {total})"
        else:
            state.lesson_step = step
        if state.lesson_step:
            # also mirror into memory for persistence
            step_note = f"Current lesson step: {state.lesson_step}"
            if step_note not in (state.memory or ""):
                state.notes_added.append(step_note)
                existing = [line for line in (state.memory or "").splitlines() if line.strip()]
                # replace previous current-step lines
                existing = [l for l in existing if not l.lower().startswith("- current lesson step")]
                existing.append(f"- {step_note}")
                state.memory = "\n".join(existing[-40:])
        return f"Lesson step set to: {state.lesson_step or step}"

    if name == "create_mindmap":
        central = str(args.get("central_idea") or "Topic")
        branches = args.get("branches") or []
        if not isinstance(branches, list):
            branches = []
        mindmap = _format_mindmap(central, branches)
        state.mindmaps.append(mindmap)
        return "Mind map created for the student screen."

    logger.warning("[LEARNING TOOLS] Unknown tool: %s", name)
    return f"Unknown tool: {name}"


def parse_tool_arguments(raw: Any) -> Dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str):
        try:
            data = json.loads(raw)
            return data if isinstance(data, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


def extract_tool_calls(message: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Normalize Ollama tool_calls into [{name, arguments}]."""
    calls = message.get("tool_calls") or []
    normalized: List[Dict[str, Any]] = []
    for call in calls:
        if not isinstance(call, dict):
            continue
        fn = call.get("function") or call
        name = fn.get("name") if isinstance(fn, dict) else None
        if not name:
            continue
        args = parse_tool_arguments(fn.get("arguments") if isinstance(fn, dict) else {})
        normalized.append({"name": name, "arguments": args})
    return normalized
