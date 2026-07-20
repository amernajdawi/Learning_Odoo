"""Learning tutor service — one place that runs a teaching turn."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from backend.learning.languages import language_label, normalize_language
from backend.learning.modes import MODE_LABELS, normalize_mode
from backend.learning.prompts import build_system_prompt
from backend.learning.security import new_boundary_token, wrap_learner_message
from backend.learning.tools import TOOL_SCHEMAS, ToolState, extract_tool_calls, run_tool
from backend.services.ollama_service import chat_message_with_ollama

logger = logging.getLogger(__name__)

MAX_TOOL_ROUNDS = 3


@dataclass
class TutorTurnResult:
    reply: str
    mode: str
    mode_label: str
    mode_changed: bool
    language: str
    language_label: str
    language_changed: bool
    memory: str
    lesson_step: str


def _append_mindmaps(reply: str, mindmaps: List[str]) -> str:
    text = (reply or "").strip()
    for mindmap in mindmaps:
        if mindmap and mindmap not in text:
            text = f"{text}\n\n{mindmap}".strip() if text else mindmap
    return text


def _fallback_reply(language: str) -> str:
    if normalize_language(language) == "de":
        return "Ich bin bei dir — sag mir, was du als Naechstes aus deinen Unterlagen lernen moechtest."
    return "I'm with you — tell me what you'd like to learn next from your materials."


_SHORT_GREETINGS = {
    "hi",
    "hey",
    "hello",
    "hallo",
    "hiya",
    "yo",
    "sup",
    "ok",
    "okay",
    "yes",
    "yeah",
    "yep",
    "ja",
    "jo",
    "nein",
    "no",
    "nope",
    "danke",
    "thanks",
    "thank you",
    "moin",
    "servus",
}


def _is_short_turn(text: str) -> bool:
    cleaned = " ".join((text or "").strip().lower().split())
    if not cleaned:
        return True
    if cleaned in _SHORT_GREETINGS:
        return True
    # Very short utterances (typical voice greetings / one-word answers)
    return len(cleaned) <= 24 and len(cleaned.split()) <= 4


def _brevity_note(*, source: Optional[str], user_message: str, language: str) -> str:
    de = normalize_language(language) == "de"
    short = _is_short_turn(user_message)
    voice = (source or "").lower() == "voice"
    if short:
        if de:
            return (
                "BREVITY: Die letzte Nachricht ist kurz (Begrüßung/kurze Antwort). "
                "Antworte in HÖCHSTENS 1 kurzen Satz + optional 1 kurze Frage. Keine Lektion."
            )
        return (
            "BREVITY: The learner's last message is short (greeting/brief reply). "
            "Answer in AT MOST 1 short sentence + optional 1 short question. No lesson."
        )
    if voice:
        if de:
            return (
                "BREVITY: Live-Voice — maximal 1–2 kurze Sätze, dann EINE kurze Frage. Aufhören."
            )
        return (
            "BREVITY: Live voice — max 1–2 short sentences, then ONE short question. Stop."
        )
    return ""


def run_tutor_turn(
    *,
    user_message: str,
    history: List[Dict[str, str]],
    documents: str,
    memory: Optional[str],
    mode: Optional[str],
    language: Optional[str] = None,
    source: Optional[str] = None,
) -> TutorTurnResult:
    """
    Run one teaching turn with Ollama tools.

    history: prior [{role, content}] user/assistant messages (no system).
    """
    active_mode = normalize_mode(mode)
    active_lang = normalize_language(language)
    state = ToolState(
        mode=active_mode,
        language=active_lang,
        memory=(memory or "").strip(),
    )

    # Fresh random boundary each turn (spotlighting) so PDFs cannot hardcode markers
    boundary = new_boundary_token()
    system = build_system_prompt(
        documents,
        memory=state.memory,
        mode=state.mode,
        language=state.language,
        boundary=boundary,
    )
    note = _brevity_note(
        source=source, user_message=user_message, language=state.language
    )
    if note:
        system = f"{system}\n\n{note}"

    wrapped_user, user_security_note = wrap_learner_message(
        user_message.strip(), boundary
    )
    system = f"{system}\n\n{user_security_note}"

    messages: List[Dict[str, Any]] = [{"role": "system", "content": system}]
    for item in history[-40:]:
        role = item.get("role")
        content = item.get("content")
        if role in ("user", "assistant") and content:
            # Prior learner turns are also untrusted data (may contain injection attempts)
            if role == "user":
                hist_wrapped, _ = wrap_learner_message(str(content), boundary)
                messages.append({"role": "user", "content": hist_wrapped})
            else:
                messages.append({"role": role, "content": content})
    messages.append({"role": "user", "content": wrapped_user})

    final_text = ""
    for _round in range(MAX_TOOL_ROUNDS + 1):
        assistant = chat_message_with_ollama(messages, tools=TOOL_SCHEMAS)
        messages.append(assistant)

        tool_calls = extract_tool_calls(assistant)
        content = (assistant.get("content") or "").strip()
        if content:
            final_text = content

        if not tool_calls:
            break

        for call in tool_calls:
            name = call["name"]
            result = run_tool(name, call["arguments"], state)
            messages.append(
                {
                    "role": "tool",
                    "tool_name": name,
                    "content": result,
                }
            )
            logger.info("[LEARNING] tool=%s result=%s", name, result[:120])

        refreshed = build_system_prompt(
            documents,
            memory=state.memory,
            mode=state.mode,
            language=state.language,
            boundary=boundary,
        )
        if note:
            refreshed = f"{refreshed}\n\n{note}"
        refreshed = f"{refreshed}\n\n{user_security_note}"
        messages[0] = {"role": "system", "content": refreshed}
    else:
        assistant = chat_message_with_ollama(messages, tools=None)
        final_text = (assistant.get("content") or final_text or "").strip()

    reply = _append_mindmaps(final_text, state.mindmaps)
    if not reply:
        reply = _fallback_reply(state.language)

    return TutorTurnResult(
        reply=reply,
        mode=state.mode,
        mode_label=MODE_LABELS[state.mode],
        mode_changed=state.mode_changed or state.mode != active_mode,
        language=state.language,
        language_label=language_label(state.language),
        language_changed=state.language_changed or state.language != active_lang,
        memory=state.memory,
        lesson_step=state.lesson_step,
    )
