"""What goes into one writing call: the order, its neighbours, its finds and layout references, kept to a size.

A call gets only what it needs (section 7 of the order). When there is more than fits, the finds that say most for this kind of
sheet stay, taken from the apps in turn, so that one app with a large help centre does not push out the others.
"""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field

from mde_research_agent.book.context import BookContext, Evidence, short_line
from mde_research_agent.book.repeats import once
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.sheet_text import layout_text
from mde_research_agent.calls.book.wire import (
    AppRow,
    AskedRow,
    FindRow,
    Kind,
    LayoutRow,
    SheetJob,
    SheetsIn,
)
from mde_research_agent.domain.book import Find, LayoutReference
from mde_research_agent.domain.book_work import WHOLE_APP, LookFrame, Order

KIND_OF: dict[str, Kind] = {
    "feature": "feature",
    "path": "path",
    "screen": "screen",
    "content": "content",
    "build": "build",
    "look_up": "answer",
    "figure": "answer",
}
"""Which writing call an order goes to. The look has its own."""
FIRST: dict[Kind, tuple[str, ...]] = {
    "feature": ("steps", "rule", "state", "problem", "praise", "feature", "words"),
    "path": ("steps", "problem", "state", "rule", "words"),
    "screen": ("layout", "state", "steps", "words", "rule", "problem"),
    "content": ("content", "words", "rule"),
    "build": ("build", "problem"),
    "answer": ("rule", "content"),
}
"""The kinds of finds that say most for a kind of sheet, best first."""
NEAR_KINDS = ("steps", "state", "layout", "words", "problem")


@dataclass
class Second:
    """What the second writing of a sheet gets on top."""

    draft: str = ""
    used: frozenset[str] = frozenset()  # the finds the draft rests on
    asked: list[AskedRow] = field(default_factory=list)
    wrong: list[str] = field(default_factory=list)


def about_app(ctx: BookContext) -> str:
    """The app in a few lines, the same for every call."""
    app = ctx.work.app
    rows = [
        ("What it is", app.sentence),
        ("The problem it solves", app.problem),
        ("Who and where", app.niche),
        ("People", "; ".join(app.people)),
        ("Languages", ", ".join(app.languages)),
        (
            "Place",
            app.place if not app.place_open else "open: no country is known, do not assume one",
        ),
        ("Phones", app.devices),
        ("Without internet", " ".join(app.offline)),
        ("Places at the bottom", "; ".join(app.bottom)),
        ("Refused by the user, never to be mentioned", "; ".join(ctx.work.stop)),
        ("Wanted later, not in the first version", "; ".join(ctx.work.later)),
    ]
    said = [f"{name}: {text}" for name, text in rows if text]
    return "\n".join([f"(What stands here has the number {WHOLE_APP}.)", *said])


def look_text(look: LookFrame) -> str:
    rows = [
        ("Style", look.style),
        (
            "Colours",
            look.colours or ("free: the user left them to us" if look.colours_free else ""),
        ),
        ("Colour codes", ", ".join(f"{k} {v}" for k, v in look.palette.items())),
        ("Letters", look.letters),
        ("Tone of the words", look.tone),
        ("Pictures", look.pictures),
        ("Seen first", look.first_sight),
        ("Main screen", look.main_layout),
        ("The user likes the app", look.liked_app),
        ("To avoid", "; ".join(look.avoid)),
        ("Dark look", "refused" if look.dark_refused else ""),
    ]
    return "\n".join(f"{name}: {text}" for name, text in rows if text)


def app_rows(ev: Evidence) -> list[AppRow]:
    return [AppRow(id=a.id, name=a.name, kind=a.kind, why=a.why) for a in ev.cast]


def find_row(ev: Evidence, find: Find, *, near: str = "", new: bool = False) -> FindRow:
    limit = writing().quote_chars
    page = ev.page(find.source)
    published = find.published or (page.published if page else "")
    dates = [f"published {published}"] if published else []
    dates += [f"read {find.read_on}"] if find.read_on else []
    quote = (
        find.quote if len(find.quote) <= limit else find.quote[:limit].rsplit(" ", 1)[0] + " ..."
    )
    return FindRow(
        id=find.id,
        app=find.app,
        app_name=ev.app_name(find.app),
        page=page.title[:90] if page and not find.app else "",
        kind=find.kind,
        fact=find.fact,
        quote="" if quote == find.fact else quote,
        dates=", ".join(dates),
        near=near,
        new=new,
    )


def _size(row: FindRow) -> int:
    return sum(len(line) + 1 for line in row.lines())


def fit(
    rows: Sequence[FindRow], first: Sequence[str], room: int, used: Collection[str] = ()
) -> list[FindRow]:
    """The best rows that fit: those a draft rests on, new ones before old ones, own ones before a neighbour's, good kinds
    first, apps in turn. They come back in their own order."""

    def rank(row: FindRow) -> tuple[bool, bool, bool, int]:
        return (
            row.id not in used,
            bool(row.near),
            not row.new,
            first.index(row.kind) if row.kind in first else len(first),
        )

    turn: dict[tuple[object, ...], int] = {}
    ranked: list[tuple[tuple[bool, bool, bool, int, int], int]] = []
    for n, row in enumerate(rows):
        key = (*rank(row), row.app)
        turn[key] = turn.get(key, 0) + 1
        ranked.append(((*rank(row), turn[key]), n))
    kept: list[int] = []
    for _, n in sorted(ranked):
        room -= _size(rows[n])
        if room < 0:
            break
        kept.append(n)
    return [rows[n] for n in sorted(kept)]


def _near_rows(ctx: BookContext, ev: Evidence, order: Order, own: Sequence[Find]) -> list[FindRow]:
    """A few finds of the features next to a screen or a path: what they say about steps and states belongs on it too."""
    if order.kind not in ("screen", "path"):
        return []
    found: dict[str, tuple[Find, str]] = {}
    seen = {f.id for f in own}
    for near in order.neighbours:
        other = ctx.work.order(near)
        if other is None or other.kind != "feature":
            continue
        for find in ev.finds_for(near, NEAR_KINDS):
            if find.id not in seen:
                seen.add(find.id)
                found[find.id] = find, near
    fresh = [f for f in once([*own, *(f for f, _ in found.values())]) if f.id in found]
    rows = [find_row(ev, f, near=found[f.id][1]) for f in fresh]
    return fit(rows, FIRST[KIND_OF[order.kind]], 10**9)[: writing().neighbour_finds]


def short_layout_rows(ctx: BookContext, ev: Evidence, order: Order) -> list[LayoutRow]:
    """For a feature or a path: the seen and described references of its screens, one line each and one of each app before
    a second one. They say where a thing stands on the screen; in full they belong to the screen's own sheet."""
    screens = [n for n in order.neighbours if (o := ctx.work.order(n)) and o.kind == "screen"]
    found: dict[str, LayoutReference] = {}
    for number in (order.id, *screens):
        for y in ev.layouts_for(number):
            if (
                y.mark != "basic"
                and y.in_short
                and all(y.in_short != x.in_short for x in found.values())
            ):
                found.setdefault(y.id, y)
    return [
        _layout_row(ev, y, y.in_short) for y in _in_turns(found.values())[: writing().short_layouts]
    ]


def _in_turns(refs: Iterable[LayoutReference]) -> list[LayoutReference]:
    """One of each app, then the second ones, and so on; else in the order they come."""
    count: dict[str, int] = {}
    turns: list[tuple[int, int, LayoutReference]] = []
    for n, y in enumerate(refs):
        count[y.app] = count.get(y.app, 0) + 1
        turns.append((count[y.app], n, y))
    return [y for _, _, y in sorted(turns, key=lambda t: t[:2])]


def _layout_row(ev: Evidence, y: LayoutReference, text: str) -> LayoutRow:
    return LayoutRow(
        id=y.id, app=y.app, app_name=ev.app_name(y.app), screen=y.screen, mark=y.mark, text=text
    )


def layout_rows(ev: Evidence, order: Order, used: Collection[str] = ()) -> list[LayoutRow]:
    """The references of a screen in full: those a draft rests on, then seen before described before basic, one of each app
    before a second one."""
    different: list[LayoutReference] = []
    shown: set[tuple[str, str]] = set()
    for y in ev.layouts_for(order.id):
        if (
            y.in_short and (y.app, y.in_short) in shown
        ):  # the same screen again, in dark or in another language
            continue
        shown.add((y.app, y.in_short))
        different.append(y)
    turns = sorted(_in_turns(different), key=lambda y: y.id not in used)
    chosen = turns[: writing().layouts_per_screen]
    return [_layout_row(ev, y, layout_text(y)) for y in chosen]


def must_rows(ev: Evidence, order: Order) -> list[str]:
    ids = {order.id, *order.about}
    return [
        f"{row.feature}: seen in {len(row.seen_in)} of {row.of} apps ({', '.join(row.seen_in)}), {row.level}"
        for row in ev.must_have
        if ids & set(row.ours_ids)
    ]


def make_job(
    ctx: BookContext,
    ev: Evidence,
    order: Order,
    *,
    near: Mapping[str, str],
    second: Second | None = None,
) -> SheetJob:
    """Everything one sheet is written from. ``near``: what the neighbours' sheets say by now, by number.

    A second writing sees at least what the first one saw: every find and layout its draft rests on is there, and the draft
    takes no room away from them."""
    used = second.used if second else frozenset[str]()
    own = once(ev.finds_for(order.id))
    rows = [find_row(ev, f, new=bool(second) and f.round >= 2 and f.id not in used) for f in own]
    rows += _near_rows(ctx, ev, order, own)
    there = {r.id for r in rows}
    rows += [find_row(ev, n.find) for n in ev.finds if n.find.id in used - there]
    others = [ctx.work.order(i) for i in order.neighbours]
    job = SheetJob(
        id=order.id,
        kind=order.kind,
        name=order.name,
        main=order.main,
        says=order.text,
        named=order.named,
        near=[
            near.get(o.id) or short_line(o) for o in others if o is not None and o.kind != "look"
        ],
        must_have=must_rows(ev, order),
        layouts=layout_rows(ev, order, used)
        if order.kind == "screen"
        else short_layout_rows(ctx, ev, order)
        if order.kind in ("feature", "path")
        else [],
        draft=second.draft if second else "",
        asked=second.asked if second else [],
        wrong=second.wrong if second else [],
    )
    whole, draft = writing().sheet_chars, len(job.draft)
    while job.layouts and len(job.block()) - draft > whole * 2 // 3:  # the finds need room too
        job = job.model_copy(update={"layouts": job.layouts[:-1]})
    room = whole + draft - len(job.block())
    fitting = fit(rows, FIRST[KIND_OF[order.kind]], room, used)
    if len(fitting) < len(rows):
        ctx.trace.note(
            "finds left out of a call",
            f"{len(rows) - len(fitting)} of {len(rows)}",
            orders=[order.id],
        )
    return job.model_copy(update={"finds": fitting})


def group(orders: Iterable[Order], jobs: Mapping[str, SheetJob]) -> list[list[SheetJob]]:
    """Which sheets share a call: a main one stands alone, ordinary ones of one kind go together as far as they fit."""
    w = writing()
    out: list[list[SheetJob]] = []
    open_group: dict[str, tuple[list[SheetJob], int]] = {}
    for order in orders:
        job = jobs[order.id]
        size = len(job.block())
        if order.main and order.kind in ("feature", "path", "screen"):
            out.append([job])
            continue
        rows, used = open_group.get(order.kind, ([], 0))
        if rows and (len(rows) >= w.group[order.kind] or used + size > w.request_chars * 3 // 4):
            rows, used = [], 0
        if not rows:
            out.append(rows)
        rows.append(job)
        open_group[order.kind] = (rows, used + size)
    return out


def make_input(ctx: BookContext, ev: Evidence, jobs: list[SheetJob]) -> SheetsIn:
    kind = KIND_OF[jobs[0].kind]
    return SheetsIn(
        kind=kind,
        about=about_app(ctx),
        style=look_text(ctx.work.app.look) if kind == "screen" else "",
        apps=app_rows(ev),
        jobs=jobs,
    )
