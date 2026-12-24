"""spec.book.builder_check: the critic: what must I still make up, what ties my hands."""

from __future__ import annotations

from mde_spec_agent.lanes.book.builder_check.mock import handle
from mde_spec_agent.lanes.book.builder_check.schema import BuilderCheckIn, BuilderCheckOut
from mde_spec_agent.lanes.book.maker import make

CALL = make(
    "builder_check",
    version=1,
    given=BuilderCheckIn,
    answer=BuilderCheckOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
