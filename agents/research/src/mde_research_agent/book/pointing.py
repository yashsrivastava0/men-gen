"""The developer who checks the sheets points at a place as ``F05 states[6]``. Nobody can find that in the printed book, and the
places move when a line goes. So code puts the kind and the name of the entry there: ``F05 state “The server says no”``."""

from __future__ import annotations

import re
from collections.abc import Mapping

from pydantic import BaseModel

from mde_research_agent.book.steering import load

_STEP = r"[a-z_]+(?:\[\d+\])?"
_PATH = re.compile(rf"\b(?=[a-z_.\[\]\d]*\[\d+\])({_STEP}(?:\.{_STEP})*)")
_BEFORE = re.compile(r"\b([A-Z]\d+)[\s(]*(?:[a-z_.]+\[\d+\][\w.\[\]]*(?:,| and| or|;)?\s*)*$")
_BEHIND = re.compile(r"^\s+(?:of|on|in)\s+([A-Z]\d+)\b")
_MARKS = str.maketrans("", "", '“”„«»"')


def in_words(text: str, sheets: Mapping[str, BaseModel], own: str) -> str:
    """``text`` with every path replaced. A path belongs to the sheet named directly before or behind it, else to ``own``."""

    def name(m: re.Match[str]) -> str:
        before, behind = _BEFORE.search(text[: m.start()]), _BEHIND.match(text[m.end() :])
        sheet = sheets.get(before[1] if before else behind[1] if behind else own)
        return _entry(sheet, m[1])

    return _PATH.sub(name, text)


def _entry(sheet: BaseModel | None, path: str) -> str:
    """ "state “The server says no”"; only the kind when there is no such entry."""
    words = load("print")["pointers"]
    kind, here = "", sheet
    for step in path.split("."):
        field, _, at = step.rstrip("]").partition("[")
        if not at:
            continue  # the text or the way out of an entry: the entry itself is name enough
        kind = str(words["kinds"].get(field, field.replace("_", " ")))
        rows = getattr(here, field, None)
        here = rows[int(at)] if isinstance(rows, list) and int(at) < len(rows) else None
    said = _label(here, words["names"], int(words["longest"]))
    return f"{kind} “{said}”" if said else kind


def _label(entry: object, fields: list[str], longest: int) -> str:
    said = entry if isinstance(entry, str) else ""
    for field in fields:
        said = said or str(getattr(entry, field, "") or "")
    said = " ".join(said.translate(_MARKS).split()).rstrip(".:;,")
    return said if len(said) <= longest else f"{said[:longest].rsplit(' ', 1)[0]} …"
