"""Pictures, the reading order, the proxy and the recording of what a book run reads."""

from __future__ import annotations

import struct
import zlib
from dataclasses import asdict
from pathlib import Path
from typing import Any

import httpx
import pytest
from support.book_world import png

from mde_research_agent.adapters.fetch.chain import ChainFetch
from mde_research_agent.adapters.fetch.http import HttpFetcher
from mde_research_agent.adapters.fetch.pictures import PictureFetcher, dimensions, media_type_of
from mde_research_agent.adapters.proxy import open_client, proxy_set
from mde_research_agent.adapters.recording import (
    RecordingFetch,
    RecordingSearch,
    ReplayFetch,
    ReplaySearch,
    search_key,
)
from mde_research_agent.ports.fetch import FetchedPage, PageImage, PageLink
from mde_research_agent.ports.search import (
    Capabilities,
    SearchHit,
    SearchRequest,
    SearchResult,
)

PUBLIC = "93.184.216.34"


async def resolve_public(_host: str) -> list[str]:
    return [PUBLIC]


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))


def gif(frames: int) -> bytes:
    head = b"GIF89a" + struct.pack("<HH", 3, 2) + b"\x00\x00\x00"
    frame = b"\x2c" + struct.pack("<HHHHB", 0, 0, 3, 2, 0) + b"\x02\x01\x00\x00"
    return head + frame * frames + b"\x3b"


JPEG = (
    b"\xff\xd8\xff\xe0\x00\x04ab"
    + b"\xff\xc0\x00\x0b\x08" + struct.pack(">HH", 40, 30) + b"\x01\x11\x00"
    + b"\xff\xda\x00\x02\x00\xff\xd9"
)  # fmt: skip
WEBP_STILL = (
    b"RIFF"
    + struct.pack("<I", 22)
    + b"WEBPVP8X"
    + struct.pack("<I", 10)
    + bytes(4)
    + ((9).to_bytes(3, "little") + (19).to_bytes(3, "little"))
)
WEBP_MOVING = WEBP_STILL[:20] + b"\x02" + WEBP_STILL[21:]


def test_type_and_size_are_read_from_the_bytes() -> None:
    for data, media, size in (
        (png("screen", 90, 195), "image/png", (90, 195)),
        (JPEG, "image/jpeg", (30, 40)),
        (gif(1), "image/gif", (3, 2)),
        (WEBP_STILL, "image/webp", (10, 20)),
    ):
        assert media_type_of(data) == media and dimensions(media, data) == size


def test_animated_or_broken_pictures_have_no_size() -> None:
    moving_png = png("screen")[:33] + chunk(b"acTL", bytes(8)) + png("screen")[33:]
    assert dimensions("image/png", moving_png) is None
    assert dimensions("image/gif", gif(2)) is None
    assert dimensions("image/webp", WEBP_MOVING) is None
    assert dimensions("image/png", png("screen")[:40]) is None
    assert dimensions("image/jpeg", JPEG[:12]) is None
    assert media_type_of(b"<html>") == ""


def pictures(answer: Any, **more: Any) -> PictureFetcher:
    client = httpx.AsyncClient(transport=httpx.MockTransport(answer))
    return PictureFetcher(client, resolver=resolve_public, **more)


async def test_a_picture_is_loaded_and_the_header_is_not_believed() -> None:
    data = png("screen")
    got = await pictures(
        lambda _r: httpx.Response(200, content=data, headers={"content-type": "text/html"})
    ).fetch_picture("https://img.example/a")
    assert got.ok and (got.media_type, got.width, got.height) == ("image/png", 90, 195)
    lie = await pictures(
        lambda _r: httpx.Response(200, content=b"<html>", headers={"content-type": "image/png"})
    ).fetch_picture("https://img.example/a")
    assert lie.reason == "unsupported"


async def test_too_large_gone_and_private_redirects_are_refused() -> None:
    big = pictures(lambda _r: httpx.Response(200, content=png("screen")), max_bytes=100)
    assert (await big.fetch_picture("https://img.example/a")).reason == "too_large"
    gone = pictures(lambda _r: httpx.Response(404))
    assert (await gone.fetch_picture("https://img.example/a")).reason == "not_found"
    asked: list[str] = []

    def redirect(request: httpx.Request) -> httpx.Response:
        asked.append(str(request.url))
        return httpx.Response(302, headers={"location": "http://169.254.169.254/latest"})

    got = await pictures(redirect).fetch_picture("https://img.example/a")
    assert got.reason == "private" and asked == ["https://img.example/a"]


async def test_a_name_that_resolves_to_a_private_address_is_refused_unless_a_proxy_resolves() -> (
    None
):
    async def private(_host: str) -> list[str]:
        return ["10.0.0.1"]

    client = httpx.AsyncClient(
        transport=httpx.MockTransport(lambda _r: httpx.Response(200, content=png("screen")))
    )
    direct = PictureFetcher(client, resolver=private)
    assert (await direct.fetch_picture("https://img.example/a")).reason == "private"
    behind = PictureFetcher(client, resolver=private, resolve_names=False)
    assert (await behind.fetch_picture("https://img.example/a")).ok
    assert (await behind.fetch_picture("http://10.0.0.1/a")).reason == "private"
    assert (await behind.fetch_picture("http://localhost/a")).reason == "private"


async def test_behind_a_proxy_the_page_fetcher_checks_the_text_and_every_redirect() -> None:
    async def never(_host: str) -> list[str]:
        raise AssertionError("the proxy resolves names")

    def answer(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        if request.url.path == "/go":
            return httpx.Response(302, headers={"location": "http://127.0.0.1/x"})
        return httpx.Response(200, text="words " * 100, headers={"content-type": "text/plain"})

    fetcher = HttpFetcher(
        client=httpx.AsyncClient(transport=httpx.MockTransport(answer)),
        resolver=never,
        resolve_names=False,
    )
    assert (await fetcher.fetch("https://a.example/p")).ok
    assert (await fetcher.fetch("https://a.example/go")).reason == "private"


def test_the_proxy_is_used_only_when_the_environment_names_one() -> None:
    assert not proxy_set({}) and not proxy_set({"HTTPS_PROXY": " "})
    assert proxy_set({"https_proxy": "http://proxy.example:1"})
    assert open_client(timeout=1.0, through_proxy=False).trust_env is False
    assert open_client(timeout=1.0, through_proxy=True).trust_env is True


class Reader:
    def __init__(self, reason: str | None, text: str = "") -> None:
        self.reason, self.text, self.asked = reason, text, 0

    async def fetch(self, url: str) -> FetchedPage:
        self.asked += 1
        return FetchedPage(url=url, final_url=url, text=self.text, reason=self.reason)  # type: ignore[arg-type]


@pytest.mark.parametrize(
    ("reason", "second"),
    [("error", True), ("blocked", True), ("no_content", True), ("timeout", True),
     ("not_found", False), ("private", False), ("paywall", False)],
)  # fmt: skip
async def test_our_own_fetcher_reads_when_the_first_reader_gives_nothing(
    reason: str, second: bool
) -> None:
    first, own = Reader(reason), Reader(None, "text")
    page = await ChainFetch(first, own).fetch("https://a.example/p")
    assert (own.asked == 1) is second and page.ok is second


@pytest.mark.parametrize(
    ("own", "used"),
    [("not_found", False), (None, True), ("blocked", True), ("robots", True), ("timeout", True)],
)
async def test_a_copy_of_a_page_that_is_gone_is_not_used(own: str | None, used: bool) -> None:
    """The first reader may answer from a copy it kept; only "not found" on the site itself counts against it."""
    page = await ChainFetch(Reader(None, "a kept copy"), Reader(own)).fetch("https://a.example/p")
    assert page.ok is used
    assert page.reason == (None if used else "not_found")


async def test_when_both_give_nothing_the_first_reason_stays() -> None:
    page = await ChainFetch(Reader("blocked"), Reader("robots")).fetch("https://a.example/p")
    assert page.reason == "blocked"


class OneSearch:
    name = "one"
    capabilities = Capabilities()

    async def search(self, request: SearchRequest) -> SearchResult:
        hit = SearchHit(
            url="https://a.example", images=("https://img.example/1",), facts={"a": "b"}
        )
        return SearchResult(hits=(hit,), provider="one")


async def test_pictures_facts_and_links_survive_a_replay(tmp_path: Path) -> None:
    request = SearchRequest(query="q", objective="o", exclude_domains=("b.example",))
    recorded = await RecordingSearch(OneSearch(), tmp_path).search(request)
    assert (await ReplaySearch(tmp_path).search(request)).hits == recorded.hits

    class One:
        async def fetch(self, url: str) -> FetchedPage:
            return FetchedPage(
                url=url, final_url=url, text="t",
                images=(PageImage("https://img.example/1", "alt", "near"),),
                links=(PageLink("https://a.example/2", "two"),),
            )  # fmt: skip

    page = await RecordingFetch(One(), tmp_path).fetch("https://a.example/p")
    assert await ReplayFetch(tmp_path).fetch("https://a.example/p") == page


def test_a_request_without_the_new_fields_keeps_its_recorded_key() -> None:
    old = SearchRequest(query="q", country="in")
    new = SearchRequest(query="q", country="in", objective="", exclude_domains=(), snippet_chars=0)
    assert search_key(old) == search_key(new)
    original = {k: v for k, v in asdict(old).items()
                if k not in ("objective", "exclude_domains", "snippet_chars")}  # fmt: skip
    import hashlib
    import json

    raw = json.dumps(original, sort_keys=True, default=str)
    assert search_key(old) == hashlib.sha256(raw.encode()).hexdigest()[:24]
    assert search_key(old) != search_key(SearchRequest(query="q", country="in", snippet_chars=200))
