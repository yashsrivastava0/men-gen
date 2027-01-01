"""ver.book.clash: contradictions between screens, rules, data, server calls and the person's word."""

from __future__ import annotations

from mde_verify_agent.book.calls.clash.mock import handle
from mde_verify_agent.book.calls.clash.schema import ClashIn, ClashOut
from mde_verify_agent.book.calls.common import make

CALL = make(
    "clash",
    version=1,
    given=ClashIn,
    answer=ClashOut,
    untrusted=("screens", "standing", "lines"),
    fallback=handle,
)
