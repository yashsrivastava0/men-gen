"""Reading finished research books from the run folders: the list, one book, and the trail of one line. Read only.

A run is named by the name of its folder under ``<data_dir>/runs``; the name is checked and the resolved path must stay
inside that folder, so no request can read anything else. All routes need the dev token. Page text is never served: only
the book (facts, quotes, links) and the notes that lead back from a line.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Query, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from mde_core.errors import NotFound
from mde_research_agent.api.deps import Auth
from mde_research_agent.book.trail_notes import load_notes
from mde_research_agent.book.trail_why import BOOK_JSON, Unknown, read_book, trail_of
from mde_research_agent.config import data_dir
from mde_research_agent.service_book import FOLDER

_RUN_ID = re.compile(r"[A-Za-z0-9_-]{1,80}")
MAX_LISTED = 200
NO_STORE = {"Cache-Control": "no-store"}


def runs_root(request: Request) -> Path:
    return data_dir(request.app.state.settings) / "runs"


def run_folder(root: Path, run_id: str) -> Path:
    """The folder of a run that has a book; ``NotFound`` for everything else, also for a way out of the folder."""
    if not _RUN_ID.fullmatch(run_id):
        raise NotFound(f"book {run_id[:80]}")
    # A run of the service keeps its book in a folder of its own, next to the row of the store.
    for folder in (root / run_id, root / run_id / FOLDER):
        file = folder / BOOK_JSON
        if file.is_file() and file.resolve().is_relative_to(root.resolve()):
            return folder
    raise NotFound(f"book {run_id}")


def _listed(root: Path) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for folder in root.iterdir() if root.is_dir() else ():
        try:
            book = read_book(run_folder(root, folder.name))
        except (NotFound, Unknown, ValidationError, OSError, ValueError):
            continue  # no book, or a half-written or older one
        a = book.about
        out.append(
            {
                "run_id": folder.name,
                "app": a.app,
                "label": a.label,
                "status": a.status,
                "made_on": a.made_on,
                "sheets": len(book.features) + len(book.paths) + len(book.screens),
                "finds": len(book.finds),
            }
        )
    out.sort(key=lambda r: (r["made_on"], r["run_id"]), reverse=True)
    return out[:MAX_LISTED]


def make_book_router() -> APIRouter:
    router = APIRouter(prefix="/api/books")

    @router.get("")
    def books(request: Request, _: Auth) -> Any:
        return JSONResponse({"books": _listed(runs_root(request))}, headers=NO_STORE)

    @router.get("/{run_id}")
    def one(run_id: str, request: Request, _: Auth) -> Any:
        folder = run_folder(runs_root(request), run_id)
        try:
            book = read_book(folder)
        except (ValidationError, ValueError, OSError):
            raise NotFound(f"book {run_id}: it cannot be read") from None
        return JSONResponse(book.model_dump(mode="json", by_alias=True), headers=NO_STORE)

    @router.get("/{run_id}/trail")
    def trail(
        run_id: str,
        request: Request,
        _: Auth,
        address: Annotated[str, Query(min_length=1, max_length=120)],
    ) -> Any:
        folder = run_folder(runs_root(request), run_id)
        try:
            data = trail_of(read_book(folder), load_notes(folder), address)
        except (
            Unknown
        ) as exc:  # the near matches are for the reader, so this message is not replaced
            body = {"code": "unknown_address", "message": str(exc.args[0])}
            return JSONResponse(body, status_code=404, headers=NO_STORE)
        except (ValidationError, ValueError, OSError):
            raise NotFound(f"book {run_id}: it cannot be read") from None
        return JSONResponse(data, headers=NO_STORE)

    return router
