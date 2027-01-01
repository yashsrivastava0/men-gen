"""Without a model nothing is found: a book goes through unchanged."""

from __future__ import annotations

from mde_verify_agent.book.calls.thin.schema import ThinIn, ThinOut


def handle(inp: ThinIn) -> ThinOut:
    return ThinOut()
