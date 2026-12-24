"""Steps 8, 9 and 11: the profiles, the first draft of every sheet, the questions of the developer and the final sheets.

One full sheet is one call. Ordinary screens and features share a call, all look-ups are one call, the content takes a few
things at a time. What a call gets stands in ``book/writing.py``, how an answer becomes a sheet in ``book/answers.py``.
"""

from __future__ import annotations

from collections.abc import Awaitable, Iterable, Sequence
from itertools import batched

from mde_research_agent.book import answers, record_answers
from mde_research_agent.book.answers import Shown
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.profiles import write_profiles
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.book.writing import (
    SHEETS,
    choose_finds,
    find_in,
    most,
    order_in,
    write_in,
)
from mde_research_agent.calls.book import builder_check, enhance_sheet, write_sheet
from mde_research_agent.calls.book.writing import GuessIn, OrderIn
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import FeatureSheet, Find, JourneySheet, ScreenSheet
from mde_research_agent.domain.book_run import BookState, BuilderQuestion, Order, SheetSet
from mde_research_agent.intake.pack_cards import app_card, card

__all__ = ["ask_builder", "draft", "enhance", "write_profiles", "write_sheets"]


async def draft(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> SheetSet:
    """The first sheets of these orders, from ``state`` alone."""
    return await write_sheets(ctx, state, orders)


async def enhance(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> SheetSet:
    """The final sheets of these orders: ``state.drafts`` written again with everything found, neighbours beside them.
    Content, hints and look-ups are written again by the same call as before; without new finds that costs nothing."""
    return await write_sheets(ctx, state, orders, final=True)


async def write_sheets(
    ctx: BookContext, state: BookState, orders: Sequence[Order], *, final: bool = False
) -> SheetSet:
    work: list[Awaitable[SheetSet]] = []
    short = [o for o in orders if o.kind in ("feature", "screen") and o.depth == "short"]
    for order in orders:
        if order.kind in SHEETS and order not in short:
            work.append(write_one(ctx, state, order, final=final))
    work += [_short(ctx, state, g, final) for g in batched(short, ctx.limits.short_sheets_per_call)]
    if any(o.kind == "content" for o in orders):
        things = [t.id for t in ctx.pack.things]
        work += [_content(ctx, state, g) for g in batched(things, most("things_per_call"))]
    if hints := next((o for o in orders if o.kind == "hints"), None):
        work.append(_hints(ctx, state, hints))
    if look_ups := [o for o in orders if o.kind == "look_up"]:
        work.append(_look_ups(ctx, state, look_ups))
    return in_order(orders, await ctx.together(work))


def in_order(orders: Sequence[Order], parts: Iterable[SheetSet]) -> SheetSet:
    """All parts as one set, sheets in the order of the orders."""
    out, place = SheetSet(), {o.id: i for i, o in enumerate(orders)}
    for part in parts:
        for name in SheetSet.model_fields:
            getattr(out, name).extend(getattr(part, name))
    for sheets in (out.features, out.journeys, out.screens):
        sheets.sort(key=lambda s: place.get(s.number, len(place)))
    seen: dict[str, None] = {}
    out.contradictions = [
        c for c in out.contradictions if c.topic not in seen and not seen.update({c.topic: None})
    ]
    return out


# -------------------------------------------------------------------------------------------------- the single calls
async def write_one(
    ctx: BookContext,
    state: BookState,
    order: Order,
    *,
    final: bool = False,
    before: SheetSet | None = None,
    problems: Sequence[str] = (),
) -> SheetSet:
    """One full sheet. ``before`` holds the draft and the neighbours (else ``state.drafts``). When the call gave no answer,
    the sheet that was there stays: it is richer than what code can make of the finds."""
    before = before if before is not None else state.drafts
    kind = "journey" if order.kind == "path" else order.kind
    one = order_in(ctx, state, order, sheets=before, final=final, problems=problems)
    calls = enhance_sheet if final else write_sheet
    spec = {"feature": calls.FEATURE, "journey": calls.JOURNEY, "screen": calls.SCREEN}[kind]
    note = "repair" if problems else "final" if final else "draft"
    res = await ctx.call(
        spec, write_in(ctx, state, kind, [one], final=final), orders=[order.id], note=note
    )
    old = before.sheet(order.id)
    if res.used_fallback and old is not None:
        return _set_of(old)
    shown = Shown.of(ctx, state, [one])
    out = res.output
    make = {"feature": answers.feature, "journey": answers.journey, "screen": answers.screen}[kind]
    done = _set_of(make(ctx, state, order, out, shown))
    done.contradictions = answers.clashes(order, out.clashes, shown)
    return done


def _set_of(sheet: FeatureSheet | JourneySheet | ScreenSheet) -> SheetSet:
    if isinstance(sheet, FeatureSheet):
        return SheetSet(features=[sheet])
    if isinstance(sheet, JourneySheet):
        return SheetSet(journeys=[sheet])
    return SheetSet(screens=[sheet])


async def _short(
    ctx: BookContext, state: BookState, orders: Sequence[Order], final: bool
) -> SheetSet:
    many = [order_in(ctx, state, o, sheets=state.drafts, final=final) for o in orders]
    spec = enhance_sheet.SHORT if final else write_sheet.SHORT
    res = await ctx.call(
        spec,
        write_in(ctx, state, "short", many, final=final),
        orders=[o.id for o in orders],
        note="final" if final else "draft",
    )
    old = [s for o in orders if (s := state.drafts.sheet(o.id))]
    if res.used_fallback and len(old) == len(orders):
        return SheetSet(
            features=[s for s in old if isinstance(s, FeatureSheet)],
            screens=[s for s in old if isinstance(s, ScreenSheet)],
        )
    return answers.short(ctx, state, orders, res.output, Shown.of(ctx, state, many))


async def _content(ctx: BookContext, state: BookState, things: Sequence[str]) -> SheetSet:
    whole = state.order("content") or Order(id="content", kind="content", name="Real content")
    # what was found for the things and the content, and real entries, figures and words from the features that keep them
    keepers = [f.id for f in ctx.pack.features if set(things) & set(f.remembers)]
    served = {f.id for f in state.finds_for(*things, whole.id)}
    served |= {f.id for f in state.finds_for(*keepers) if f.kind in ("content", "figure", "words")}
    chosen = _finds_of(ctx, state, whole, served)
    one = OrderIn(
        number=whole.id,
        kind="content",
        name=whole.name,
        card="\n".join(card(ctx.pack, t) for t in things),
        finds=[find_in(ctx, state, f) for f in chosen],
        guesses=[GuessIn(number=g.number, text=g.text) for g in whole.guesses],
        not_found=[z.question for z in state.not_found if {whole.id, *things} & set(z.about)],
        things=list(things),
    )
    res = await ctx.call(
        write_sheet.CONTENT, write_in(ctx, state, "content", [one]), orders=[whole.id], note="content"
    )  # fmt: skip
    return SheetSet(
        content=record_answers.content(ctx, things, res.output, Shown.of(ctx, state, [one]))
    )


def _finds_of(ctx: BookContext, state: BookState, order: Order, served: set[str]) -> list[Find]:
    """The best of these finds, for an order that covers several records."""
    view = state.model_copy(
        update={
            "finds": [
                f.model_copy(update={"orders": [order.id] if f.id in served else []})
                for f in state.finds
            ]
        }
    )
    known = {f.id: f for f in state.finds}
    chosen = choose_finds(ctx, view, order, ctx.limits.finds_per_sheet)
    return [known[f.id] for f, _ in chosen]


async def _hints(ctx: BookContext, state: BookState, order: Order) -> SheetSet:
    pack = ctx.pack
    names = [f"{x.id} {x.name}" for x in (*pack.features, *pack.screens)]
    services = [f"{x.id} {x.name}: {x.used_for}" for x in pack.services]
    served = {f.id for f in state.finds if f.kind == "build" or order.id in f.orders}
    chosen = _finds_of(ctx, state, order, served)
    one = OrderIn(
        number=order.id,
        kind="hints",
        name=order.name,
        card="\n".join([*names, *services, *(x.text for x in pack.offline)]),
        finds=[find_in(ctx, state, f) for f in chosen],
        not_found=[z.question for z in state.not_found if order.id in z.about],
    )
    res = await ctx.call(
        write_sheet.HINTS, write_in(ctx, state, "hints", [one]), orders=[order.id], note="hints"
    )
    return SheetSet(hints=record_answers.hints(res.output, Shown.of(ctx, state, [one])))


async def _look_ups(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> SheetSet:
    room = max(6, 3 * ctx.limits.finds_per_sheet // len(orders))
    many = []
    for o in orders:
        one = order_in(ctx, state, o, sheets=SheetSet())
        one.finds = one.finds[:room]
        many.append(one)
    res = await ctx.call(
        write_sheet.LOOK_UP,
        write_in(ctx, state, "look_up", many),
        orders=[o.id for o in orders],
        note="look-ups",
    )
    shown = Shown.of(ctx, state, many)
    return SheetSet(look_ups=record_answers.look_ups(ctx, state, orders, res.output, shown))


# --------------------------------------------------------------------------------------- the developer who must build it
async def ask_builder(
    ctx: BookContext, state: BookState, sheets: SheetSet, orders: Sequence[Order]
) -> list[BuilderQuestion]:
    """Step 9: the reader who must write the screens asks what they would still have to make up. Sheets of the same kind of
    work lie together in a call, so that the seams between them are seen."""
    have = [(o, s) for o in orders if o.kind in SHEETS and (s := sheets.sheet(o.id))]
    groups = list(batched(have, ctx.limits.sheets_per_check))
    asked = await ctx.together(_ask(ctx, state, g) for g in groups)
    return [q for part in asked for q in part]


async def _ask(
    ctx: BookContext,
    state: BookState,
    group: Sequence[tuple[Order, FeatureSheet | JourneySheet | ScreenSheet]],
) -> list[BuilderQuestion]:
    limit = ctx.limits.builder_questions
    inp = builder_check.BuilderIn(
        app=app_card(ctx.pack),
        sheets=[
            builder_check.SheetIn(
                number=o.id,
                name=o.name,
                kind=o.kind,
                sheet=sheet_text(s),
                card=card(ctx.pack, o.id),
                known_open=[z.question for z in state.not_found if o.id in z.about],
            )
            for o, s in group
        ],
        most=limit,
    )
    res = await ctx.call(
        builder_check.SPEC, inp, orders=[o.id for o, _ in group], note="what is missing"
    )
    out: list[BuilderQuestion] = []
    for o, _ in group:
        rows = [q for q in res.output.questions if q.sheet == o.id]
        kept = [q for q in rows if not names_refused(q.question, ctx.pack.refused())]
        for q in kept[:limit]:
            if text := answers.clean(q.question):
                searches = answers.cleaned(q.searches, 200) if q.answer_by == "research" else []
                out.append(
                    BuilderQuestion(order=o.id, text=text, answer_by=q.answer_by, searches=searches)
                )
    return out
