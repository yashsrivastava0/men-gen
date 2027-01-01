"""Step 1, by code: the records that only copy the package, main or ordinary, and the order of the work.

What the package already says exactly (people, rules, messages, paths, open points, what is refused) is copied, never
rewritten by a model; the later calls add to these records.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from typing import Any, TypeVar

from mde_compass_intake.book_package import Package, ScreenSheet
from mde_spec_agent.lanes.book.backbone_text import SMALL_WORDS
from mde_spec_agent.lanes.book.package_lines import package_lines
from mde_spec_core.book import Book, Line, PackageLine, Refused, limits
from mde_spec_core.book.base import ORIGIN_OF_MARK
from mde_spec_core.book.languages import named_in
from mde_spec_core.book.screens import Fact, ScreenBrief
from mde_spec_core.book.works import (
    Decision,
    Message,
    OpenPoint,
    PathSheet,
    PathStep,
    Person,
    PointOption,
    Rule,
)

T = TypeVar("T")
USER_DECISIONS = 700  # DEC-701: the user took OFF-01
APP_RECORDS = ("APP", "NICHE", "OFFLINE", "SERVICE", "GROUP")


class TooManyScreens(ValueError):
    """More screens than one book holds."""


def check_size(screens: int) -> None:
    top = limits().screens_max
    if screens > top:
        # AREA BY AREA comes here later: cut the package into areas of at most ``screens_max`` screens, one backbone and
        # one set of looks for all, one book per area. Until then nothing is written for a bigger app.
        raise TooManyScreens(f"This app has {screens} screens; one build book holds at most {top}.")


def whole_figure(text: str) -> str:
    """A figure of the package. When its unit was cut in the middle of a sentence ("8 in the", "2 3 and"), only the
    number stays: the sentence of the rule stands right above it and says the rest."""
    value, _, unit = text.strip().partition(" ")
    words = unit.split()
    cut = bool(words) and words[-1].casefold() in SMALL_WORDS
    return value if cut else text.strip()


def chunks(items: Sequence[T], size: int) -> list[list[T]]:
    size = max(1, size)
    return [list(items[i : i + size]) for i in range(0, len(items), size)]


def as_line(x: PackageLine, number: str = "", topic: str = "") -> Line:
    """A package line as a line of the book: ``usual`` and ``guess`` become ``approved``, the old mark stays beside it."""
    return Line(
        id=number or f"L.{x.id}",
        text=f"{x.case}: {x.text}" if x.case else x.text,
        topic=topic or x.kind,
        origin=ORIGIN_OF_MARK[x.mark],
        mark=x.mark if x.mark in ("usual", "guess") else "",
        from_lines=[x.id, *x.words],
        reason=x.reason,
        stand_in=x.text if x.mark == "open" else "",
    )


# ------------------------------------------------------------------------------------------- the records of the package
def app_languages(p: Package) -> list[str]:
    """The languages of the app, the first one first: those its own line names, else the one of the talk."""
    named = [c for x in p.app_lines if x.kind == "languages" for c in named_in(x.text)]
    return list(dict.fromkeys(named)) or [p.language or "en"]


def fill_from_package(book: Book, p: Package) -> None:
    """Everything of the package that needs no model. Called once, on an empty book."""
    book.lines = package_lines(p)
    by_id = {x.id: x for x in book.lines}
    book.meta.name = p.name
    book.meta.languages = app_languages(p)
    book.meta.language = book.meta.languages[0]
    book.meta.size = p.size_band
    book.app = [as_line(x) for x in book.lines if x.record in APP_RECORDS]
    book.refused = [
        Refused(
            id=x.id,
            what=x.what,
            kind=x.kind,
            also_called=list(x.also_called),
            quote=x.quote,
            falls_away=list(x.falls_away),
        )
        for x in p.not_included
    ]
    places = sorted((s for s in p.screens if s.main_place), key=lambda s: (s.main_place, s.id))
    book.people = [
        Person(
            id=x.id,
            name=x.name,
            first_screen=x.first_screen,
            main_places=[s.id for s in places if x.id in (s.main_for or s.people)],
            lines=[as_line(y) for y in book.lines if y.record == x.id and y.id != x.id],
        )
        for x in p.people
    ]
    book.open_points = [
        OpenPoint(
            id=x.id,
            question=x.question,
            options=[PointOption(text=o.text, changes=o.changes) for o in x.options],
            stand_in=x.safe,
            expensive=x.expensive,
            about=list(x.targets),
            answer=x.answer,
        )
        for x in p.open_points
    ]
    book.rules = [
        Rule(
            id=x.id,
            text=x.text,
            exceptions=x.exceptions,
            figures=[whole_figure(f) for f in x.figures],
            screens=list(x.screens),
            people=list(x.people),
            **_source(by_id[x.id]),
        )
        for x in p.rules
    ]
    book.messages = [
        Message(
            id=x.id,
            when=x.when,
            to=list(x.to),
            to_whom=x.to_whom,
            text=x.text,
            opens=x.opens,
            switch=x.switch,
            **_source(by_id[x.id], *([f"{x.id}.switch"] if x.switch else [])),
        )
        for x in p.messages
    ]
    book.paths = [
        PathSheet(
            id=x.id,
            name=x.name,
            who=list(x.people),
            steps=[PathStep(screen=s, does=a) for s, a in x.steps],
            **_source(by_id[x.id], *(f"{x.id}.step.{n}" for n in range(1, len(x.steps) + 1))),
        )
        for x in p.paths
    ]
    book.briefs = [_brief(book, p, s) for s in p.screens]
    _more_screens(book)


def _more_screens(book: Book) -> None:
    """A bar holds five places: a person with more gets a fifth one, "More", a screen of its own that lists the rest."""
    top = limits().main_places_max
    for person in book.people:
        if len(person.main_places) <= top or len(book.briefs) >= limits().screens_max:
            continue
        names = {b.id: b.name for b in book.briefs}
        more = f"SCR-{max(int(b.id[4:]) for b in book.briefs) + 1:03d}"
        kept, rest = person.main_places[: top - 1], person.main_places[top - 1 :]
        person.main_places = [*kept, more]
        for b in book.briefs:
            if b.id in rest:  # reached from "More" now, not from this person's bar
                b.main_for = [x for x in b.main_for if x != person.id]
                others = any(b.id in x.main_places for x in book.people)
                b.main_place = b.main_place if others else 0
        listed = ", ".join(f"{names[x]} ({x})" for x in rest)
        book.briefs.append(
            ScreenBrief(
                id=more,
                name="More",
                main=True,
                main_because="main place: the rest of the bar",
                people=[person.id],
                main_place=top,
                main_for=[person.id],
                facts=[
                    Fact(
                        id=f"{more}.shows.1",
                        topic="shows",
                        text=f"One row each for {listed}, with its icon and name; each opens its screen.",
                        origin="usual",
                        reason="added: the bar holds five places",
                    )
                ],
            )
        )


def apply_changes(book: Book, previous: Book | None, changes: Mapping[str, Any]) -> None:
    """What the user answered and took at the second yes, as lines of the package said by the user: so every order that
    reads the line runs again, and no other. What was answered and taken for the earlier book still holds, also in a new
    run that goes on from it; an answer the package has by now goes first."""
    before = {p.id: p for p in (previous.open_points if previous else [])}
    answers = {str(k): str(v) for k, v in dict(changes.get("answers") or {}).items() if v}
    for p in book.open_points:
        old = before.get(p.id)
        said = answers.get(p.id) or (old.answer if old and old.question == p.question else "")
        if said and (p.id in answers or not p.answer):
            p.answer = said
            head = book.line(p.id)
            head.mark, head.text = "said", f"{p.question} The user answered: {p.answer}"
            for b in book.briefs:
                if b.id in p.about and p.id not in b.lines:
                    b.lines.append(p.id)
    taken = dict(changes.get("offers") or {})
    for offer in previous.offers if previous else []:
        book.offers.append(offer.model_copy(update={"taken": taken.get(offer.id, offer.taken)}))
        if not book.offers[-1].taken:
            continue
        text = f"{offer.title}: {offer.what} The user took this offer."
        book.lines.append(
            PackageLine(
                id=offer.id,
                record=offer.id,
                kind="offer",
                text=text,
                mark="said",
                about=list(offer.about),
            )  # fmt: skip
        )
        book.decisions.append(
            Decision(
                id=f"DEC-{USER_DECISIONS + int(offer.id[4:]):03d}",
                kind="offer",
                decided_in="user",
                question=f"Is “{offer.title}” built? It was offered beside the package.",
                decision=f"Yes: {offer.what}",
                about=list(offer.about),
                origin="said",
                from_lines=[offer.id],
            )
        )
        for b in book.briefs:
            if b.id in offer.about:
                b.lines.append(offer.id)


def _source(x: PackageLine, *more: str) -> dict[str, Any]:
    line = as_line(x)
    out = {k: getattr(line, k) for k in ("origin", "mark", "reason", "stand_in")}
    return {**out, "from_lines": [x.id, *more, *x.words]}


def _brief(book: Book, p: Package, s: ScreenSheet) -> ScreenBrief:
    rules = [r for r in p.rules if s.id in r.screens]
    lines = [x for x in book.lines if x.record == s.id]
    words = [
        w
        for x in (*lines, *(r for r in book.lines if r.id in {q.id for q in rules}))
        for w in x.words
    ]
    main, because = main_screen(p, s)
    return ScreenBrief(
        id=s.id,
        name=s.name,
        main=main,
        main_because=because,
        people=list(s.people),
        features=list(s.features),
        main_place=s.main_place,
        main_for=list(s.main_for),
        start=s.start,
        lines=[x.id for x in lines],
        rules=[r.id for r in rules],
        words=list(dict.fromkeys(words)),
    )


# --------------------------------------------------------------------------------------------------- main or ordinary
def main_screen(p: Package, s: ScreenSheet) -> tuple[bool, str]:
    """Main (section 8.3): a main place, the first screen of a person, or a button on a path that creates a thing one of
    its features remembers, or moves it into another state. The state says in its ``how`` which button does it. Getting in
    and one's own account are never main by a button alone (``never_main_groups``)."""
    if s.main_place:
        return True, f"main place {s.main_place}"
    first = [x.name for x in p.people if x.first_screen == s.id]
    if first:
        return True, f"first screen of {', '.join(first)}"
    if s.group in limits().never_main_groups:
        return False, ""
    remembered = {t for f in p.features if f.id in s.features for t in f.remembers}
    walked = [a for path in p.paths for screen, a in path.steps if screen == s.id]
    for button in (x.case for x in s.lines if x.kind == "action" and x.case):
        if not any(_names(a, button) for a in walked):
            continue
        for thing in p.things:
            for state in thing.states:
                if thing.id in remembered and _names(state.how, button):
                    return True, f"“{button}” makes {thing.name} {state.name}"
    return False, ""


def _names(text: str, button: str) -> bool:
    """Does the text name this button, as a whole and with its own capital letter?"""
    return bool(re.search(rf"(?<!\w){re.escape(button)}(?!\w)", text))


# ------------------------------------------------------------------------------------------------------------- orders
def families(briefs: Iterable[ScreenBrief]) -> dict[str, list[ScreenBrief]]:
    """Screens that behave alike, the biggest family first."""
    out: dict[str, list[ScreenBrief]] = {}
    for b in briefs:
        out.setdefault(b.family or b.kind or "other", []).append(b)
    return dict(sorted(out.items(), key=lambda kv: (-len(kv[1]), kv[0])))


def groups_of_screens(briefs: Sequence[ScreenBrief], size: int) -> list[list[str]]:
    """For the first reading: neighbours of the package together, so that a call sees screens that belong together."""
    return [[b.id for b in part] for part in chunks(list(briefs), size)]
