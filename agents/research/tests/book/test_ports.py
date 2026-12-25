"""``real_ports``: what is connected for which keys. The one test that touches the network is marked ``live``."""

from __future__ import annotations

from pathlib import Path

import httpx
import pytest

from mde_research_agent.adapters.fetch.combined import CombinedFetch
from mde_research_agent.book.ports import real_ports
from mde_research_agent.config import ResearchSettings, load_research_settings
from mde_research_agent.ports.search import SearchRequest
from mde_research_agent.spend.credits import CreditLedger


def settings(**keys: str) -> ResearchSettings:
    return ResearchSettings(_env_file=None, **keys)  # type: ignore[call-arg, arg-type]


def offline() -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(500)))


@pytest.mark.parametrize(
    ("keys", "search", "reserve"),
    [
        ({}, "keenable", None),
        ({"serper_api_key": "made-up"}, "keenable", "serper"),
        ({"serper_api_key": "a", "tavily_api_key": "b"}, "keenable", "tavily"),
        ({"keenable_api_key": "made-up"}, "keenable", None),
    ],
)
async def test_which_services_are_connected(
    tmp_path: Path, keys: dict[str, str], search: str, reserve: str | None
) -> None:
    ledger = CreditLedger(tmp_path / "credits.json")
    ports, closers = real_ports(settings(**keys), client=offline(), credits=ledger)
    assert ports.search is not None and ports.search.name == search
    assert (ports.reserve.name if ports.reserve else None) == reserve
    assert ports.store is not None and isinstance(ports.fetch, CombinedFetch)
    for close in closers:
        await close()


async def test_a_refused_key_is_named_and_never_shown(tmp_path: Path) -> None:
    key = "made-up-key-that-is-refused"

    def answer(r: httpx.Request) -> httpx.Response:
        if any(key in v for v in r.headers.values()):
            return httpx.Response(401, json={"error": "invalid_api_key"})
        return httpx.Response(200, json={"results": []})

    client = httpx.AsyncClient(transport=httpx.MockTransport(answer))
    ports, closers = real_ports(
        settings(keenable_api_key=key),
        client=client,
        credits=CreditLedger(tmp_path / "credits.json"),
    )
    assert ports.search is not None and list(ports.trouble()) == []
    await ports.search.search(SearchRequest(query="lend a drill", max_results=3))
    (said,) = ports.trouble()
    assert "refused" in said and key not in said
    for close in closers:
        await close()


@pytest.mark.live
async def test_the_real_services_answer(tmp_path: Path) -> None:
    """A few real calls (search, store, reviews, a picture, a page). Uses the key of the environment when there is one."""
    ledger = CreditLedger(tmp_path / "credits.json")
    ports, closers = real_ports(load_research_settings(), credits=ledger)
    assert ports.search is not None and ports.store is not None
    found = await ports.search.search(
        SearchRequest(query="library help renew a loan online", max_results=3)
    )
    page = await ports.fetch.fetch(found.hits[0].url)
    apps = await ports.store.search(SearchRequest(query="calendar", max_results=2))
    facts = apps.hits[0].store
    assert facts is not None
    reviews = await ports.fetch.fetch(facts.review_urls[0])
    picture = await ports.fetch.fetch(facts.screenshots[0])
    print(found.credits, len(page.text), len(page.images), reviews.text[:80], picture.content_type)
    assert found.hits and page.text and reviews.text.startswith("1. ") and picture.picture
    for close in closers:
        await close()
