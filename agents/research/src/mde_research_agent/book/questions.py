"""Step 5: every order becomes questions, every question gets its searches.

Code decides how many questions an order may have (from the searches the run has left), which orders one call sees together,
and which searches may go out. The model writes the questions; what it forgets (a guessed figure, a look-up, an order without
a question) is filled from the family patterns.
"""

from __future__ import annotations

import re
from collections.abc import Collection, Sequence
from dataclasses import dataclass, field

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.facts import find_lines, must_have_lines, our_app
from mde_research_agent.book.numbers import last_number
from mde_research_agent.book.steering import knob, load
from mde_research_agent.book.wording import (
    QueryGate,
    content_words,
    left_out_words,
    place_of,
    words_of,
)
from mde_research_agent.calls.book.questions import (
    SPEC,
    AppIn,
    MissingIn,
    OrderIn,
    QuestionOut,
    QuestionsIn,
    QuestionsOut,
    from_patterns,
)
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import jaccard, stem_set, tokens
from mde_research_agent.core.urls import host_of
from mde_research_agent.domain.book import AppProfile
from mde_research_agent.domain.book_run import BookState, Order, PlannedSearch, Question
from mde_research_agent.intake.pack_cards import card, look_card

_QUOTED = re.compile(r"[\"“„«]([^\"“”„«»\n]{2,60})[\"”“»]")

ALONE = ("look", "content", "hints")  # each of them gets a call of its own
GUESSES_PER_ORDER = 3


# --- how many questions, and who stands beside whom ------------------------------------------------------------------
def searches_before(ctx: BookContext, known: Collection[str], mine: Collection[str] = ()) -> int:
    """Searches made before a round. Counted by the question a search was made for: ``known`` questions are of earlier rounds,
    ``mine`` of this one, any other of a later one. So a run that goes on in the middle counts the same as before."""
    return sum(
        1
        for r in ctx.pool.search_records()
        if r.provider
        and not r.error  # a failed one is not kept, a run that goes on would not see it
        and r.family != "store"
        and (not r.question or (r.question in known and r.question not in mine))
    )


def _weight(o: Order) -> int:
    table = knob("questions", "weight")
    if o.depth == "short":
        return int(table["short"])
    strong = {"screen": o.main, "path": o.main, "feature": o.must}.get(o.kind, False)
    name = {"screen": "main_screen", "path": "main_path", "feature": "must_feature"}.get(o.kind)
    return int(table[name if strong and name else o.kind])


def allowances(ctx: BookContext, orders: Sequence[Order], spent: int) -> dict[str, int]:
    """Order id -> the most questions it may have. Nobody goes without one."""
    rule = load("steering")["questions"]
    searches = max(0, ctx.limits.searches - spent) * rule["share_of_searches"]
    total = searches / rule["searches_each"]
    weights = {o.id: _weight(o) for o in orders}
    unit = total / max(1, sum(weights.values()))
    out: dict[str, int] = {}
    for o in orders:
        n = min(ctx.limits.questions_per_order, max(1, round(weights[o.id] * unit)))
        out[o.id] = max(n, min(len(o.guesses), GUESSES_PER_ORDER))
    return out


def groups_of(orders: Sequence[Order], most: int) -> list[list[Order]]:
    """Related orders together: a feature beside its screen and its path. Orders whose place matters never share a call
    with others, so the words of a place change nothing for the rest."""
    left = list(orders)
    out: list[list[Order]] = []
    while left:
        first = left.pop(0)
        group = [first]
        if first.kind not in ALONE:
            near = set(first.neighbours)

            def closeness(o: Order, near: set[str] = near, first: Order = first) -> int:
                if o.kind in ALONE or o.place_matters != first.place_matters:
                    return -1
                if (o.kind == "look_up") != (first.kind == "look_up"):
                    return -1
                direct = 4 * (o.id in near) + 2 * (first.id in o.neighbours)
                return direct + len(near & set(o.neighbours)) + (o.kind == "look_up")

            rows = sorted(left, key=lambda o: (-closeness(o), left.index(o)))
            group += [o for o in rows if closeness(o) > 0][: most - 1]
            left = [o for o in left if o not in group]
        out.append(group)
    return out


# --- the input of one call -------------------------------------------------------------------------------------------
def _parts(ctx: BookContext) -> list[str]:
    """The special parts this app needs, as far as the words of the package name them."""
    pack = ctx.pack
    text = "\n".join(
        (
            *(card(pack, x.id) for x in (*pack.features, *pack.screens)),
            *(f"{x.name} {x.used_for}" for x in pack.services),
            *(x.text for x in pack.offline),
        )
    )
    have = " ".join(tokens(text))
    found = []
    for row in load("families")["parts"]:
        hits = sum(f" {have} ".count(f" {' '.join(tokens(w))} ") for w in row["words"])
        if hits:
            found.append((-hits, f"{row['part']} | {row['topic']}"))
    return [text for _, text in sorted(found)]


def _order_in(ctx: BookContext, o: Order, most: int) -> OrderIn:
    pack, language = ctx.pack, ctx.pack.language or "en"
    text = look_card(pack) if o.kind == "look" else card(pack, o.id)
    things = [t.name for t in pack.things] if o.kind == "content" else []
    if o.kind == "content":
        text = "\n".join(card(pack, t.id) for t in pack.things)
    words = words_of(ctx, o)
    return OrderIn(
        id=o.id,
        kind=o.kind,
        name=o.name,
        card=text or f"{o.id} {o.name}: {o.in_short}",
        main=o.main,
        must=o.must,
        short=o.depth == "short",
        most=most,
        guesses=[f"{g.number}: {g.text}" for g in o.guesses[:GUESSES_PER_ORDER]],
        guess_words=[
            " ".join(content_words(f"{g.text} {o.name}", language)[:5])
            for g in o.guesses[:GUESSES_PER_ORDER]
        ],
        place=place_of(ctx, o),
        words=words,
        things=things,
        parts=_parts(ctx) if o.kind == "hints" else [],
    )


def _apps(state: BookState) -> list[AppIn]:
    profiles = {p.id: p for p in state.profiles}
    out = []
    for a in state.cast:
        p = profiles.get(a.id)
        uses = _its_words(p) if p else []
        out.append(AppIn(id=a.id, name=a.name, kind=a.kind, help=bool(a.help), uses=uses))
    return out


def _its_words(p: AppProfile, most: int = 12) -> list[str]:
    """What stands in the app, in its own words: only what its pages were quoted with. A search needs the real word."""
    lines = [x.text for x in (*p.words, *p.menu, *p.main_path, *p.screens) if x.mark == "found"]
    said = [w.strip(" .,") for t in lines for w in _QUOTED.findall(t)]
    short = [w for w in said if 1 <= len(w.split()) <= 5]
    return list(dict.fromkeys(short))[:most] or [f.name for f in p.features[:most]]


def _families() -> list[str]:
    rows = load("families")["families"].items()
    return [f"{name}: {f['is_for']}. Like: {f['shape']}" for name, f in rows]


@dataclass
class _Group:
    orders: list[Order]
    inp: QuestionsIn
    missing: list[MissingIn] = field(default_factory=list)


def _group(
    ctx: BookContext,
    state: BookState,
    orders: list[Order],
    most: dict[str, int],
    turn: int,
    missing: Sequence[MissingIn] = (),
) -> _Group:
    ids = [o.id for o in orders]
    tried = [s for n in state.not_found if set(n.about) & set(ids) for s in n.searches]
    place = any(o.place_matters for o in orders)
    inp = QuestionsIn(
        app=our_app(ctx, place=place),
        orders=[_order_in(ctx, o, most.get(o.id, 1)) for o in orders],
        apps=_apps(state),
        must_haves=must_have_lines([m for m in state.must_haves if len(m.seen_in) >= 2]),
        known=find_lines(state.finds_for(*ids)),
        missing=list(missing),
        tried=list(dict.fromkeys(tried))[:30] if missing else [],
        refused=list(ctx.pack.refused()),
        left_out=list(state.stop.left_out),
        languages=list(ctx.languages),
        families=_families(),
        searches=ctx.limits.searches_per_question,
        turn=turn,
    )
    return _Group(orders, inp, list(missing))


# --- from the answer to questions ------------------------------------------------------------------------------------
class _Maker:
    def __init__(self, ctx: BookContext, state: BookState, round_: int) -> None:
        self.ctx, self.state, self.round = ctx, state, round_
        known = {q.id for q in state.questions}
        self.gate = QueryGate.after(
            ctx,
            (
                r.query
                for r in ctx.pool.search_records()
                if r.provider
                and not r.error
                and r.family != "store"
                and (not r.question or r.question in known)
            ),
        )
        self.n = last_number("q", known)
        self.families = load("families")["families"]
        self.help = {a.id: host_of(a.help) for a in state.cast if a.help}
        self.out: list[Question] = []

    def _search(
        self, query: str, family: str, site: str, orders: Sequence[Order]
    ) -> PlannedSearch | None:
        ok = self.gate(query, orders)
        if not ok:
            return None
        names = {t for o in orders for t in tokens(place_of(self.ctx, o))}
        family = family if family in self.families else ""
        with_place = bool(names & set(tokens(ok)))
        return PlannedSearch(
            query=ok, family=family, site=self.help.get(site, ""), place=with_place
        )

    def searches(self, q: QuestionOut, orders: Sequence[Order]) -> list[PlannedSearch]:
        """The searches that may go out. When the place decides the answer, at least the first one names it."""
        made = (self._search(s.query, s.family, s.only_in, orders) for s in q.searches)
        out = [s for s in made if s is not None][: self.ctx.limits.searches_per_question]
        place = next((p for o in orders if (p := place_of(self.ctx, o))), "")
        if place and out and not any(s.place for s in out):
            more = self._search(f"{out[0].query} {place}", out[0].family, "", orders)
            if more:
                out = [more, *out][: self.ctx.limits.searches_per_question]
        return out

    def add(self, q: QuestionOut, group: Sequence[Order], *, pattern: bool = False) -> bool:
        ids = {o.id: o for o in group}
        orders = [ids[n] for n in dict.fromkeys(q.orders) if n in ids]
        text = " ".join(q.text.split())
        look_up = any(o.kind == "look_up" for o in orders)
        if not orders or len(text) < 8 or names_refused(text, self.ctx.pack.refused()):
            return False
        if not look_up and names_refused(text, left_out_words()):
            return False
        if not pattern and self._asked(text, orders):
            return True
        searches = self.searches(q, orders)
        if not searches and not pattern:
            spare = self._spare(orders[0], q)
            searches = self.searches(spare, orders) if spare else []
        self.n += 1
        self.out.append(
            Question(
                id=f"q{self.n:03d}",
                orders=[o.id for o in orders],
                view=q.view,
                text=text,
                searches=searches,
                round=self.round,
                must=any(o.must or o.main for o in orders),
            )
        )
        return True

    def _asked(self, text: str, orders: Sequence[Order]) -> bool:
        """A screen and its feature lie in two calls and often ask the same: then it is one question with both orders, for a
        find can only answer one, and the searches go out once."""
        mine = stem_set(text)
        twin = next((x for x in self.out if jaccard(stem_set(x.text), mine) >= 0.8), None)
        if twin is None:
            return False
        twin.orders = list(dict.fromkeys([*twin.orders, *(o.id for o in orders)]))
        twin.must = twin.must or any(o.must or o.main for o in orders)
        return True

    def _spare(self, order: Order, q: QuestionOut) -> QuestionOut | None:
        """A question whose searches were all refused gets the ones of the pattern with the same view."""
        rows = self.patterns(order, 5)
        same = [r for r in rows if r.view == q.view]
        return next(iter(same or rows), None)

    def patterns(self, order: Order, most: int) -> list[QuestionOut]:
        inp = QuestionsIn(
            app="",
            orders=[_order_in(self.ctx, order, most)],
            apps=_apps(self.state),
            searches=self.ctx.limits.searches_per_question,
            turn=self.n,
        )
        return from_patterns(inp).questions

    def take(self, group: _Group, out: QuestionsOut) -> None:
        """All questions of one answer, then what it forgot."""
        most = sum(o.most for o in group.inp.orders) + 2
        settled: set[str] = set()
        served: set[str] = set()
        for q in out.questions[:most]:
            if self.add(q, group.orders):
                settled |= {*q.settles, *(n for n in q.orders)}
                served |= set(q.orders)
        if group.missing:
            return
        for o in group.orders:
            # an open point the model asked nothing about: only its owner knows it, and a made-up search finds nothing
            if o.kind == "look_up" and o.depth == "short" and o.id not in served:
                continue
            open_ = [g.number for g in o.guesses[:GUESSES_PER_ORDER] if g.number not in settled]
            spare = self.patterns(o, 1 + len(o.guesses)) if open_ or o.id not in served else []
            for q in spare:
                forgotten = set(q.settles) & set(open_)
                plain = o.id not in served and (o.kind == "look_up" or not q.settles)
                if (forgotten or plain) and self.add(q, [o], pattern=True):
                    served.add(o.id)
                    open_ = [n for n in open_ if n not in q.settles]


async def ask(
    ctx: BookContext,
    state: BookState,
    orders: Sequence[Order],
    *,
    missing: Sequence[MissingIn] = (),
    round_: int = 0,
) -> list[Question]:
    """The questions for these orders. With ``missing`` it is a gap round: only for what is named there."""
    if missing:
        named = list(dict.fromkeys(m.order for m in missing))
        orders = [o for o in orders if o.id in named]
        most = {o.id: sum(1 for m in missing if m.order == o.id) for o in orders}
    else:
        most = allowances(ctx, orders, searches_before(ctx, [q.id for q in state.questions]))
    made: list[_Group] = []
    for i, g in enumerate(groups_of(orders, ctx.limits.orders_per_question_call)):
        ids = {o.id for o in g}
        made.append(_group(ctx, state, g, most, i, [m for m in missing if m.order in ids]))
    results = await ctx.together(
        ctx.call(SPEC, g.inp, orders=[o.id for o in g.orders], note=f"{len(g.orders)} orders")
        for g in made
    )
    maker = _Maker(ctx, state, round_)
    for g, res in zip(made, results, strict=True):
        maker.take(g, res.output)
    if maker.gate.refused:
        why = ", ".join(f"{n} {r}" for r, n in sorted(maker.gate.refused.items()))
        ctx.trace.note("searches", f"not made: {why}")
    return maker.out
