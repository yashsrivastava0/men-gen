"""Checks 4, 5, 6 and 7 (ways, states, rules, names).

They run on a finished book and on a partial one (``meta.only``): what a screen without a sheet should do is no hole of this
book, what the backbone says about a screen of this book is. Each finding names the order that can close it: the backbone
when a way, state or rule is wrong, the sheet when the button for it is missing there."""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator

from .book import Book
from .calculator import wrong_example
from .checking import Check, CheckInput, Finding
from .checks_decided import lost_words
from .checks_works_names import only_known_names
from .limits import limits
from .screens import ScreenWorks
from .spelling import shape_of
from .works import Move, PathSheet, Route, Rule, Thing

_ON_SCREEN = re.compile(r"^(SCR-\d+)\s*[:.]\s*(.+)$")
_BY_ITSELF = re.compile(r"^(?:time|outside)\s*:\s*\S")
_BY_CALL = re.compile(r"^operation\s*:\s*(\w+)")


def _hole(check: int, where: str, what: str, fix: str, order: str) -> Finding:
    return Finding(check=check, where=where, what=what, fix=fix, order=order)


def _buttons(works: ScreenWorks) -> str:
    return ", ".join(f"“{a.label}”" for a in works.actions) or "none"


# ------------------------------------------------------------------------------------------------------------- 4 ways
def every_way(ci: CheckInput) -> list[Finding]:
    book = ci.book
    routes = {r.id: r for r in book.routes}
    out: list[Finding] = []
    for b in book.briefs:
        if not book.in_scope(b.id):
            continue
        if b.id not in routes:
            what = f"{b.id} “{b.name}” has no route."
            out.append(_hole(4, b.id, what, "Give it a name, an address and a way back.", f"ways:{b.id}"))  # fmt: skip
        else:
            out += _route(book, routes[b.id])
    out += _same_address(book)
    for p in book.people:
        if len(p.main_places) > limits().main_places_max:
            what = f"{p.name} has {len(p.main_places)} main places; a bottom row holds {limits().main_places_max}."  # fmt: skip
            out.append(_hole(4, p.id, what, "Keep the most used ones.", "ways:"))
    out += _targets(book)
    out += _promised(book)
    for path in book.paths:
        out += _walk(book, path)
    return out


def _entries(book: Book, r: Route) -> bool:
    first = r.id in {p.first_screen for p in book.people}
    messages = any(m.opens == r.id for m in book.messages)
    return bool(r.opened_from or r.from_outside or r.main_place or first or messages)


def _route(book: Book, r: Route) -> list[Finding]:
    order, out = f"ways:{r.id}", []
    name = book.brief(r.id).name
    if not _entries(book, r):
        what = f"Nothing opens {r.id} “{name}”: no button, no message, no main place."
        out.append(_hole(4, r.id, what, "Say which button of which screen leads there.", order))
    if not r.back.strip():
        what = f"Nobody says where back leads from {r.id} “{name}”."
        out.append(_hole(4, r.id, what, "Name the screen and what is kept, or say that it leaves the app.", order))  # fmt: skip
    screens = {b.id for b in book.briefs}
    said = " ".join((r.back, r.when_missing, r.not_allowed, r.after_leaving))
    for s in sorted(set(re.findall(r"SCR-\d+", said)) - screens):
        out.append(_hole(4, r.id, f"The route of {r.id} speaks of {s}, which is no screen.", "Use a screen of the app.", order))  # fmt: skip
    if (r.needs or r.works_on) and not r.when_missing.strip():
        needs = ", ".join([*(p.name for p in r.needs), *r.works_on])
        what = f"{r.id} “{name}” needs {needs}. Nobody says what opens when that is missing, old or gone."  # fmt: skip
        out.append(_hole(4, r.id, what, "Say which screen opens instead and what it says.", order))
    everybody = {p.id for p in book.people}
    if r.who and set(r.who) < everybody and r.sign_in == "needed" and not r.not_allowed.strip():
        others = ", ".join(p.name for p in book.people if p.id not in r.who)
        what = f"{r.id} “{name}” is not for {others}. Nobody says what they see there."
        out.append(_hole(4, r.id, what, "Say what opens for them instead.", order))
    return out


def _same_address(book: Book) -> list[Finding]:
    seen: dict[str, str] = {}
    out: list[Finding] = []
    for r in book.routes:
        first = seen.setdefault(shape_of(r.path), r.id)
        if first != r.id and (book.in_scope(r.id) or book.in_scope(first)):
            what = f"{first} and {r.id} have the same address {r.path}."
            out.append(_hole(4, r.id, what, "Give each screen an address of its own.", f"ways:{r.id}"))  # fmt: skip
    return out


def _targets(book: Book) -> list[Finding]:
    """Every button leads to a screen that exists."""
    screens = {b.id for b in book.briefs}
    out: list[Finding] = []
    for w in book.works:
        for a in w.actions:
            ways = [(a.id, a.leads_to), *((a.id, x.leads_to) for x in a.other_ways)]
            for where, to in (*ways, *((f.id, f.leads_to) for f in a.failures)):
                if to and to not in screens:
                    what = f"“{a.label}” leads to {to}, which is no screen of this app."
                    out.append(_hole(4, where, what, "Name a screen that exists, or stay.", f"screen_works:{w.id}"))  # fmt: skip
        for m in w.moments:
            if m.leads_to and m.leads_to not in screens:
                what = f"“{m.moment}” leads to {m.leads_to}, which is no screen of this app."
                out.append(_hole(4, m.id, what, "Name a screen that exists, or stay.", f"screen_works:{w.id}"))  # fmt: skip
    return out


def _promised(book: Book) -> list[Finding]:
    """A button of the package may lead to several screens ("Come in" of a new person and of a returning one). The sheet
    has to say when it leads where, or the person ends on the wrong screen."""
    out: list[Finding] = []
    names = {b.id: b.name for b in book.briefs}
    for w in book.works:
        told = "\n".join(f"{m.happens} {m.can_do}" for m in w.moments)
        reached = {to for a in w.actions for to in a.targets} | {m.leads_to for m in w.moments}
        for x in book.lines:
            if x.record != w.id or len(x.to) < 2 or x.id in {n.what for n in book.not_needed}:
                continue
            for to in x.to:
                if to != w.id and to in names and to not in reached and to not in told:
                    what = f"{x.id} says that one can also get from {w.id} to {to} “{names[to]}”. No button of the sheet leads there."  # fmt: skip
                    out.append(_hole(4, w.id, what, "Say in other_ways of the button when it leads there, or in decisions why it does not.", f"screen_works:{w.id}"))  # fmt: skip
    return out


def _walk(book: Book, path: PathSheet) -> list[Finding]:
    """Every step stands on a written screen with a button that exists and leads to the next one. A step on a screen without
    a sheet cannot be walked yet and says nothing."""
    order, out = f"paths:{path.id}", []
    works = {w.id: w for w in book.works}
    screens = {b.id for b in book.briefs}
    if not path.steps and not book.meta.only:
        out.append(_hole(4, path.id, f"The path “{path.name}” has no step.", "Write the steps, each on a screen.", order))  # fmt: skip
    for n, step in enumerate(path.steps, 1):
        if step.screen not in screens:
            what = f"Step {n} of “{path.name}” stands on {step.screen or 'no screen'}."
            out.append(_hole(4, path.id, what, "Every step happens on a screen of the app.", order))
            continue
        here = works.get(step.screen)
        if here is None:
            continue
        if step.action and step.action not in {a.id for a in here.actions}:
            what = f"Step {n} of “{path.name}” touches {step.action}, but {here.id} has only: {_buttons(here)}."  # fmt: skip
            out.append(_hole(4, path.id, what, "Use a button of that screen.", order))
        to = path.steps[n].screen if n < len(path.steps) else here.id
        if to == here.id or to not in screens or _leads(book, here, to, path):
            continue
        asked = to in {t for x in book.lines if x.record == here.id for t in x.to}
        what = f"“{path.name}” goes from {here.id} (step {n}) to {to}, but no button of {here.id} leads there."  # fmt: skip
        fix = f"Its buttons: {_buttons(here)}. Let one lead there, or change the path."
        where = here.id if asked else path.id
        out.append(_hole(4, where, what, fix, f"screen_works:{here.id}" if asked else order))
    return out


def _leads(book: Book, here: ScreenWorks, to: str, path: PathSheet) -> bool:
    """Can one get from this screen to that one? By a button, by back, by the bottom row, by a message, or because another
    person goes on."""
    if any(to in a.targets for a in here.actions):
        return True
    if any(to in f"{m.happens} {m.can_do}" for m in here.moments):
        return True
    routes = {r.id: r for r in book.routes}
    target, own = routes.get(to), routes.get(here.id)
    if own is not None:
        before = {x.partition(".")[0] for x in own.opened_from}
        if to in own.back or ("before" in own.back and to in before):
            return True
    if target is None:
        return True  # said above: this screen has no route at all
    if target.from_outside or target.main_place or any(m.opens == to for m in book.messages):
        return True
    a, b = (set(book.brief(s).people) for s in (here.id, to))
    first = {p.first_screen for p in book.people if p.id in path.who}
    return bool(a and b and not a & b) or to in first


# ----------------------------------------------------------------------------------------------------------- 5 states
def every_state(ci: CheckInput) -> list[Finding]:
    book, out = ci.book, []
    for t in book.things:
        if book.meta.only and t.screens and not any(book.in_scope(s) for s in t.screens):
            continue
        if t.states or t.moves:
            out += _states(book, t)
    return out


def _states(book: Book, t: Thing) -> list[Finding]:
    order = f"things:{t.id}"
    names = {s.name for s in t.states}
    out: list[Finding] = []

    def hole(where: str, what: str, fix: str) -> None:
        out.append(_hole(5, where, what, fix, order))

    starts = [s.name for s in t.states if s.start]
    if len(starts) != 1:
        hole(t.id, f"{t.name} has {len(starts)} first states; it needs exactly one.", "Mark the state in which it is created.")  # fmt: skip
    reached = _reached(t, starts)
    for s in t.states:
        into = [m for m in t.moves if m.to == s.name]
        if not into:
            hole(s.id, f"Nobody says how {t.name} gets into “{s.name}”.", "Write the change that leads there: who does it, and by what.")  # fmt: skip
        elif s.name not in reached and starts:
            hole(s.id, f"“{s.name}” of {t.name} cannot be reached from “{starts[0]}”.", "Write the change that leads from a reachable state to it.")  # fmt: skip
        if not s.final and not any(m.frm == s.name for m in t.moves):
            hole(s.id, f"{t.name} never leaves “{s.name}”, and it is not marked as the end.", "Say what comes next and who does it, or mark it as final.")  # fmt: skip
    for m in t.moves:
        for name in (m.frm, m.to):
            if name and name not in names:
                hole(m.id, f"{m.id} speaks of the state “{name}”, which {t.name} does not have.", f"Its states: {', '.join(sorted(names)) or 'none'}.")  # fmt: skip
        if m.message and not any(x.id == m.message for x in book.messages):
            hole(m.id, f"{m.id} sends {m.message}, which does not exist.", "Name a message of the app or none.")  # fmt: skip
        out += _mover(book, t, m, order)
    return out


def _screens(book: Book) -> set[str]:
    """Every screen of the app; a rule may name one that an extract of a book has no brief for."""
    return {b.id for b in book.briefs} | {s for r in book.rules for s in r.screens}


def _reached(t: Thing, starts: Iterable[str]) -> set[str]:
    seen, new = set(starts), set(starts)
    while new:
        new = {m.to for m in t.moves if m.frm in new} - seen
        seen |= new
    return seen


def _mover(book: Book, t: Thing, m: Move, order: str) -> list[Finding]:
    """Somebody or something that exists moves the thing."""
    way = f"{t.name}: {m.frm or 'new'} to {m.to}"
    if _BY_ITSELF.match(m.by):
        return []
    if call := _BY_CALL.match(m.by):
        if book.operation(call[1]) is not None:
            return []
        return [_hole(5, m.id, f"{way} happens by {call[1]}, which is no server call.", "Name a server call, a button or a time.", order)]  # fmt: skip
    on = _ON_SCREEN.match(m.by)
    if on is None or on[1] not in _screens(book):
        what = f"{way}: “{m.by}” is no button of a screen, no time and nothing outside."
        fix = "Write “SCR-101: words of the button”, “time: when”, “outside: what” or “operation: name”."
        return [_hole(5, m.id, what, fix, order)]
    out: list[Finding] = []
    if not m.who.strip():
        out.append(_hole(5, m.id, f"{way}: nobody says who does it.", "Name the kind of person.", order))  # fmt: skip
    works = next((w for w in book.works if w.id == on[1]), None)
    if works is not None and m.by not in {a.id for a in works.actions}:
        asked = any(x.record == works.id and x.kind == "action" and x.case and x.case in m.by for x in book.lines)  # fmt: skip
        what = f"{way} happens by “{on[2]}” on {works.id}, but this screen has no such button."
        fix = f"Its buttons: {_buttons(works)}."
        out.append(_hole(5, m.id, what, fix, f"screen_works:{works.id}" if asked else order))
    return out


# ------------------------------------------------------------------------------------------------------------ 6 rules
def _resting(book: Book) -> Iterator[str]:
    """Every rule some part of the fixed half holds, apart from the sheets."""
    for o in book.operations:
        yield from o.from_lines
    for r in book.rules:
        if r.operations:
            yield r.id
    for x in (*book.everywhere, *book.routes, *book.shared, *book.messages, *book.phone):
        yield from x.from_lines
    for t in book.things:
        for x in (t, *t.fields, *t.states, *t.moves):
            yield from x.from_lines


def _on_sheet(w: ScreenWorks) -> set[str]:
    out = set(w.rules)
    for x in (*w.parts, *w.inputs, *w.actions, *w.moments, *w.handover, *w.for_everybody):
        out.update(x.from_lines)
    for p in w.parts:
        out.update(p.rules)
    for t in w.tests:
        out.update(t.rules)
    return out


def every_rule(ci: CheckInput) -> list[Finding]:
    book = ci.book
    held = set(_resting(book))
    sheets = {w.id: _on_sheet(w) for w in book.works}
    held.update(*sheets.values())
    out: list[Finding] = []
    for r in book.rules:
        here = not book.meta.only or any(book.in_scope(s) for s in r.screens)
        if here and r.id not in held:
            out += _homeless(book, r, sheets)
        if here and r.figures and not r.example.text:
            what = f"{r.id} has numbers, but no example shows how they are meant: “{r.text}”"
            fix = "Give the last case that is allowed and the first that is not, or a sum worked out."  # fmt: skip
            out.append(Finding(check=6, where=r.id, what=what, fix=fix, severity="note", order=f"things:{r.id}"))  # fmt: skip
        if why := wrong_example(r.example):
            what = f"The example of {r.id} is not right: {why}"
            out.append(_hole(6, r.id, what, "Correct the inputs, the formula or the result.", f"things:{r.id}"))  # fmt: skip
    return out + lost_words(book)


def _homeless(book: Book, r: Rule, sheets: dict[str, set[str]]) -> list[Finding]:
    said = f"The rule “{r.text}” stands on no screen and in no server call, so nobody builds it."
    mine = [s for s in r.screens if book.in_scope(s)]
    written = [s for s in mine if s in sheets]
    if mine and not written:
        return []  # its screens have no sheet yet
    if written:
        fix = "Say on this screen what follows from it, for a button, a moment or a value."
        return [_hole(6, r.id, said, fix, f"screen_works:{written[0]}")]
    # it names no screen: it holds everywhere
    fix = "Say in the behaviour everywhere what follows from it, with its number."
    return [_hole(6, r.id, said, fix, f"ways:{r.id}")]


CHECKS: dict[int, Check] = {4: every_way, 5: every_state, 6: every_rule, 7: only_known_names}
