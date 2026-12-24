"""The outside world of the research book, made up and offline: a search over a small web, a store search, a page reader and a
picture reader. ``fixtures/book/web.yaml`` holds the pages; tests add their own with :meth:`BookWorld.add_page`.

The search ranks by shared words, so a good query finds its page and a bad one does not: a test can tell them apart.
"""

from __future__ import annotations

import json
import struct
import zlib
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.core.text import stem_set
from mde_research_agent.core.urls import canonical_url, host_of
from mde_research_agent.ports.bundle import BookPorts
from mde_research_agent.ports.fetch import (
    FetchedPage,
    FetchedPicture,
    PageImage,
    PageLink,
    SkipReason,
)
from mde_research_agent.ports.search import (
    Capabilities,
    SearchError,
    SearchHit,
    SearchRequest,
    SearchResult,
)

FIXTURES = Path(__file__).resolve().parent.parent / "fixtures" / "book"
AS_OF = date(2026, 12, 1)
REVIEWS_URL = (
    "https://itunes.apple.com/{country}/rss/customerreviews/id={app_id}/sortBy=mostRecent/json"
)


def tool_shelf_export() -> dict[str, Any]:
    """The made-up package as an export: a street lends tools from a shared shed. A fresh copy each time."""
    return json.loads((FIXTURES / "tool-shelf-package.json").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


@lru_cache(maxsize=1)
def _web() -> dict[str, Any]:
    return yaml.safe_load((FIXTURES / "web.yaml").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def png(kind: str, width: int = 90, height: int = 195) -> bytes:
    """A real PNG. The first pixel says what it is meant to show: green a screen, red an advert."""
    first = {"screen": (0, 160, 0), "advert": (200, 0, 0)}.get(kind, (0, 0, 200))
    rows = []
    for y in range(height):
        row = bytearray([0])
        for x in range(width):
            row += bytes(
                first
                if (x, y) == (0, 0)
                else ((x * 7 + y * 13) % 256, (x * y) % 256, (x ^ y) % 256)
            )
        rows.append(bytes(row))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

    head = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", head)
        + chunk(b"IDAT", zlib.compress(b"".join(rows), 1))
        + chunk(b"IEND", b"")
    )


@dataclass
class BookWorld:
    pages: dict[str, FetchedPage] = field(default_factory=dict)
    stores: list[dict[str, Any]] = field(default_factory=list)
    pictures: dict[str, str] = field(default_factory=dict)
    fail_search: Callable[[SearchRequest], SearchError | None] | None = None
    searches: list[SearchRequest] = field(default_factory=list)
    store_searches: list[SearchRequest] = field(default_factory=list)
    fetched: list[str] = field(default_factory=list)
    loaded: list[str] = field(default_factory=list)

    @classmethod
    def made_up(cls) -> BookWorld:
        web = _web()
        world = cls(stores=[dict(s) for s in web["stores"]], pictures=dict(web["pictures"]))
        for p in web["pages"]:
            world.add_page(
                p["url"],
                p["text"],
                title=p["title"],
                published=p.get("published"),
                reason=p.get("reason"),
                links=p.get("links") or (),
                images=p.get("images") or (),
            )
        for app_id, reviews in web["reviews"].items():
            text = "\n".join(
                f"{r['stars']} stars, {r['date']}: {r['title']}. {r['text']}" for r in reviews
            )
            world.add_page(
                REVIEWS_URL.format(country="us", app_id=app_id), text, title="Customer reviews"
            )
        return world

    def add_page(
        self,
        url: str,
        text: str,
        *,
        title: str = "",
        published: date | None = None,
        reason: SkipReason | None = None,
        links: Any = (),
        images: Any = (),
    ) -> None:
        ok = bool(text) and reason is None
        self.pages[canonical_url(url)] = FetchedPage(
            url=url,
            final_url=url,
            text=text if ok else "",
            status=200,
            content_type="text/markdown",
            title=title,
            published=published,
            reason=None if ok else (reason or "no_content"),
            bytes_read=len(text),
            links=tuple(PageLink(u, t) for u, t in links),
            images=tuple(PageImage(u, a, n) for u, a, n in images),
        )

    def ports(self) -> BookPorts:
        reader = WorldReader(self)
        return BookPorts(
            search=WorldSearch(self), store=WorldStore(self), fetch=reader, pictures=reader
        )


class WorldSearch:
    name = "made-up"
    capabilities = Capabilities(domain_restrict=True, time_range=True)

    def __init__(self, world: BookWorld) -> None:
        self.world = world

    async def search(self, request: SearchRequest) -> SearchResult:
        self.world.searches.append(request)
        if self.world.fail_search and (exc := self.world.fail_search(request)):
            raise exc
        want = stem_set(request.query)
        ranked = []
        for page in self.world.pages.values():
            host = host_of(page.url)
            if "customerreviews" in page.url or any(
                host.endswith(d) for d in request.exclude_domains
            ):
                continue
            if request.domain_mode == "restrict" and not any(
                host.endswith(d) for d in request.domains
            ):
                continue
            have = stem_set(
                f"{page.title} {page.text} {page.url.replace('/', ' ').replace('.', ' ')}"
            )
            shared = len(want & have)
            if shared >= min(2, len(want)):
                ranked.append((-shared / max(1, len(want)), page.url, page))
        hits = tuple(
            SearchHit(url=p.url, title=p.title, snippet=p.text[:200], published=p.published, rank=i)
            for i, (_, _, p) in enumerate(
                sorted(ranked, key=lambda r: r[:2])[: request.max_results], 1
            )
        )
        asked_place = bool(request.country or request.language)
        return SearchResult(hits=hits, provider=self.name, cost_micros=0, locale_weak=asked_place)


class WorldStore:
    name = "made-up-store"
    capabilities = Capabilities(country=True)

    def __init__(self, world: BookWorld) -> None:
        self.world = world

    async def search(self, request: SearchRequest) -> SearchResult:
        self.world.store_searches.append(request)
        want = stem_set(request.query)
        hits = []
        for s in self.world.stores:
            if want & stem_set(f"{s['name']} {s['words']}"):
                hits.append(
                    SearchHit(
                        url=s["url"],
                        title=s["name"],
                        snippet=s["about"],
                        rank=len(hits) + 1,
                        images=tuple(s["pictures"]),
                        facts={
                            "app_id": s["app_id"],
                            "name": s["name"],
                            "maker": s["maker"],
                            "rating": s["rating"],
                            "ratings": str(s["ratings"]),
                            "country": request.country or "us",
                            "platforms": s["platforms"],
                            "site": s["site"],
                            "reviews": REVIEWS_URL.format(
                                country=request.country or "us", app_id=s["app_id"]
                            ),
                        },
                    )
                )
        return SearchResult(hits=tuple(hits[: request.max_results]), provider=self.name)


class WorldReader:
    """Reads pages and pictures; both count what was asked for."""

    def __init__(self, world: BookWorld) -> None:
        self.world = world

    async def fetch(self, url: str) -> FetchedPage:
        self.world.fetched.append(url)
        page = self.world.pages.get(canonical_url(url))
        return page or FetchedPage(url=url, final_url=url, status=404, reason="not_found")

    async def fetch_picture(self, url: str) -> FetchedPicture:
        self.world.loaded.append(url)
        kind = self.world.pictures.get(url, "gone")
        if kind == "gone":
            return FetchedPicture(url, reason="not_found")
        if kind == "icon":
            return FetchedPicture(
                url, data=png("icon", 8, 8), media_type="image/png", width=8, height=8
            )
        width = 90 + zlib.crc32(url.encode()) % 90  # another picture for another address
        data = png(kind, width)
        return FetchedPicture(url, data=data, media_type="image/png", width=width, height=195)
