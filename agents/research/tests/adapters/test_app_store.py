"""The store search and its reviews, over ``httpx.MockTransport``."""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from mde_research_agent.adapters.search.app_store import (
    PICTURE_BOX,
    AppStoreReviews,
    AppStoreSearch,
    AppStoreService,
    _readable_size,
    parse_reviews,
)
from mde_research_agent.domain.reviews import parse
from mde_research_agent.ports.search import SearchError, SearchRequest

APP = {
    "trackId": 7, "trackName": "Shed", "sellerName": "Maker", "averageUserRating": 4.56,
    "userRatingCount": 12, "trackViewUrl": "https://apps.apple.com/us/app/shed/id7?uo=4",
    "description": "Borrow things.", "sellerUrl": "https://shed.example",
    "screenshotUrls": ["https://img.example/1.png"], "ipadScreenshotUrls": [],
}  # fmt: skip


def entry(stars: str, day: str, title: str, body: str) -> dict[str, Any]:
    return {"im:rating": {"label": stars}, "updated": {"label": f"{day}T10:00:00-07:00"},
            "title": {"label": title}, "content": {"label": body}}  # fmt: skip


def service(answer: Any, waits: list[float] | None = None, clock: Any = None) -> AppStoreService:
    async def sleep(seconds: float) -> None:
        if waits is not None:
            waits.append(seconds)
        if clock is not None:
            clock[0] += seconds

    return AppStoreService(
        httpx.AsyncClient(transport=httpx.MockTransport(answer)),
        sleeper=sleep,
        clock=(lambda: clock[0]) if clock is not None else lambda: 0.0 if not waits else 1e9,
    )


async def test_an_app_comes_with_pictures_facts_and_the_address_of_its_reviews() -> None:
    seen: list[httpx.Request] = []

    def answer(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"results": [APP, {"trackName": "no id"}]})

    result = await AppStoreSearch(service(answer)).search(
        SearchRequest(query="shed", max_results=5)
    )
    assert dict(seen[0].url.params) == {
        "term": "shed", "entity": "software", "country": "us", "limit": "5"
    }  # fmt: skip
    (hit,) = result.hits
    assert hit.url == "https://apps.apple.com/us/app/shed/id7"
    assert hit.images == ("https://img.example/1.png",) and hit.snippet == "Borrow things."
    assert hit.facts == {
        "app_id": "7", "name": "Shed", "maker": "Maker", "rating": "4.6", "ratings": "12",
        "country": "us", "platforms": "iphone", "site": "https://shed.example",
        "reviews": "https://itunes.apple.com/us/rss/customerreviews/id=7/sortBy=mostRecent/json",
    }  # fmt: skip
    assert "no country asked" in result.applied["country"]
    asked = await AppStoreSearch(service(answer)).search(SearchRequest(query="shed", country="pt"))
    assert asked.applied["country"] == "pt" and seen[-1].url.params["country"] == "pt"


async def test_the_store_is_asked_at_most_twenty_times_a_minute_and_waits() -> None:
    now = [0.0]
    waits: list[float] = []
    port = AppStoreSearch(
        service(lambda _r: httpx.Response(200, json={"results": []}), waits, clock=now)
    )
    for i in range(21):
        await port.search(SearchRequest(query=f"q{i}"))
    assert waits == [60.0]


@pytest.mark.parametrize("status", [403, 429])
async def test_a_slow_down_backs_off_and_then_gives_up(status: int) -> None:
    now = [0.0]
    waits: list[float] = []
    port = AppStoreSearch(service(lambda _r: httpx.Response(status), waits, clock=now))
    with pytest.raises(SearchError) as caught:
        await port.search(SearchRequest(query="q"))
    assert caught.value.kind == "rate_limited" and waits == [5.0, 20.0]


async def test_reviews_are_read_as_one_page_of_lines() -> None:
    feed = {"feed": {"entry": [
        {"title": {"label": "the app itself"}},
        entry("1", "2026-11-02", "Broken", "It\nfails."),
        entry("5", "2026-10-01", "", "Good."),
    ]}}  # fmt: skip
    reader = AppStoreReviews(service(lambda _r: httpx.Response(200, json=feed)))
    url = "https://itunes.apple.com/us/rss/customerreviews/id=7/sortBy=mostRecent/json"
    assert reader.handles(url) and not reader.handles("https://a.example/rss/customerreviews/x")
    page = await reader.fetch(url)
    assert page.ok and page.title == "Customer reviews"
    got = parse(page.text)
    assert [(r.stars, str(r.when), r.text) for r in got] == [
        (1, "2026-11-02", "Broken. It fails."),
        (5, "2026-10-01", "Good."),
    ]


async def test_one_review_no_reviews_and_a_broken_feed() -> None:
    assert len(parse_reviews({"feed": {"entry": entry("3", "2026-01-01", "a", "b")}})) == 1
    url = "https://itunes.apple.com/us/rss/customerreviews/id=7/sortBy=mostRecent/json"
    empty = AppStoreReviews(service(lambda _r: httpx.Response(200, json={"feed": {}})))
    assert (await empty.fetch(url)).reason == "no_content"
    broken = AppStoreReviews(service(lambda _r: httpx.Response(200, text="<xml/>")))
    assert (await broken.fetch(url)).reason == "error"


def test_store_pictures_are_asked_for_in_a_readable_size() -> None:
    base = "https://is1-ssl.mzstatic.com/image/thumb/Purple/v4/a/1.png"
    assert _readable_size(f"{base}/320x480bb.jpg") == f"{base}/{PICTURE_BOX}bb.jpg"
    assert _readable_size("https://img.example/1.png") == "https://img.example/1.png"
