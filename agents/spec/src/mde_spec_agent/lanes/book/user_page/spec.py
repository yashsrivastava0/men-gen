"""spec.book.user_page: the page of the second yes and the offers."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.user_page.mock import handle
from mde_spec_agent.lanes.book.user_page.schema import UserPageIn, UserPageOut

CALL = make(
    "user_page",
    version=1,
    given=UserPageIn,
    answer=UserPageOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
