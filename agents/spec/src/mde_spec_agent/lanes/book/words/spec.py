"""spec.book.words: all texts of one language."""

from __future__ import annotations

from mde_spec_agent.lanes.book.maker import make
from mde_spec_agent.lanes.book.words.mock import handle
from mde_spec_agent.lanes.book.words.schema import WordsIn, WordsOut

CALL = make(
    "words",
    version=1,
    given=WordsIn,
    answer=WordsOut,
    route="standard",
    effort="low",
    untrusted=("order",),
    fallback=handle,
)
