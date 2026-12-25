"""The first page and the offers."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence

from mde_research_agent.book.check_known import Known
from mde_research_agent.book.check_lines import line_problems
from mde_research_agent.book.check_parts import already_there
from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.book.sheet_build import ids
from mde_research_agent.book.sheet_data import say, writing
from mde_research_agent.book.sheet_input import about_app, find_row, fit
from mde_research_agent.book.sheets import by_id
from mde_research_agent.calls.book.summary import (
    SPEC,
    CheckRow,
    MissingRow,
    OfferRec,
    SaidRow,
    SummaryIn,
)
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import same_thing
from mde_research_agent.domain.book import FigureCheck, Find, Line, MustHaveRow, Offer, Sheet

LEVELS = {"must": 0, "common": 1, "special": 2}
FIRST_KINDS = ("rule", "problem", "praise", "state", "steps")


def _said(sheet: Sheet, *, main: bool) -> list[SaidRow]:
    """The opening line and the advice of a sheet: what it wants the reader to do."""
    first = getattr(sheet, "in_short", None) or getattr(sheet, "first_question", None)
    lines: list[Line] = [first] if isinstance(first, Line) else []
    lines += getattr(sheet, "advice", [])[:3] if main else []
    return [
        SaidRow(
            sheet=sheet.id,
            name=sheet.name,
            main=main,
            mark=x.mark,
            rests_on=x.rests_on,
            text=x.text,
        )
        for x in lines
    ]


def _missing(ev: Evidence, rows: Iterable[MustHaveRow]) -> list[MissingRow]:
    """What others have and we have not, the most common first. Refused things are not even shown."""
    ranked = sorted(rows, key=lambda r: (LEVELS[r.level], -len(r.seen_in)))
    return [
        MissingRow(
            feature=r.feature,
            level=r.level,
            seen=f"{len(r.seen_in)} of {r.of}",
            by=", ".join(f"{x} {ev.app_name(x)}".strip() for x in r.seen_in),
            ours=r.ours,
            rests_on=r.finds or r.seen_in,
        )
        for r in ranked
        if r.ours in ("missing", "later")
    ]


def _guess(check: FigureCheck) -> CheckRow:
    found = [x for x in check.lines if x.mark == "found"]
    return CheckRow(
        id=check.id,
        name=check.name,
        ours=check.ours,
        verdict=check.verdict,
        rests_on=list(dict.fromkeys(i for x in found for i in x.rests_on)),
        found=" ".join(x.text for x in found[:3]),
    )


def _input(ctx: BookContext, ev: Evidence, sheets: Sheets) -> SummaryIn:
    main = {o.id for o in ctx.work.orders if o.main}
    said = [row for i, s in by_id(sheets).items() for row in _said(s, main=i in main)]
    checks = [_guess(c) for c in sheets.figure_checks if c.verdict in ("differs", "mixed")]
    missing = _missing(ev, ev.must_have)
    # an offer tells who has it, and how it is there; a line of this page may rest on what a line of a sheet rests on
    behind = {k for row in [*missing, *said, *checks] for k in row.rests_on}
    finds: dict[str, Find] = {
        n.find.id: n.find for n in ev.finds if set(n.find.about) & main or n.find.id in behind
    }
    w = writing()
    return SummaryIn(
        about=about_app(ctx),
        lines=w.summary_lines,
        offers=ctx.limits.offers,
        ours=[f"{n} {x}" for n, x in ctx.work.package_numbers.items() if re.match(r"[FP]\d", n)],
        said=said,
        missing=missing,
        checks=checks,
        finds=fit([find_row(ev, f) for f in finds.values()], FIRST_KINDS, w.sheet_chars, behind),
    )


async def write_summary(
    ctx: BookContext, ev: Evidence, sheets: Sheets
) -> tuple[list[Line], list[Offer]]:
    """The five things that matter most, and at most ``ctx.limits.offers`` features plus the warnings."""
    inp = _input(ctx, ev, sheets)
    result = await ctx.ask.ask(SPEC, inp, takes=f"{len(inp.said)} lines, {len(inp.missing)} gaps")
    known = Known.of_evidence(ctx, ev, by_id(sheets))
    lines: list[Line] = []
    for r in result.output.lines:
        line = Line(text=r.text.strip(), mark=r.mark, rests_on=ids(r.rests_on))
        if line.text and _sound(ctx, known, "summary", line):
            lines.append(line)
    return lines[: inp.lines], _offers(ctx, ev, known, sheets, result.output.offers)


def _sound(ctx: BookContext, known: Known, where: str, line: Line) -> bool:
    """A line of the first page is not written again: what is wrong with it is left out at once."""
    problems = line_problems(known, where, line)
    for p in problems:
        ctx.trace.note("left out of the first page", f"{line.text[:80]}: {p.note}")
    return not problems


def _offers(
    ctx: BookContext, ev: Evidence, known: Known, sheets: Sheets, given: Sequence[OfferRec]
) -> list[Offer]:
    checks = {c.id: c for c in sheets.figure_checks}
    out: list[Offer] = []
    features = 0
    for r in given:
        about = [i for i in ids(r.about) if known.has(i)]
        offer = Offer(
            id="",
            kind=r.kind,
            title=r.title.strip(),
            text=r.text.strip(),
            mark=r.mark,
            rests_on=ids(r.rests_on),
            about=about,
        )
        why_not = _why_not(ctx, ev, offer, checks, out)
        if why_not or not offer.text or not _sound(ctx, known, "offers", offer):
            ctx.trace.note("offer left out", f"{offer.title}: {why_not or 'see the problem above'}")
            continue
        if offer.kind == "feature":
            features += 1
            if features > ctx.limits.offers:
                continue
        out.append(_finished(ctx, ev, offer))
    return out


def _why_not(
    ctx: BookContext,
    ev: Evidence,
    offer: Offer,
    checks: dict[str, FigureCheck],
    before: Iterable[Offer],
) -> str:
    """The reason an offer may not be made; "" when it may."""
    for o in before:
        about_same = set(o.about) == set(offer.about) if offer.kind == "guess" else True
        if o.kind == offer.kind and about_same and same_thing(o.title, offer.title):
            return "offered already"
    if offer.kind == "feature":
        there = already_there(ctx.work, offer)
        return f"our package has it: {there}" if there else ""
    if offer.kind == "guess":
        wrong = [
            i for i in offer.about if i in checks and checks[i].verdict in ("differs", "mixed")
        ]
        return "" if wrong else "no guess of our package that was found to differ"
    pages = {n.find.source for n in ev.finds if n.find.id in offer.rests_on}
    return "" if len(pages) > 1 else "a contradiction needs two sources"


def _finished(ctx: BookContext, ev: Evidence, offer: Offer) -> Offer:
    """What code adds: the number, that the user wants it later, and the dates of two sources that disagree."""
    text = offer.text
    later = ctx.work.later
    wanted = names_refused(f"{offer.title}. {text}", later) or any(
        same_thing(offer.title, name) for name in later
    )
    if offer.kind == "feature" and wanted:
        text = f"{text} {say('later')}"
    if offer.kind == "contradiction":
        rows = [find_row(ev, n.find) for n in ev.finds if n.find.id in offer.rests_on]
        dates = "; ".join(f"{r.id} {r.dates}" for r in rows if r.dates and r.dates not in text)
        text = f"{text} ({dates})" if dates else text
    return offer.model_copy(update={"id": ctx.numbers.new("E"), "text": text})
