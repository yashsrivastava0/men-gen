"""The one ``FetchPort`` of a book run: reviews, pictures, the page reader, then our own reader.

A picture must come from our own reader, because a page reader turns it into text. An address that ends like a picture,
or that a page listed among its pictures, goes there first. For any other address a bare answer (no title, links or
pictures) may be exactly such text, so our own reader is asked whether it is a picture.
"""

from __future__ import annotations

from typing import Any
from urllib.parse import urlsplit

from mde_research_agent.adapters.fetch.pictures import looks_like_picture
from mde_research_agent.adapters.fetch.reviews import ReviewReader
from mde_research_agent.ports.fetch import FetchedPage, FetchPort

MIN_TEXT = 200


class CombinedFetch:
    def __init__(
        self,
        *,
        pages: FetchPort,
        reader: FetchPort | None = None,
        reviews: ReviewReader | None = None,
    ) -> None:
        self.pages = pages
        self.reader = reader
        self.reviews = reviews
        self._pictures: set[str] = set()  # picture addresses that pages told us about

    def remember_pictures(self, urls: Any) -> None:
        self._pictures.update(urls)

    async def fetch(self, url: str) -> FetchedPage:
        page = await self._fetch(url)
        self.remember_pictures(i.url for i in page.images)
        return page

    async def _fetch(self, url: str) -> FetchedPage:
        if self.reviews is not None and self.reviews.handles(url):
            return await self.reviews.fetch(url)
        if self.reader is None:
            return await self.pages.fetch(url)
        if looks_like_picture(url) or url in self._pictures:
            direct = await self.pages.fetch(url)
            # a web page with a picture's name is still a page: the reader may read it
            if direct.picture or not direct.content_type.startswith("text/html"):
                return direct
        first = await self.reader.fetch(url)
        if first.ok and len(first.text) >= MIN_TEXT and not _bare(first):
            return first
        if first.reason == "private":
            return first
        second = await self.pages.fetch(url)
        if second.picture:
            return second
        if first.ok and (not second.ok or len(second.text) <= len(first.text)):
            return first
        return second


def _bare(page: FetchedPage) -> bool:
    """No title, link or picture and no file ending: what a reader gives for a picture without one."""
    last = urlsplit(page.final_url).path.rsplit("/", 1)[-1]
    return not (page.title or page.links or page.images) and "." not in last
