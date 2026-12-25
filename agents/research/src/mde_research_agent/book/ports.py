"""The real outside world of a book run: web search, app store search, pages, reviews and pictures."""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Sequence
from http.cookiejar import DefaultCookiePolicy

import httpx

from mde_research_agent.adapters.fetch.combined import CombinedFetch
from mde_research_agent.adapters.fetch.keenable import KeenableReader
from mde_research_agent.adapters.fetch.pictures import PageFetcher
from mde_research_agent.adapters.fetch.reviews import ReviewReader
from mde_research_agent.adapters.keenable import (
    NEUTRAL_USER_AGENT,
    KeenableClient,
    key_is_used_up,
    key_was_rejected,
)
from mde_research_agent.adapters.search.metered import MeteredSearch
from mde_research_agent.adapters.search.store import StoreSearch
from mde_research_agent.adapters.services import Service, build_search, services
from mde_research_agent.book.context import BookPorts
from mde_research_agent.config import ResearchSettings, key_of
from mde_research_agent.ports.search import SearchPort
from mde_research_agent.spend.credits import CreditLedger, current_run_id

Closer = Callable[[], Awaitable[None]]
_NO_COOKIES = DefaultCookiePolicy(allowed_domains=[])


def real_ports(
    settings: ResearchSettings,
    *,
    client: httpx.AsyncClient | None = None,
    credits: CreditLedger | None = None,
) -> tuple[BookPorts, list[Closer]]:
    """The ports for the services that can be used now, and what must be closed after the run.

    A missing key is no reason to stop: a service that also answers without one is used without."""
    closers: list[Closer] = []
    given = client
    if client is None:
        # The environment's proxy settings apply (trust_env), and no cookie is kept from one call to the next.
        client = httpx.AsyncClient(timeout=30.0)
        client.cookies.jar.set_policy(_NO_COOKIES)
        closers.append(client.aclose)
    if credits is None:
        from mde_research_agent.compose import credit_ledger

        credits = credit_ledger(settings)

    usable = sorted(
        (s for s in services() if "search" in s.can and (s.keyless or key_of(settings, s.name))),
        key=lambda s: s.book_order,
    )
    found: list[SearchPort] = []
    for entry in usable[:2]:
        search = build_search(entry.name, key_of(settings, entry.name), client=client)
        if search is not None:
            found.append(MeteredSearch(search, credits, entry.name))

    reader = None
    for entry in usable:
        if "read_pages" in entry.can:
            reader = _reader(entry, settings, client, credits)
            break
    # Its own client unless one was given (tests): the direct reader keeps no cookies and never sends our product name.
    pages = PageFetcher(client=given, user_agent=NEUTRAL_USER_AGENT)
    closers.append(pages.aclose)
    ports = BookPorts(
        search=found[0] if found else None,
        reserve=found[1] if len(found) > 1 else None,
        store=StoreSearch(client=client),
        fetch=CombinedFetch(pages=pages, reader=reader, reviews=ReviewReader(client=client)),
        trouble=lambda: key_trouble(settings, usable),
    )
    return ports, closers


def key_trouble(settings: ResearchSettings, used: Sequence[Service]) -> list[str]:
    """What is wrong with the keys of these services by now. Never the key itself."""
    out = []
    for entry in used:
        key = key_of(settings, entry.name)
        if key and key_was_rejected(key):
            out.append(
                f"The key of {entry.label} was refused; its free address without a key was used."
            )
        if key and key_is_used_up(key):
            out.append(f"The credits of {entry.label} are used up.")
    return out


def _reader(
    entry: Service, settings: ResearchSettings, client: httpx.AsyncClient, credits: CreditLedger
) -> KeenableReader:
    keenable = KeenableClient(key_of(settings, entry.name), client=client)

    def book(n: int) -> None:
        credits.add_credits(entry.name, n, current_run_id(), fingerprint=keenable.fingerprint)

    return KeenableReader(keenable, on_billed=book)
