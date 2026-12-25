"""The reading order of a book run: a reviews address goes to its own reader; every other page to the first reader, and
to our own fetcher when the first one gives nothing."""

from __future__ import annotations

import asyncio

from mde_research_agent.adapters.search.app_store import AppStoreReviews
from mde_research_agent.ports.fetch import FetchedPage, FetchPort, SkipReason

# "gone", "private" and "a login is needed" are answers; these are worth a second reader
SECOND_TRY: frozenset[SkipReason] = frozenset({"error", "blocked", "no_content", "timeout"})


CHECK_SECONDS = 8.0  # how long a finished page waits for the look at the site itself


class ChainFetch:
    """``fallback`` also looks whether the page still stands on its site: a reader may answer from a copy it kept, and a link
    in the book that leads nowhere helps nobody. Only "not found" counts; a site that refuses our look stays."""

    def __init__(
        self,
        first: FetchPort,
        fallback: FetchPort | None = None,
        reviews: AppStoreReviews | None = None,
    ) -> None:
        self.first, self.fallback, self.reviews = first, fallback, reviews

    async def fetch(self, url: str) -> FetchedPage:
        if self.reviews is not None and self.reviews.handles(url):
            return await self.reviews.fetch(url)
        page = await self.first.fetch(url)
        if self.fallback is None:
            return page
        if page.ok:
            return await self._if_it_still_stands(url, page, self.fallback)
        if page.reason not in SECOND_TRY:
            return page
        other = await self.fallback.fetch(url)
        return other if other.ok else page

    async def _if_it_still_stands(self, url: str, page: FetchedPage, own: FetchPort) -> FetchedPage:
        try:
            seen = await asyncio.wait_for(own.fetch(url), CHECK_SECONDS)
        except TimeoutError:
            return page
        return seen if seen.reason == "not_found" else page
