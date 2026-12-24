"""spec.book.screen_layouts: the free half of the same screens, from the finished fixed half."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.screen_layouts.mock import handle
from mde_spec_agent.lanes.book.screen_layouts.schema import ScreenLayoutsIn, ScreenLayoutsOut

CALL = make(
    "screen_layouts",
    version=1,
    given=ScreenLayoutsIn,
    answer=ScreenLayoutsOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
