"""spec.book.ways: routes, main places, back, shared state, what is handed over: the whole app."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.ways.mock import handle
from mde_spec_agent.lanes.book.ways.schema import WaysIn, WaysOut

CALL = make(
    "ways",
    version=1,
    given=WaysIn,
    answer=WaysOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
