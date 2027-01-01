"""ver.book.enrich: a richer first screen, and motion, a highlight or a picture where a main screen has none."""

from __future__ import annotations

from mde_verify_agent.book.calls.common import make
from mde_verify_agent.book.calls.enrich.mock import handle
from mde_verify_agent.book.calls.enrich.schema import EnrichIn, EnrichOut

CALL = make(
    "enrich",
    version=1,
    given=EnrichIn,
    answer=EnrichOut,
    untrusted=("wanted", "character", "sheets"),
    fallback=handle,
)
