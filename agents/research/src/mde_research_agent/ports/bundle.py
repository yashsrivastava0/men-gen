"""The outside world of a book run in one hand: the two seams (search and fetch), the store search and the picture reader."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field

from mde_research_agent.ports.fetch import FetchPort, PicturePort
from mde_research_agent.ports.search import SearchPort


@dataclass
class BookPorts:
    search: SearchPort  # the first service, with its reserve behind it
    fetch: FetchPort  # the first reader, with our own fetcher behind it
    store: SearchPort | None = (
        None  # the app store search: a SearchPort whose hits carry facts and pictures
    )
    pictures: PicturePort | None = None
    site: FetchPort | None = (
        None  # our own look at a site, to see whether a link of the book still opens
    )
    notes: list[str] = field(
        default_factory=list
    )  # what the trace must say: "Keenable has no key: ..."
    check: Callable[[], Awaitable[str]] | None = None  # "" when a search works, else why none does
    closers: list[Callable[[], Awaitable[None]]] = field(default_factory=list)

    async def aclose(self) -> None:
        for close in self.closers:
            await close()
