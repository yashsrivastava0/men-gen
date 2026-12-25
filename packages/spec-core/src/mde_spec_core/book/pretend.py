"""The pretend server's data: sets for typical, very full and broken, with a recipe for more and what "empty" means
(``works/global/pretend-data.json``). The same code checks a row against the fields of its thing and recalculates sums."""

from __future__ import annotations

import json
import re
from collections.abc import Mapping
from typing import Any

from .book import Book
from .calculator import CannotCalculate, Given, calculate
from .texts import snake
from .works import DataField, Thing

SETS = ("typical", "full", "broken")
_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_TIME = re.compile(r"^\d{2}:\d{2}(:\d{2})?$")
_MOMENT = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$")
_LENGTH = re.compile(r"(\d+)\s*to\s*(\d+)\s*characters")
_AT_LEAST = re.compile(r"(\d+)\s*or more")


def pretend_json(book: Book) -> str:
    """``{set: {thing: [records]}, "recipes": ...}``, sorted, ready to import."""
    out: dict[str, Any] = {}
    for name in SETS:
        things: dict[str, list[dict[str, Any]]] = {}
        for row in book.pretend:
            if row.set == name:
                things.setdefault(row.thing, []).append(row.values)
        out[name] = {
            t: sorted(rows, key=lambda v: str(v.get("id", "")))
            for t, rows in sorted(things.items())
        }
    out["recipes"] = {
        r.thing: {"more": r.more, "empty": r.empty}
        for r in sorted(book.recipes, key=lambda r: r.thing)
    }
    return json.dumps(out, ensure_ascii=False, indent=1) + "\n"


def row_id(thing: str, number: int) -> str:
    """Every pretend record is called like this, so that another thing can point at it without having seen it."""
    return f"{snake(thing)}-{number}"


# ------------------------------------------------------------------------------------------------------ one row
def row_problems(
    thing: Thing, values: Mapping[str, Any], known: Mapping[str, set[str]], *, broken: bool = False
) -> list[str]:
    """What does not fit. ``known`` maps a thing name to the ids its rows have; ``broken`` allows a missing picture."""
    out: list[str] = []
    fields = {f.name: f for f in thing.fields}
    for key in values:
        if key not in fields and key not in ("id", "state"):
            out.append(f"{key}: {thing.name} has no such field")
    states = {s.name for s in thing.states}
    if "state" not in fields and states and values.get("state", next(iter(states))) not in states:
        out.append(f"state: {values['state']!r} is no state of {thing.name}")
    for name, f in fields.items():
        if name not in values or values[name] in (None, ""):
            if f.required and name != "id" and not f.formula and not (broken and f.type in ("picture", "file")):  # fmt: skip
                out.append(f"{name}: is needed and missing")
            continue
        value = values[name]
        if f.many or f.type == "list":
            if not isinstance(value, list):
                out.append(f"{name}: must be a list")
                continue
            if f.type == "list":
                continue
            out.extend(p for item in value for p in _value_problems(f, item, known))
        else:
            out.extend(_value_problems(f, value, known))
    for name, f in fields.items():
        # a running number, "max(number) + 1", counts from the rows before it: one row alone does not know them
        others = {k: v for k, v in values.items() if k != name}
        want = worked_out(f.formula, others) if f.formula and name in values else None
        got = values.get(name)
        if want is not None and (not isinstance(got, int | float) or abs(got - want) > 1e-9):
            out.append(f"{name}: is {got!r}, but {f.formula} gives {want:g}")
    return out


def _value_problems(f: DataField, v: Any, known: Mapping[str, set[str]]) -> list[str]:
    bad = [f"{f.name}: {v!r} is not a {f.type}"]
    kind = f.type
    if kind in ("whole_number", "money"):
        if isinstance(v, bool) or not isinstance(v, int):
            return bad
        low = _AT_LEAST.search(f.limits)
        floor = 0 if kind == "money" else int(low[1]) if low else None
        return [f"{f.name}: {v} is below {floor}"] if floor is not None and v < floor else []
    if kind == "decimal":
        return [] if isinstance(v, int | float) and not isinstance(v, bool) else bad
    if kind == "yes_no":
        return [] if isinstance(v, bool) else bad
    if not isinstance(v, str):
        return bad
    if kind == "choice":
        return [] if not f.choices or v in f.choices else [f"{f.name}: {v!r} is none of {', '.join(f.choices)}"]  # fmt: skip
    if kind == "date":
        return [] if _DATE.match(v) else bad
    if kind == "time":
        return [] if _TIME.match(v) else bad
    if kind == "moment":
        return [] if _MOMENT.match(v) else [f"{f.name}: {v!r} is not a moment with its time zone"]
    if kind == "email":
        return [] if "@" in v else bad
    if kind == "reference":
        ids = known.get(f.refers_to)
        if ids is None or v in ids:
            return []
        return [f"{f.name}: no {f.refers_to} has the id {v!r}"]
    length = _LENGTH.search(f.limits)
    if length and not int(length[1]) <= len(v) <= int(length[2]):
        return [f"{f.name}: has {len(v)} characters, allowed are {length[0]}"]
    return []


# ------------------------------------------------------------------------------------------------------- the sums
def _numbers(values: Mapping[str, Any]) -> dict[str, Given]:
    """The values of a row as the calculator takes them: ``lines`` of records becomes ``lines.quantity``, ``lines.price``."""
    out: dict[str, Given] = {}
    for key, v in values.items():
        if isinstance(v, list):
            rows = [x for x in v if isinstance(x, Mapping)]
            numbers = [str(x) for x in v if _is_number(x)]
            out[key] = numbers if numbers and not rows else [1 for _ in v]  # else it can be counted
            for sub in {k for x in rows for k in x}:
                column = [str(x.get(sub)) for x in rows if _is_number(x.get(sub))]
                if len(column) == len(rows):
                    out[f"{key}.{sub}"] = column
        elif _is_number(v):
            out[key] = str(v)
    return out


def _is_number(v: Any) -> bool:
    return isinstance(v, int | float) and not isinstance(v, bool)


def worked_out(formula: str, values: Mapping[str, Any]) -> float | None:
    """The formula over the values of a row, or None when it cannot be worked out (another word, a missing value)."""
    try:
        return float(calculate(formula, _numbers(values)))
    except (CannotCalculate, ValueError):
        return None
