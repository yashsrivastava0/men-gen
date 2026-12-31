"""Keenable: ``POST /v1/search`` and ``POST /v1/fetch`` over plain ``httpx`` (https://docs.keenable.ai/llms.txt, read
2026-12-24).

:class:`KeenableClient` is what search and page reading share: the key, one brake of 10 calls a second, and what a
failure means for every later call:

* ``401``: the key is wrong. It is not tried again, by any later call either, and ``notes`` says so: the search goes to
  the reserve and our own fetcher reads the pages. There is no call without a key.
* ``402`` (credits used up) and a ``403`` that is about the key: not tried again, by any later call either.
* ``429``: wait ``Retry-After`` (at most 30 s), at most 3 tries.

Search applies: ``site`` (from ``restrict`` domains; several become ``site:`` operators in the query),
``exclude_domains``, ``published_after`` (from the recency window), ``snippet_max_length``, ``objective``. There is no
country or language setting, so a requested one is reported as ``locale_weak``. No error text of the service goes into
a message or a log.
"""

from __future__ import annotations

import asyncio
import math
import time
from collections import deque
from collections.abc import Awaitable, Callable
from datetime import date
from typing import Any

import httpx

from mde_research_agent.adapters.search.common import (
    Secret,
    check_key,
    clamp_results,
    clean_query,
    default_today,
    effective_recency_months,
    load_prices,
    normalize_domains,
    parse_published,
    parse_retry_after,
    price_int,
    quote_phrase,
    subtract_months,
    text_of,
    transport_error,
)
from mde_research_agent.ports.search import (
    Capabilities,
    SearchError,
    SearchHit,
    SearchRequest,
    SearchResult,
)
from mde_research_agent.spend.credits import key_fingerprint

KEENABLE_BASE_URL = "https://api.keenable.ai"
CALLS_PER_SECOND = 10
MAX_TRIES = 3
RETRY_AFTER_CAP_S = 30.0
MAX_RESULTS = 50
OBJECTIVE_CHARS = 1000
SNIPPET_MIN, SNIPPET_MAX = 180, 10_000
NOTE_NO_KEY = (
    "Keenable has no key: the next search service is used and our own fetcher reads the pages"
)
NOTE_BAD_KEY = (
    "Keenable refused the key: the next search service is used and our own fetcher reads the pages"
)
# 4xx codes that are about one page or one request, not about the key
_NOT_THE_KEY = ("target_", "private_url", "public_domain", "invalid_")

CAPABILITIES = Capabilities(domain_restrict=True, exact_match=True, time_range=True)

Sleeper = Callable[[float], Awaitable[None]]


class Brake:
    """At most ``calls`` starts in any ``per_s`` seconds; the others wait."""

    def __init__(
        self,
        calls: int,
        per_s: float,
        *,
        clock: Callable[[], float] = time.monotonic,
        sleeper: Sleeper = asyncio.sleep,
    ) -> None:
        self._calls, self._per = calls, per_s
        self._clock, self._sleep = clock, sleeper
        self._starts: deque[float] = deque()
        self._lock = asyncio.Lock()

    async def wait(self) -> None:
        async with self._lock:
            while True:
                now = self._clock()
                while self._starts and now - self._starts[0] >= self._per:
                    self._starts.popleft()
                if len(self._starts) < self._calls:
                    self._starts.append(now)
                    return
                await self._sleep(self._per - (now - self._starts[0]))


class KeenableClient:
    """One per run or app: shared by :class:`KeenableSearch` and the page reader."""

    def __init__(
        self,
        api_key: str,
        *,
        client: httpx.AsyncClient,
        base_url: str = KEENABLE_BASE_URL,
        timeout_s: float = 30.0,
        clock: Callable[[], float] = time.monotonic,
        sleeper: Sleeper = asyncio.sleep,
        on_note: Callable[[str], None] | None = None,
    ) -> None:
        self._key = Secret(api_key)
        self.fingerprint = key_fingerprint(api_key)
        self._client = client
        self._base = base_url.rstrip("/")
        self._timeout = timeout_s
        self._sleep = sleeper
        self._brake = Brake(CALLS_PER_SECOND, 1.0, clock=clock, sleeper=sleeper)
        self._note = on_note
        self.key_refused = False
        self.down: str = ""  # "quota" or "auth": nothing more is asked
        self._confirmed = False  # the key was accepted once
        self._probe = asyncio.Lock()
        self.notes: list[str] = []

    def __repr__(self) -> str:
        return f"KeenableClient(down={self.down!r})"

    def _tell(self, note: str) -> None:
        self.notes.append(note)
        if self._note is not None:
            self._note(note)

    async def post(self, path: str, body: dict[str, Any]) -> Any:
        """The JSON of a ``200``. Raises ``SearchError``."""
        self._switched_off()
        if self._confirmed:
            return await self._post(path, body)
        # Until the key was accepted once, calls go one at a time: a wrong key is then sent only once.
        async with self._probe:
            self._switched_off()
            return await self._post(path, body)

    def _switched_off(self) -> None:
        if self.down:
            raise SearchError(
                "quota" if self.down == "quota" else "auth", "Keenable is switched off"
            )

    async def _post(self, path: str, body: dict[str, Any]) -> Any:
        for attempt in range(1, MAX_TRIES + 1):
            await self._brake.wait()
            response = await self._send(path, body)
            status = response.status_code
            if 200 <= status < 300:
                self._confirmed = True
                try:
                    return response.json()
                except ValueError as exc:
                    raise SearchError(
                        "bad_response", "Keenable answered without JSON", status=status
                    ) from exc
            code = _error_code(response)
            if status == 401:
                if not self.key_refused:
                    self.key_refused, self.down = True, "auth"
                    self._tell(NOTE_BAD_KEY)
                raise SearchError("auth", "Keenable refused the key", status=status)
            if status == 429:
                wait = parse_retry_after(response.headers.get("retry-after"))
                if attempt < MAX_TRIES and code != "public_domain_requires_api_key":
                    await self._sleep(min(wait if wait is not None else 1.0, RETRY_AFTER_CAP_S))
                    continue
                raise SearchError(
                    "rate_limited",
                    "Keenable: too many requests",
                    status=status,
                    retry_after=wait,
                )
            raise self._error(status, code)
        raise SearchError("rate_limited", "Keenable: too many requests")  # pragma: no cover

    def _error(self, status: int, code: str) -> SearchError:
        if status == 402:
            self.down = "quota"
            return SearchError("quota", "Keenable: the credits are used up", status=status)
        if status in (401, 403) and not code.startswith(_NOT_THE_KEY):
            self.down = "auth"
            return SearchError("auth", "Keenable refused access", status=status)
        kind = "bad_request" if 400 <= status < 500 else "http_error"
        return PageRefused(kind, f"Keenable answered HTTP {status}", status=status, code=code)

    async def _send(self, path: str, body: dict[str, Any]) -> httpx.Response:
        headers = {"Accept": "application/json", "X-API-Key": check_key(self._key)}
        url = f"{self._base}{path}"
        try:
            return await self._client.post(
                url, json=body, headers=headers, timeout=self._timeout, follow_redirects=False
            )
        except (httpx.HTTPError, httpx.InvalidURL, TimeoutError) as exc:
            raise transport_error("Keenable", exc) from None


class PageRefused(SearchError):
    """A call that failed with a status of its own; ``code`` is the service's machine code."""

    def __init__(self, kind: Any, message: str, *, status: int, code: str) -> None:
        super().__init__(kind, message, status=status)
        self.code = code


def _error_code(response: httpx.Response) -> str:
    try:
        data = response.json()
    except ValueError:
        return ""
    code = data.get("code") if isinstance(data, dict) else None
    return code[:60] if isinstance(code, str) else ""


def usage_of(entry: object) -> tuple[int, int, bool]:
    """``(credits, micros, reported)`` of one ``usage`` object. Money is booked only when it was paid from the balance."""
    usage = entry.get("usage") if isinstance(entry, dict) else None
    if not isinstance(usage, dict):
        return 0, 0, False
    raw = usage.get("credits")
    if (
        isinstance(raw, bool)
        or not isinstance(raw, int | float)
        or not math.isfinite(raw)
        or raw < 0
    ):
        return 0, 0, False
    credits = math.ceil(raw)
    micros = 0
    if usage.get("paid") is True:
        micros = credits * price_int(load_prices()["keenable"], "micros_per_credit")
    return credits, micros, True


class KeenableSearch:
    """``SearchPort`` over Keenable. Only ``SearchError`` escapes ``search``."""

    name = "keenable"
    capabilities = CAPABILITIES

    def __init__(
        self, client: KeenableClient, *, today: Callable[[], date] = default_today
    ) -> None:
        self.client = client
        self._today = today

    def key_fingerprint(self) -> str | None:
        return self.client.fingerprint

    def __repr__(self) -> str:
        return f"KeenableSearch({self.client!r})"

    def _plan(self, request: SearchRequest) -> tuple[dict[str, Any], dict[str, str], bool]:
        query = clean_query(request.query)
        if not query:
            raise SearchError("bad_request", "the query is empty")
        applied: dict[str, str] = {}
        if request.exact:
            query = quote_phrase(query)
            applied["exact"] = "quotes"
        body: dict[str, Any] = {
            "max_results": clamp_results(request.max_results, low=1, high=MAX_RESULTS)
        }
        if request.domain_mode == "restrict":
            sites = normalize_domains(request.domains, limit=10)
            if len(sites) == 1:
                body["site"] = sites[0]
            elif sites:
                query += " " + " OR ".join(f"site:{d}" for d in sites)
            if sites:
                applied["domain_mode"] = "restrict"
                applied["domains"] = ",".join(sites)
                if len(sites) > 1:
                    applied["domains_as"] = "site: operators in the query"
        excluded = normalize_domains(request.exclude_domains, limit=1000)
        if excluded:
            body["exclude_domains"] = list(excluded)
            applied["exclude_domains"] = ",".join(excluded)
        months = effective_recency_months(request)
        if months is not None:
            body["published_after"] = subtract_months(self._today(), months).isoformat()
            applied["recency"] = f"{months}m"
        if request.snippet_chars > 0:
            body["snippet_max_length"] = max(SNIPPET_MIN, min(request.snippet_chars, SNIPPET_MAX))
        if request.objective:
            body["objective"] = clean_query(request.objective)[:OBJECTIVE_CHARS]
        body["query"] = query
        weak = bool(request.country or request.language)
        if weak:
            applied["locale"] = "not supported: the words of the query carry it"
        return body, applied, weak

    async def search(self, request: SearchRequest) -> SearchResult:
        started = time.monotonic()
        try:
            body, applied, weak = self._plan(request)
            data = await self.client.post("/v1/search", body)
            hits = self._hits(data, body["max_results"])
        except SearchError:
            raise
        except Exception as exc:  # the port's promise: nothing else gets out
            raise SearchError("bad_response", type(exc).__name__) from None
        credits, micros, reported = usage_of(data)
        return SearchResult(
            hits=hits,
            provider=self.name,
            cost_micros=micros,
            applied=applied,
            locale_weak=weak,
            latency_ms=int((time.monotonic() - started) * 1000),
            credits=credits if reported else None,  # without a count the price table is used
        )

    def _hits(self, data: object, limit: int) -> tuple[SearchHit, ...]:
        if not isinstance(data, dict) or not isinstance(data.get("results"), list):
            raise SearchError("bad_response", "Keenable answered without a results list")
        today = self._today()
        hits: list[SearchHit] = []
        for item in data["results"]:
            if not isinstance(item, dict) or not (url := text_of(item.get("url"))):
                continue
            hits.append(
                SearchHit(
                    url=url,
                    title=text_of(item.get("title")),
                    snippet=text_of(item.get("snippet")),
                    published=parse_published(item.get("published_at"), today),
                    rank=len(hits) + 1,
                )
            )
            if len(hits) >= limit:
                break
        return tuple(hits)
