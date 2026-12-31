"""spec.book.pretend_data: pretend data that fits the fields."""

from __future__ import annotations

import json
from typing import Any

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.pretend_data.mock import handle
from mde_spec_agent.lanes.book.pretend_data.schema import PretendDataIn, PretendDataOut
from mde_spec_core.book.pretend import row_problems
from mde_spec_core.book.works import Thing


def whole(given: PretendDataIn, out: PretendDataOut) -> list[str]:
    things = {t.name: t for t in (Thing.model_validate_json(x) for x in given.shapes)}
    errors: list[str] = []
    parsed: list[tuple[str, str, dict[str, Any]]] = []
    for n, row in enumerate(out.rows, 1):
        if row.thing not in things:
            errors.append(f"row {n}: {row.thing} is no thing you were given")
            continue
        try:
            values = json.loads(row.values)
        except ValueError:
            values = None
        if not isinstance(values, dict):
            errors.append(f"row {n} ({row.thing}): values must be one JSON object")
            continue
        parsed.append((row.thing, row.set, values))
    known: dict[str, set[str]] = {name: set() for name in things}
    for name, _, values in parsed:
        known[name].add(str(values.get("id", "")))
    seen: set[tuple[str, str]] = set()
    for name, group, values in parsed:
        number = str(values.get("id", ""))
        if not number:
            errors.append(f"{name}: a record has no id")
        elif (name, number) in seen:
            errors.append(f"{name}: two records are called {number}")
        seen.add((name, number))
        errors += [f"{number or name} ({group}): {p}" for p in row_problems(things[name], values, known, broken=group == "broken")]  # fmt: skip
    for name in things:
        if not any(t == name and s == "typical" for t, s, _ in parsed):
            errors.append(f"{name}: needs typical records")
        if not any(r.thing == name for r in out.recipes):
            errors.append(f"{name}: needs a recipe and what empty means")
    return errors[:20]


CALL = make(
    "pretend_data",
    version=1,
    given=PretendDataIn,
    answer=PretendDataOut,
    route="standard",
    effort="medium",
    untrusted=("things", "content", "app", "first_language", "refused", "questions"),
    fallback=handle,
    validators=(whole,),
)
