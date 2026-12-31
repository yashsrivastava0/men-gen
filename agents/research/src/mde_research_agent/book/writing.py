"""Gathers what one writing call gets: only its own order, its best finds, its layout references and its neighbours in short.

The same state gives the same input word for word: everything is sorted by plain rules, nothing depends on a set or a clock.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Collection, Iterable, Sequence
from functools import lru_cache
from typing import Any

import yaml

from mde_research_agent.book.choosing import in_order_of_use
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.facts import decision
from mde_research_agent.book.house import whole_app
from mde_research_agent.book.limits import DATA
from mde_research_agent.book.places import known_languages
from mde_research_agent.book.sheet_text import cut, in_short, layout_text, sheet_text
from mde_research_agent.calls.book.writing import (
    ActIn,
    AskedIn,
    FindIn,
    GuessIn,
    LayoutIn,
    OrderIn,
    WriteIn,
)
from mde_research_agent.domain.book import Find, LayoutRef, ScreenSheet
from mde_research_agent.domain.book_run import BookState, CastApp, Order, PageRecord, SheetSet
from mde_research_agent.intake.pack import Pack, PFeature, PPath, PScreen
from mde_research_agent.intake.pack_cards import (
    card,
    fixed_words,
    look_card,
    rules_named,
)

SHEETS = ("feature", "path", "screen")


@lru_cache(maxsize=1)
def words() -> dict[str, Any]:
    """``data/book/sheets.yaml``."""
    return yaml.safe_load((DATA / "sheets.yaml").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


def most(name: str) -> int:
    return int(words()["most"][name])


def text_of(name: str) -> str:
    return str(words()["texts"][name])


# ------------------------------------------------------------------------------------------------------ the finds
def _count(id_: str) -> tuple[int, str]:
    return (len(id_), id_)


def pages_by_id(ctx: BookContext) -> dict[str, PageRecord]:
    return {p.id: p for p in ctx.pool.pages()}


def ranking(ctx: BookContext, state: BookState, kind: str) -> Callable[[Find], tuple[Any, ...]]:
    """The order in which finds are useful for a sheet of this kind: what the sheet is made of first, then who says it, a
    direct rival before a neighbour, the newer page before the older one."""
    pages = pages_by_id(ctx)
    kinds = {k: i for i, k in enumerate(words()["find_kinds"].get(kind, ()))}
    rank = words()["page_rank"]
    apps = {a.id: a.kind for a in state.cast}

    def key(f: Find) -> tuple[Any, ...]:
        page = pages.get(f.page)
        app = {"rival": 0, "leader": 1, "neighbour": 1}.get(apps.get(f.app, ""), 2)
        day = page.published.toordinal() if page and page.published else 0
        return (
            rank.get(page.kind if page else "other", 3),
            kinds.get(f.kind, len(kinds)),
            app,
            -day,
            _count(f.id),
        )

    return key


def helpers(state: BookState, ctx: BookContext, order: Order) -> set[str]:
    """The look-ups that were asked for this order, for one of its rules or for one of its guesses."""
    rec = ctx.pack.find(order.id)
    own = {order.id, *getattr(rec, "rules", ()), *(g.number for g in order.guesses)}
    return {lu.id for lu in ctx.pack.asked() if own & set(lu.helps)}


def choose_finds(
    ctx: BookContext, state: BookState, order: Order, limit: int, keep: Collection[str] = ()
) -> list[tuple[Find, str]]:
    """At most ``limit`` finds, best first, each with the number of the neighbour it was made for ("" for the order's own).
    ``keep``: finds the draft rests on; they come along whatever turned up since, for a line whose find is gone would have to
    be thrown away."""
    key = ranking(ctx, state, order.kind)
    mine = {order.id, *helpers(state, ctx, order)}
    own = in_order_of_use(state, order, [f for f in state.finds if mine & set(f.orders)], key)
    kept = {f.id for f in state.finds if f.id in keep}
    room = max(limit - len(kept), 0)
    fresh = {f.id for f in [f for f in own if f.id not in kept][:room]}
    own = [f for f in own if f.id in kept | fresh]
    out = [(f, "") for f in own]
    left = kept - {f.id for f in own}
    out += [
        (f, next((n for n in f.orders if n in order.neighbours), ""))
        for f in state.finds
        if f.id in left
    ]
    room = min(limit - len(out), most("finds_of_neighbours")) if order.kind in SHEETS else 0
    if room > 0:
        have = {f.id for f, _ in out}
        near = [n for n in order.neighbours if n != order.id]
        more = sorted(
            (f for f in state.finds if f.id not in have and set(near) & set(f.orders)), key=key
        )
        out += [(f, next(n for n in near if n in f.orders)) for f in more[:room]]
    return out


def finds_for(ctx: BookContext, order: Order) -> int:
    """How many finds a sheet gets: a main one more than the others."""
    more = order.kind in SHEETS and (order.main or order.must) and order.depth != "short"
    return ctx.limits.finds_per_main_sheet if more else ctx.limits.finds_per_sheet


def app_label(state: BookState, find: Find) -> str:
    name = next((a.name for a in state.cast if a.id == find.app), "")
    return f"{find.app} {name}" if name else find.app_name


def find_in(ctx: BookContext, state: BookState, find: Find, of: str = "") -> FindIn:
    page = pages_by_id(ctx).get(find.page)
    notes = [find.note]
    if find.against:
        said = "; ".join(decision(ctx, n) for n in find.against)
        notes.append(f"speaks against what our owner decided: {said}")
    return FindIn(
        id=find.id,
        fact=find.fact,
        quote=find.quote,
        app=app_label(state, find),
        when=page.published.isoformat() if page and page.published else "",
        kind=find.kind,
        note="; ".join(n for n in notes if n),
        of=of,
    )


# ------------------------------------------------------------------------------------------- layouts and neighbours
_NO_PHONE = re.compile(
    r"^on an? (?:computer|tablet|wall screen)\b", re.I
)  # book_see_screen writes so


def choose_layouts(state: BookState, order: Order, limit: int) -> list[LayoutRef]:
    """References that help this screen, the apps in turns: seen before described, a phone before a computer. A computer
    comes in only when the phones leave room."""
    marks = {"seen": 0, "described": 1, "basic": 2}
    fit = sorted(
        (y for y in state.layouts if order.id in y.helps),
        key=lambda y: (
            marks[y.mark],
            bool(_NO_PHONE.match(y.idea)),
            -sum(len(z.parts) for z in y.zones),
            _count(y.id),
        ),
    )
    groups: dict[str, list[LayoutRef]] = {}
    for y in fit:
        groups.setdefault(y.app or y.app_name, []).append(y)
    out: list[LayoutRef] = []
    while any(groups.values()):
        out += [g.pop(0) for g in groups.values() if g]
    out.sort(key=lambda y: bool(_NO_PHONE.match(y.idea)))
    return out[:limit]


def layout_in(y: LayoutRef) -> LayoutIn:
    return LayoutIn(
        id=y.id,
        app=f"{y.app} {y.app_name}".strip(),
        screen=y.screen,
        mark=y.mark,
        body=layout_text(y),
    )


def neighbours(ctx: BookContext, state: BookState, order: Order, sheets: SheetSet) -> list[str]:
    """One short paragraph for each neighbour: its sheet when there is one, else its line of the package."""
    out: list[str] = []
    for n in order.neighbours:
        sheet = sheets.sheet(n)
        other = state.order(n)
        if sheet is not None:
            text = in_short(sheet)
        elif other is not None:
            text = f"{other.id} {other.name}: {other.in_short}"
        else:
            text = f"{n} {ctx.pack.name_of(n)}".strip()
        out.append(cut(text, most("neighbour_chars")))
    return [t for t in out if t]


def _around(ctx: BookContext, order: Order) -> list[str]:
    """The records whose words this sheet may need: its screens and features, then its neighbours."""
    rec = ctx.pack.find(order.id)
    near = [*getattr(rec, "screens", ()), *getattr(rec, "features", ()), *order.neighbours]
    return [n for n in dict.fromkeys(near) if n != order.id]


_FIND = re.compile(r"\bK\d+\b")
_SAID = re.compile(r"[\"“„«]([^\"“”„«»\n]{2,160})[\"”“»]")


def _shared(rows: Sequence[Sequence[str]], room: int) -> list[list[str]]:
    """The first lines of each, so many as fit: everybody gets the same, and what one does not need the others get."""
    out: dict[int, list[str]] = {}
    for left, i in zip(
        range(len(rows), 0, -1), sorted(range(len(rows)), key=lambda i: len(rows[i])), strict=True
    ):
        out[i] = list(rows[i][: room // left])
        room -= len(out[i])
    return [out[i] for i in range(len(rows))]


def screen_facts(
    sheets: SheetSet, screens: Iterable[str], card: str, room: str = "screen_facts"
) -> list[str]:
    """What the finished sheets of these screens decided: every state and every button with what follows, and the words that
    stand in the content, each text once. States come first: they hold the words a feature, a sample or a hint has to share."""
    done = [s for n in screens if isinstance(s := sheets.sheet(n), ScreenSheet)]
    states, others = list[list[str]](), list[list[str]]()
    for s in done:
        n = s.number
        lines = [f"{n}, {x.state}: {x.text} {x.way_out}" for x in s.states]
        states.append(list(lines))
        lines += [f"{n}, button {x.button}: {x.text} {x.follows}" for x in s.buttons]
        told = f"{card}\n" + "\n".join(lines)
        for c in s.content:
            new = [w for w in dict.fromkeys(_SAID.findall(c.text)) if w not in told]
            told += "\n".join(new)
            if new:
                lines.append(f"{n}, {c.part}: " + ", ".join(f'"{w}"' for w in new))
        others.append(lines[len(states[-1]) :])
    states = _shared(states, most(room))
    others = _shared(others, most(room) - sum(map(len, states)))
    return [
        cut(x, most("screen_fact_chars"))
        for rows in zip(states, others, strict=True)
        for r in rows
        for x in r
    ]


def cast_line(a: CastApp) -> str:
    moment = f" It answers best: {a.moment}" if a.moment else ""
    return f"{a.id} {a.name} ({a.kind}): {a.why}{moment}"


def language_names(codes: Iterable[str]) -> list[str]:
    known = known_languages()
    return [f"{known[c].name} ({c})" for c in codes if c in known]


def said_elsewhere(pack: Pack, number: str) -> list[str]:
    """Lines of the other records of the package that name this record or one of its screens. A sheet gets its own card
    only, and a rule written on another one ("the others see on S06 only ...") never reached it: it was then left open and
    decided against the owner (2027-01-01, the first live book)."""
    rec = pack.find(number)
    names = {number, *getattr(rec, "screens", ())}
    named = re.compile(rf"\b(?:{'|'.join(map(re.escape, sorted(names)))})\b")
    own = card(pack, number)
    out: dict[str, None] = {}
    room = most("said_elsewhere_chars")
    for other in (*pack.features, *pack.paths, *pack.screens):
        if other.id == number:
            continue
        for line in map(str.strip, card(pack, other.id).splitlines()):
            # short lines only list a record's number and name
            if len(line) < most("said_elsewhere_from") or line in own or not named.search(line):
                continue
            said = cut(f"{other.id}: {line}", most("line_chars"))
            if len(said) <= room and said not in out:
                out[said] = None
                room -= len(said)
    return list(out)


# --------------------------------------------------------------------------------------------------------- the input
def order_in(
    ctx: BookContext,
    state: BookState,
    order: Order,
    *,
    sheets: SheetSet,
    final: bool = False,
    problems: Sequence[str] = (),
) -> OrderIn:
    """``sheets`` is what was written before: the draft of this order and, in short, its neighbours."""
    pack, rec = ctx.pack, ctx.pack.find(order.id)
    old = sheets.sheet(order.id) if final else None
    draft = sheet_text(old) if old else ""
    out = OrderIn(
        number=order.id,
        kind=order.kind,
        name=order.name,
        said=order.in_short,
        main=order.main and order.kind == "screen",
        card=card(pack, order.id),
        finds=[
            find_in(ctx, state, f, of)
            for f, of in choose_finds(
                ctx, state, order, finds_for(ctx, order), keep=set(_FIND.findall(draft))
            )
        ],
        guesses=[GuessIn(number=g.number, text=g.text) for g in order.guesses],
        not_found=[z.question for z in state.not_found if order.id in z.about],
        problems=list(problems),
    )
    if order.kind in SHEETS:
        out.neighbours = neighbours(ctx, state, order, sheets)
        out.words = fixed_words(pack, order.id, _around(ctx, order))
        if told := said_elsewhere(pack, order.id):
            out.card += "\nSaid about this in other records of our package; it holds here too:\n"
            out.card += "\n".join(f"- {x}" for x in told)
    if order.kind == "screen":
        out.layouts = [layout_in(y) for y in choose_layouts(state, order, most("layouts"))]
    if isinstance(rec, PPath):
        out.steps = [st.text for st in rec.steps]
        out.what_if = [x.text for x in rec.what_if]
    if isinstance(rec, PFeature):
        out.what_if = [x.text for x in rec.what_if]
    if isinstance(rec, PScreen):
        out.shows = [x.text for x in rec.shows]
        out.what_if = [x.text for x in rec.special]
        out.acts = [ActIn(does=x.text, follows=x.follows, to=x.to) for x in rec.does]
    if final:
        out.asked = [
            AskedIn(question=q.text, answer_by=q.answer_by)
            for q in state.builder_first
            if q.order == order.id
        ]
        out.draft = draft
        asked = "\n".join(q.question for q in out.asked)
        if more := rules_named(pack, asked, known=out.card):
            out.card += "\nRules named in the questions:\n" + "\n".join(f"- {x}" for x in more)
        if order.kind in ("feature", "path"):
            out.screen_facts = screen_facts(sheets, getattr(rec, "screens", ()), out.card)
    return OrderIn.model_validate(out.model_dump())


def write_in(
    ctx: BookContext, state: BookState, kind: Any, orders: list[OrderIn], *, final: bool = False
) -> WriteIn:
    with_look = kind == "screen" or (
        kind == "short" and final and any(o.kind == "screen" for o in orders)
    )
    return WriteIn(
        kind=kind,
        stage="final" if final else "draft",
        app=whole_app(ctx.pack),
        look=look_card(ctx.pack) if with_look else "",
        cast=[cast_line(a) for a in state.cast],
        languages=language_names(ctx.languages),
        orders=orders,
        apps=[a.id for a in state.cast],
    )
