"""spec.book.operations: server calls with their errors for one area; later the name requests of a wave."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.operations.mock import handle
from mde_spec_agent.lanes.book.operations.schema import OperationsIn, OperationsOut

CALL = make(
    "operations",
    version=1,
    given=OperationsIn,
    answer=OperationsOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
