"""spec.book.judge: judge ideas, looks, layouts or touches somebody else wrote."""

from __future__ import annotations

from mde_spec_agent.lanes.book.judge.mock import handle
from mde_spec_agent.lanes.book.judge.schema import JudgeIn, JudgeOut
from mde_spec_agent.lanes.book.maker import make

CALL = make(
    "judge",
    version=1,
    given=JudgeIn,
    answer=JudgeOut,
    route="standard",
    effort="medium",
    untrusted=("order",),
    fallback=handle,
)
