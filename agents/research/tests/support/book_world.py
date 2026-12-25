"""The made-up web of the mock package (``tests/fixtures/book/web.yaml``) behind the normal ports.

Searching is a small, repeatable retrieval: pages are ranked by how many words of the query stand in their title and text, so
a better query really brings better pages. ``fail`` lets a test break a service; ``requests`` and ``fetched`` count.
"""

from __future__ import annotations

import hashlib
import struct
import zlib
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any

import yaml

from mde_research_agent.book.context import BookPorts
from mde_research_agent.core.text import STOP_WORDS, tokens
from mde_research_agent.core.urls import host_of
from mde_research_agent.domain.book_work import StoreFacts
from mde_research_agent.ports.fetch import FetchedPage, PageImage, PageLink
from mde_research_agent.ports.search import (
    Capabilities,
    SearchError,
    SearchHit,
    SearchRequest,
    SearchResult,
)

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "book"
PACKAGE = FIXTURES / "tool-shed.json"
EXAMPLE_BOOK = FIXTURES / "example-book.json"
TODAY = date(2026, 12, 24)


def _words(text: str) -> set[str]:
    return {w.rstrip("s") for w in tokens(text) if len(w) > 2 and w not in STOP_WORDS}


def picture(kind: str) -> bytes:
    """A small phone-shaped PNG (180 x 360), made of plain blocks: enough to be a real picture file."""
    w, h = (360, 120) if kind == "banner" else (180, 360)
    rows = bytearray()
    for row in range(h):
        rows.append(0)
        y = row // 2
        for x in (n // 2 for n in range(w)):
            if kind == "list" and 30 < y < 160 and y % 26 < 20:
                rows += (
                    b"\xc9\x8a\x3b" if x < 26 else b"\x1f\x5a\x3a" if x > 74 else b"\xff\xff\xff"
                )
            elif kind == "detail" and (y < 80 or y > 158):
                rows += b"\x8a\x9a\x80" if y < 80 else b"\x1f\x5a\x3a"
            elif kind == "camera":
                frame = 20 < x < 70 and 60 < y < 110
                rows += b"\x90\x90\x90" if frame else b"\x30\x30\x30"
            else:
                rows += b"\xf6\xf1\xe7"

    def chunk(name: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))
        )

    head = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    body = zlib.compress(bytes(rows), 9)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"IDAT", body) + chunk(b"IEND", b"")


@dataclass
class BookWorld:
    raw: dict[str, Any] = field(
        default_factory=lambda: yaml.safe_load((FIXTURES / "web.yaml").read_text(encoding="utf-8"))
    )
    fail: Callable[[SearchRequest], SearchError | None] | None = None
    max_hits: int = 10

    def __post_init__(self) -> None:
        self.pages: dict[str, dict[str, Any]] = {p["url"]: p for p in self.raw["pages"]}
        self.pictures: dict[str, dict[str, Any]] = {p["url"]: p for p in self.raw["pictures"]}
        self.web = WorldSearch(self)
        self.store = WorldStore(self)
        self.fetcher = WorldFetch(self)

    def ports(self) -> BookPorts:
        return BookPorts(search=self.web, store=self.store, fetch=self.fetcher)

    def store_facts(self, app: dict[str, Any]) -> StoreFacts:
        reviews = self.raw["reviews"].get(app["id"])
        return StoreFacts(
            store="store.example",
            store_id=app["id"],
            name=app["name"],
            maker=app["maker"],
            url=app["url"],
            description=app["description"],
            category=app["category"],
            rating=app["rating"],
            ratings=app["ratings"],
            screenshots=app["screenshots"],
            languages=app["languages"],
            site=app["site"],
            review_urls=[f"https://apps.store.example/reviews/{app['id']}"] if reviews else [],
        )


class _Search:
    capabilities = Capabilities(
        country=True,
        language=True,
        domain_prefer=False,
        domain_restrict=True,
        exact_match=False,
        time_range=False,
        page_content=False,
    )

    def __init__(self, world: BookWorld) -> None:
        self.world = world
        self.requests: list[SearchRequest] = []

    def _ask(self, request: SearchRequest) -> None:
        self.requests.append(request)
        problem = self.world.fail(request) if self.world.fail else None
        if problem is not None:
            raise problem


class WorldSearch(_Search):
    name = "world"

    async def search(self, request: SearchRequest) -> SearchResult:
        self._ask(request)
        wanted = _words(request.query)
        ranked = []
        for n, page in enumerate(self.world.pages.values()):
            host = host_of(page["url"])
            if request.domains and not any(host.endswith(d) for d in request.domains):
                continue
            if any(host.endswith(d) for d in request.exclude_domains):
                continue
            hits = 3 * len(wanted & _words(page["title"])) + len(wanted & _words(page["text"]))
            if hits:
                ranked.append((-hits, n, page))
        top = [p for _, _, p in sorted(ranked, key=lambda r: r[:2])]
        return SearchResult(
            hits=tuple(
                SearchHit(
                    url=p["url"],
                    title=p["title"],
                    snippet=" ".join(p["text"].split())[:200],
                    published=p.get("published"),
                    rank=i,
                )
                for i, p in enumerate(top[: min(request.max_results, self.world.max_hits)], 1)
            ),
            provider=self.name,
            cost_micros=0,
        )


class WorldStore(_Search):
    name = "world-store"

    async def search(self, request: SearchRequest) -> SearchResult:
        self._ask(request)
        wanted = _words(request.query)
        ranked = []
        for n, app in enumerate(self.world.raw["stores"]):
            hits = 5 * len(wanted & _words(app["name"])) + len(wanted & _words(app["description"]))
            if hits:
                ranked.append((-hits, n, app))
        return SearchResult(
            hits=tuple(
                SearchHit(
                    url=a["url"],
                    title=a["name"],
                    snippet=a["description"],
                    rank=i,
                    store=self.world.store_facts(a),
                )
                for i, (_, _, a) in enumerate(sorted(ranked, key=lambda r: r[:2]), 1)
            )[: request.max_results],
            provider=self.name,
            cost_micros=0,
        )


class WorldFetch:
    def __init__(self, world: BookWorld) -> None:
        self.world = world
        self.fetched: list[str] = []

    async def fetch(self, url: str) -> FetchedPage:
        self.fetched.append(url)
        if url in self.world.pictures:
            raw = picture(self.world.pictures[url]["draws"])
            return FetchedPage(
                url=url,
                final_url=url,
                status=200,
                content_type="image/png",
                content_hash=hashlib.sha256(raw).hexdigest(),
                bytes_read=len(raw),
                picture=raw,
            )
        head, _, app_id = url.rpartition("/")
        if head == "https://apps.store.example/reviews" and app_id in self.world.raw["reviews"]:
            lines = [f"{n}. {r}" for n, r in enumerate(self.world.raw["reviews"][app_id], 1)]
            return self._page(url, "\n".join(lines), "Reviews")
        page = self.world.pages.get(url)
        if page is None:
            return FetchedPage(url=url, final_url=url, status=404, reason="not_found")
        return self._page(
            url,
            page["text"],
            page["title"],
            published=page.get("published"),
            images=tuple(PageImage(i["url"], i["alt"]) for i in page.get("images", ())),
            links=tuple(PageLink(i["url"], i["text"]) for i in page.get("links", ())),
        )

    def _page(self, url: str, text: str, title: str, **more: Any) -> FetchedPage:
        return FetchedPage(
            url=url,
            final_url=url,
            text=text,
            status=200,
            content_type="text/html",
            title=title,
            content_hash=hashlib.sha256(text.encode()).hexdigest(),
            bytes_read=len(text),
            **more,
        )
