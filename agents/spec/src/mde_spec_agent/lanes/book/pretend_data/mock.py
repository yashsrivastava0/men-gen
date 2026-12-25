"""The answer without a model: two typical records from the fields' own examples and types, one broken one. Values are
plainly made up (``Example ...``), never somebody's."""

from __future__ import annotations

import json
from typing import Any, Literal

from mde_spec_agent.lanes.book.pretend_data.schema import (
    PretendDataIn,
    PretendDataOut,
    RecipeOut,
    RowOut,
)
from mde_spec_core.book.pretend import row_id
from mde_spec_core.book.works import DataField, Thing


def _value(thing: Thing, f: DataField, n: int) -> Any:
    kind = f.type
    if kind == "id":
        return row_id(thing.name, n)
    if f.example and kind in ("text", "choice", "date", "time", "moment", "phone_number", "email"):
        return f.example
    if kind in ("whole_number", "money"):
        return int(f.example) if f.example.isdigit() else 100 if kind == "money" else 1
    if kind == "decimal":
        return 1.5
    if kind == "yes_no":
        return n == 1
    if kind == "choice":
        return f.choices[0] if f.choices else "example"
    if kind == "date":
        return f"2027-01-0{n}"
    if kind == "time":
        return "09:00"
    if kind == "moment":
        return f"2027-01-0{n}T09:00:00+00:00"
    if kind == "phone_number":
        return "+1 202 555 01" + f"{n:02d}"
    if kind == "email":
        return f"person{n}@example.com"
    if kind == "link":
        return "https://example.com"
    if kind in ("picture", "file", "place"):
        return f"example-{f.name}-{n}"
    if kind == "reference":
        return row_id(f.refers_to, 1)
    if kind == "list":
        return []
    text = f"Example {f.name.replace('_', ' ')} {n}"
    return text[:40]


def _values(thing: Thing, n: int, *, broken: bool = False) -> dict[str, Any]:
    out: dict[str, Any] = {"id": row_id(thing.name, n)}
    for f in thing.fields:
        if f.name == "id" or f.formula or (broken and f.type in ("picture", "file")):
            continue
        value = _value(thing, f, n)
        if f.many and f.type != "list":  # an example of a list names several: "tuesday, saturday"
            parts = [x.strip() for x in value.split(",")] if isinstance(value, str) else []
            value = parts if f.choices and set(parts) <= set(f.choices) else [value]
        out[f.name] = value
    if thing.states and not any(f.name == "state" for f in thing.fields):
        out["state"] = next((s.name for s in thing.states if s.start), thing.states[0].name)
    return out


def handle(given: PretendDataIn) -> PretendDataOut:
    out = PretendDataOut()
    for text in given.shapes:
        thing = Thing.model_validate_json(text)
        sets: tuple[tuple[Literal["typical", "broken"], int, bool], ...] = (
            ("typical", 1, False),
            ("typical", 2, False),
            ("broken", 3, True),
        )
        for name, n, broken in sets:
            out.rows.append(
                RowOut(
                    thing=thing.name,
                    set=name,
                    values=json.dumps(_values(thing, n, broken=broken), ensure_ascii=False),
                )  # type: ignore[arg-type]  # fmt: skip
            )
        out.recipes.append(
            RecipeOut(
                thing=thing.name,
                more="Copy a typical record and give it the next id.",
                empty=f"No {thing.name} yet.",
            )  # fmt: skip
        )
    return out
