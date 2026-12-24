"""Recording and replay keep pictures, links and store facts, and older recordings stay readable."""

from __future__ import annotations

import gzip
import hashlib
import json
from datetime import date
from pathlib import Path

from mde_research_agent.adapters.recording import (
    RecordingFetch,
    RecordingSearch,
    ReplayFetch,
    ReplaySearch,
    search_key,
)
from mde_research_agent.core.urls import canonical_url
from mde_research_agent.domain.book_work import StoreFacts
from mde_research_agent.ports.fetch import FetchedPage, PageImage, PageLink
from mde_research_agent.ports.search import Capabilities, SearchHit, SearchRequest, SearchResult

PNG = b"\x89PNG\r\n\x1a\n\x00\xff"


class Inner:
    name = "x"
    capabilities = Capabilities()

    async def search(self, request: SearchRequest) -> SearchResult:
        facts = StoreFacts(store="s", name="Shedly", screenshots=["https://i.example/1.png"])
        return SearchResult(hits=(SearchHit(url="https://a.example/", store=facts),), provider="x")

    async def fetch(self, url: str) -> FetchedPage:
        return FetchedPage(
            url=url,
            final_url=url,
            text="words",
            images=(PageImage("https://i.example/1.png", "one"),),
            links=(PageLink("https://a.example/2", "two"),),
            picture=PNG,
            published=date(2026, 1, 2),
        )


async def test_pictures_links_and_store_facts_come_back(tmp_path: Path) -> None:
    request = SearchRequest(query="q")
    first = await RecordingSearch(Inner(), tmp_path).search(request)
    assert (await ReplaySearch(tmp_path).search(request)).hits == first.hits
    page = await RecordingFetch(Inner(), tmp_path).fetch("https://a.example/p")
    assert await ReplayFetch(tmp_path).fetch("https://a.example/p") == page


def _write(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(path, "wt", encoding="utf-8") as fh:
        json.dump(data, fh)


async def test_a_recording_made_before_the_new_fields_still_replays(tmp_path: Path) -> None:
    """The files below have exactly the fields the recorder wrote before this change."""
    request = SearchRequest(query="old search")
    hit = {
        "url": "https://old.example/",
        "title": "t",
        "snippet": "s",
        "content": None,
        "published": "2025-02-03",
        "rank": 1,
        "provider_score": None,
    }
    _write(
        tmp_path / "search" / f"{search_key(request)}.json.gz",
        {"request": {}, "result": {"hits": [hit], "provider": "tavily"}},
    )
    url = "https://old.example/page"
    old_page = {
        "url": url,
        "final_url": url,
        "text": "old text",
        "status": 200,
        "content_type": "text/html",
        "title": "",
        "published": None,
        "text_source": "fetch",
        "content_hash": "",
        "reason": None,
        "bytes_read": 8,
        "retry_after": None,
        "attempts": 1,
    }
    name = hashlib.sha256(canonical_url(url).encode()).hexdigest()[:24]
    _write(tmp_path / "fetch" / f"{name}.json.gz", {"url": url, "page": old_page})
    found = await ReplaySearch(tmp_path).search(request)
    assert found.hits[0].published == date(2025, 2, 3) and found.hits[0].store is None
    page = await ReplayFetch(tmp_path).fetch(url)
    assert page.text == "old text" and page.picture is None and page.images == ()


async def test_an_old_kind_of_hit_is_written_without_new_keys(tmp_path: Path) -> None:
    class Plain(Inner):
        async def search(self, request: SearchRequest) -> SearchResult:
            return SearchResult(hits=(SearchHit(url="https://a.example/"),), provider="x")

    await RecordingSearch(Plain(), tmp_path).search(SearchRequest(query="q"))
    path = next((tmp_path / "search").iterdir())
    with gzip.open(path, "rt", encoding="utf-8") as fh:
        assert "store" not in json.load(fh)["result"]["hits"][0]
