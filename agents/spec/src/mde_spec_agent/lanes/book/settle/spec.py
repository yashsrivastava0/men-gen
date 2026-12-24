"""spec.book.settle: settle guesses, finds, contradictions and open points: decisions."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.settle.mock import handle
from mde_spec_agent.lanes.book.settle.schema import SettleIn, SettleOut

CALL = make(
    "settle",
    version=1,
    given=SettleIn,
    answer=SettleOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
