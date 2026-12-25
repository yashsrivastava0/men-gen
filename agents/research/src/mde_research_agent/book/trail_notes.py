"""Read the saved notes of a run folder, whatever the steps are called.

The steps of a run are saved as JSON under ``steps/`` (what a stopped run could not finish: ``unfinished/``). This module walks every file and knows a record by its shape and the
letter of its number, not by the name of the file, so it keeps working when a step is renamed or split. Read only.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from mde_research_agent.book.run_folder import UNFINISHED
from mde_research_agent.book.tracing import FILE as TRACE_FILE
from mde_research_agent.domain.book_work import (
    DroppedFind,
    FindNote,
    GapQuestion,
    Order,
    PageNote,
    PictureNote,
    Question,
    SearchNote,
    TraceLine,
    WorkList,
)

M = TypeVar("M", bound=BaseModel)
_DROPS = {
    "quote_not_on_page",
    "number_not_in_quote",
    "refused",
    "wrong_kind_of_app",
    "wrong_question",
    "known_already",
    "left_out_topic",
    "instruction",
    "repeated",
    "contradicts_page",
}


@dataclass
class Notes:
    """Every record of the run by its number; a later step replaces an earlier one."""

    searches: dict[str, SearchNote] = field(default_factory=dict)
    finds: dict[str, FindNote] = field(default_factory=dict)  # by find id
    pages: dict[str, PageNote] = field(default_factory=dict)
    pictures: dict[str, PictureNote] = field(default_factory=dict)
    questions: dict[str, Question] = field(default_factory=dict)
    orders: dict[str, Order] = field(default_factory=dict)
    dropped: dict[tuple[str, str, str], DroppedFind] = field(default_factory=dict)
    gaps: dict[tuple[str, str, int], GapQuestion] = field(default_factory=dict)
    package_text: str = ""  # from the saved work list: what needs no find
    work: WorkList | None = None  # the work list itself


def _walk(node: Any) -> Iterator[dict[str, Any]]:
    if isinstance(node, dict):
        yield node
        for value in node.values():
            yield from _walk(value)
    elif isinstance(node, list):
        for value in node:
            yield from _walk(value)


def _as(model: type[M], raw: dict[str, Any]) -> M | None:
    try:
        return model.model_validate(raw)
    except ValidationError:
        return None


def _numbered(value: Any, letter: str) -> bool:
    return isinstance(value, str) and re.fullmatch(rf"{letter}\d+", value) is not None


def _keep(notes: Notes, raw: dict[str, Any]) -> None:
    key = raw.get("id")
    if isinstance(raw.get("package_text"), str) and raw["package_text"]:
        notes.package_text = raw["package_text"]
        notes.work = _as(WorkList, raw) or notes.work
    if "query" in raw and "family" in raw and _numbered(key, "s"):
        if s := _as(SearchNote, raw):
            notes.searches[s.id] = s
    elif isinstance(raw.get("find"), dict):
        if f := _as(FindNote, raw):
            notes.finds[f.find.id] = f
    elif "url" in raw and _numbered(key, "Q"):
        # the list of sources in the finished book has the same numbers, but not where the page lies and what found it
        if ("found_by" in raw or key not in notes.pages) and (p := _as(PageNote, raw)):
            notes.pages[p.id] = p
    elif "url" in raw and _numbered(key, "I"):
        if i := _as(PictureNote, raw):
            notes.pictures[i.id] = i
    elif "text" in raw and "orders" in raw and _numbered(key, "q"):
        if q := _as(Question, raw):
            notes.questions[q.id] = q
    elif "kind" in raw and "search_words" in raw and isinstance(key, str):
        if o := _as(Order, raw):
            notes.orders[o.id] = o
    elif "fact" in raw and raw.get("reason") in _DROPS:
        if d := _as(DroppedFind, raw):
            notes.dropped[(d.page, d.question, d.fact)] = d
    elif "sheet" in raw and "who" in raw and "question" in raw and (g := _as(GapQuestion, raw)):
        notes.gaps[(g.sheet, g.question, g.round)] = g


def load_notes(run: Path) -> Notes:
    """The notes of every step, in the order of the steps; of a run that stopped early also those of the steps it could
    not finish. A broken file is left out."""
    notes = Notes()
    files = {p.name: p for part in (UNFINISHED, "steps") for p in (run / part).glob("*.json")}
    for path in (files[name] for name in sorted(files)):
        try:
            raw = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for record in _walk(raw):
            _keep(notes, record)
    return notes


def load_trace(run: Path) -> list[TraceLine]:
    """The trace lines; the half-written last line of a killed run is left out."""
    path = run / TRACE_FILE
    if not path.is_file():
        return []
    out = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        try:
            out.append(TraceLine.model_validate_json(raw))
        except ValueError:
            continue
    return out


def page_of(run: Path, note: PageNote) -> str:
    """The stored text of a page, or "". Never leads out of the run folder."""
    if not note.file or Path(note.file).name != note.file:
        return ""
    path = run / "pages" / note.file
    return path.read_text(encoding="utf-8") if path.is_file() else ""
