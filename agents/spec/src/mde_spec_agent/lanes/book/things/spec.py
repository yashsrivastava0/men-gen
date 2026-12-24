"""spec.book.things: typed fields, states and moves, formulas of up to five things."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.things.mock import handle
from mde_spec_agent.lanes.book.things.schema import ThingsIn, ThingsOut

CALL = make(
    "things",
    version=1,
    given=ThingsIn,
    answer=ThingsOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
