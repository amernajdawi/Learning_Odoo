"""HTTP routes for Learning — thin layer over backend.learning.service."""

from __future__ import annotations

import datetime
import logging
import os
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, Form, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.api_routers.routers.auth_router import get_current_user_dependency
from backend.database.db import engine, get_db
from backend.database.sqlite_dal import (
    Base,
    LearningDocument,
    LearningMessage,
    LearningSession,
    User as UserModel,
)
from backend.learning.languages import (
    DEFAULT_LANGUAGE,
    LANGUAGE_LABELS,
    SUPPORTED_LANGUAGES,
    language_label,
    normalize_language,
    voice_locale,
)
from backend.learning.library import (
    is_library_path,
    list_library_pdfs,
    resolve_library_pdf,
)
from backend.learning.modes import (
    DEFAULT_MODE,
    MODE_LABELS,
    UNDERSTANDING_MODES,
    mode_info,
    normalize_mode,
)
from backend.learning.prompts import initial_mode
from backend.learning.service import run_tutor_turn
from backend.services.ollama_service import check_ollama_health, get_ollama_config

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/learning", tags=["Learning"])

_tables_ready = False


def ensure_learning_tables() -> None:
    global _tables_ready
    if _tables_ready:
        return
    Base.metadata.create_all(
        bind=engine,
        tables=[
            LearningSession.__table__,
            LearningDocument.__table__,
            LearningMessage.__table__,
        ],
    )
    try:
        from sqlalchemy import inspect, text

        inspector = inspect(engine)
        if "learning_sessions" in inspector.get_table_names():
            cols = {c["name"] for c in inspector.get_columns("learning_sessions")}
            with engine.begin() as conn:
                if "memory_summary" not in cols:
                    conn.execute(
                        text("ALTER TABLE learning_sessions ADD COLUMN memory_summary TEXT")
                    )
                if "understanding_level" not in cols:
                    conn.execute(
                        text(
                            "ALTER TABLE learning_sessions "
                            "ADD COLUMN understanding_level VARCHAR(50) DEFAULT 'foundation'"
                        )
                    )
                if "preferred_language" not in cols:
                    conn.execute(
                        text(
                            "ALTER TABLE learning_sessions "
                            "ADD COLUMN preferred_language VARCHAR(10) DEFAULT 'en'"
                        )
                    )
    except Exception as exc:
        logger.warning("[LEARNING] Schema ensure warning: %s", exc)
    _tables_ready = True


class CreateSessionRequest(BaseModel):
    title: str = Field(default="Learning session", max_length=255)
    topic_focus: Optional[str] = Field(default=None, max_length=255)
    language: Optional[str] = Field(default="en", max_length=10)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=8000)
    source: str = Field(default="text", pattern="^(text|voice)$")
    language: Optional[str] = Field(default=None, max_length=10)


class AttachLibraryRequest(BaseModel):
    """Attach curated library PDFs to a session (filenames or select_all)."""

    filenames: List[str] = Field(default_factory=list)
    select_all: bool = False


def _doc_json(doc: LearningDocument) -> dict:
    return {
        "id": doc.id,
        "name": doc.name,
        "file_size": doc.file_size,
        "uploaded_at": doc.uploaded_at.isoformat() if doc.uploaded_at else None,
        "has_text": bool(doc.extracted_text and doc.extracted_text.strip()),
    }


def _msg_json(msg: LearningMessage) -> dict:
    return {
        "id": msg.id,
        "role": msg.role,
        "content": msg.content,
        "source": msg.source,
        "created_at": msg.created_at.isoformat() if msg.created_at else None,
    }


def _session_json(session: LearningSession, *, include_messages: bool = False) -> dict:
    level = normalize_mode(getattr(session, "understanding_level", None) or DEFAULT_MODE)
    lang = normalize_language(getattr(session, "preferred_language", None) or DEFAULT_LANGUAGE)
    data = {
        "id": session.id,
        "title": session.title,
        "topic_focus": session.topic_focus,
        "understanding_level": level,
        "understanding_label": MODE_LABELS[level],
        "language": lang,
        "language_label": language_label(lang),
        "voice_locale": voice_locale(lang),
        "has_memory": bool(getattr(session, "memory_summary", None)),
        "created_at": session.created_at.isoformat() if session.created_at else None,
        "updated_at": session.updated_at.isoformat() if session.updated_at else None,
        "documents": [_doc_json(d) for d in (session.documents or [])],
        "document_count": len(session.documents or []),
        "message_count": len(session.messages or []),
    }
    if include_messages:
        data["messages"] = [_msg_json(m) for m in (session.messages or [])]
    return data


def _get_session(
    db: Session, session_id: int, user_id: Optional[str] = None
) -> LearningSession:
    """Fetch session by id. In single-tenant mode (no user) ignore ownership."""
    query = db.query(LearningSession).filter(LearningSession.id == session_id)
    if user_id is not None:
        query = query.filter(LearningSession.user_id == user_id)
    session = query.first()
    if not session:
        raise HTTPException(status_code=404, detail="Learning session not found")
    return session


def _user_id(current_user: Optional[UserModel]) -> Optional[str]:
    return current_user.id if current_user else None


def _documents_text(session: LearningSession) -> str:
    parts = []
    for doc in session.documents or []:
        text = (doc.extracted_text or "").strip()
        if text:
            parts.append(f"=== {doc.name} ===\n{text}")
    return "\n\n".join(parts)


def _extract_pdf(path: str) -> str:
    from backend.components.custom_components import PDFTextExtractor

    return PDFTextExtractor().run(path)["text"]


@router.get("/health")
async def learning_health():
    ensure_learning_tables()
    config = get_ollama_config()
    return {
        "status": "ok",
        "provider": "ollama",
        "model": config.model,
        "host": config.host,
        "is_cloud": config.is_cloud,
        "ollama": check_ollama_health(),
        "docs": "https://ollama.com/library/gemma4",
        "understanding_modes": MODE_LABELS,
        "tools": True,
    }


@router.get("/modes")
async def list_modes():
    return {
        "default": DEFAULT_MODE,
        "modes": [{"id": m, "label": MODE_LABELS[m]} for m in UNDERSTANDING_MODES],
    }


@router.get("/sessions")
async def list_sessions(
    current_user: Optional[UserModel] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    ensure_learning_tables()
    query = db.query(LearningSession)
    uid = _user_id(current_user)
    if uid is not None:
        query = query.filter(LearningSession.user_id == uid)
    rows = query.order_by(LearningSession.updated_at.desc()).all()
    return [_session_json(s) for s in rows]


@router.post("/sessions", status_code=status.HTTP_201_CREATED)
async def create_session(
    body: CreateSessionRequest,
    current_user: Optional[UserModel] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    ensure_learning_tables()
    title = (body.title or "Learning session").strip() or "Learning session"
    session = LearningSession(
        user_id=(current_user.id if current_user else None),
        title=title[:255],
        topic_focus=body.topic_focus or None,
        understanding_level=initial_mode(),
        preferred_language=normalize_language(body.language or DEFAULT_LANGUAGE),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return _session_json(session, include_messages=True)


@router.get("/sessions/{session_id}")
async def get_session(
    session_id: int,
    current_user: Optional[UserModel] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    ensure_learning_tables()
    return _session_json(
        _get_session(db, session_id, _user_id(current_user)),
        include_messages=True,
    )


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: int,
    current_user: Optional[UserModel] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    ensure_learning_tables()
    session = _get_session(db, session_id, _user_id(current_user))
    for doc in list(session.documents or []):
        try:
            # Never delete curated library PDFs — only session-copied uploads (legacy)
            if doc.file_path and os.path.exists(doc.file_path) and not is_library_path(doc.file_path):
                os.remove(doc.file_path)
        except OSError:
            pass
    db.delete(session)
    db.commit()
    return {"ok": True}


@router.get("/library")
async def get_learning_library():
    """List curated PDFs available for Learning (fixed catalog)."""
    try:
        items = list_library_pdfs()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {"documents": items, "count": len(items)}


@router.post("/sessions/{session_id}/library-documents")
async def attach_library_documents(
    session_id: int,
    body: AttachLibraryRequest,
    current_user: Optional[UserModel] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    """Attach one or more curated library PDFs to a session (no free uploads)."""
    ensure_learning_tables()
    session = _get_session(db, session_id, _user_id(current_user))

    try:
        catalog = list_library_pdfs()
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    catalog_names = {item["name"] for item in catalog}
    if body.select_all:
        names = sorted(catalog_names)
    else:
        names = []
        for raw in body.filenames or []:
            name = Path(raw).name
            if name not in catalog_names:
                raise HTTPException(
                    status_code=400,
                    detail=f"PDF is not in the Learning library: {name}",
                )
            if name not in names:
                names.append(name)

    if not names:
        raise HTTPException(status_code=400, detail="Select at least one PDF")

    existing_names = {d.name for d in (session.documents or [])}
    created: List[LearningDocument] = []
    errors: List[str] = []
    skipped: List[str] = []

    for name in names:
        if name in existing_names:
            skipped.append(name)
            continue
        try:
            src = resolve_library_pdf(name)
            doc = LearningDocument(
                session_id=session.id,
                name=name,
                file_path=str(src),
                file_size=src.stat().st_size,
                extracted_text=_extract_pdf(str(src)),
            )
            db.add(doc)
            created.append(doc)
            existing_names.add(name)
        except Exception as exc:
            logger.exception("[LEARNING] Failed to attach library PDF %s", name)
            errors.append(f"{name}: {exc}")

    if not created and not skipped:
        raise HTTPException(
            status_code=400,
            detail="; ".join(errors) if errors else "No PDFs attached",
        )

    session.updated_at = datetime.datetime.now()
    db.commit()
    for doc in created:
        db.refresh(doc)

    return {
        "documents": [_doc_json(d) for d in created],
        "skipped": skipped,
        "errors": errors,
        "session": _session_json(session),
    }


@router.post("/sessions/{session_id}/documents")
async def upload_documents_disabled():
    """Free PDF upload is disabled — use the curated Learning library instead."""
    raise HTTPException(
        status_code=410,
        detail="Free PDF upload is disabled. Select PDFs from the Learning library.",
    )


@router.post("/sessions/{session_id}/chat")
async def chat(
    session_id: int,
    body: ChatRequest,
    current_user: Optional[UserModel] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    ensure_learning_tables()
    session = _get_session(db, session_id, _user_id(current_user))
    user_text = body.message.strip()
    if not user_text:
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    history_rows = (
        db.query(LearningMessage)
        .filter(
            LearningMessage.session_id == session.id,
            LearningMessage.role.in_(["user", "assistant"]),
        )
        .order_by(LearningMessage.created_at.asc())
        .all()
    )
    history = [{"role": m.role, "content": m.content} for m in history_rows]

    previous_mode = normalize_mode(
        getattr(session, "understanding_level", None) or DEFAULT_MODE
    )
    previous_lang = normalize_language(
        body.language or getattr(session, "preferred_language", None) or DEFAULT_LANGUAGE
    )

    try:
        turn = run_tutor_turn(
            user_message=user_text,
            history=history,
            documents=_documents_text(session),
            memory=getattr(session, "memory_summary", None),
            mode=previous_mode,
            language=previous_lang,
            source=body.source,
        )
    except RuntimeError as exc:
        logger.error("[LEARNING] Tutor turn failed: %s", exc)
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    user_msg = LearningMessage(
        session_id=session.id,
        role="user",
        content=user_text,
        source=body.source,
    )
    assistant_msg = LearningMessage(
        session_id=session.id,
        role="assistant",
        content=turn.reply,
        source=body.source,
    )
    db.add(user_msg)
    db.add(assistant_msg)

    session.understanding_level = turn.mode
    session.preferred_language = turn.language
    if turn.memory:
        session.memory_summary = turn.memory[:4000]
    session.updated_at = datetime.datetime.now()
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return {
        "user_message": _msg_json(user_msg),
        "assistant_message": _msg_json(assistant_msg),
        "model": get_ollama_config().model,
        "documents_loaded": len(session.documents or []),
        "understanding_level": turn.mode,
        "understanding_label": turn.mode_label,
        "mode_changed": turn.mode_changed or turn.mode != previous_mode,
        "mode_info": mode_info(turn.mode),
        "language": turn.language,
        "language_label": turn.language_label,
        "voice_locale": voice_locale(turn.language),
        "language_changed": turn.language_changed,
        "lesson_step": turn.lesson_step or None,
        "tools": True,
    }


@router.post("/sessions/{session_id}/chat-form")
async def chat_form(
    session_id: int,
    message: str = Form(...),
    source: str = Form("text"),
    current_user: Optional[UserModel] = Depends(get_current_user_dependency),
    db: Session = Depends(get_db),
):
    if source not in ("text", "voice"):
        source = "text"
    return await chat(
        session_id,
        ChatRequest(message=message, source=source),
        current_user,
        db,
    )


@router.get("/config")
async def learning_config():
    config = get_ollama_config()
    return {
        "model": config.model,
        "host": config.host,
        "is_cloud": config.is_cloud,
        "api_key_configured": bool(config.api_key),
        "library": "https://ollama.com/library/gemma4",
        "tools": True,
        "understanding_modes": [
            {"id": m, "label": MODE_LABELS[m]} for m in UNDERSTANDING_MODES
        ],
        "languages": [
            {
                "id": code,
                "label": LANGUAGE_LABELS[code],
                "voice_locale": voice_locale(code),
            }
            for code in SUPPORTED_LANGUAGES
        ],
    }
