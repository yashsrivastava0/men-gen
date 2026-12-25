"""The five things that matter most, and the offers. Code picks the offers from the table of must-haves; the model only says
why each would be worth it."""

from __future__ import annotations

from collections.abc import Iterable, Sequence

from mde_research_agent.book.answers import Shown
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.loose import figures_missing, says_nothing
from mde_research_agent.book.package_text import package_text
from mde_research_agent.book.sheet_text import in_short
from mde_research_agent.book.steering import load
from mde_research_agent.book.writing import cast_line, find_in, most
from mde_research_agent.calls.book import summary as call
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import Find, Line, MustHave, Offer
from mde_research_agent.domain.book_run import BookState
from mde_research_agent.intake.pack_cards import app_card

FINDS = 40  # how many finds the summary sees: those that most sheets rest on
LEAST = 2  # an offer was seen in at least so many apps


def eligible(ctx: BookContext, state: BookState) -> list[MustHave]:
    """What our app does not have although at least two apps do; never what the user refused or put off, and no topic the
    book leaves out. The must-haves first, then what most apps have."""
    away = [x for n in ctx.pack.not_included for x in (n.what, *n.also_called)]
    away += [*state.stop.refused, *state.stop.left_out]
    away += [w for t in load("orders")["left_out"] for w in t["words"]]
    level = {"must_have": 0, "common": 1, "special": 2}
    fit = [
        m
        for m in state.must_haves
        if m.ours == "missing" and len(m.seen_in) >= LEAST and not names_refused(m.feature, away)
    ]
    ranked = sorted(fit, key=lambda m: (level[m.level], -len(m.seen_in)))
    return ranked[: ctx.limits.offers]


def carrying(state: BookState) -> list[Find]:
    """The finds that most lines of the sheets rest on, best first."""
    from mde_research_agent.domain.book import lines_of

    count: dict[str, int] = {}
    for part in (state.sheets.features, state.sheets.journeys, state.sheets.screens):
        for _, line in lines_of(part):
            for k in line.finds:
                count[k] = count.get(k, 0) + 1
    place = {f.id: i for i, f in enumerate(state.finds)}
    known = {f.id: f for f in state.finds}
    ids = sorted((k for k in count if k in known), key=lambda k: (-count[k], place[k]))
    return [known[k] for k in ids[:FINDS]] or list(state.finds[:FINDS])


def _names(state: BookState, ids: Iterable[str]) -> list[str]:
    known = {a.id: a.name for a in state.cast}
    return [f"{x} {known[x]}" for x in ids if x in known]


async def write_summary(ctx: BookContext, state: BookState) -> tuple[list[Line], list[Offer]]:
    """The five things that matter most, and at most ``limits.offers`` offers."""
    known = {f.id: f for f in state.finds}
    table = [(f"E{i:02d}", m) for i, m in enumerate(eligible(ctx, state), 1)]
    top = carrying(state)
    sheets = (*state.sheets.features, *state.sheets.journeys, *state.sheets.screens)
    inp = call.SummaryIn(
        app=app_card(ctx.pack),
        cast=[cast_line(a) for a in state.cast],
        sheets=[in_short(s) for s in sheets],
        look=[f"{d.id} {d.name}: {d.idea}" for d in state.look.directions],
        finds=[find_in(ctx, state, f) for f in top],
        offers=[
            call.OfferIn(
                id=e,
                name=m.feature,
                seen_in=_names(state, m.seen_in),
                of=m.of,
                finds=[find_in(ctx, state, known[k]) for k in m.finds if k in known],
            )
            for e, m in table
        ],
        most=most("summary"),
    )
    shown = Shown(
        finds={
            f.id: f for f in [*top, *(known[k] for _, m in table for k in m.finds if k in known)]
        },
        apps={a.id: a.name for a in state.cast},
        numbers=frozenset(ctx.pack.index()),
    )
    package = package_text(ctx.pack)
    res = await ctx.call(call.SPEC, inp, orders=["summary"], note="the first page")
    out, bad = res.output, _problems(res.output, shown, package)
    if bad and not res.used_fallback:
        asked = call.SummaryIn.model_validate({**inp.model_dump(), "problems": bad})
        again = await ctx.call(call.SPEC, asked, orders=["summary"], note="repair")
        if not again.used_fallback and len(_problems(again.output, shown, package)) <= len(bad):
            out = again.output
    return shown.lines(out.lines)[: most("summary")], _offers(state, table, out, shown)


def _problems(out: call.SummaryOut, shown: Shown, package: str) -> list[str]:
    bad = [] if len(shown.lines(out.lines)) >= 3 else ["fewer than three lines"]
    rows: list[tuple[str, Line]] = [("lines", x) for x in shown.lines(out.lines)]
    rows += [(r.offer, x) for r in out.offers if not r.already_ours and (x := shown.line(r))]
    for where, line in rows:
        if line.mark == "found" and not line.finds:
            bad.append(f'{where}: "{line.text}" is marked found but names no find')
        backing = [package, *(f"{shown.finds[k].fact} {shown.finds[k].quote}" for k in line.finds)]
        for figure in figures_missing(line.text, backing, numbers=shown.numbers):
            bad.append(f'{where}: "{line.text}" states {figure}, which none of its finds says')
        if says_nothing(line.text):
            bad.append(f'{where}: "{line.text}" says nothing one can build')
    return bad


def _offers(
    state: BookState, table: Sequence[tuple[str, MustHave]], out: call.SummaryOut, shown: Shown
) -> list[Offer]:
    done = []
    ours = {r.offer for r in out.offers if r.already_ours}
    for e, m in table:
        if e in ours:
            continue
        rows = (shown.line(r) for r in out.offers if r.offer == e)
        why = next((x for x in rows if x and x.finds), None)
        if why is None:
            first = next((shown.finds[k] for k in m.finds if k in shown.finds), None)
            if first is None:
                continue  # an offer nobody can give a reason for is no offer
            why = Line(text=first.fact, mark="found", finds=[first.id])
        done.append(
            Offer(
                id=f"E{len(done) + 1:02d}",
                name=m.feature,
                why=why,
                seen_in=[x for x in m.seen_in if x in shown.apps],
                of=m.of,
                about=m.numbers,
            )
        )
    return done
