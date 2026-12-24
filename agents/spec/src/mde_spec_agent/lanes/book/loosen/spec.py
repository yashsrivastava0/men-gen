"""spec.book.loosen: split fact and form of each line, choose the kind of each screen."""

from __future__ import annotations

from mde_spec_agent.lanes.book.loosen.mock import handle
from mde_spec_agent.lanes.book.loosen.schema import LoosenIn, LoosenOut
from mde_spec_agent.lanes.book.maker import make

CALL = make(
    "loosen",
    version=1,
    given=LoosenIn,
    answer=LoosenOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
