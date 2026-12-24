"""spec.book.patterns: patterns and the family of components for the whole app."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.patterns.mock import handle
from mde_spec_agent.lanes.book.patterns.schema import PatternsIn, PatternsOut

CALL = make(
    "patterns",
    version=1,
    given=PatternsIn,
    answer=PatternsOut,
    route="deep",
    effort="high",
    untrusted=("order",),
    fallback=handle,
)
