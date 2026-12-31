"""Step 6, by code: what one record says about another is worked out here, so that no writer keeps two lists alike.

``connect`` only does bookkeeping (it never decides): buttons get their numbers in paths and moves, routes know what opens
them, server calls and shared state know their screens. ``gaps`` turns what is still open into orders.
"""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_core.book import Book, CheckInput, Finding
from mde_spec_core.book.builder import refusal_id, says_refusal
from mde_spec_core.book.checks import STRUCTURE, run_checks
from mde_spec_core.book.names import collect
from mde_spec_core.book.screens import Action, Moment, ScreenWorks

_ON_SCREEN = re.compile(r"^(SCR-\d+)\s*[:.]\s*(.+)$")


def _plain(text: str) -> str:
    return " ".join(re.findall(r"\w+", text.casefold()))


def action_of(works: ScreenWorks | None, words: str, *, to: str = "") -> str:
    """The number of the button these words mean: its number, its key, its label, or a label the words hold as a whole. Of
    two buttons with one label it is the one that leads ``to`` the next screen, else the first that calls the server."""
    if works is None or not words.strip():
        return ""
    by_id = {a.id: a for a in works.actions}
    key = words.strip()
    for wanted in (key, f"{works.id}.{key}"):
        if wanted in by_id:
            return wanted
    said = _plain(words)
    labels: dict[str, list[Action]] = {}
    for a in works.actions:
        if _plain(a.label):
            labels.setdefault(_plain(a.label), []).append(a)
    inside = [k for k in labels if re.search(rf"\b{re.escape(k)}\b", said)]
    mine = labels.get(said) or (labels[max(inside, key=lambda k: (len(k), k))] if inside else [])
    if not mine:
        return ""
    return min(mine, key=lambda a: (not (to and to in a.targets), not a.operation)).id


def linked(book: Book, by: str) -> str:
    """``SCR-003: Send order`` as the number of that button, once the sheet of the screen stands; else as it is."""
    m = _ON_SCREEN.match(by)
    return (action_of(_screens_of(book).get(m[1]), m[2]) if m else "") or by


def _screens_of(book: Book) -> dict[str, ScreenWorks]:
    return {w.id: w for w in book.works}


def connect(book: Book) -> None:
    """Fill in what follows from the sheets. Running it twice changes nothing."""
    works = _screens_of(book)
    for path in book.paths:
        for step, after in zip(path.steps, [*path.steps[1:], None], strict=True):
            to = after.screen if after else ""
            step.action = action_of(works.get(step.screen), step.action, to=to) or (
                step.action if step.action.startswith("SCR-") else ""
            )
            step.action = step.action or action_of(works.get(step.screen), step.does, to=to)
    for thing in book.things:
        for move in thing.moves:
            move.by = linked(book, move.by)
    _routes(book)
    _calls_and_state(book)
    _refused_abilities(book)
    book.names = collect(book)


def _refused_abilities(book: Book) -> None:
    """What the person reads when the phone did not allow something stands on the screen: the builder reads it nowhere
    else."""
    works = _screens_of(book)
    for part in book.phone:
        if not (part.asked_when and part.if_refused.strip()):
            continue
        for screen in part.screens:
            sheet = works.get(screen)
            if sheet is None or says_refusal(sheet, part):
                continue
            what = "notifications" if "push" in part.ability else part.ability.replace("_", " ")
            words = part.if_refused.strip()
            sheet.moments.append(Moment(id=refusal_id(screen, part), moment=f"The phone did not allow {what}", happens=words, says=words, origin="usual", reason="added: the words must stand on the screen itself"))  # fmt: skip


def _routes(book: Book) -> None:
    opened: dict[str, list[str]] = {}
    for w in book.works:
        for a in w.actions:
            for to in a.targets:
                if to and to != w.id and a.id not in opened.setdefault(to, []):
                    opened[to].append(a.id)
        for m in w.moments:
            if m.leads_to and m.id not in opened.setdefault(m.leads_to, []):
                opened[m.leads_to].append(m.id)
    written = {w.id for w in book.works}
    for r in book.routes:
        # what the backbone expected stays only where the other screen has no sheet yet (a partial book)
        before = [x for x in r.opened_from if x.partition(".")[0] not in written]
        r.opened_from = [*before, *opened.get(r.id, [])]
        links = [m.id for m in book.messages if m.opens == r.id]
        r.from_outside = [
            *[x for x in r.from_outside if not x.startswith("MSG-")],
            *links,
        ]


def _add(items: list[str], value: str) -> None:
    if value not in items:
        items.append(value)
        items.sort()


def _calls_and_state(book: Book) -> None:
    calls = {o.name: o for o in book.operations}
    shared = {s.name: s for s in book.shared}
    for w in book.works:
        reads = [s for p in w.parts for s in p.sources]
        reads += [x.comes_from for a in w.actions for x in a.sends]
        for ref in reads:
            head = ref.partition(".")[0]
            if head in calls:
                _add(calls[head].screens, w.id)
            if head in shared:
                _add(shared[head].read_by, w.id)
        for a in w.actions:
            for name in (a.operation, *a.reloads):
                if name.partition(".")[0] in calls:
                    _add(calls[name.partition(".")[0]].screens, w.id)
            for name in a.empties:
                if name.partition(".")[0] in shared:
                    _add(shared[name.partition(".")[0]].written_by, w.id)
        for i in w.inputs:
            if i.writes.partition(".")[0] in shared:
                _add(shared[i.writes.partition(".")[0]].written_by, w.id)


def gaps(run: BookRun) -> dict[str, list[Finding]]:
    """Holes that a second writing can close: ``{screen: findings}``. Worked out from the records each time, so a stopped
    run needs no memory of it."""
    out: dict[str, list[Finding]] = {}
    for f in run_checks(CheckInput(book=run.book, limits=run.limits), STRUCTURE):
        call, _, where = f.order.partition(":")
        if call in ("screen_works", "screen_layouts") and f.severity == "hole":
            out.setdefault(where, []).append(f)
    return out
