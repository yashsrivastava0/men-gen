"""Record real search and fetch results to cassettes and replay them offline.

A cassette is one gzip JSON file per request in a directory: searches keyed by their request fields, pages by canonical
URL. ``Recording*`` wraps a real port and writes what it returns (page text capped, so the capped text IS what the run
used and a replay is self-consistent); ``Replay*`` serves them and raises a plain error for anything not recorded (never
goes live). With LLM cassettes from the gateway (``MDE_RECORD_CASSETTES``) a whole run replays offline with the same
``research.json`` hash.
"""

from __future__ import annotations

import base64
import gzip
import hashlib
import json
from dataclasses import asdict, replace
from datetime import date
from pathlib import Path
from typing import Any

from mde_research_agent.core.urls import canonical_url
from mde_research_agent.domain.book_work import StoreFacts
from mde_research_agent.ports.fetch import FetchedPage, FetchPort, PageImage, PageLink
from mde_research_agent.ports.search import (
    Capabilities,
    SearchError,
    SearchHit,
    SearchPort,
    SearchRequest,
    SearchResult,
)

MAX_PAGE_CHARS = 80_000


def _write(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(path, "wt", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, sort_keys=True, default=str)


def _read(path: Path) -> dict[str, Any]:
    with gzip.open(path, "rt", encoding="utf-8") as fh:
        return json.load(fh)  # type: ignore[no-any-return]


# The nine fields a SearchRequest had when the first runs were recorded. A field added later never changes the key
# of a request that leaves it at its default, so every recorded run keeps replaying (D-163).
_ORIGINAL_FIELDS = (
    "query",
    "country",
    "language",
    "domain_mode",
    "domains",
    "exact",
    "recency_months",
    "want_content",
    "max_results",
)


def key_payload(fields: dict[str, Any], defaults: dict[str, Any]) -> dict[str, Any]:
    """The part of a request that identifies it: the original fields, plus later fields set to a non-default value."""
    out = {k: fields[k] for k in _ORIGINAL_FIELDS}
    for k, v in fields.items():
        if k not in _ORIGINAL_FIELDS and v != defaults.get(k):
            out[k] = v
    return out


def search_key(r: SearchRequest) -> str:
    payload = key_payload(asdict(r), asdict(SearchRequest(query="")))
    raw = json.dumps(payload, sort_keys=True, default=str)
    return hashlib.sha256(raw.encode()).hexdigest()[:24]


def _hit(d: dict[str, Any]) -> SearchHit:
    return SearchHit(
        url=d["url"],
        title=d.get("title", ""),
        snippet=d.get("snippet", ""),
        content=d.get("content"),
        published=date.fromisoformat(d["published"]) if d.get("published") else None,
        rank=d.get("rank", 0),
        provider_score=d.get("provider_score"),
        store=StoreFacts.model_validate(d["store"]) if d.get("store") else None,
    )


def _hit_record(hit: SearchHit) -> dict[str, Any]:
    """A hit as JSON. Fields added for the research book are written only when they hold something, so a recording of
    an older run reads and writes the same."""
    out = asdict(replace(hit, store=None))
    del out["store"]
    if hit.store is not None:
        out["store"] = hit.store.model_dump(mode="json")
    return out


def _page_record(page: FetchedPage) -> dict[str, Any]:
    """A page as JSON: picture bytes as base64."""
    out = asdict(replace(page, picture=None))
    del out["picture"]
    for name in ("images", "links"):
        if not out[name]:
            del out[name]
    if page.picture is not None:
        out["picture_b64"] = base64.b64encode(page.picture).decode("ascii")
    return out


class RecordingSearch:
    def __init__(self, inner: SearchPort, directory: Path) -> None:
        self.inner, self.dir = inner, Path(directory)
        self.name = inner.name
        self.capabilities: Capabilities = inner.capabilities

    async def search(self, request: SearchRequest) -> SearchResult:
        result = await self.inner.search(request)
        record = asdict(replace(result, hits=()))
        record["hits"] = [_hit_record(h) for h in result.hits]
        _write(
            self.dir / "search" / f"{search_key(request)}.json.gz",
            {"request": asdict(request), "result": record},
        )
        return result


class ReplaySearch:
    def __init__(
        self, directory: Path, *, name: str = "replay", capabilities: Capabilities | None = None
    ) -> None:
        self.dir = Path(directory)
        self.name = name
        self.capabilities = capabilities or Capabilities(
            country=True,
            language=True,
            domain_prefer=True,
            domain_restrict=True,
            exact_match=True,
            time_range=True,
            page_content=True,
        )

    async def search(self, request: SearchRequest) -> SearchResult:
        path = self.dir / "search" / f"{search_key(request)}.json.gz"
        if not path.exists():
            raise SearchError("bad_request", "no cassette for this search (replay never goes live)")
        d = _read(path)["result"]
        return SearchResult(
            hits=tuple(_hit(h) for h in d["hits"]),
            provider=d["provider"],
            cost_micros=0,
            applied=d.get("applied", {}),
            locale_weak=d.get("locale_weak", False),
            latency_ms=0,
            cached=True,
        )


def _page_path(directory: Path, url: str) -> Path:
    return (
        directory
        / "fetch"
        / f"{hashlib.sha256(canonical_url(url).encode()).hexdigest()[:24]}.json.gz"
    )


class RecordingFetch:
    def __init__(self, inner: FetchPort, directory: Path) -> None:
        self.inner, self.dir = inner, Path(directory)

    async def fetch(self, url: str) -> FetchedPage:
        page = await self.inner.fetch(url)
        if len(page.text) > MAX_PAGE_CHARS:
            page = replace(page, text=page.text[:MAX_PAGE_CHARS])
        _write(_page_path(self.dir, url), {"url": url, "page": _page_record(page)})
        return page


class ReplayFetch:
    def __init__(self, directory: Path) -> None:
        self.dir = Path(directory)

    async def fetch(self, url: str) -> FetchedPage:
        path = _page_path(self.dir, url)
        if not path.exists():
            return FetchedPage(url=url, final_url=url, reason="error")
        d = _read(path)["page"]
        d["published"] = date.fromisoformat(d["published"]) if d.get("published") else None
        d["images"] = tuple(PageImage(**i) for i in d.get("images", ()))
        d["links"] = tuple(PageLink(**i) for i in d.get("links", ()))
        picture = d.pop("picture_b64", None)
        if picture is not None:
            d["picture"] = base64.b64decode(picture)
        return FetchedPage(**d)
