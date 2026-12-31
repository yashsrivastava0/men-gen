"""ver.book.thin: every screen read as the one who has to build it from the sheet alone."""

from __future__ import annotations

from mde_verify_agent.book.calls.common import make
from mde_verify_agent.book.calls.thin.mock import handle
from mde_verify_agent.book.calls.thin.schema import ThinIn, ThinOut

CALL = make(
    "thin",
    version=1,
    given=ThinIn,
    answer=ThinOut,
    untrusted=("standing", "sheets"),
    fallback=handle,
)
