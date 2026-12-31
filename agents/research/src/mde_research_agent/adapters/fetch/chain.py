"""The reading order of a book run: a reviews address goes to its own reader; every other page to the first reader, and
to our own fetcher when the first one gives nothing."""

from __future__ import annotations

import asyncio

from mde_research_agent.adapters.search.app_store import AppStoreReviews
from mde_research_agent.ports.fetch import FetchedPage, FetchPort, SkipReason

# "gone", "private" and "a login is needed" are answers; these are worth a second reader
SECOND_TRY: frozenset[SkipReason] = frozenset({"error", "blocked", "no_content", "timeout"})


CHECK_SECONDS = 8.0  # how long a finished page still waits for the look at the site itself


class ChainFetch:
    """Both readers start at once, so the look at the site costs no time of its own. ``fallback`` also looks whether the page still stands on its site: a reader may answer from a copy it kept, and a link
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
        if self.fallback is None:
            return await self.first.fetch(url)
        own = asyncio.ensure_future(self.fallback.fetch(url))
        try:
            page = await self.first.fetch(url)
            if page.ok:
                return await self._if_it_still_stands(page, own)
            if page.reason not in SECOND_TRY:
                return page
            other = await own
            return other if other.ok else page
        finally:
            own.cancel()

    async def _if_it_still_stands(
        self, page: FetchedPage, own: asyncio.Future[FetchedPage]
    ) -> FetchedPage:
        done, _ = await asyncio.wait({own}, timeout=CHECK_SECONDS)
        if not done:
            return page
        seen = own.result()
        return seen if seen.reason == "not_found" else page
