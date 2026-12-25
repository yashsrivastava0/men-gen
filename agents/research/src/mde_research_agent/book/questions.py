"""Steps 5 and 10: questions from five points of view, each with two or three searches."""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence

from mde_research_agent.book.context import BookContext, Evidence, in_parts
from mde_research_agent.book.data_files import book_data, step_number
from mde_research_agent.book.fill import planned, with_place
from mde_research_agent.book.order_text import PREVIEW
from mde_research_agent.book.question_plain import plain_gap, plain_questions, wanted
from mde_research_agent.book.question_store import asked_in, keep_round, remember
from mde_research_agent.book.searching import SearchDesk, desk_of
from mde_research_agent.calls.book.questions import (
    SPEC,
    Named,
    OrderToAsk,
    QuestionsIn,
    WrittenQuestion,
    WrittenSearch,
)
from mde_research_agent.domain.book_work import GapQuestion, Order, PlannedSearch, Question

SAYS_CHARS = 1100
KNOWN_CHARS = 9000


async def make_questions(
    ctx: BookContext, ev: Evidence, *, round: int, gaps: list[GapQuestion] | None = None
) -> list[Question]:
    """Round 1: for every order. Later rounds: only for ``gaps`` that research can answer, with the names and words
    learned so far. Without a model: the patterns of ``data/book/search_families.yaml``. A round that stopped after
    its questions goes on with the same ones."""
    if (before := asked_in(ctx, round)) is not None:
        ctx.numbers.seen(q.id for q in before)
        return before
    open_gaps = None if gaps is None else [g for g in gaps if g.who == "research"]
    asked = None if open_gaps is None else {g.sheet for g in open_gaps}
    orders = [o for o in ctx.work.orders if asked is None or o.id in asked]
    if not orders:
        return []
    sizes = {
        o.id: 1 if open_gaps is None else sum(g.sheet == o.id for g in open_gaps) for o in orders
    }
    # a gap is a gap, on whatever sheet it stands: each one shall get its search before any gets a second
    weights = {o.id: _weight(o) if open_gaps is None else sizes[o.id] for o in orders}
    room, all_ = desk_of(ctx).left_for(round), sum(weights.values())
    inputs = []
    for group in _groups(orders, sizes, gap_round=open_gaps is not None):
        inp = _input(ctx, ev, group, round, open_gaps)
        enough = int(step_number("questions", "searches_normal")) * sum(
            o.questions for o in inp.orders
        )
        inp.searches = min(enough, _share(room, group, weights, all_))
        inputs.append(inp)
    results = await ctx.ask.all(
        ctx.ask.ask(SPEC, inp, orders=[o.id for o in inp.orders], takes=f"{len(inp.orders)} orders")
        for inp in inputs
    )
    written = [q for r in results for q in r.output.questions]
    questions = _checked(ctx, desk_of(ctx), written, round)
    if missing := [o for o in orders if not any(o.id in q.orders for q in questions)]:
        plain = [q for n, o in enumerate(missing) for q in _plain(ctx, ev, o, n, open_gaps)]
        questions += _checked(ctx, desk_of(ctx), plain, round)
    remember(ctx, questions)
    if ctx.ask.may_answer and not ctx.ask.stopped:
        keep_round(ctx, round, questions)
    return questions


def _weight(order: Order) -> int:
    if order.kind == "look_up":
        return int(step_number("questions", "weight_look_up"))
    return int(step_number("questions", "weight_main")) if order.main else 1


def _share(room: int, group: Sequence[Order], weights: Mapping[str, int], all_: int) -> int:
    """How many searches a group of orders may write: its part of what is left, never less than two, and one at least
    for everything the package itself asks us to look up."""
    least = max(2, sum(o.kind == "look_up" for o in group))
    return max(least, room * sum(weights[o.id] for o in group) // max(1, all_))


# ------------------------------------------------------------------------------------------------------- the calls
def _groups(
    orders: Sequence[Order], sizes: Mapping[str, int], *, gap_round: bool
) -> list[list[Order]]:
    """Orders that touch each other in one call: a feature with its screen and its path share questions. ``sizes``: how
    much room each one takes; in a gap round an order counts as many as it has gaps."""
    most = int(step_number("questions", "in_gap_call" if gap_round else "orders_in_call"))
    waiting = {o.id: o for o in orders}
    out: list[list[Order]] = []
    while waiting:
        group = [waiting.pop(next(iter(waiting)))]
        for near in (i for o in list(group) for i in [*o.neighbours, *o.about]):
            if near in waiting and _size(group, sizes) + sizes[near] <= most:
                group.append(waiting.pop(near))
        out.append(group)
    # small groups are put together: a call costs the same for two orders as for six
    packed: list[list[Order]] = []
    for group in out:
        if packed and _size(packed[-1], sizes) + _size(group, sizes) <= most:
            packed[-1] += group
        else:
            packed.append(group)
    return packed


def _size(group: Sequence[Order], sizes: Mapping[str, int]) -> int:
    return sum(sizes[o.id] for o in group)


def _input(
    ctx: BookContext,
    ev: Evidence,
    group: Sequence[Order],
    round: int,
    gaps: Sequence[GapQuestion] | None,
) -> QuestionsIn:
    app, views, families = ctx.work.app, book_data("views")["views"], book_data("search_families")
    rows = []
    for o in group:
        mine = [g.question for g in gaps or () if g.sheet == o.id]
        rows.append(
            OrderToAsk(
                id=o.id,
                kind=o.kind,
                name=o.name,
                main=o.main,
                says=in_parts(o.text, SAYS_CHARS, without=PREVIEW),
                questions=len(mine) or wanted(o),
                place=(o.here or app.place) if o.place_matters else "",
                gaps=mine,
            )
        )
    plain = [q for o in group for q in _plain(ctx, ev, o, ctx.work.orders.index(o), gaps)]
    return QuestionsIn(
        app=app.sentence,
        kind_words=app.kind_words,
        people=app.people,
        languages=app.languages,
        refused=ctx.work.stop,
        left_out=ctx.work.left_out,
        views=[Named(name=k, means=v) for k, v in views.items()],
        families=[
            Named(name=k, means=v["for"], pages=", ".join(v["page"]))
            for k, v in families["families"].items()
        ],
        round=round,
        orders=rows,
        text=known_so_far(ev, group),
        plain=plain,
    )


def _plain(
    ctx: BookContext,
    ev: Evidence,
    order: Order,
    turn: int,
    gaps: Sequence[GapQuestion] | None,
) -> list[WrittenQuestion]:
    if not gaps:
        return (
            plain_questions(ctx.work.app, order, ev.cast, turn) if gaps is None or not gaps else []
        )
    mine = [g for g in gaps if g.sheet == order.id]
    made = (plain_gap(ctx.work.app, order, g, ev.cast, turn + n) for n, g in enumerate(mine))
    return [q for q in made if q is not None]


def known_so_far(ev: Evidence, orders: Iterable[Order]) -> str:
    """The apps, their own words, and what is known about these orders: so nobody asks for it again."""
    lines = [f"App {a.name} ({a.kind}; {_help_of(ev, a.id)}): {a.why}" for a in ev.cast]
    for p in ev.apps:
        if p.words:
            lines.append(f"Words of {p.name}: {'; '.join(w.text for w in p.words[:6])}")
    for o in orders:
        for f in ev.finds_for(o.id)[:6]:
            name = ev.app_name(f.app)
            lines.append(f"{o.id}: {f.fact}" + (f" ({name})" if name else ""))
    out = "\n".join(lines)
    return out[:KNOWN_CHARS]


def _help_of(ev: Evidence, app: str) -> str:
    """A search with an app's name brings something only when the app has pages that say how it works."""
    n = sum(p.app == app and p.kind == "help" and bool(p.file) for p in ev.pages)
    return f"{n} help pages read" if n else "no help pages found"


# ------------------------------------------------------------------------------------------------- checked by code
def _checked(
    ctx: BookContext, desk: SearchDesk, written: Sequence[WrittenQuestion], round: int
) -> list[Question]:
    """Only orders we have, only searches that may be sent, every search once. A question keeps its place in the list."""
    known = {o.id: o for o in ctx.work.orders}
    asked: set[str] = set()
    out = []
    for w in written:
        orders = [i for i in dict.fromkeys(w.orders) if i in known]
        if not orders or not w.text.strip():
            continue
        first = known[orders[0]]
        searches = []
        for s in w.searches[: ctx.limits.searches_per_question]:
            search = _search(ctx, first, s)
            key = " ".join(search.query.casefold().split())
            if key in asked:
                continue
            if problem := desk.guard.problem(search.query, [known[i] for i in orders]):
                ctx.trace.note("search left out", problem.split(":")[0], orders=orders)
                continue
            asked.add(key)
            searches.append(search)
        out.append(
            Question(
                id=ctx.numbers.new("q"),
                orders=orders,
                text=" ".join(w.text.split()),
                view=w.view,
                wants=w.wants,
                searches=searches,
                round=round,
                must=any(known[i].main for i in orders),
            )
        )
    return out


def _search(ctx: BookContext, order: Order, s: WrittenSearch) -> PlannedSearch:
    """The query as it will be sent. A country is given only when the answer depends on it; a language only when it is
    a language of the app, and never the default."""
    app, families = ctx.work.app, book_data("search_families")["families"]
    family = s.family if s.family in families else "help"
    query, country = with_place(" ".join(s.query.split()), app, order)
    language = s.language.casefold()[:2]
    if language not in {x.casefold() for x in app.languages} or language == "en":
        language = ""
    return planned(query, family, country=country, language=language)
