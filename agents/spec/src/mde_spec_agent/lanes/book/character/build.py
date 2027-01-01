"""The character as a record, and what the person fixed in a form code can hold.

What binds stands in ``must_hold`` with its numbers ("... (main #1D4E89)", "No letters below 16 points."), so that a later
repair reads it from the book and needs no second answer."""

from __future__ import annotations

import re

from mde_spec_agent.lanes.book.character.lines import (
    ABOUT_LOOKS,
    LOOK,
    character_in,
    palette_of,
    pick_of,
    rows_of,
    smallest_points,
)
from mde_spec_agent.lanes.book.character.schema import QUESTIONS, CharacterOut
from mde_spec_agent.lanes.book.character.spec import CALL
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.look.build import Wishes
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_core.book import Book, NotNeeded
from mde_spec_core.book.look_colours import is_dark, tidy
from mde_spec_core.book.looks import Character, CharacterAnswer
from mde_spec_core.book.typefaces import scripts_of

WHOLE = "whole app"
_NAMED = re.compile(r"\((ground|card|text|main|second) (#[0-9A-F]{6})\)")
LARGEST_SMALLEST = 32  # above it somebody misread a number


async def write_character(run: BookRun, *, questions: str = "", round: int = 1) -> None:
    given = character_in(run.book, run.research.how_good_apps_do_it()).model_copy(
        update={"questions": questions}
    )
    got = await run.ask(CALL, given, order=WHOLE, about=["CHR"], round=round)
    run.book.character = _record(run, got.output)
    numbers = {n.what for n in run.book.not_needed}
    look = {x.id for x in run.book.lines if x.record == LOOK}
    for row in got.output.not_needed:
        if row.line in look - numbers:
            run.book.not_needed.append(NotNeeded(what=row.line, because=row.because))
    run.made(got, [a.id for a in run.book.character.answers])


def _record(run: BookRun, out: CharacterOut) -> Character:
    lines = {x.id: x for x in run.book.lines if x.record == LOOK}
    by = {a.question: a for a in out.answers}
    answers = [
        CharacterAnswer(id=f"CHR.{q}", question=text, answer=a.answer, pulls_towards=a.pulls_towards, **sourced(run, a.from_lines, origin=a.origin, reason=a.reason))
        for q, text in QUESTIONS.items()
        if (a := by.get(q))  # type: ignore[call-overload]
    ]  # fmt: skip
    asks = {w.line: w.asks for w in out.wishes}
    idle = {n.line for n in out.not_needed}
    for number, x in lines.items():
        # a line the answer forgot still reaches every designer in its own words
        if number in asks or number not in idle:
            kind = number.removeprefix(f"{LOOK}.")
            answers.append(CharacterAnswer(id=f"CHR.wish.{kind}", question=f"What the person wants: {_words(kind)}", answer=x.text, pulls_towards=asks.get(number, "") or x.text, **sourced(run, [number])))  # fmt: skip
    return Character(
        in_short=out.in_short,
        answers=answers,
        world=[w for w in dict.fromkeys(x.strip() for x in out.world) if w],
        must_hold=_must_hold(run, out),
        must_not=list(dict.fromkeys(x for x in out.must_not if x.strip())),
    )


def _words(kind: str) -> str:
    """``must_work_for.1`` -> must work for"""
    return re.sub(r"[._]", " ", re.sub(r"\.\d+$", "", kind))


def _must_hold(run: BookRun, out: CharacterOut) -> list[str]:
    rows = rows_of(character_in(run.book).look)
    palette = palette_of(rows)
    hold: list[str] = []
    for h in out.must_hold:
        # agent 1 put the colour the person named into the palette: that value is exact, a copied one may not be
        colour = palette.get(h.colour_role) or tidy(h.colour)
        value = f" ({h.colour_role} {colour})" if h.colour_role and colour else ""
        hold.append(h.text.strip() + value)
    told = {n for h in out.must_hold for n in h.from_lines}
    for line in ("LOOK.style", "LOOK.colours", "LOOK.main_screen"):
        pick = pick_of(rows, line)
        if pick.strength == "rule" and pick.given and line not in told:
            hold.append(": ".join(x for x in (pick.name, pick.description) if x))
    smallest = _smallest(run.book, out.smallest_text_points)
    if smallest_points("\n".join(hold)) < smallest <= LARGEST_SMALLEST:
        hold = [*(x for x in hold if not smallest_points(x)), f"No letters below {smallest} points."]  # fmt: skip
    return list(dict.fromkeys(hold))


def _smallest(book: Book, told: int) -> int:
    rules = " ".join(x.text for x in book.lines if x.kind == "rule" and ABOUT_LOOKS.search(x.text))
    return max(told, smallest_points(rules))


def wishes_of(run: BookRun) -> Wishes:
    """Read back from the character of the book and the lines of the package."""
    book, look = run.book, run.package.look
    given = character_in(book)
    rows = rows_of(given.look)
    palette, hold = palette_of(rows), "\n".join(book.character.must_hold)
    colours_rule = look.colours.strength == "rule"
    rule = colours_rule or look.style.strength == "rule"
    dark = is_dark(palette["ground"]) if "ground" in palette else look.dark
    return Wishes(
        palette=palette,
        named=dict(_NAMED.findall(hold)),
        rule=rule,
        colours_rule=colours_rule and bool(palette),
        left_open=not any(pick_of(rows, f"LOOK.{x}").given for x in ("style", "colours")),
        tone=("dark" if dark else "light") if rule else "",
        smallest=smallest_points(hold),
        scripts=tuple(scripts_of(book.meta.languages)),
        spoken=f"{given.look} {given.look_words} {given.words}",
    )
