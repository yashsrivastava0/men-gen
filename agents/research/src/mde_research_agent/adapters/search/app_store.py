"""The app store search and its reviews (Apple's iTunes Search API and review feed; free, no key).

:class:`AppStoreSearch` is a ``SearchPort``: one hit per app, with its iPhone screenshots in ``images`` and plain facts
under the names of ``ports/search.py``. ``facts["reviews"]`` is the address of its newest reviews, which
:class:`AppStoreReviews` (a ``FetchPort``) reads back as one page of lines (``domain.reviews``). Apple allows about 20
calls a minute: both share one :class:`AppStoreService`, which waits instead of failing, and backs off on 403 and 429.
"""

from __future__ import annotations

import asyncio
import re
import time
from collections.abc import Awaitable, Callable
from typing import Any
from urllib.parse import urlsplit

import httpx

from mde_research_agent.adapters.fetch.extract import content_hash
from mde_research_agent.adapters.search.common import (
    clamp_results,
    clean_query,
    default_today,
    normalize_country_code,
    parse_published,
    parse_retry_after,
    text_of,
    transport_error,
)
from mde_research_agent.adapters.search.keenable import Brake
from mde_research_agent.adapters.services import StoreSearch, store_search
from mde_research_agent.domain.reviews import Review, render
from mde_research_agent.ports.fetch import FetchedPage
from mde_research_agent.ports.search import (
    Capabilities,
    SearchError,
    SearchHit,
    SearchRequest,
    SearchResult,
)

MAX_RESULTS = 50
MAX_TRIES = 3
BACKOFF_S = (5.0, 20.0)
RETRY_AFTER_CAP_S = 60.0
REVIEWS_TITLE = "Customer reviews"
PICTURE_BOX = "600x1300"  # the longest sides a store picture is asked for in, in pixels
_REVIEWS_PATH = "/rss/customerreviews/"


def reviews_url(base_url: str, country: str, app_id: str) -> str:
    return f"{base_url}/{country}{_REVIEWS_PATH}id={app_id}/sortBy=mostRecent/json"


def is_reviews_url(url: str, base_url: str = "") -> bool:
    host = urlsplit(base_url or store_search().base_url).netloc
    parts = urlsplit(url)
    return parts.netloc == host and _REVIEWS_PATH in parts.path


class AppStoreService:
    """The one door to the store: its address, its brake and its back-off."""

    def __init__(
        self,
        client: httpx.AsyncClient,
        *,
        config: StoreSearch | None = None,
        timeout_s: float = 20.0,
        clock: Callable[[], float] = time.monotonic,
        sleeper: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self.config = config or store_search()
        self._client = client
        self._timeout = timeout_s
        self._sleep = sleeper
        self._brake = Brake(self.config.calls_per_minute, 60.0, clock=clock, sleeper=sleeper)

    async def get_json(self, url: str, params: dict[str, str] | None = None) -> Any:
        for attempt in range(1, MAX_TRIES + 1):
            await self._brake.wait()
            try:
                response = await self._client.get(
                    url, params=params, timeout=self._timeout, follow_redirects=False
                )
            except (httpx.HTTPError, httpx.InvalidURL, TimeoutError) as exc:
                raise transport_error("app store", exc) from None
            status = response.status_code
            if status in (403, 429):
                wait = parse_retry_after(response.headers.get("retry-after"))
                if attempt < MAX_TRIES:
                    await self._sleep(
                        min(wait if wait is not None else BACKOFF_S[attempt - 1], RETRY_AFTER_CAP_S)
                    )
                    continue
                raise SearchError("rate_limited", "the app store asks to slow down", status=status)
            if not 200 <= status < 300:
                raise SearchError(
                    "http_error", f"the app store answered HTTP {status}", status=status
                )
            try:
                return response.json()
            except ValueError as exc:
                raise SearchError("bad_response", "the app store answered without JSON") from exc
        raise SearchError("rate_limited", "the app store asks to slow down")  # pragma: no cover


class AppStoreSearch:
    name = "app_store"
    capabilities = Capabilities(country=True)

    def __init__(self, service: AppStoreService) -> None:
        self.service = service
        self.name = service.config.name

    async def search(self, request: SearchRequest) -> SearchResult:
        query = clean_query(request.query)
        if not query:
            raise SearchError("bad_request", "the query is empty")
        config = self.service.config
        asked = normalize_country_code(request.country)
        country = asked or config.shelf
        applied = {
            "country": country
            if asked
            else f"{country} (no country asked: the store's largest shelf)"
        }
        limit = clamp_results(request.max_results, low=1, high=MAX_RESULTS)
        started = time.monotonic()
        try:
            data = await self.service.get_json(
                f"{config.base_url}/search",
                {"term": query, "entity": "software", "country": country, "limit": str(limit)},
            )
            hits = self._hits(data, country, limit)
        except SearchError:
            raise
        except Exception as exc:  # the port's promise: nothing else gets out
            raise SearchError("bad_response", type(exc).__name__) from None
        return SearchResult(
            hits=hits,
            provider=self.name,
            applied=applied,
            locale_weak=bool(request.language),
            latency_ms=int((time.monotonic() - started) * 1000),
            credits=0,
        )

    def _hits(self, data: object, country: str, limit: int) -> tuple[SearchHit, ...]:
        if not isinstance(data, dict) or not isinstance(data.get("results"), list):
            raise SearchError("bad_response", "the app store answered without a results list")
        config = self.service.config
        hits: list[SearchHit] = []
        for item in data["results"]:
            if not isinstance(item, dict):
                continue
            url = text_of(item.get("trackViewUrl")).split("?")[0]
            name = text_of(item.get("trackName"))
            app_id = str(item.get("trackId") or "")
            if not (url and name and app_id.isdigit()):
                continue
            rating, ratings = item.get("averageUserRating"), item.get("userRatingCount")
            devices = [
                kind
                for kind, key in (("iphone", "screenshotUrls"), ("ipad", "ipadScreenshotUrls"))
                if item.get(key)
            ]
            facts = {
                "app_id": app_id,
                "name": name,
                "maker": text_of(item.get("sellerName")) or text_of(item.get("artistName")),
                "rating": f"{rating:.1f}" if isinstance(rating, int | float) else "",
                "ratings": str(ratings) if isinstance(ratings, int) else "0",
                "country": country,
                "platforms": ", ".join(devices) or "iphone",
                "site": text_of(item.get("sellerUrl")),
                "reviews": reviews_url(config.base_url, country, app_id),
            }
            shots = item.get("screenshotUrls")
            hits.append(
                SearchHit(
                    url=url,
                    title=name,
                    snippet=text_of(item.get("description"))[: config.snippet_chars],
                    published=parse_published(
                        item.get("currentVersionReleaseDate"), default_today()
                    ),
                    rank=len(hits) + 1,
                    images=tuple(_readable_size(u) for u in shots if isinstance(u, str))
                    if isinstance(shots, list)
                    else (),
                    facts=facts,
                )
            )
            if len(hits) >= limit:
                break
        return tuple(hits)


_THUMBNAIL = re.compile(r"/\d+x\d+bb(\.\w+)$")


def _readable_size(url: str) -> str:
    """The store names small thumbnails (221 x 480 for a phone) on which no button can be read. The same address with a larger
    box brings the same picture in a size one can read; an address of another shape stays as it is."""
    return _THUMBNAIL.sub(rf"/{PICTURE_BOX}bb\1", url)


def _label(entry: dict[str, Any], key: str) -> str:
    value = entry.get(key)
    return text_of(value.get("label")) if isinstance(value, dict) else ""


def parse_reviews(data: object) -> list[Review]:
    """The reviews of the store's feed; entries without stars (the app's own entry) are left out."""
    feed = data.get("feed") if isinstance(data, dict) else None
    entries = feed.get("entry") if isinstance(feed, dict) else None
    if isinstance(entries, dict):
        entries = [entries]  # the feed gives a single review as an object, not a list
    out: list[Review] = []
    for entry in entries if isinstance(entries, list) else []:
        if not isinstance(entry, dict):
            continue
        stars = _label(entry, "im:rating")
        if stars not in ("1", "2", "3", "4", "5"):
            continue
        title, body = _label(entry, "title"), _label(entry, "content")
        text = " ".join(f"{title}. {body}".split()) if title else " ".join(body.split())
        day = _label(entry, "updated")[:10]
        out.append(Review(int(stars), parse_published(day, default_today()), text))
    return out


class AppStoreReviews:
    """Reads a reviews address as a page. Never raises."""

    def __init__(self, service: AppStoreService) -> None:
        self.service = service

    def handles(self, url: str) -> bool:
        return is_reviews_url(url, self.service.config.base_url)

    async def fetch(self, url: str) -> FetchedPage:
        if not self.handles(url):
            return FetchedPage(url=url, final_url=url, reason="unsupported")
        try:
            data = await self.service.get_json(url)
            text = render(parse_reviews(data))
        except SearchError as exc:
            reason = {"timeout": "timeout", "rate_limited": "blocked"}.get(exc.kind, "error")
            return FetchedPage(url=url, final_url=url, status=exc.status, reason=reason)  # type: ignore[arg-type]
        except Exception:  # the promise is: never raises
            return FetchedPage(url=url, final_url=url, reason="error")
        if not text:
            return FetchedPage(
                url=url, final_url=url, status=200, title=REVIEWS_TITLE, reason="no_content"
            )
        return FetchedPage(
            url=url,
            final_url=url,
            text=text,
            status=200,
            content_type="text/plain",
            title=REVIEWS_TITLE,
            text_source="provider",
            content_hash=content_hash(text),
            bytes_read=len(text.encode("utf-8")),
        )
