"""What Spec finds by the entry point ``mde.spec.verify.book``."""

from __future__ import annotations

from collections.abc import Sequence

from mde_spec_core.book import Book
from mde_spec_core.verify_port import BookAsk, BookReview, PortCallSpec
from mde_verify_agent.book.calls import CALLS
from mde_verify_agent.book.review import review


class Verifier:
    @property
    def calls(self) -> Sequence[PortCallSpec]:
        return CALLS

    async def review(self, book: Book, ask: BookAsk) -> BookReview:
        return await review(book, ask)


def build() -> Verifier:
    return Verifier()
