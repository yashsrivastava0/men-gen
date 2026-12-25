"""The free app-store search as a ``SearchPort``: every hit carries ``SearchHit.store`` (``StoreFacts``).

No key. A country is sent only when the request has one; without it the service's own default applies and ``applied``
says so. Language cannot be set. The service asks for few calls a minute, so one brake is shared with the review reader.
"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from datetime import date
from typing import Any

import httpx

from mde_research_agent.adapters.keenable import NEUTRAL_USER_AGENT, Brake
from mde_research_agent.adapters.search.common import (
    clamp_results,
    clean_query,
    default_today,
    error_from_response,
    normalize_country_code,
    parse_published,
    text_of,
    transport_error,
)
from mde_research_agent.adapters.services import AppStoreSpec, app_store
from mde_research_agent.domain.book_work import StoreFacts
from mde_research_agent.ports.search import (
    Capabilities,
    SearchError,
    SearchHit,
    SearchRequest,
    SearchResult,
)

STORE_BRAKE = Brake(gap_s=app_store().min_seconds_between_calls)
MAX_APPS = 25
TRIES = 3
RETRY_STATUS = frozenset({403, 429, 500, 502, 503, 504})  # 403 is how this service says "too fast"


async def get_json(
    client: httpx.AsyncClient,
    url: str,
    params: dict[str, str] | None,
    *,
    brake: Brake,
    sleeper: Callable[[float], Awaitable[None]],
    timeout_s: float = 20.0,
) -> Any:
    """One braked GET with a few tries. Raises ``SearchError``."""
    for attempt in range(1, TRIES + 1):
        await brake.wait()
        try:
            response = await client.get(
                url,
                params=params,
                headers={"User-Agent": NEUTRAL_USER_AGENT},
                timeout=timeout_s,
                follow_redirects=False,
            )
        except (httpx.HTTPError, TimeoutError) as exc:
            if attempt == TRIES:
                raise transport_error("app store", exc) from exc
        else:
            if 200 <= response.status_code < 300:
                try:
                    return response.json()
                except ValueError as exc:
                    raise SearchError("bad_response", "the app store sent no JSON") from exc
            if response.status_code not in RETRY_STATUS or attempt == TRIES:
                if response.status_code in (403, 429):
                    raise SearchError("rate_limited", "the app store asks to slow down")
                raise error_from_response("app store", response, None)
            if response.status_code in (
                403,
                429,
            ):  # it counts by the minute, and for everyone at this address
                brake.hold(20.0 * attempt)
                continue
        await sleeper(5.0 * attempt)
    raise AssertionError("unreachable")  # pragma: no cover


class StoreSearch:
    capabilities = Capabilities(country=True)

    def __init__(
        self,
        *,
        client: httpx.AsyncClient | None = None,
        spec: AppStoreSpec | None = None,
        brake: Brake | None = None,
        sleeper: Callable[[float], Awaitable[None]] = asyncio.sleep,
        today: Callable[[], date] = default_today,
    ) -> None:
        self.spec = spec or app_store()
        self.name = self.spec.name
        self._client = client
        self._owns_client = client is None
        self._brake = brake or STORE_BRAKE
        self._sleep = sleeper
        self._today = today

    async def aclose(self) -> None:
        if self._owns_client and self._client is not None:
            client, self._client = self._client, None
            await client.aclose()

    async def search(self, request: SearchRequest) -> SearchResult:
        try:
            return await self._search(request)
        except SearchError:
            raise
        except Exception as exc:
            raise SearchError("bad_response", f"app store failed ({type(exc).__name__})") from exc

    async def _search(self, request: SearchRequest) -> SearchResult:
        query = clean_query(request.query)
        if not query:
            raise SearchError("bad_request", "the query is empty")
        limit = clamp_results(request.max_results, low=1, high=MAX_APPS)
        params = {"term": query, "entity": "software", "limit": str(limit)}
        applied: dict[str, str] = {}
        country = normalize_country_code(request.country)
        if country:
            params["country"] = country
            applied["country"] = country
        else:
            applied["country"] = "not set: the store's own default"
        if request.language:
            applied["language"] = "not applied"
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=20.0)
        started = time.monotonic()
        data = await get_json(
            self._client, self.spec.search_url, params, brake=self._brake, sleeper=self._sleep
        )
        rows = data.get("results") if isinstance(data, dict) else None
        if not isinstance(rows, list):
            raise SearchError("bad_response", "the app store answered without a results list")
        hits: list[SearchHit] = []
        for row in rows[:limit]:
            facts = self._facts(row, country)
            if facts is None:
                continue
            hits.append(
                SearchHit(
                    url=facts.url,
                    title=facts.name,
                    snippet=" ".join(facts.description.split())[:300],
                    published=parse_published(facts.updated, self._today()),
                    rank=len(hits) + 1,
                    store=facts,
                )
            )
        return SearchResult(
            hits=tuple(hits),
            provider=self.name,
            applied=applied,
            locale_weak=bool(request.language),
            latency_ms=int((time.monotonic() - started) * 1000),
        )

    def _facts(self, row: object, country: str | None) -> StoreFacts | None:
        if not isinstance(row, dict):
            return None
        app_id = row.get("trackId")
        name, url = text_of(row.get("trackName")), text_of(row.get("trackViewUrl"))
        if isinstance(app_id, bool) or not isinstance(app_id, int) or not name or not url:
            return None
        rating, count = row.get("averageUserRating"), row.get("userRatingCount")
        template = self.spec.review_url_country if country else self.spec.review_url
        return StoreFacts(
            store=self.name,
            store_id=str(app_id),
            name=name,
            maker=text_of(row.get("sellerName")) or text_of(row.get("artistName")),
            url=url,
            description=text_of(row.get("description")),
            category=text_of(row.get("primaryGenreName")),
            rating=f"{rating:.1f}" if isinstance(rating, (int, float)) and rating > 0 else "",
            ratings=count if isinstance(count, int) and count > 0 else 0,
            screenshots=_urls(row.get("screenshotUrls")) or _urls(row.get("ipadScreenshotUrls")),
            updated=text_of(row.get("currentVersionReleaseDate"))[:10],
            languages=[
                c.lower() for c in row.get("languageCodesISO2A") or () if isinstance(c, str)
            ],
            site=text_of(row.get("sellerUrl")),
            review_urls=[template.format(id=app_id, country=country or "")],
        )


def _urls(value: object) -> list[str]:
    if not isinstance(value, list):
        return []
    return [u for u in value if isinstance(u, str) and u.startswith(("https://", "http://"))]
