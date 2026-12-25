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
from mde_research_agent.book.house import whole_app
from mde_research_agent.book.profiles import write_profiles
from mde_research_agent.book.sheet_text import sheet_text
from mde_research_agent.book.writing import (
    SHEETS,
    choose_finds,
    find_in,
    most,
    order_in,
    screen_facts,
    text_of,
    write_in,
)
from mde_research_agent.calls.book import builder_check, enhance_sheet, write_sheet
from mde_research_agent.calls.book.writing import GuessIn, OrderIn
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import FeatureSheet, Find, JourneySheet, ScreenSheet
from mde_research_agent.domain.book_run import BookState, BuilderQuestion, Order, SheetSet
from mde_research_agent.intake.pack_cards import card

__all__ = ["ask_builder", "draft", "enhance", "write_profiles", "write_sheets"]


async def draft(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> SheetSet:
    """The first sheets of these orders, from ``state`` alone."""
    return await write_sheets(ctx, state, orders)


async def enhance(ctx: BookContext, state: BookState, orders: Sequence[Order]) -> SheetSet:
    """The final sheets of these orders: ``state.drafts`` written again with everything found, neighbours beside them.
    Look-ups are written again by the same call as before; without new finds that costs nothing.

    The words on a screen are decided in the sheet of that screen. So the screens come first, and features, paths, content
    and hints are written with the final screens beside them."""
    later = [o for o in orders if o.kind in ("feature", "path", "content", "hints")]
    first = [o for o in orders if o not in later]
    screens = await write_sheets(ctx, state, first, final=True)
    before = state.drafts.merged(screens)
    rest = await write_sheets(ctx, state, later, final=True, before=before)
    return in_order(orders, [screens, rest])


async def write_sheets(
    ctx: BookContext,
    state: BookState,
    orders: Sequence[Order],
    *,
    final: bool = False,
    before: SheetSet | None = None,
) -> SheetSet:
    """``before``: what was written before, the drafts and the neighbours (else ``state.drafts``)."""
    before = before if before is not None else state.drafts
    work: list[Awaitable[SheetSet]] = []
    short = [o for o in orders if o.kind in ("feature", "screen") and o.depth == "short"]
    for order in orders:
        if order.kind in SHEETS and order not in short:
            work.append(write_one(ctx, state, order, final=final, before=before))
    work += [
        _short(ctx, state, g, final, before)
        for g in batched(short, ctx.limits.short_sheets_per_call)
    ]
    if any(o.kind == "content" for o in orders):
        things = [t.id for t in ctx.pack.things]
        done = before if final else SheetSet()
        work += [_content(ctx, state, g, done) for g in batched(things, most("things_per_call"))]
    if hints := next((o for o in orders if o.kind == "hints"), None):
        work.append(_hints(ctx, state, hints, before if final else SheetSet()))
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
    ctx: BookContext, state: BookState, orders: Sequence[Order], final: bool, before: SheetSet
) -> SheetSet:
    many = [order_in(ctx, state, o, sheets=before, final=final) for o in orders]
    spec = enhance_sheet.SHORT if final else write_sheet.SHORT
    res = await ctx.call(
        spec,
        write_in(ctx, state, "short", many, final=final),
        orders=[o.id for o in orders],
        note="final" if final else "draft",
    )
    old = [s for o in orders if (s := before.sheet(o.id))]
    if res.used_fallback and len(old) == len(orders):
        return SheetSet(
            features=[s for s in old if isinstance(s, FeatureSheet)],
            screens=[s for s in old if isinstance(s, ScreenSheet)],
        )
    return answers.short(ctx, state, orders, res.output, Shown.of(ctx, state, many))


async def _content(
    ctx: BookContext, state: BookState, things: Sequence[str], done: SheetSet
) -> SheetSet:
    """``done``: the final screens; what they show of a thing and say about it is settled."""
    whole = state.order("content") or Order(id="content", kind="content", name="Real content")
    # what was found for the things and the content, and real entries, figures and words from the features that keep them
    keepers = [f.id for f in ctx.pack.features if set(things) & set(f.remembers)]
    served = {f.id for f in state.finds_for(*things, whole.id)}
    served |= {f.id for f in state.finds_for(*keepers) if f.kind in ("content", "figure", "words")}
    chosen = _finds_of(ctx, state, whole, served)
    day = f"{ctx.as_of:%A}, {ctx.as_of.day} {ctx.as_of:%B %Y}"
    one = OrderIn(
        number=whole.id,
        kind="content",
        name=whole.name,
        card="\n".join(
            [text_of("sample_day").format(day=day), *(card(ctx.pack, t) for t in things)]
        ),
        finds=[find_in(ctx, state, f) for f in chosen],
        guesses=[GuessIn(number=g.number, text=g.text) for g in whole.guesses],
        not_found=[z.question for z in state.not_found if {whole.id, *things} & set(z.about)],
        things=list(things),
    )
    shown_on = dict.fromkeys(n for f in keepers for n in getattr(ctx.pack.find(f), "screens", ()))
    one.screen_facts = screen_facts(done, shown_on, one.card, "screen_facts_of_things")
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


async def _hints(ctx: BookContext, state: BookState, order: Order, done: SheetSet) -> SheetSet:
    """``done``: the final screens, so that a hint never lets the app behave in another way than its page."""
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
    mains = [o.id for o in state.orders if o.kind == "screen" and o.main]
    one.screen_facts = screen_facts(done, mains, one.card, "screen_facts_of_things")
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
    """Step 9: the reader who must write the screens asks what they would still have to make up. A path lies in a call with
    its screens and features, so that the seams between them are seen."""
    have = {o.id: (o, s) for o in orders if o.kind in SHEETS and (s := sheets.sheet(o.id))}
    groups = [[have[n] for n in g] for g in _groups(ctx, have, ctx.limits.sheets_per_check)]
    asked = await ctx.together(_ask(ctx, state, g) for g in groups)
    return [q for part in asked for q in part]


def _groups(ctx: BookContext, have: Iterable[str], size: int) -> list[list[str]]:
    """Paths first, each with the screens and features it needs that are still free; then features with their screens."""
    left = list(have)
    rank = {"P": 0, "F": 1, "S": 2}
    out: list[list[str]] = []
    for n in sorted(left, key=lambda n: rank.get(n[:1], 3)):
        if n not in left:
            continue
        rec = ctx.pack.find(n)
        near = [*getattr(rec, "screens", ()), *getattr(rec, "features", ())]
        group = list(dict.fromkeys(x for x in (n, *near) if x in left))[:size]
        out.append(group)
        left = [x for x in left if x not in group]
    return _filled(out, size)


def _filled(groups: list[list[str]], size: int) -> list[list[str]]:
    """Small groups share a call: a call for one sheet alone sees no seam and costs as much."""
    out: list[list[str]] = []
    for g in sorted(groups, key=len, reverse=True):
        room = next((x for x in out if len(x) + len(g) <= size), None)
        if room is None:
            out.append(list(g))
        else:
            room += g
    return out


async def _ask(
    ctx: BookContext,
    state: BookState,
    group: Sequence[tuple[Order, FeatureSheet | JourneySheet | ScreenSheet]],
) -> list[BuilderQuestion]:
    limit = ctx.limits.builder_questions
    inp = builder_check.BuilderIn(
        app=whole_app(ctx.pack),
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
                safe = answers.clean(q.safe_answer)
                out.append(
                    BuilderQuestion(
                        order=o.id,
                        text=text,
                        answer_by=q.answer_by,
                        searches=searches,
                        safe_answer="" if names_refused(safe, ctx.pack.refused()) else safe,
                    )
                )
    return out
