"""What a change does not touch stays byte for byte, also when its order runs again because of a neighbour.

A screen is untouched when its brief, its package lines, rules, features and open points are what they were, and its
earlier sheet still fits the server calls and values of today."""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from typing import Any, TypeVar

from pydantic import BaseModel

from mde_spec_agent.lanes.book.engine import PREVIOUS, Answer, BookRun
from mde_spec_agent.lanes.book.screen_given import lines_behind
from mde_spec_agent.run.store import NotFound
from mde_spec_core.book import Book
from mde_spec_core.book.checks_screens import buttons_of, places_of, sources_of
from mde_spec_core.book.works import OpenPoint

R = TypeVar("R", bound=BaseModel)
MINE = ("spec.book.screen_works", "spec.book.screen_layouts")
SAID = ("critic", "judge")  # flags of these steps that go with a sheet


def put(items: list[Any], new: Any) -> None:
    """The record in its place, in the order of the numbers."""
    items[:] = sorted([*(x for x in items if x.id != new.id), new], key=lambda x: x.id)


def find(items: Iterable[R], number: str) -> R | None:
    return next((x for x in items if getattr(x, "id", "") == number), None)


def _points(book: Book, numbers: set[str]) -> list[OpenPoint]:
    return [p for p in book.open_points if numbers & set(p.about)]


def _settled(book: Book, numbers: set[str]) -> set[tuple[str, str]]:
    """What was decided about these before a screen was written."""
    rows = [d for d in book.decisions if d.kind not in ("gap", "cannot_work", "name")]
    return {(d.question, d.decision) for d in rows if numbers & {*d.about, *d.from_lines}}


class Keep:
    def __init__(self, run: BookRun) -> None:
        self.run = run
        self.finished = self._finished()
        self._same: dict[str, bool] = {}

    def _finished(self) -> bool:
        """Only a book that went through all steps has sheets to keep; half a book is written on from its answers."""
        run = self.run
        if run.previous is None or not run.same_version:
            return False
        try:
            run.ctx.store.read_text(run.ctx.run_id, PREVIOUS)
            return True
        except NotFound:
            done = run.ctx.store.get_run(run.from_run).get("done_steps") if run.from_run else []
            return "book_family" in (done or [])

    @property
    def before(self) -> Book:
        assert self.run.previous is not None
        return self.run.previous

    def untouched(self, screen: str) -> bool:
        if screen not in self._same:
            self._same[screen] = self.finished and self._as_before(screen)
        return self._same[screen] and self._fits(screen)

    def _as_before(self, screen: str) -> bool:
        now, before = self.run.book, self.before
        old, new = find(before.briefs, screen), now.brief(screen)
        if old is None or not find(before.works, screen) or not find(before.screen_looks, screen):
            return False
        if any(f.code == "fallback" and f.order.startswith(MINE) and screen in f.where for f in before.flags):  # fmt: skip
            return False  # an earlier failure gets a new chance
        if old.model_copy(update={"wave": 0}) != new.model_copy(update={"wave": 0}):
            return False
        numbers = lines_behind(now, screen)
        near = {*numbers, *new.features}
        if _points(before, near) != _points(now, near) or not _settled(now, near) <= _settled(before, near):  # fmt: skip
            return False
        return numbers == lines_behind(before, screen) and self.run.same_lines(numbers)

    def _fits(self, screen: str) -> bool:
        """The earlier sheet has no hole today that it did not have then."""
        works, looks = self.before.work(screen), self.before.looks_of(screen)

        def holes(book: Book) -> set[tuple[str, str]]:
            found = [*buttons_of(book, works), *sources_of(book, works), *places_of(book, works, looks, self.run.limits)]  # fmt: skip
            return {(f.where, f.what) for f in found}

        return holes(self.run.book) <= holes(self.before)

    def settled(self, screen: str) -> bool:
        """The final sheet of the earlier book stands here again: nothing to ask, nothing to write."""
        now = self.run.book
        return (
            self.untouched(screen)
            and find(now.works, screen) == self.before.work(screen)
            and find(now.screen_looks, screen) == self.before.looks_of(screen)
        )

    def restore(self, screen: str) -> None:
        now, before = self.run.book, self.before
        put(now.works, before.work(screen).model_copy(deep=True))
        put(now.screen_looks, before.looks_of(screen).model_copy(deep=True))
        lines, told = set(now.brief(screen).lines), {n.what for n in now.not_needed}
        now.not_needed += [n for n in before.not_needed if n.what in lines and n.what not in told]
        ids = {d.id for d in now.decisions}
        said = {(d.question, *d.about) for d in now.decisions}
        for d in before.decisions:
            if screen in d.about and d.id not in ids and (d.question, *d.about) not in said:
                put(now.decisions, d.model_copy(deep=True))
        for f in before.flags:
            if f.code in SAID and f.where.partition(".")[0] == screen:
                self.run.flag(f.code, f.where, f.text, f.order)

    def rest(self, answer: Answer[Any], screens: Sequence[str]) -> list[str]:
        """Which of an order's screens take the new answer. When it was asked anew, the untouched ones get their earlier
        sheet back."""
        if answer.saved or not self.finished:
            return list(screens)
        kept = [s for s in screens if self.untouched(s)]
        for s in kept:
            self.restore(s)
        return [s for s in screens if s not in kept]

    def sweep(self) -> None:
        """At the very end: whatever was asked on the way, an untouched screen ends as it was."""
        for b in self.run.screens() if self.finished else []:
            if self.untouched(b.id) and not self.settled(b.id):
                self.restore(b.id)
                self.run.note("kept", "nothing it rests on has changed", [b.id])
