"""Where a line comes from, decided the same way in every call.

A model names the numbers a line rests on (``from_lines``) and, when it adds something, the origin with a reason. Code does
the rest: a line that only rests on the package gets its origin from the marks there, unknown numbers never get in.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator
from typing import Any

from pydantic import BaseModel

from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_core.book.base import ORIGIN_OF_MARK, ORIGINS

_STRONGEST = (
    "said",
    "usual",
    "guess",
    "open",
)  # when lines of the package differ, the stronger mark counts
_RESEARCH = re.compile(r"^(?:[A-Z]\d{1,4}|RES-\w+)$")  # K12, Y07, E02, L01 ...


def sourced(
    run: BookRun, from_lines: Iterable[str], *, origin: str = "", reason: str = "", stand_in: str = ""
) -> dict[str, Any]:  # fmt: skip
    """The five fields of ``Sourced`` for a new record: ``Fact(id=..., text=..., **sourced(run, row.from_lines))``.

    * ``open`` needs a stand-in and ``decided`` a reason; without one the line says what it rests on instead.
    * ``said`` and ``approved`` are never taken from the model: they follow from the package lines.
    * A line may rest on a decision of this book, on the behaviour everywhere or on shared state: it is decided, and names
      where. A rule this book has written stands for the package lines it was written from.
    * ``found`` holds only with a number of the research book this run has."""
    lines = {x.id: x for x in run.book.lines}
    own = {x.id: x for x in run.book.rules if x.id not in lines}
    settled = {x.id for x in (*run.book.decisions, *run.book.everywhere, *run.book.shared)} | {*own}
    known = [
        n
        for n in dict.fromkeys(s.strip() for s in from_lines)
        if n in lines or n in settled or _is_found(run, n)
    ]
    mine = [lines[n] for n in known if n in lines]
    mine = mine or [lines[n] for r in known if r in own for n in own[r].from_lines if n in lines]
    found = [n for n in known if n not in lines and n not in settled]
    rules = [n for n in known if n in settled and n not in lines]
    base: dict[str, Any] = {"from_lines": known, "mark": "", "reason": "", "stand_in": ""}
    if origin == "open" and stand_in:
        return {**base, "origin": "open", "stand_in": stand_in, "reason": reason}
    if origin == "decided" and reason:
        return {**base, "origin": "decided", "reason": reason}
    if origin == "found" and found:
        return {**base, "origin": "found", "reason": reason}
    if origin == "usual":
        return {**base, "origin": "usual", "reason": reason}
    if mine:
        mark = min((x.mark for x in mine), key=_STRONGEST.index)
        first = next(x for x in mine if x.mark == mark)
        kept = mark if mark in ("usual", "guess") else ""
        until = (stand_in or first.text) if mark == "open" else ""
        return {**base, "origin": ORIGIN_OF_MARK[mark], "mark": kept, "reason": reason, "stand_in": until}  # fmt: skip
    if found:
        return {**base, "origin": "found", "reason": reason}
    if rules:
        return {**base, "origin": "decided", "reason": reason or f"settled in {', '.join(rules)}"}
    return {**base, "origin": "decided", "reason": reason or "the package does not say it"}


def _is_found(run: BookRun, number: str) -> bool:
    return bool(_RESEARCH.match(number)) and bool(run.research.source_of(number))


# ------------------------------------------------------------------------------------------------------- the validator
def _rows(value: Any) -> Iterator[Any]:
    if isinstance(value, BaseModel):
        yield value
        for name in type(value).model_fields:
            yield from _rows(getattr(value, name))
    elif isinstance(value, list):
        for x in value:
            yield from _rows(x)


def _texts(value: Any) -> Iterator[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict | list):
        for x in value.values() if isinstance(value, dict) else value:
            yield from _texts(x)


def sources_hold(given: Any, out: Any) -> list[str]:
    """A validator for every call whose rows carry ``from_lines`` and ``origin``: a row rests on numbers that stand in the
    input; ``decided`` with a reason, ``open`` with a stand-in, ``found`` with a research number. A wrong number beside a
    right one is no reason to pay for the whole answer again: it is taken out here."""
    seen = "\n".join(_texts(given.model_dump(mode="json")))
    out_of: dict[str, list[str]] = {}
    errors: list[str] = []
    for row in _rows(out):
        fields = type(row).model_fields
        if "from_lines" not in fields:
            continue
        for f in ("origin", "reason", "stand_in"):  # a second writing empties a field with a hyphen
            if str(getattr(row, f, "")).strip() == "-":
                setattr(row, f, "")
        numbers = [str(n).strip() for n in getattr(row, "from_lines", [])]
        name = next((str(getattr(row, f)) for f in ("id", "key", "screen", "name") if getattr(row, f, "")), "a row")  # fmt: skip
        origin = str(getattr(row, "origin", "") or "")
        wrong = [n for n in numbers if not n or not re.search(rf"(?<![\w.-]){re.escape(n)}(?![\w-])", seen)]  # fmt: skip
        if len(wrong) == len(numbers) and not origin:
            for n in wrong:
                out_of.setdefault(n or "(empty)", []).append(name)
        elif wrong:
            numbers = [n for n in numbers if n not in wrong]
            row.from_lines = numbers
        if origin and origin not in ORIGINS:
            errors.append(f"{name}: origin {origin!r} is none of {', '.join(ORIGINS)}")
        if origin == "decided" and not getattr(row, "reason", ""):
            errors.append(f"{name}: origin decided needs a reason of one sentence")
        if origin == "open" and "stand_in" in fields and not getattr(row, "stand_in", ""):
            errors.append(f"{name}: origin open needs a safe stand_in")
        if origin == "found" and not any(_RESEARCH.match(n) for n in numbers):
            errors.append(f"{name}: origin found needs the number of a research find in from_lines")
    for n, names in out_of.items():
        errors.append(f"from_lines {n} (in {', '.join(names[:4])}) is no number you were given")
    return errors[:20]
