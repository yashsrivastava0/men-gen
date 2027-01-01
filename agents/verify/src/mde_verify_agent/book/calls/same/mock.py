"""Without a model nothing is found: a book goes through unchanged."""

from __future__ import annotations

from mde_verify_agent.book.calls.same.schema import SameIn, SameOut


def handle(inp: SameIn) -> SameOut:
    return SameOut()
