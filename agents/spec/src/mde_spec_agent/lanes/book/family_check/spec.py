"""spec.book.family_check: differences inside one family of screens."""

from __future__ import annotations

from mde_spec_agent.lanes.book.family_check.mock import handle
from mde_spec_agent.lanes.book.family_check.schema import FamilyCheckIn, FamilyCheckOut
from mde_spec_agent.lanes.book.maker import make

CALL = make(
    "family_check",
    version=1,
    given=FamilyCheckIn,
    answer=FamilyCheckOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
