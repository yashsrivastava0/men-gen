"""Without a model nothing is offered: a book goes through unchanged."""

from __future__ import annotations

from mde_verify_agent.book.calls.enrich.schema import EnrichIn, EnrichOut


def handle(inp: EnrichIn) -> EnrichOut:
    return EnrichOut()
