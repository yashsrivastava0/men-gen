"""The real outside world of a book run: web search, app store search, pages, reviews and pictures."""

from __future__ import annotations

from collections.abc import Awaitable, Callable

import httpx

from mde_research_agent.book.context import BookPorts
from mde_research_agent.config import ResearchSettings
from mde_research_agent.spend.credits import CreditLedger

Closer = Callable[[], Awaitable[None]]


def real_ports(
    settings: ResearchSettings,
    *,
    client: httpx.AsyncClient | None = None,
    credits: CreditLedger | None = None,
) -> tuple[BookPorts, list[Closer]]:
    """The ports for the services that can be used now, and what must be closed after the run.

    A missing key is no reason to stop: a service that also answers without one is used without."""
    raise NotImplementedError
