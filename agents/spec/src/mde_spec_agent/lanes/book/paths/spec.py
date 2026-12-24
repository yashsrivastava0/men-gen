"""spec.book.paths: path sheets with every branch."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.paths.mock import handle
from mde_spec_agent.lanes.book.paths.schema import PathsIn, PathsOut

CALL = make(
    "paths",
    version=1,
    given=PathsIn,
    answer=PathsOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
