"""Keenable search and page reading over ``httpx.MockTransport``: every failure the service documents, the key, the
brake and the gathering of pages into one request. No network."""

from __future__ import annotations

import asyncio
import json
from collections.abc import Callable
from datetime import date
from typing import Any

import httpx
import pytest

from mde_research_agent.adapters.fetch.keenable import KeenableReader, clean_link, near_text
from mde_research_agent.adapters.search.keenable import (
    NOTE_BAD_KEY,
    NOTE_NO_KEY,
    Brake,
    KeenableClient,
    KeenableSearch,
)
from mde_research_agent.config import ResearchSettings, keys_present, load_research_settings
from mde_research_agent.ports.search import SearchError, SearchRequest

KEY = "kn-test-key-000111222333"
TODAY = date(2026, 12, 1)
LONG = "The page explains how a thing is booked and cancelled. " * 4


class Server:
    def __init__(self, answer: Callable[[httpx.Request, int], httpx.Response]) -> None:
        self.answer = answer
        self.requests: list[httpx.Request] = []
        self.waits: list[float] = []
        self.notes: list[str] = []
        self.http = httpx.AsyncClient(transport=httpx.MockTransport(self._handle))

    def _handle(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        return self.answer(request, len(self.requests))

    async def sleep(self, seconds: float) -> None:
        self.waits.append(seconds)

    def client(self, key: str | None = KEY) -> KeenableClient:
        return KeenableClient(
            key, client=self.http, sleeper=self.sleep, on_note=self.notes.append, title="t"
        )

    def body(self, i: int = 0) -> dict[str, Any]:
        return json.loads(self.requests[i].content)


def hits(n: int = 2, **usage: Any) -> httpx.Response:
    data: dict[str, Any] = {
        "results": [
            {
                "title": f"t{i}",
                "url": f"https://a.example/{i}",
                "snippet": "s",
                "published_at": "2026-10-30T00:00:00Z",
            }
            for i in range(n)
        ]
    }
    if usage:
        data["usage"] = usage
    return httpx.Response(200, json=data)


def search(server: Server, key: str | None = KEY) -> KeenableSearch:
    return KeenableSearch(server.client(key), today=lambda: TODAY)


async def test_a_good_search_maps_the_request_and_counts_the_credits() -> None:
    server = Server(lambda _r, _n: hits(2, credits=1, paid=False))
    result = await search(server).search(
        SearchRequest(
            query="a  query",
            country="pt",
            language="pt",
            domain_mode="restrict",
            domains=("https://www.a.example/x",),
            exclude_domains=("b.example",),
            recency_months=2,
            snippet_chars=50,
            objective="the question",
            max_results=200,
        )
    )
    request = server.requests[0]
    assert str(request.url) == "https://api.keenable.ai/v1/search"
    assert request.headers["X-API-Key"] == KEY
    assert server.body() == {
        "query": "a query",
        "max_results": 50,
        "site": "a.example",
        "exclude_domains": ["b.example"],
        "published_after": "2026-10-01",
        "snippet_max_length": 180,
        "objective": "the question",
    }
    assert [h.rank for h in result.hits] == [1, 2] and result.hits[0].published == date(
        2026, 10, 30
    )
    assert (result.credits, result.cost_micros) == (1, 0)  # free allowance: counted, not paid
    assert result.locale_weak and "locale" in result.applied


async def test_a_paid_search_costs_4000_micros_and_several_sites_go_into_the_query() -> None:
    server = Server(lambda _r, _n: hits(1, credits=1, paid=True))
    result = await search(server).search(
        SearchRequest(query="q", domain_mode="restrict", domains=("a.example", "b.example"))
    )
    assert result.cost_micros == 4000
    assert server.body()["query"] == "q site:a.example OR site:b.example"
    assert "operators" in result.applied["domains_as"] and "site" not in server.body()


async def test_a_wrong_key_switches_to_the_keyless_address_once_and_for_good() -> None:
    def answer(request: httpx.Request, _n: int) -> httpx.Response:
        if "X-API-Key" in request.headers:
            return httpx.Response(401, json={"code": "invalid_api_key", "message": KEY})
        return hits(1)

    server = Server(answer)
    port = search(server)
    results = await asyncio.gather(*(port.search(SearchRequest(query=f"q{i}")) for i in range(5)))
    assert all(r.credits == 0 and r.cost_micros == 0 for r in results)
    keyed = [r for r in server.requests if "X-API-Key" in r.headers]
    assert len(keyed) == 1  # the wrong key was sent once, also with calls side by side
    last = server.requests[-1]
    assert str(last.url).endswith("/v1/search/public") and last.headers["X-Keenable-Title"] == "t"
    assert server.notes == [NOTE_BAD_KEY] and port.client.key_refused


async def test_no_key_uses_the_keyless_address_and_says_so() -> None:
    server = Server(lambda _r, _n: hits(1))
    await search(server, None).search(SearchRequest(query="q"))
    assert str(server.requests[0].url).endswith("/public") and server.notes == [NOTE_NO_KEY]
    assert "X-API-Key" not in server.requests[0].headers


@pytest.mark.parametrize(
    ("status", "code", "kind"),
    [(402, "insufficient_credits", "quota"), (403, "forbidden", "auth")],
)
async def test_used_up_or_refused_is_not_tried_again(status: int, code: str, kind: str) -> None:
    server = Server(lambda _r, _n: httpx.Response(status, json={"code": code}))
    port = search(server)
    for _ in range(3):
        with pytest.raises(SearchError) as caught:
            await port.search(SearchRequest(query="q"))
        assert caught.value.kind == kind
    assert len(server.requests) == 1


@pytest.mark.parametrize(
    ("response", "kind"),
    [
        (httpx.Response(422, json={"code": "x"}), "bad_request"),
        (httpx.Response(503, text=f"boom {KEY}"), "http_error"),
        (httpx.Response(200, text="not json"), "bad_response"),
        (httpx.Response(200, json={"nothing": 1}), "bad_response"),
    ],
)
async def test_failures_become_search_errors_without_the_services_words(
    response: httpx.Response, kind: str
) -> None:
    server = Server(lambda _r, _n: response)
    with pytest.raises(SearchError) as caught:
        await search(server).search(SearchRequest(query="q"))
    assert (
        caught.value.kind == kind
        and KEY not in str(caught.value)
        and "boom" not in str(caught.value)
    )


async def test_429_waits_retry_after_capped_and_gives_up_after_three_tries() -> None:
    server = Server(lambda _r, _n: httpx.Response(429, headers={"Retry-After": "900"}, json={}))
    with pytest.raises(SearchError) as caught:
        await search(server).search(SearchRequest(query="q"))
    assert caught.value.kind == "rate_limited"
    assert len(server.requests) == 3 and server.waits == [30.0, 30.0]


async def test_429_then_an_answer() -> None:
    server = Server(
        lambda _r, n: (
            httpx.Response(429, headers={"Retry-After": "2"}, json={}) if n == 1 else hits()
        )
    )
    assert len((await search(server).search(SearchRequest(query="q"))).hits) == 2
    assert server.waits == [2.0]


async def test_a_network_failure_is_a_network_error() -> None:
    def answer(request: httpx.Request, _n: int) -> httpx.Response:
        raise httpx.ConnectError("no route", request=request)

    with pytest.raises(SearchError) as caught:
        await search(Server(answer)).search(SearchRequest(query="q"))
    assert caught.value.kind == "network"


async def test_the_brake_lets_ten_calls_a_second_start() -> None:
    now = [0.0]
    waited: list[float] = []

    async def sleep(seconds: float) -> None:
        waited.append(seconds)
        now[0] += seconds

    brake = Brake(10, 1.0, clock=lambda: now[0], sleeper=sleep)
    for _ in range(10):
        await brake.wait()
    assert waited == []
    await brake.wait()
    assert waited == [1.0]


# --------------------------------------------------------------------------------------------------- page reading
def page(url: str, **extra: Any) -> dict[str, Any]:
    return {
        "url": url,
        "status": "ok",
        "title": "A title",
        "content": LONG,
        "usage": {"credits": 1, "paid": False},
        **extra,
    }


def reads(request: httpx.Request, _n: int) -> httpx.Response:
    urls = json.loads(request.content)["urls"]
    return httpx.Response(200, json={"results": [page(u) for u in urls]})


async def test_fetches_side_by_side_go_out_as_one_request_of_at_most_twenty() -> None:
    server = Server(reads)
    credits: list[int] = []
    reader = KeenableReader(server.client(), on_credits=credits.append)
    urls = [f"https://a.example/{i}" for i in range(25)]
    pages = await asyncio.gather(*(reader.fetch(u) for u in [*urls, urls[-1]]))
    assert [len(server.body(i)["urls"]) for i in range(len(server.requests))] == [20, 5]
    assert server.body()["content"] == {"max_chars": 50_000, "images": 25, "links": 150}
    assert all(p.ok for p in pages) and pages[-2] == pages[-1] and sum(credits) == 25


async def test_keyless_reading_sends_ten_pages_a_call_also_after_a_refused_key() -> None:
    def answer(request: httpx.Request, n: int) -> httpx.Response:
        if "X-API-Key" in request.headers:
            return httpx.Response(401, json={"code": "invalid_api_key"})
        return reads(request, n)

    server = Server(answer)
    reader = KeenableReader(server.client())
    pages = await asyncio.gather(*(reader.fetch(f"https://a.example/{i}") for i in range(20)))
    assert all(p.ok for p in pages)
    assert [len(server.body(i)["urls"]) for i in range(len(server.requests))] == [20, 10, 10]


async def test_a_page_comes_with_text_pictures_links_and_date() -> None:
    content = (
        "Tap the main button to book. ![Booking screen](https://img.example/1.png) Then confirm the time you "
        "want and wait for the message that says it is yours."
    )
    entry = page(
        "https://a.example/p",
        content=content,
        published_at="2026-11-01T00:00:00Z",
        images=[{"url": "https://img.example/1.png", "alt": "Booking screen"}, {"url": "x"}],
        links=[
            {"url": "/help/two?utm_source=a&id=3&fbclid=z#:~:text=a", "text": " Two "},
            {"url": "/help/two?id=3", "text": "Two again"},
            {"url": "mailto:a@b.example", "text": "mail"},
        ],
    )
    server = Server(lambda _r, _n: httpx.Response(200, json={"results": [entry]}))
    got = await KeenableReader(server.client()).fetch("https://a.example/p")
    assert got.ok and got.text_source == "provider" and got.published == date(2026, 11, 1)
    assert got.images[0].alt == "Booking screen"
    assert "Tap the main button to book." in got.images[0].near and "confirm" in got.images[0].near
    assert "![" not in got.images[0].near and "https" not in got.images[0].near
    assert [(x.url, x.text) for x in got.links] == [("https://a.example/help/two?id=3", "Two")]


@pytest.mark.parametrize(
    ("error", "reason"),
    [
        ({"status": 422, "code": "target_paywalled"}, "paywall"),
        ({"status": 404, "code": "page_not_found"}, "not_found"),
        ({"status": 403, "code": "target_blocked"}, "blocked"),
        ({"status": 422, "code": "content_not_extracted"}, "no_content"),
        ({"status": 504, "code": "target_timeout"}, "timeout"),
        ({"status": 500, "code": "something_new"}, "error"),
    ],
)
async def test_a_page_that_cannot_be_read_has_a_reason(error: dict[str, Any], reason: str) -> None:
    entry = {"url": "https://a.example/p", "status": "failed", "error": {**error, "message": KEY}}
    server = Server(lambda _r, _n: httpx.Response(200, json={"results": [entry]}))
    got = await KeenableReader(server.client()).fetch("https://a.example/p")
    assert got.reason == reason and got.text == ""


async def test_a_whole_call_that_fails_is_a_reason_for_every_page() -> None:
    server = Server(lambda _r, _n: httpx.Response(403, json={"code": "target_blocked"}))
    reader = KeenableReader(server.client())
    assert (await reader.fetch("https://a.example/p")).reason == "blocked"
    assert reader.client.down == ""  # a blocked site says nothing about the key
    server = Server(lambda _r, _n: httpx.Response(402, json={"code": "insufficient_credits"}))
    reader = KeenableReader(server.client())
    assert (await reader.fetch("https://a.example/p")).reason == "error"
    assert (await reader.fetch("https://a.example/q")).reason == "error"
    assert len(server.requests) == 1


async def test_a_private_address_is_never_sent_and_fetch_never_raises() -> None:
    server = Server(lambda _r, _n: httpx.Response(200, json={"results": "nonsense"}))
    reader = KeenableReader(server.client())
    assert (await reader.fetch("http://127.0.0.1/x")).reason == "private"
    assert server.requests == []
    assert (await reader.fetch("https://a.example/x")).reason == "error"


def test_link_cleaning_and_near_text() -> None:
    assert clean_link("https://a.example/x?gclid=1&q=2") == "https://a.example/x?q=2"
    assert clean_link("javascript:void(0)") == ""
    assert near_text("no picture here", "https://img.example/9.png", "") == ""


# ------------------------------------------------------------------------------------------------------- the key
@pytest.fixture
def clean_env(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    for name in ("KEENABLE_API_KEY", "keenable"):
        monkeypatch.delenv(name, raising=False)
    return monkeypatch


def key_of(settings: ResearchSettings) -> str:
    return settings.key_of("keenable_api_key")


def test_both_key_names_are_accepted_and_the_long_one_wins(clean_env: pytest.MonkeyPatch) -> None:
    assert key_of(load_research_settings()) == ""
    clean_env.setenv("keenable", ' "short-one" ')
    assert key_of(load_research_settings()) == "short-one"
    clean_env.setenv("KEENABLE_API_KEY", "'long-one'")
    assert key_of(load_research_settings()) == "long-one"
    clean_env.setenv("KEENABLE_API_KEY", "  ")  # an empty value is no value
    assert key_of(load_research_settings()) == "short-one"


def test_the_short_name_is_read_from_the_dotenv_file(
    clean_env: pytest.MonkeyPatch, tmp_path: Any
) -> None:
    env = tmp_path / "env"
    env.write_text("keenable=from-file\n", encoding="utf-8")
    clean_env.setenv("MDE_ENV_FILE", str(env))
    assert key_of(load_research_settings()) == "from-file"


def test_the_key_is_hidden_in_repr_and_known_to_the_log_scrubber(
    clean_env: pytest.MonkeyPatch,
) -> None:
    clean_env.setenv("keenable", KEY)
    settings = load_research_settings()
    assert KEY not in repr(settings) and KEY not in str(settings)
    assert KEY in settings.secret_values() and keys_present(settings)["keenable"] is True
    client = KeenableClient(KEY, client=httpx.AsyncClient())
    assert KEY not in repr(client) and KEY not in repr(KeenableSearch(client))
    assert KEY not in repr(KeenableReader(client))
