"""Ollama client for local and cloud Gemma 4 models.

Supports:
- Local: http://localhost:11434 (or host.docker.internal from Docker)
- Cloud: https://ollama.com with OLLAMA_API_KEY
  Docs: https://ollama.com/library/gemma4 and https://docs.ollama.com/cloud
"""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import requests

logger = logging.getLogger(__name__)


@dataclass
class OllamaConfig:
    host: str
    model: str
    api_key: Optional[str]
    temperature: float
    timeout_seconds: int

    @property
    def is_cloud(self) -> bool:
        host = self.host.lower()
        return "ollama.com" in host

    @property
    def chat_url(self) -> str:
        return f"{self.host.rstrip('/')}/api/chat"

    @property
    def tags_url(self) -> str:
        return f"{self.host.rstrip('/')}/api/tags"


def get_ollama_config() -> OllamaConfig:
    # Prefer explicit host; default to local Ollama. For Docker use host.docker.internal.
    host = os.getenv("OLLAMA_HOST", os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"))
    model = os.getenv("OLLAMA_MODEL", "gemma4")
    api_key = os.getenv("OLLAMA_API_KEY") or None
    temperature = float(os.getenv("OLLAMA_TEMPERATURE", "0.7"))
    timeout_seconds = int(os.getenv("OLLAMA_TIMEOUT_SECONDS", "180"))
    return OllamaConfig(
        host=host.rstrip("/"),
        model=model,
        api_key=api_key,
        temperature=temperature,
        timeout_seconds=timeout_seconds,
    )


def _headers(config: OllamaConfig) -> Dict[str, str]:
    headers = {"Content-Type": "application/json"}
    if config.api_key:
        headers["Authorization"] = f"Bearer {config.api_key}"
    return headers


def check_ollama_health() -> Dict[str, Any]:
    """Return status of the configured Ollama host and model."""
    config = get_ollama_config()
    result: Dict[str, Any] = {
        "host": config.host,
        "model": config.model,
        "is_cloud": config.is_cloud,
        "api_key_configured": bool(config.api_key),
        "reachable": False,
        "model_available": None,
        "error": None,
    }
    try:
        response = requests.get(
            config.tags_url,
            headers=_headers(config),
            timeout=10,
        )
        if response.status_code >= 400:
            result["error"] = f"HTTP {response.status_code}: {response.text[:300]}"
            return result
        result["reachable"] = True
        data = response.json() if response.content else {}
        models = data.get("models") or []
        names = {m.get("name") or m.get("model") for m in models if isinstance(m, dict)}
        # Cloud tags endpoint may not list all models; treat reachable cloud as ok
        if config.is_cloud:
            result["model_available"] = True
        else:
            result["model_available"] = any(
                name == config.model or (name and name.startswith(f"{config.model}:"))
                for name in names
                if name
            )
            result["models"] = sorted(n for n in names if n)[:40]
    except requests.RequestException as exc:
        result["error"] = str(exc)
    return result


def _post_chat(payload: Dict[str, Any]) -> Dict[str, Any]:
    config = get_ollama_config()
    if config.is_cloud and not config.api_key:
        raise RuntimeError(
            "OLLAMA_API_KEY is required for Ollama Cloud. "
            "Create a key at https://ollama.com/settings/keys and set OLLAMA_API_KEY."
        )

    logger.info(
        "[OLLAMA] chat model=%s host=%s messages=%s tools=%s",
        payload.get("model"),
        config.host,
        len(payload.get("messages") or []),
        bool(payload.get("tools")),
    )

    try:
        response = requests.post(
            config.chat_url,
            headers=_headers(config),
            json=payload,
            timeout=config.timeout_seconds,
        )
    except requests.RequestException as exc:
        raise RuntimeError(f"Failed to reach Ollama at {config.host}: {exc}") from exc

    if response.status_code >= 400:
        detail = response.text[:500]
        raise RuntimeError(f"Ollama error HTTP {response.status_code}: {detail}")

    return response.json()


def chat_message_with_ollama(
    messages: List[Dict[str, Any]],
    *,
    model: Optional[str] = None,
    temperature: Optional[float] = None,
    tools: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Call Ollama /api/chat and return the assistant message object."""
    config = get_ollama_config()
    payload: Dict[str, Any] = {
        "model": model or config.model,
        "messages": messages,
        "stream": False,
        "options": {
            "temperature": temperature if temperature is not None else config.temperature,
        },
    }
    if tools:
        payload["tools"] = tools

    data = _post_chat(payload)
    message = data.get("message")
    if isinstance(message, dict):
        return message
    # Fallback shapes
    content = data.get("response") or data.get("content") or ""
    return {"role": "assistant", "content": str(content)}


def chat_with_ollama(
    messages: List[Dict[str, Any]],
    *,
    model: Optional[str] = None,
    temperature: Optional[float] = None,
    tools: Optional[List[Dict[str, Any]]] = None,
) -> str:
    """Call Ollama /api/chat and return assistant text content."""
    message = chat_message_with_ollama(
        messages,
        model=model,
        temperature=temperature,
        tools=tools,
    )
    content = message.get("content")
    if content:
        return str(content).strip()
    # Tool-only turns may have empty content
    if message.get("tool_calls"):
        return ""
    raise RuntimeError("Ollama returned an empty response")
