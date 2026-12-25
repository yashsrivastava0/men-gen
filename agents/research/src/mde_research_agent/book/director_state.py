"""What a run has so far, saved after every step, so that a stopped run goes on where it was.

``Run.step`` does a step once: a finished one is read from the run folder, the numbers go on after those it gave, and
nothing is asked or paid again. A stop inside a step (the budget, an answer that is not there yet) goes through to the
caller; the calls, searches and pages of the unfinished step are saved on their own, so doing it again costs nothing.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Iterable
from typing import Any

from pydantic import Field

from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.domain.book import (
    AppProfile,
    LayoutReference,
    Line,
    MustHaveRow,
    Offer,
    ResearchBook,
)
from mde_research_agent.domain.book_work import (
    AppMaterial,
    CastApp,
    FindNote,
    GapQuestion,
    PageNote,
    PictureNote,
    Question,
    SearchNote,
    W,
    WorkList,
)

OF_EVIDENCE = (
    "cast",
    "material",
    "apps",
    "must_have",
    "finds",
    "layouts",
    "pages",
    "pictures",
    "gaps",
)


class Kept(W):
    """The parts a step made or changed. A part that is ``None`` was not touched by it."""

    notes: list[str] = Field(default_factory=list)
    kind_words: list[str] | None = None
    work: WorkList | None = None
    cast: list[CastApp] | None = None
    material: list[AppMaterial] | None = None
    apps: list[AppProfile] | None = None
    must_have: list[MustHaveRow] | None = None
    questions: list[Question] | None = None
    searches: list[SearchNote] | None = (
        None  # for the trail; the searches themselves lie in searches/
    )
    pages: list[PageNote] | None = None
    pictures: list[PictureNote] | None = None
    finds: list[FindNote] | None = None
    layouts: list[LayoutReference] | None = None
    gaps: list[GapQuestion] | None = None
    sheets: Sheets | None = None
    summary: list[Line] | None = None
    offers: list[Offer] | None = None
    new_finds: int | None = None
    book: ResearchBook | None = None


class Run:
    """One book in the making."""

    def __init__(self, ctx: BookContext, ev: Evidence | None = None) -> None:
        self.ctx = ctx
        self.ev = ev or Evidence()
        self.sheets = Sheets()
        self.questions: list[Question] = []
        self.searches: list[SearchNote] = []
        self.summary: list[Line] = []
        self.offers: list[Offer] = []
        self.new_finds = 0
        self.book: ResearchBook | None = None

    @property
    def work(self) -> WorkList:
        return self.ctx.work

    @property
    def kind_words(self) -> list[str]:
        return self.ctx.work.app.kind_words

    async def step(
        self, number: int, name: str, work: Callable[[], Awaitable[Any]], *parts: str
    ) -> None:
        """Do a step, or take its saved result. ``parts``: the names of what it makes or changes."""
        saved = self.ctx.folder.step(number, name, Kept)
        if saved is not None:
            self._restore(saved)
            return
        with self.ctx.trace.span("step", f"{number:02d} {name}") as line:
            await work()
            self._trouble()
            line.note(gives=", ".join(f"{p}: {_size(self._part(p))}" for p in parts))
        # a step that had to do without its model is not finished: with new money the same folder does it again
        folder = self.ctx.folder
        save = folder.save_unfinished if self.ctx.ask.stopped else folder.save_step
        save(number, name, self._take(parts), Kept)

    def _trouble(self) -> None:
        """A service that failed for good is named in the trace and in the book, once."""
        for text in self.ctx.ports.trouble():
            if text not in self.ctx.notes:
                self.ctx.notes.append(text)
                self.ctx.trace.note("service", text)

    def _part(self, name: str) -> Any:
        return getattr(self.ev if name in OF_EVIDENCE else self, name)

    def _take(self, parts: Iterable[str]) -> Kept:
        kept = Kept(notes=list(self.ctx.notes))
        for name in parts:
            value = self._part(name)
            if (
                name == "pages"
            ):  # links are used once, inside the step; the page's own file has them
                value = [p.model_copy(update={"links": []}) for p in value]
            setattr(kept, name, value)
        return kept

    def _restore(self, kept: Kept) -> None:
        self.ctx.notes[:] = kept.notes
        for name in Kept.model_fields:
            value = getattr(kept, name)
            if value is None or name in ("notes", "work"):
                continue
            if name == "kind_words":
                self.ctx.work.app.kind_words = value
            else:
                setattr(self.ev if name in OF_EVIDENCE else self, name, value)
        self.ctx.numbers.seen(_ids(self.ev, self.questions))


def _size(part: Any) -> str:
    return str(len(part)) if isinstance(part, (list, dict)) else "" if part is None else "done"


def _ids(ev: Evidence, questions: Iterable[Question]) -> list[str]:
    """Every number given so far."""
    return [
        *(a.id for a in ev.cast),
        *(n.find.id for n in ev.finds),
        *(y.id for y in ev.layouts),
        *(p.id for p in ev.pages),
        *(p.id for p in ev.pictures),
        *(q.id for q in questions),
    ]
