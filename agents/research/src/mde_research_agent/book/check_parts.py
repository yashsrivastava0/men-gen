"""The rules for whole parts of the book: every order answered, main screens complete, layouts and palettes sound, nothing
told twice."""

from __future__ import annotations

import re
from collections.abc import Iterable, Iterator, Sequence

from mde_research_agent.book.check_known import Known, Problem
from mde_research_agent.book.check_lines import refused_in
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.sheet_data import say, writing
from mde_research_agent.core.contrast import clean_colour, passes
from mde_research_agent.core.text import same_thing, tokens
from mde_research_agent.domain.book import (
    MUST_STATES,
    DirectionBody,
    LookSheet,
    Offer,
    Palette,
    ResearchBook,
    ScreenSheet,
    StateLine,
    Zone,
)
from mde_research_agent.domain.book_lines import all_lines, records
from mde_research_agent.domain.book_work import LOOK_ORDER, WorkList

TEXT_PAIRS = (
    ("text", "ground"),
    ("text", "card"),
    ("quiet_text", "ground"),
    ("quiet_text", "card"),
    ("text_on_main", "main"),
    ("text_on_second", "second"),
    ("good", "card"),
    ("warning", "card"),
)
"""What is read on what. ``good`` and ``warning`` carry words ("Taken", "Could not be sent") on a card."""
_SENTENCE = re.compile(r"(?<=[.!?])\s+")


def _hole(book: ResearchBook, about: str, what: str) -> bool:
    """Does the book itself say that this was not found?"""
    return any(about in z.about and z.what == what for z in book.not_found)


def hole_of(rule: str, address: str, name: str) -> tuple[str, str]:
    """``(number, what)`` of the not-found record for something that is missing and cannot be taken out."""
    number, _, detail = address.partition(".")
    if rule == "state_missing":
        return number, say("hole_state", state=writing().state_names[detail.rpartition(".")[2]])
    if rule == "no_sheet":
        return number, say("hole_sheet", name=name)
    return number, say("hole_layouts" if rule == "few_layout_refs" else "hole_our_layouts")


HOLES = ("state_missing", "no_sheet", "few_layout_refs", "few_layouts")
"""Something is missing: there is no line to take out."""
NOT_BY_WRITING = ("no_sheet", "few_layout_refs")
"""Writing the sheet again cannot help: only another search could."""
BY_WRITING = ("state_missing", "few_layouts", "zones")
"""A whole part is missing or does not hold together: the sheet has to be written again."""


def orders_answered(ctx: BookContext, book: ResearchBook) -> Iterator[Problem]:
    """Every order has a sheet, or a record that says nothing was found."""
    there = set(records(book))
    missing = {i for z in book.not_found for i in z.about}
    for order in ctx.work.orders:
        if order.id == LOOK_ORDER:
            answered = bool(book.look.directions or book.look.all_do)
        else:
            answered = order.id in there
        if not answered and order.id not in missing:
            yield Problem(
                order.id, "no_sheet", f"{order.name}: no sheet, and no word that nothing was found"
            )


def main_screens(book: ResearchBook) -> Iterator[Problem]:
    """A main screen says something about every must state, learns from two apps, and has two layouts of our own."""
    layouts = {y.id: y for y in book.layouts}
    for s in book.screens:
        for n, ref in enumerate(s.layout_refs, 1):
            if ref not in layouts:
                yield Problem(
                    f"{s.id}.layout_refs.{n}", "unknown_number", f"there is no layout {ref}"
                )
        if not s.main:
            continue
        yield from _states(book, s)
        refs = [layouts[r] for r in s.layout_refs if r in layouts]
        apps = {y.app for y in refs if y.app}
        # A basic structure is only made when no second app was found, and says so itself: it is the reason.
        reason = any(y.mark == "basic" for y in refs) or _hole(book, s.id, say("hole_layouts"))
        if len(apps) < 2 and not reason:
            yield Problem(
                f"{s.id}.layout_refs",
                "few_layout_refs",
                "layouts of fewer than two apps, and no reason",
            )
        w = writing()
        if len(s.our_layouts) < w.least_layouts and not _hole(book, s.id, say("hole_our_layouts")):
            yield Problem(
                f"{s.id}.our_layouts",
                "few_layouts",
                f"a main screen needs {w.least_layouts} or {w.most_layouts} layouts of our own",
            )


def _states(book: ResearchBook, s: ScreenSheet) -> Iterator[Problem]:
    have = {x.state for x in s.states}
    for state in MUST_STATES:
        what = say("hole_state", state=writing().state_names[state])
        if state not in have and not _hole(book, s.id, what):
            yield Problem(
                f"{s.id}.states.{state}", "state_missing", f"no word about the state “{state}”"
            )


# --------------------------------------------------------------------------------------------------------- layouts


def zone_faults(zones: Sequence[Zone], *, whole: bool) -> str:
    """What is wrong with the zones of a layout; "" when they run from 0 to 100 without a hole. ``whole=False`` is for a
    layout known from text only, which may leave parts open."""
    if not zones:
        return "it has no zones"
    at = 0
    slip = writing().zone_slip
    for z in zones:
        if z.to_pct <= z.from_pct:
            return f"the zone “{z.name}” has no height"
        if z.from_pct < at - slip:
            return f"the zone “{z.name}” begins above the end of the one before it"
        if whole and z.from_pct > at + slip:
            return f"nothing is said about {at} to {z.from_pct} per cent of the height"
        at = z.to_pct
    return (
        f"nothing is said about the height below {at} per cent" if whole and at < 100 - slip else ""
    )


def layouts_sound(known: Known, book: ResearchBook) -> Iterator[Problem]:
    for y in book.layouts:
        if fault := zone_faults(y.zones, whole=y.mark != "described"):
            yield Problem(y.id, "zones", fault)
        if y.mark == "basic" and y.app:
            yield Problem(
                y.id, "basic_of_an_app", "a basic structure is ours and may not carry an app"
            )
        elif y.mark != "basic" and y.app not in known.says:
            yield Problem(y.id, "unknown_number", f"there is no app {y.app or '(none)'}")
    for s in book.screens:
        for n, layout in enumerate(s.our_layouts, 1):
            if fault := zone_faults(layout.zones, whole=True):
                yield Problem(f"{s.id}.our_layouts.{n}", "zones", fault)


# ---------------------------------------------------------------------------------------------------------- the look


def palette_faults(palette: Palette) -> list[str]:
    values = palette.model_dump()
    wrong = [
        f"{role} is no colour code: {value}"
        for role, value in values.items()
        if clean_colour(value) != value.upper()
    ]
    if wrong:
        return wrong
    return [
        f"{front} on {back} is below 4.5 to 1"
        for front, back in TEXT_PAIRS
        if not passes(values[front], [values[back]])
    ]


def look_sound(ctx: BookContext, look: LookSheet) -> Iterator[Problem]:
    for d in look.directions:
        faults = [f"light: {f}" for f in palette_faults(d.light)]
        if d.dark is not None:
            faults += [f"dark: {f}" for f in palette_faults(d.dark)]
            if ctx.work.app.look.dark_refused:
                faults.append("the user refused a dark look")
        if not d.typefaces:
            faults.append("it names no typeface")
        for fault in faults:
            yield Problem(d.id, "palette" if ":" in fault else "direction", fault)


# ------------------------------------------------------------------------------------------- the table and the offers


def already_there(work: WorkList, offer: Offer) -> str:
    """The feature of the package an offer repeats; "" when it is new."""
    for o in work.of("feature"):
        if same_thing(offer.title, o.name):
            return o.id
    return ""


def offers_sound(ctx: BookContext, known: Known, book: ResearchBook) -> Iterator[Problem]:
    features = 0
    for offer in book.offers:
        for number in offer.about:
            if not known.has(number):
                yield Problem(offer.id, "unknown_number", f"there is no {number}")
        if offer.kind != "feature":
            continue
        features += 1
        if features > ctx.limits.offers:
            yield Problem(offer.id, "too_many_offers", f"more than {ctx.limits.offers} offers")
        if there := already_there(ctx.work, offer):
            yield Problem(offer.id, "offer_is_there", f"our package has it already: {there}")


def table_sound(known: Known, book: ResearchBook) -> Iterator[Problem]:
    for n, row in enumerate(book.must_have, 1):
        apps = (*row.seen_in, *row.not_seen_in, *row.maybe_in)
        for number in (*apps, *row.finds, *row.maybe_finds, *row.ours_ids):
            if not known.has(number):
                yield Problem(f"must_have.{n}", "unknown_number", f"there is no {number}")
        if (
            row.ours in ("missing", "later")
            and row.level == "must"
            and refused_in(known, row.feature)
        ):
            yield Problem(
                f"must_have.{n}", "refused", "the user refused this; the table must say so"
            )


def verdicts_sound(book: ResearchBook) -> Iterator[Problem]:
    for f in book.figure_checks:
        if f.verdict != "not_found" and not any(x.mark == "found" for x in f.lines):
            yield Problem(f"{f.id}.verdict", "verdict_on_nothing", f"“{f.verdict}” without a find")


# ------------------------------------------------------------------------------------------------------ told twice


def sentences(book: ResearchBook) -> list[tuple[str, str]]:
    """``(address, sentence)`` of every sentence that is long enough to count, in a form that can be compared.

    Three kinds of lines are left out: the must states, which every main screen has to say; a find that plain code put into its
    sheets word for word (each sheet is read alone, so the fact has to stand in each); and the look directions, because a whole
    direction is never thrown away for one sentence."""
    facts = {f.id: f.fact for f in book.finds}
    out: list[tuple[str, str]] = []
    for address, line in all_lines(book):
        if isinstance(line, DirectionBody):
            continue
        if isinstance(line, StateLine) and line.state in MUST_STATES:
            continue
        if any(facts.get(i) == line.text for i in line.rests_on):
            continue
        for sentence in _SENTENCE.split(line.text):
            words = tokens(sentence)
            if len(words) >= writing().repeated_words:
                out.append((address, " ".join(words)))
    return out


def repeats(rows: Iterable[tuple[str, str]]) -> list[tuple[str, str]]:
    """Every place where a sentence stands again, with the place where it stood first."""
    first: dict[str, str] = {}
    out: list[tuple[str, str]] = []
    for address, sentence in rows:
        if sentence in first and first[sentence] != address:
            out.append((address, first[sentence]))
        first.setdefault(sentence, address)
    return out


def told_twice(book: ResearchBook) -> Iterator[Problem]:
    """A few repeated sentences are normal; from two in a hundred on, each of them is a problem."""
    rows = sentences(book)
    again = repeats(rows)
    if rows and len(again) >= writing().repeated_share * len(rows):
        for address, before in dict(again).items():
            yield Problem(address, "told_twice", f"the same sentence stands at {before}")
