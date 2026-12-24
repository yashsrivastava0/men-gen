"""What a good answer holds, checked by code; and two runs side by side."""

from __future__ import annotations

import json
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ValidationError

from mde_spec_core.book import Book, loads
from mde_spec_core.book.depth import answered
from mde_spec_core.book.texts import figures

COUNTS = ("words", "numbers", "answers")


def _strings(value: Any) -> Iterable[str]:
    if isinstance(value, str):
        yield value
    elif isinstance(value, BaseModel):
        yield from _strings(value.model_dump(mode="json"))
    elif isinstance(value, dict):
        for x in value.values():
            yield from _strings(x)
    elif isinstance(value, list):
        for x in value:
            yield from _strings(x)


def _records(book: Book, case: dict[str, Any]) -> tuple[list[Any], set[str]]:
    """The records that answer the case, and the question keys they answer."""
    kind, target = case["kind"], case.get("target", "")
    if kind == "thing":
        return list(book.things), set()
    if kind == "path":
        return list(book.paths), set()
    target = target or "SCR-001"
    sheets = [w for w in book.works if w.id == target]
    routes = [r for r in book.routes if r.id == target]
    rules = [r for r in book.rules if target in r.screens]
    keys = {k for w in sheets for k in answered(w)}
    return ([*sheets, *routes, *rules] if sheets else []), keys


def answer_of(folder: Path, case: dict[str, Any]) -> tuple[str, set[str]] | None:
    """The text and the answered questions of a case in an answers folder: ``<id>.json`` (a records file or any text) or
    ``<id>/book/records.json``. None when there is no answer."""
    for path in (folder / f"{case['id']}.json", folder / case["id"] / "book" / "records.json"):
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        try:
            book = loads(text)
        except (ValidationError, ValueError):
            try:
                return "\n".join(_strings(json.loads(text))), set()
            except ValueError:
                return text, set()
        records, keys = _records(book, case)
        return "\n".join(_strings(records)), keys
    return None


def grade(case: dict[str, Any], answer: tuple[str, set[str]] | None) -> dict[str, Any]:
    text, keys = answer or ("", set())
    low = text.casefold()
    must = case.get("must", {})
    have = set(figures(text))
    wanted = {
        "words": list(must.get("words", [])),
        "numbers": [str(n) for n in must.get("numbers", [])],
        "answers": list(must.get("answers", [])),
    }
    found = {
        "words": [w for w in wanted["words"] if w.casefold() in low],
        "numbers": [n for n in wanted["numbers"] if set(figures(n)) <= have],
        "answers": [k for k in wanted["answers"] if k in keys],
    }
    forbidden = [w for w in case.get("must_not", []) if w.casefold() in low]
    out: dict[str, Any] = {"answered": answer is not None, "forbidden": forbidden}
    for name in COUNTS:
        out[name] = [len(found[name]), len(wanted[name])]
    out["missing"] = [x for name in COUNTS for x in wanted[name] if x not in found[name]]
    out["good"] = bool(text) and not forbidden and not out["missing"]
    return out


def compare(one: dict[str, Any], two: dict[str, Any]) -> list[str]:
    """One line per case and number: ``c01 words same``."""
    out: list[str] = []
    for case in sorted(set(one) | set(two)):
        a, b = one.get(case), two.get(case)
        if a is None or b is None:
            out.append(f"{case} only in the {'second' if a is None else 'first'} run")
            continue
        for name in (*COUNTS, "forbidden"):
            if name == "forbidden":
                old, new, sign = len(a[name]), len(b[name]), -1
            else:
                old, new, sign = a[name][0], b[name][0], 1
            word = "same" if old == new else "better" if (new - old) * sign > 0 else "worse"
            out.append(f"{case} {name} {word} ({old} -> {new})")
    return out
