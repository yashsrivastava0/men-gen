"""Without a model nothing is found: a book goes through unchanged."""

from __future__ import annotations

from mde_verify_agent.book.calls.clash.schema import ClashIn, ClashOut


def handle(inp: ClashIn) -> ClashOut:
    return ClashOut()
