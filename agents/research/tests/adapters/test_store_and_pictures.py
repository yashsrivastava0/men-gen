"""The app store search, its reviews, pictures and the combined reader, against made-up answers. No network."""

from __future__ import annotations

from typing import Any

import httpx

from mde_research_agent.adapters.fetch.combined import CombinedFetch
from mde_research_agent.adapters.fetch.pictures import PageFetcher, picture_type
from mde_research_agent.adapters.fetch.reviews import ReviewReader
from mde_research_agent.adapters.keenable import Brake
from mde_research_agent.adapters.search.store import StoreSearch
from mde_research_agent.ports.fetch import FetchedPage, PageImage
from mde_research_agent.ports.search import SearchRequest

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64
APP = {
    "trackId": 42,
    "trackName": "Shedly",
    "trackViewUrl": "https://apps.store.example/app/id42",
    "sellerName": "Shed Co",
    "description": "Borrow  tools.\nBring them back.",
    "primaryGenreName": "Utilities",
    "averageUserRating": 4.5678,
    "userRatingCount": 12,
    "screenshotUrls": ["https://img.store.example/1.png"],
    "languageCodesISO2A": ["EN", "NL"],
    "sellerUrl": "https://shedly.example/",
    "currentVersionReleaseDate": "2026-10-01T08:00:00Z",
}


def client_for(reply: Any) -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.MockTransport(reply))


async def no_sleep(_: float) -> None:
    return None


def store(reply: Any) -> StoreSearch:
    return StoreSearch(
        client=client_for(reply), brake=Brake(gap_s=0, sleeper=no_sleep), sleeper=no_sleep
    )


async def test_a_store_hit_carries_what_the_store_knows() -> None:
    seen: list[httpx.Request] = []

    def reply(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"results": [APP, {"trackName": "no id"}]})

    result = await store(reply).search(SearchRequest(query="tool sharing", max_results=5))
    assert "country" not in seen[0].url.params  # none was given: none is invented
    assert "default" in result.applied["country"]
    facts = result.hits[0].store
    assert facts is not None and len(result.hits) == 1
    assert (facts.name, facts.maker, facts.rating, facts.ratings) == (
        "Shedly",
        "Shed Co",
        "4.6",
        12,
    )
    assert facts.languages == ["en", "nl"] and facts.site == "https://shedly.example/"
    assert facts.screenshots == ["https://img.store.example/1.png"]
    assert facts.review_urls == [
        "https://itunes.apple.com/rss/customerreviews/id=42/sortBy=mostRecent/json"
    ]


async def test_a_country_that_is_given_goes_in() -> None:
    def reply(request: httpx.Request) -> httpx.Response:
        assert request.url.params["country"] == "pt"
        return httpx.Response(200, json={"results": [APP]})

    result = await store(reply).search(SearchRequest(query="q", country="PT"))
    facts = result.hits[0].store
    assert result.applied["country"] == "pt" and facts is not None
    assert facts.review_urls[0].startswith("https://itunes.apple.com/pt/rss/")


async def test_the_store_saying_too_fast_is_tried_again() -> None:
    answers = iter([httpx.Response(403)])
    result = await store(
        lambda r: next(answers, None) or httpx.Response(200, json={"results": [APP]})
    ).search(SearchRequest(query="q"))
    assert len(result.hits) == 1


async def test_reviews_become_one_numbered_line_each_without_the_writer() -> None:
    def entry(rating: str, title: str, body: str) -> dict[str, Any]:
        return {
            "author": {"name": {"label": "Somebody Real"}},
            "im:rating": {"label": rating},
            "updated": {"label": "2026-10-19T03:00:00-07:00"},
            "title": {"label": title},
            "content": {"label": body},
        }

    feed = {"feed": {"entry": [entry("4", "Good.", "Line one\nline two"), entry("1", "", "Bad")]}}
    url = "https://itunes.apple.com/rss/customerreviews/id=42/sortBy=mostRecent/json"
    reader = ReviewReader(
        client=client_for(lambda r: httpx.Response(200, json=feed)), brake=Brake(gap_s=0)
    )
    assert reader.handles(url) and not reader.handles("https://help.example/x")
    page = await reader.fetch(url)
    assert page.text == ("1. 4/5 | 2026-10-19 | Good. Line one line two\n2. 1/5 | 2026-10-19 | Bad")
    assert "Somebody" not in page.text


async def test_no_reviews_is_no_content() -> None:
    reader = ReviewReader(
        client=client_for(lambda r: httpx.Response(200, json={"feed": {}})), brake=Brake(gap_s=0)
    )
    page = await reader.fetch("https://itunes.apple.com/rss/customerreviews/id=1/x/json")
    assert not page.ok and page.reason == "no_content"


async def resolve(host: str) -> list[str]:
    return ["10.0.0.7"] if host == "inside.example" else ["93.184.216.34"]


def web(request: httpx.Request) -> httpx.Response:
    path = request.url.path
    if path == "/robots.txt":
        return httpx.Response(404)
    if path == "/away.png":
        return httpx.Response(302, headers={"location": "http://inside.example/a.png"})
    if path == "/loop.png":
        return httpx.Response(302, headers={"location": "http://127.0.0.1/a.png"})
    if path == "/fake.png":
        return httpx.Response(
            200, headers={"content-type": "image/png"}, content=b"<html>no</html>"
        )
    if path == "/page.png":
        text = "<html><body><article><p>" + "A real page about it. " * 40 + "</p></article>"
        return httpx.Response(200, headers={"content-type": "text/html"}, content=text.encode())
    if path == "/big.png":
        return httpx.Response(
            200, headers={"content-type": "image/png"}, content=PNG + b"0" * (6 * 1024 * 1024)
        )
    return httpx.Response(
        200,
        headers={"content-type": "image/jpeg", "set-cookie": "a=b"},
        content=PNG,
    )


def fetcher() -> PageFetcher:
    return PageFetcher(client=client_for(web), resolver=resolve)


async def test_a_picture_is_typed_by_its_bytes_not_by_its_name_or_header() -> None:
    page = await fetcher().fetch("https://img.example/shot.gif")
    assert page.ok and page.picture == PNG and page.content_type == "image/png"
    assert picture_type(b"RIFF0000WEBPxxxx") == "image/webp"
    assert picture_type(b"<html>") == ""


async def test_a_redirect_to_an_internal_address_is_refused() -> None:
    for name in ("away", "loop"):
        page = await fetcher().fetch(f"https://img.example/{name}.png")
        assert page.reason == "private" and page.picture is None


async def test_html_that_calls_itself_a_picture_and_a_huge_file() -> None:
    fake = await fetcher().fetch("https://img.example/fake.png")
    assert fake.picture is None and fake.reason == "unsupported"
    page = await fetcher().fetch("https://img.example/page.png")
    assert page.picture is None and "A real page" in page.text
    big = await fetcher().fetch("https://img.example/big.png")
    assert big.reason == "too_large" and big.picture is None


class Fake:
    def __init__(self, **pages: FetchedPage) -> None:
        self.pages = pages
        self.asked: list[str] = []

    async def fetch(self, url: str) -> FetchedPage:
        self.asked.append(url)
        return self.pages.get(url.rsplit("/", 1)[-1], FetchedPage(url, url, reason="error"))


def page(url: str, **more: Any) -> FetchedPage:
    return FetchedPage(url, url, **{"text": "x" * 300, "title": "T", **more})


async def test_the_reader_reads_and_our_own_fetcher_is_the_second_try() -> None:
    reader = Fake(good=page("good"), bad=FetchedPage("bad", "bad", reason="blocked"))
    own = Fake(bad=page("bad", text="from the fetcher " * 30))
    both = CombinedFetch(pages=own, reader=reader)
    assert (await both.fetch("https://a.example/good")).ok
    assert (await both.fetch("https://a.example/bad")).text.startswith("from the fetcher")
    assert own.asked == ["https://a.example/bad"]


async def test_pictures_go_to_our_own_fetcher_also_without_an_ending() -> None:
    listed = page("good", images=(PageImage("https://cdn.example/abc"),))
    own = Fake(abc=FetchedPage("abc", "abc", picture=PNG), xyz=FetchedPage("x", "x", picture=PNG))
    reader = Fake(
        good=listed,
        xyz=FetchedPage(
            "https://cdn.example/xyz", "https://cdn.example/xyz", text="words " * 90
        ),  # what a reader makes of a picture
    )
    both = CombinedFetch(pages=own, reader=reader)
    await both.fetch("https://a.example/good")
    assert (await both.fetch("https://cdn.example/abc")).picture == PNG
    assert (await both.fetch("https://cdn.example/shot.png")).reason == "error"
    assert (await both.fetch("https://cdn.example/xyz")).picture == PNG
    assert "https://cdn.example/abc" not in reader.asked
