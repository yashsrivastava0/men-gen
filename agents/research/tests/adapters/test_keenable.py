"""The Keenable client, search and reader against made-up answers in the shape of the real ones. No network."""

from __future__ import annotations

import asyncio
import json
from datetime import date
from typing import Any

import httpx
import pytest

from mde_research_agent.adapters.fetch.keenable import KeenableReader
from mde_research_agent.adapters.keenable import (
    Brake,
    KeenableClient,
    KeyState,
    key_is_used_up,
    key_was_rejected,
)
from mde_research_agent.adapters.search.keenable import KeenableSearch
from mde_research_agent.ports.search import SearchError, SearchRequest

KEY = "made-up-key-123"


class Server:
    """Answers every call from ``reply``; keeps what was asked."""

    def __init__(self, reply: Any) -> None:
        self.reply = reply
        self.seen: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.seen.append(request)
        return self.reply(request)

    def bodies(self) -> list[dict[str, Any]]:
        return [json.loads(r.content) for r in self.seen]


class Sleeps:
    def __init__(self) -> None:
        self.asked: list[float] = []

    async def __call__(self, seconds: float) -> None:
        self.asked.append(seconds)


def make(reply: Any, key: str | None = KEY, **more: Any) -> tuple[KeenableClient, Server, Sleeps]:
    server, sleeps = Server(reply), Sleeps()
    client = KeenableClient(
        key,
        client=httpx.AsyncClient(transport=httpx.MockTransport(server)),
        brake=Brake(gap_s=0, sleeper=sleeps),
        state=more.get("state", KeyState()),
        sleeper=sleeps,
    )
    return client, server, sleeps


def found(*urls: str, **usage: Any) -> httpx.Response:
    return httpx.Response(
        200,
        json={
            "results": [
                {"url": u, "title": "T", "snippet": "s", "published_at": "2026-10-30T00:00:00Z"}
                for u in urls
            ],
            "usage": {"credits": 1, "paid": False, **usage},
        },
    )


def read(request: httpx.Request) -> httpx.Response:
    urls = json.loads(request.content)["urls"]
    rows = [
        {
            "status": "ok",
            "url": u,
            "title": "A page",
            "content": f"# {u}\n" + "word " * 100,
            "published_at": "2026-05-01T10:00:00Z",
            "images": [{"url": "https://img.example/a.png", "alt": None}, {"url": "/b.png"}],
            "links": [{"url": "https://help.example/next", "text": "Next"}],
            "usage": {"credits": 1},
        }
        for u in urls
    ]
    return httpx.Response(200, json={"status": "ok", "results": rows})


async def test_search_sends_what_the_service_understands_and_says_what_it_could_not() -> None:
    client, server, _ = make(lambda r: found("https://a.example/x"))
    search = KeenableSearch(client, today=lambda: date(2026, 12, 24))
    result = await search.search(
        SearchRequest(
            query="renew a loan",
            country="pt",
            language="pt",
            domain_mode="restrict",
            domains=("help.example",),
            exclude_domains=("https://www.ads.example/x",),
            objective="how a borrower renews",
            recency_months=12,
            max_results=99,
        )
    )
    body = server.bodies()[0]
    assert body == {
        "query": "renew a loan",
        "max_results": 50,
        "snippet_max_length": 1000,
        "site": "help.example",
        "exclude_domains": ["ads.example"],
        "objective": "how a borrower renews",
        "published_after": "2025-12-24",
    }
    request = server.seen[0]
    assert str(request.url) == "https://api.keenable.ai/v1/search"
    assert request.headers["X-API-Key"] == KEY
    assert "Mobigen" not in request.headers["User-Agent"]
    assert result.locale_weak and "locale" in result.applied
    assert result.hits[0].published == date(2026, 10, 30)
    assert result.credits == 1 and result.cost_micros == 0  # free allowance: no money


async def test_several_sites_go_into_the_query_and_a_paid_call_costs_money() -> None:
    client, server, _ = make(lambda r: found(paid=True))
    result = await KeenableSearch(client).search(
        SearchRequest(query="q", domain_mode="restrict", domains=("a.example", "b.example"))
    )
    assert server.bodies()[0]["query"] == "(site:a.example OR site:b.example) q"
    assert result.cost_micros == 4000 and not result.locale_weak


async def test_without_a_key_the_public_address_is_used_with_a_neutral_name() -> None:
    client, server, _ = make(lambda r: found(), key=None)
    result = await KeenableSearch(client).search(SearchRequest(query="q"))
    request = server.seen[0]
    assert str(request.url).endswith("/v1/search/public")
    assert "x-api-key" not in request.headers
    title = request.headers["X-Keenable-Title"].lower()
    assert title and "mobigen" not in title and "research" not in title
    assert result.credits == 0 and client.max_urls == 10


async def test_a_rejected_key_is_never_sent_again() -> None:
    state = KeyState()

    def reply(request: httpx.Request) -> httpx.Response:
        if "x-api-key" in request.headers:
            return httpx.Response(401, json={"code": "invalid_api_key"})
        return found()

    client, server, _ = make(reply, state=state)
    await KeenableSearch(client).search(SearchRequest(query="one"))
    other, second, _ = make(reply, state=state)  # another adapter of the same process
    await KeenableSearch(other).search(SearchRequest(query="two"))
    assert [("x-api-key" in r.headers) for r in server.seen] == [True, False]
    assert [("x-api-key" in r.headers) for r in second.seen] == [False]
    assert client.key_rejected and key_was_rejected(KEY, state)


async def test_429_waits_as_asked_a_few_times_then_gives_up() -> None:
    client, server, sleeps = make(lambda r: httpx.Response(429, headers={"retry-after": "2"}))
    with pytest.raises(SearchError) as err:
        await KeenableSearch(client).search(SearchRequest(query="q"))
    assert err.value.kind == "rate_limited" and err.value.retry_after == 2
    assert len(server.seen) == 7
    assert [round(x) for x in sleeps.asked[:4]] == [2, 2, 4, 8], "as asked, then longer"


async def test_when_one_is_too_fast_everyone_waits() -> None:
    sleeps = Sleeps()
    brake = Brake(gap_s=0, sleeper=sleeps)
    brake.hold(5)
    await brake.wait()
    await brake.wait()
    assert [round(x) for x in sleeps.asked] == [5, 5]


async def test_a_very_long_retry_after_is_not_waited_for() -> None:
    client, server, sleeps = make(lambda r: httpx.Response(429, headers={"retry-after": "3600"}))
    with pytest.raises(SearchError):
        await KeenableSearch(client).search(SearchRequest(query="q"))
    assert len(server.seen) == 1 and sleeps.asked == []


async def test_402_is_not_tried_again_by_anyone() -> None:
    state = KeyState()
    client, server, _ = make(
        lambda r: httpx.Response(402, json={"code": "insufficient_credits"}), state=state
    )
    for query in ("one", "two"):
        with pytest.raises(SearchError) as err:
            await KeenableSearch(client).search(SearchRequest(query=query))
        assert err.value.kind == "quota"
    assert len(server.seen) == 1 and key_is_used_up(KEY, state)


async def test_server_errors_and_timeouts_are_tried_again_with_growing_waits() -> None:
    answers = iter([httpx.Response(503), httpx.Response(500)])
    client, server, sleeps = make(lambda r: next(answers, None) or found("https://a.example/"))
    assert (await KeenableSearch(client).search(SearchRequest(query="q"))).hits
    assert len(server.seen) == 3 and sleeps.asked == [1.0, 2.0]

    def slow(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    client, server, _ = make(slow)
    with pytest.raises(SearchError) as err:
        await KeenableSearch(client).search(SearchRequest(query="q"))
    assert err.value.kind == "timeout" and len(server.seen) == 3


async def test_the_brake_keeps_a_gap_between_everyone() -> None:
    now = [100.0]
    slept: list[float] = []

    async def sleep(s: float) -> None:
        slept.append(round(s, 3))

    brake = Brake(gap_s=0.11, clock=lambda: now[0], sleeper=sleep)
    await asyncio.gather(*(brake.wait() for _ in range(4)))
    assert slept == [0.11, 0.22, 0.33]


async def test_page_requests_that_arrive_together_are_one_call() -> None:
    client, server, _ = make(read)
    booked: list[int] = []
    reader = KeenableReader(client, on_billed=booked.append)
    urls = [f"https://help.example/{n}" for n in range(23)]
    pages = await asyncio.gather(*(reader.fetch(u) for u in [*urls, urls[0]]))
    sizes = [len(b["urls"]) for b in server.bodies()]
    assert sizes == [20, 3]  # the repeated address is read once
    assert server.bodies()[0]["content"] == {"max_chars": 50000, "images": 25, "links": 25}
    assert all(p.ok for p in pages) and pages[0].url == urls[0] == pages[-1].url
    page = pages[0]
    assert page.text.startswith("# https://help.example/0")  # markdown, unchanged
    assert [i.url for i in page.images] == [
        "https://img.example/a.png",
        "https://help.example/b.png",
    ]
    assert page.links[0].text == "Next" and page.published == date(2026, 5, 1)
    assert page.text_source == "provider" and sum(booked) == 23


async def test_without_a_key_ten_pages_a_call_also_after_the_key_was_rejected() -> None:
    def reply(request: httpx.Request) -> httpx.Response:
        if "x-api-key" in request.headers:
            return httpx.Response(401)
        assert str(request.url).endswith("/v1/fetch/public")
        return read(request)

    client, server, _ = make(reply)
    reader = KeenableReader(client)
    pages = await asyncio.gather(*(reader.fetch(f"https://h.example/{n}") for n in range(20)))
    assert [len(b["urls"]) for b in server.bodies()] == [20, 10, 10]
    assert all(p.ok for p in pages)


async def test_a_page_that_cannot_be_read_and_a_failed_call_never_raise() -> None:
    def reply(request: httpx.Request) -> httpx.Response:
        row = {"status": "no_content", "error": {"status": 404, "code": "page_not_found"}}
        return httpx.Response(200, json={"status": "failed", "results": [row]})

    client, server, _ = make(reply)
    reader = KeenableReader(client)
    page = await reader.fetch("https://h.example/gone")
    assert (page.ok, page.reason, page.status) == (False, "not_found", 404)
    assert (await reader.fetch("http://127.0.0.1/secret")).reason == "private"
    assert len(server.seen) == 1 and reader.pages_failed == 1

    client, _, _ = make(lambda r: httpx.Response(429, headers={"retry-after": "900"}))
    page = await KeenableReader(client).fetch("https://h.example/x")
    assert page.reason == "blocked"
