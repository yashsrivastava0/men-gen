"""spec.book.look: one complete look."""

from __future__ import annotations

from mde_spec_agent.lanes.book.look.mock import handle
from mde_spec_agent.lanes.book.look.schema import LookIn, LookOut
from mde_spec_agent.lanes.book.maker import make

CALL = make(
    "look",
    version=1,
    given=LookIn,
    answer=LookOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
