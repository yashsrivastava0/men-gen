"""spec.book.look_ideas: three ideas for a look from one starting point."""

from __future__ import annotations

from mde_spec_agent.lanes.book.look_ideas.mock import handle
from mde_spec_agent.lanes.book.look_ideas.schema import LookIdeasIn, LookIdeasOut
from mde_spec_agent.lanes.book.maker import make

CALL = make(
    "look_ideas",
    version=1,
    given=LookIdeasIn,
    answer=LookIdeasOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
