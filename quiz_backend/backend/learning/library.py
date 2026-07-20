"""Curated Learning PDF library (fixed set — no free uploads)."""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import List, Optional

logger = logging.getLogger(__name__)


def get_learning_library_dir() -> Path:
    """
    Resolve the curated PDF library directory.

    Preference:
    1. LEARNING_LIBRARY_DIR
    2. /app/learning_library (Docker / Railway image or mount)
    3. quiz_backend/learning_library (shipped with backend)
    4. repo-root learning_database (legacy local path)
    """
    candidates: List[Path] = []

    env = os.getenv("LEARNING_LIBRARY_DIR")
    if env:
        candidates.append(Path(env))

    candidates.append(Path("/app/learning_library"))

    # quiz_backend/backend/learning/library.py → parents[2] = quiz_backend
    here = Path(__file__).resolve()
    quiz_backend_root = here.parents[2]
    candidates.append(quiz_backend_root / "learning_library")

    # legacy repo-root learning_database
    if len(here.parents) > 3:
        candidates.append(here.parents[3] / "learning_database")

    candidates.append(Path.cwd() / "learning_library")
    candidates.append(Path.cwd() / "learning_database")

    for path in candidates:
        try:
            if path.is_dir():
                logger.info("[LEARNING LIBRARY] Using %s", path)
                return path.resolve()
        except OSError:
            continue

    raise RuntimeError(
        "Learning PDF library not found. Set LEARNING_LIBRARY_DIR or place PDFs in "
        "learning_database/ (repo root) or /app/learning_library."
    )


def list_library_pdfs() -> List[dict]:
    library = get_learning_library_dir()
    items: List[dict] = []
    for path in sorted(library.glob("*.pdf"), key=lambda p: p.name.lower()):
        if not path.is_file():
            continue
        items.append(
            {
                "id": path.name,
                "name": path.name,
                "file_size": path.stat().st_size,
            }
        )
    return items


def resolve_library_pdf(filename: str) -> Path:
    """Resolve a library PDF by basename only (path-traversal safe)."""
    name = Path(filename).name
    if name != filename or not name.lower().endswith(".pdf"):
        raise ValueError(f"Invalid library PDF name: {filename}")

    library = get_learning_library_dir()
    path = (library / name).resolve()
    if not str(path).startswith(str(library.resolve())):
        raise ValueError("Invalid library PDF path")
    if not path.is_file():
        raise FileNotFoundError(f"Library PDF not found: {name}")
    return path


def is_library_path(file_path: Optional[str]) -> bool:
    if not file_path:
        return False
    try:
        library = get_learning_library_dir().resolve()
        return Path(file_path).resolve().is_relative_to(library)
    except (OSError, RuntimeError, ValueError):
        return False
