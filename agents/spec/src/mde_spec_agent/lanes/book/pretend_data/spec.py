"""spec.book.pretend_data: records that fit the fields."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.pretend_data.mock import handle
from mde_spec_agent.lanes.book.pretend_data.schema import PretendDataIn, PretendDataOut

CALL = make(
    "pretend_data",
    version=1,
    given=PretendDataIn,
    answer=PretendDataOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
