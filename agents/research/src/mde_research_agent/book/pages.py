"""Pages and pictures in the run folder: written once, read back by their note."""

from __future__ import annotations

import hashlib

from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.domain.book_work import PageNote, PictureNote

ENDINGS = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/gif": "gif"}


def save_page_text(folder: RunFolder, note: PageNote, text: str) -> None:
    """Store the text of a page and fill in where it is, how long it is and its hash."""
    note.file = f"{note.id}.txt"
    note.chars = len(text)
    note.hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
    folder.write_text(text, "pages", note.file)


def page_text(folder: RunFolder, note: PageNote) -> str:
    """The stored text of a page; "" when there is none."""
    if not note.file:
        return ""
    path = folder.path("pages", note.file)
    return path.read_text(encoding="utf-8") if path.is_file() else ""


def save_picture(folder: RunFolder, note: PictureNote, raw: bytes, mime_type: str) -> None:
    note.file = f"{note.id}.{ENDINGS.get(mime_type, 'bin')}"
    note.sha = hashlib.sha256(raw).hexdigest()
    note.state = "saved"
    folder.write_bytes(raw, "pictures", note.file)


def picture_bytes(folder: RunFolder, note: PictureNote) -> bytes | None:
    if not note.file:
        return None
    path = folder.path("pictures", note.file)
    return path.read_bytes() if path.is_file() else None
