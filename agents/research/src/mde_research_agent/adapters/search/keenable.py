"""Keenable search as a ``SearchPort``.

The service has no setting for country or language, so a request that asks for one is answered with ``locale_weak`` and
says so in ``applied``: the words of the query have to do that work. Site restriction, excluded hosts, the purpose of the
search (``objective``) and a publish date are passed on.
"""

from __future__ import annotations

import math
from collections.abc import Callable
from datetime import date
from typing import Any

from mde_research_agent.adapters.keenable import KeenableClient
from mde_research_agent.adapters.search.common import (
    clamp_results,
    clean_query,
    default_today,
    effective_recency_months,
    load_prices,
    normalize_domains,
    parse_published,
    price_int,
    quote_phrase,
    subtract_months,
    text_of,
)
from mde_research_agent.ports.search import (
    Capabilities,
    SearchError,
    SearchHit,
    SearchRequest,
    SearchResult,
)

SNIPPET_CHARS = 1_000
MAX_SITES = 10
MAX_EXCLUDED = 100
CAPABILITIES = Capabilities(domain_restrict=True, exact_match=True, time_range=True)


class KeenableSearch:
    name = "keenable"
    capabilities = CAPABILITIES

    def __init__(
        self, client: KeenableClient, *, today: Callable[[], date] = default_today
    ) -> None:
        self.client = client
        self._today = today

    def key_fingerprint(self) -> str | None:
        return self.client.fingerprint

    async def aclose(self) -> None:
        await self.client.aclose()

    async def search(self, request: SearchRequest) -> SearchResult:
        try:
            return await self._search(request)
        except SearchError:
            raise
        except Exception as exc:  # the port promises that only SearchError escapes
            raise SearchError("bad_response", f"Keenable failed ({type(exc).__name__})") from exc

    def _body(self, request: SearchRequest) -> tuple[dict[str, Any], dict[str, str], bool]:
        query = clean_query(request.query)
        if not query:
            raise SearchError("bad_request", "the query is empty")
        applied: dict[str, str] = {}
        body: dict[str, Any] = {
            "max_results": clamp_results(request.max_results, low=1, high=50),
            "snippet_max_length": SNIPPET_CHARS,
        }
        if request.exact:
            query = quote_phrase(query)
            applied["exact"] = "true"
        if request.domain_mode == "restrict":
            domains = normalize_domains(request.domains, limit=MAX_SITES)
            if domains:
                if len(domains) == 1:
                    body["site"] = domains[0]
                else:  # more than one site goes into the query as operators
                    query = f"({' OR '.join(f'site:{d}' for d in domains)}) {query}"
                applied["domain_mode"] = "restrict"
                applied["domains"] = ",".join(domains)
        excluded = normalize_domains(request.exclude_domains, limit=MAX_EXCLUDED)
        if excluded:
            body["exclude_domains"] = list(excluded)
            applied["exclude_domains"] = ",".join(excluded)
        objective = " ".join(request.objective.split())[:1000]
        if objective:
            body["objective"] = objective
            applied["objective"] = "true"
        months = effective_recency_months(request)
        if months is not None:
            body["published_after"] = subtract_months(self._today(), months).isoformat()
            applied["recency"] = f"{months}m"
        weak = bool(request.country or request.language)
        if weak:
            applied["locale"] = "not applied: the service has no country or language setting"
        body["query"] = query
        return body, applied, weak

    async def _search(self, request: SearchRequest) -> SearchResult:
        body, applied, weak = self._body(request)
        data, latency_ms, keyed = await self.client.post("/v1/search", body)
        rows = data.get("results") if isinstance(data, dict) else None
        if not isinstance(rows, list):
            raise SearchError("bad_response", "Keenable answered without a results list")
        today = self._today()
        hits: list[SearchHit] = []
        for row in rows:
            url = text_of(row.get("url")) if isinstance(row, dict) else ""
            if not url:
                continue
            hits.append(
                SearchHit(
                    url=url,
                    title=text_of(row.get("title")),
                    snippet=text_of(row.get("snippet")),
                    published=parse_published(row.get("published_at"), today),
                    rank=len(hits) + 1,
                )
            )
        credits, cost = billed(data.get("usage"), keyed)
        return SearchResult(
            hits=tuple(hits),
            provider=self.name,
            cost_micros=cost,
            applied=applied,
            locale_weak=weak,
            latency_ms=latency_ms,
            credits=credits,
        )


def billed(usage: object, keyed: bool) -> tuple[int | None, int]:
    """``(credits, micro-dollars)`` of one call. Keyless is free; money only for a call the service says was paid."""
    if not keyed:
        return 0, 0
    if not isinstance(usage, dict):
        return None, 0
    raw = usage.get("credits")
    if isinstance(raw, bool) or not isinstance(raw, (int, float)) or raw < 0:
        return None, 0
    credits = math.ceil(raw)
    price = price_int(load_prices()["keenable"], "micros_per_credit")
    return credits, credits * price if usage.get("paid") is True else 0
