"""What a change does not touch stays byte for byte, also when its order runs again because of a neighbour.

A screen is untouched when its brief, its package lines, rules, features and open points are what they were, and its
earlier sheet still fits the server calls and values of today."""

from __future__ import annotations

import json
from collections.abc import Iterable, Sequence
from typing import Any, TypeVar

from pydantic import BaseModel

from mde_spec_agent.lanes.book.deciding import BEFORE_SCREENS, bring_back
from mde_spec_agent.lanes.book.engine import PREVIOUS, Answer, BookRun
from mde_spec_agent.lanes.book.screen_given import lines_behind
from mde_spec_agent.run.store import NotFound
from mde_spec_core.book import Book
from mde_spec_core.book.checks_screens import buttons_of, places_of, sources_of
from mde_spec_core.book.names import collect
from mde_spec_core.book.works import OpenPoint

R = TypeVar("R", bound=BaseModel)
MINE = ("spec.book.screen_works", "spec.book.screen_layouts")
SAID = ("critic", "judge")  # flags of these steps that go with a sheet
VERIFIED = "verify-state.json"  # what agent 4 found, changed and left, beside the book


def rewritten(run: BookRun) -> set[str]:
    """The screens agent 4 changed in this run: nothing that comes after it puts their earlier sheet back."""
    if "verify_rewrote" not in run.memo:
        try:
            state = json.loads(run.ctx.store.read_text(run.ctx.run_id, VERIFIED))
        except NotFound:
            state = {}
        mine = state.get("round_of") == run.round_of
        run.memo["verify_rewrote"] = set(state.get("rewrote", [])) if mine else set()
    return run.memo["verify_rewrote"]


def put(items: list[Any], new: Any) -> None:
    """The record in its place, in the order of the numbers."""
    items[:] = sorted([*(x for x in items if x.id != new.id), new], key=lambda x: x.id)


def find(items: Iterable[R], number: str) -> R | None:
    return next((x for x in items if getattr(x, "id", "") == number), None)


def _points(book: Book, numbers: set[str]) -> list[OpenPoint]:
    return [p for p in book.open_points if numbers & set(p.about)]


def _settled(book: Book, numbers: set[str]) -> set[tuple[str, str]]:
    """What was decided about these before a screen was written."""
    rows = [d for d in book.decisions if d.decided_in in BEFORE_SCREENS]
    return {(d.question, d.decision) for d in rows if numbers & {*d.about, *d.from_lines}}


class Keep:
    def __init__(self, run: BookRun) -> None:
        self.run = run
        self.finished = self._finished()
        self._same: dict[str, bool] = {}

    def _finished(self) -> bool:
        """Only a book that went through the last check has sheets to keep: before it, what the critic and the checks found
        still waits for its repair. Half a book is written on from its answers."""
        run = self.run
        if run.final is None or not run.same_version:
            return False
        try:
            run.ctx.store.read_text(run.ctx.run_id, PREVIOUS)
            return True
        except NotFound:
            done = run.ctx.store.get_run(run.from_run).get("done_steps") if run.from_run else []
            return "book_check" in (done or [])

    def tried(self) -> set[tuple[str, str, str]]:
        """The holes of the finished book before this one: its own repair could not close them."""
        return {(f.code, f.where, f.text) for f in self.before.flags} if self.finished else set()

    @property
    def before(self) -> Book:
        assert self.run.final is not None
        return self.run.final

    def untouched(self, screen: str) -> bool:
        if screen in rewritten(self.run):
            return False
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
        if self.run.researched & {screen, *new.features}:
            return False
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
        bring_back(self.run, "screens", screen)
        for f in before.flags:
            if f.code in SAID and f.where.partition(".")[0] == screen:
                self.run.flag(f.code, f.where, f.text, f.order)

    def without_kept(self, orders: Iterable[Sequence[str]]) -> list[list[str]]:
        """The orders without the screens nothing has changed about: their earlier sheet stands again and nobody is asked."""
        out: list[list[str]] = []
        for order in orders:
            rest = [s for s in order if not self.untouched(s)]
            for s in (s for s in order if s not in rest and not self.settled(s)):
                self.restore(s)
                self.run.note("kept", "nothing it rests on has changed", [s])
            out += [rest] if rest else []
        return out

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


# ------------------------------------------------------------------------------------------------- names given later
def _missing(now: list[Any], then: Sequence[Any], last: Sequence[Any], key: str = "name") -> None:
    """What the earlier book had at its end and not yet when its names were frozen: somebody asked for it in between."""
    have = {getattr(x, key) for x in now}
    old = {getattr(x, key) for x in then}
    now += [x.model_copy(deep=True) for x in last if getattr(x, key) not in have | old]


PARTS_OF = {
    "things": (("fields", "name"), ("states", "name"), ("moves", "id")),
    "shared": (("fields", "name"),),
    "operations": (("errors", "code"),),
}


def names_given_later(run: BookRun) -> None:
    """Names that exist never go away: what the writers of the earlier book asked for between two waves stands here from
    the start, so that a sheet that stays finds it and a new one uses it instead of asking again."""
    now, then, last = run.book, run.frozen, run.final
    if then is None or last is None or not Keep(run).finished:
        return
    for part in ("things", "shared", "operations", "components"):
        mine, old, end = getattr(now, part), getattr(then, part), getattr(last, part)
        before = {x.name: x for x in old}
        for x in mine:
            y = next((e for e in end if e.name == x.name), None)
            z = before.get(x.name)
            if y is None or z is None:
                continue
            for rows, key in PARTS_OF.get(part, ()):
                _missing(getattr(x, rows), getattr(z, rows), getattr(y, rows), key)
            for rows in ("ins", "outs") if part == "operations" else ():
                have = {(v.of, v.name) for v in (*getattr(x, rows), *getattr(z, rows))}
                late = [v for v in getattr(y, rows) if (v.of, v.name) not in have]
                getattr(x, rows).extend(v.model_copy(deep=True) for v in late)
        _missing(mine, old, end)
    for r in now.routes:
        y, z = find(last.routes, r.id), find(then.routes, r.id)
        if y is not None and z is not None:
            _missing(r.needs, z.needs, y.needs)
    for t in now.things:  # a state somebody asked for is one of the values of ``state``
        state = next((f for f in t.fields if f.name == "state"), None)
        if state is not None:
            state.choices += [s.name for s in t.states if s.name not in state.choices]
    now.name_requests = [r.model_copy(deep=True) for r in last.name_requests]
    added = {(n.kind, n.name): n.added for n in last.names if n.added}
    now.names = collect(now)
    for n in now.names:
        n.added = n.added or added.get((n.kind, n.name), "")
