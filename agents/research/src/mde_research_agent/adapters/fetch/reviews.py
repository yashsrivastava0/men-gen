"""A store's review address turned into text: one review a line, ``3. 4/5 | 2026-10-19 | text``.

The number is the review's place on the page, so a model names numbers and code counts. The writer's name is not taken.
"""

from __future__ import annotations

import asyncio
import hashlib
import re
from collections.abc import Awaitable, Callable

import httpx

from mde_research_agent.adapters.keenable import Brake
from mde_research_agent.adapters.search.store import STORE_BRAKE, get_json
from mde_research_agent.adapters.services import AppStoreSpec, app_store
from mde_research_agent.ports.fetch import FetchedPage, SkipReason
from mde_research_agent.ports.search import SearchError


def _label(entry: object, key: str) -> str:
    value = entry.get(key) if isinstance(entry, dict) else None
    label = value.get("label") if isinstance(value, dict) else None
    return label if isinstance(label, str) else ""


def review_lines(data: object) -> list[str]:
    """The reviews of one feed page as numbered lines (entries without a rating are not reviews)."""
    feed = data.get("feed") if isinstance(data, dict) else None
    entries = feed.get("entry") if isinstance(feed, dict) else None
    if isinstance(entries, dict):  # the feed gives one review as an object, not a list
        entries = [entries]
    lines: list[str] = []
    for entry in entries or ():
        rating = _label(entry, "im:rating")
        title, body = _label(entry, "title"), _label(entry, "content")
        text = " ".join(
            ". ".join(p.strip().rstrip(".") for p in (title, body) if p.strip()).split()
        )
        if not rating.isdigit() or not text:
            continue
        lines.append(f"{len(lines) + 1}. {rating}/5 | {_label(entry, 'updated')[:10]} | {text}")
    return lines


class ReviewReader:
    def __init__(
        self,
        *,
        client: httpx.AsyncClient | None = None,
        spec: AppStoreSpec | None = None,
        brake: Brake | None = None,
        sleeper: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._pattern = re.compile((spec or app_store()).review_url_pattern)
        self._client = client
        self._owns_client = client is None
        self._brake = brake or STORE_BRAKE
        self._sleep = sleeper

    async def aclose(self) -> None:
        if self._owns_client and self._client is not None:
            client, self._client = self._client, None
            await client.aclose()

    def handles(self, url: str) -> bool:
        return bool(self._pattern.match(url))

    async def fetch(self, url: str) -> FetchedPage:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=20.0)
        try:
            data = await get_json(self._client, url, None, brake=self._brake, sleeper=self._sleep)
        except SearchError as err:
            reason: SkipReason = "timeout" if err.kind == "timeout" else "error"
            if err.kind == "rate_limited":
                reason = "blocked"
            return FetchedPage(url=url, final_url=url, status=err.status, reason=reason)
        text = "\n".join(review_lines(data))
        if not text:
            return FetchedPage(url=url, final_url=url, status=200, reason="no_content")
        return FetchedPage(
            url=url,
            final_url=url,
            text=text,
            status=200,
            content_type="application/json",
            title="Reviews",
            content_hash=hashlib.sha256(text.encode("utf-8")).hexdigest(),
            bytes_read=len(text.encode("utf-8")),
        )
