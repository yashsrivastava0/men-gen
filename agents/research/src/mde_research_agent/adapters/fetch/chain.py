"""The reading order of a book run: a reviews address goes to its own reader; every other page to the first reader, and
to our own fetcher when the first one gives nothing."""

from __future__ import annotations

from mde_research_agent.adapters.search.app_store import AppStoreReviews
from mde_research_agent.ports.fetch import FetchedPage, FetchPort, SkipReason

# "gone", "private" and "a login is needed" are answers; these are worth a second reader
SECOND_TRY: frozenset[SkipReason] = frozenset({"error", "blocked", "no_content", "timeout"})


class ChainFetch:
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
        if page.ok or self.fallback is None or page.reason not in SECOND_TRY:
            return page
        other = await self.fallback.fetch(url)
        return other if other.ok else page
