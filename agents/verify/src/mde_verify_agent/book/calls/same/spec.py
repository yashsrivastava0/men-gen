"""ver.book.same: the same thing the same way on every screen."""

from __future__ import annotations

from mde_verify_agent.book.calls.common import make
from mde_verify_agent.book.calls.same.mock import handle
from mde_verify_agent.book.calls.same.schema import SameIn, SameOut

CALL = make(
    "same",
    version=1,
    given=SameIn,
    answer=SameOut,
    untrusted=("screens", "standing", "lines"),
    fallback=handle,
)
