"""spec.book.family_check: differences inside one family of screens that have no reason."""

from __future__ import annotations

from mde_spec_agent.lanes.book.family_check.mock import handle
from mde_spec_agent.lanes.book.family_check.schema import FamilyCheckIn, FamilyCheckOut
from mde_spec_agent.lanes.book.maker import make


def rows_exist(given: FamilyCheckIn, out: FamilyCheckOut) -> list[str]:
    known = {tuple(x.split(" | ")[:2]) for x in given.side_by_side.splitlines() if " | " in x}
    return [
        f"there is no text {r.number} | {r.field}"
        for r in out.changes
        if (r.number.strip(), r.field.strip()) not in known
    ]


CALL = make(
    "family_check",
    version=1,
    given=FamilyCheckIn,
    answer=FamilyCheckOut,
    route="standard",
    effort="medium",
    untrusted=("side_by_side", "family"),
    fallback=handle,
    validators=(rows_exist,),
    max_output_tokens=8000,
)
