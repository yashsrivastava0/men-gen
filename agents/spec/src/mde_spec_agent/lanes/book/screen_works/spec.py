"""spec.book.screen_works: the fixed half of one main screen or up to three ordinary ones."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.screen_works.mock import handle
from mde_spec_agent.lanes.book.screen_works.schema import ScreenWorksIn, ScreenWorksOut

CALL = make(
    "screen_works",
    version=1,
    given=ScreenWorksIn,
    answer=ScreenWorksOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
