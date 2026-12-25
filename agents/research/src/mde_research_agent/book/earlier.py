"""A run that builds on an earlier one: "one feature was added". The pool, the finished calls and all sheets are taken over,
code finds the orders whose stamp is new or changed, and only those go through questions, searching, writing and the gap round.
Look, summary and offers are written again. Numbers go on counting, so nothing in the old sheets changes its meaning.
When the app gets other languages every order is new; when it moves to another place, those are whose answers belong to a place.

What was taken over is written into ``later-run.json``, so this run can be stopped and gone on with like any other.
"""

from __future__ import annotations

import json
import shutil
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.finds import count_unchecked
from mde_research_agent.book.orders import make_orders, stamp_of_today
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.pool_files import LOOKED_AT, looked_at
from mde_research_agent.book.steps import StepStore
from mde_research_agent.book.trace import TRACE_FILE, Trace
from mde_research_agent.domain.book import BOOK_FILE
from mde_research_agent.domain.book_run import BookState, Order, Question, SheetSet

FILE = "later-run.json"
TAKEN = ("pool/searches", "pool/pages", "calls")  # pictures are looked at once and never kept
FILES = (TRACE_FILE, LOOKED_AT)
KEPT = ("orders", "cast", "apps")  # steps that are finished with what was taken over


@dataclass
class LaterRun:
    changed: list[str] = field(default_factory=list)  # orders to work on
    removed: list[str] = field(default_factory=list)
    used: dict[str, int] = field(default_factory=dict)  # what the earlier run used, by limit

    def path(self, folder: Path) -> Path:
        return folder / FILE


def _load(folder: Path) -> LaterRun | None:
    path = folder / FILE
    if not path.is_file():
        return None
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return LaterRun(changed=data["changed"], removed=data["removed"], used=data["used"])


def _copy(source: Path, target: Path) -> None:
    for name in TAKEN:
        if (source / name).is_dir():
            shutil.copytree(source / name, target / name, dirs_exist_ok=True)
    for name in FILES:
        if (source / name).is_file():
            shutil.copyfile(source / name, target / name)


def _has_sheet(sheets: SheetSet, o: Order) -> bool:
    if o.kind in ("feature", "path", "screen"):
        return sheets.sheet(o.id) is not None
    if o.kind == "look_up":
        return any(x.number == o.id for x in sheets.look_ups)
    return o.kind == "look" or bool(sheets.content if o.kind == "content" else sheets.hints)


def _with_stamps_of_today(ctx: BookContext, new: Sequence[Order], old: BookState) -> BookState:
    """A run from before the stamps named languages and place: its book says for which languages and which country it was
    written. Without a book nothing tells, and then they count as the same, so that nothing is paid for on a guess."""
    if all("-" in o.stamp for o in old.orders):
        return old
    languages, country = list(ctx.languages), ctx.country_name or ctx.country
    try:
        book = json.loads((ctx.earlier / BOOK_FILE).read_text(encoding="utf-8")) if ctx.earlier else {}  # fmt: skip
    except (OSError, ValueError):
        book = {}
        ctx.trace.note("earlier", "the earlier run does not say its languages and its country; they count as the same")  # fmt: skip
    same = {
        "languages": book.get("languages", languages) == languages,
        "place": book.get("country", country) == country,
    }
    now = {o.id: o.stamp for o in new}
    orders = [
        o.model_copy(update={"stamp": stamp_of_today(o.stamp, now.get(o.id, ""), **same)})
        for o in old.orders
    ]
    return old.model_copy(update={"orders": orders})


def compare(new: Sequence[Order], old: BookState) -> tuple[list[str], list[str]]:
    """The orders that are new, changed or never got a sheet; and those that are gone."""
    stamps = {o.id: o.stamp for o in old.orders}
    changed = [o.id for o in new if stamps.get(o.id) != o.stamp or not _has_sheet(old.sheets, o)]
    now = {o.id for o in new}
    return changed, [o.id for o in old.orders if o.id not in now]


def _without(state: BookState, removed: Sequence[str]) -> BookState:
    """The state without the sheets of orders that are gone; a find that served only those goes too."""
    gone = set(removed)
    if not gone:
        return state

    def stays(about: Sequence[str]) -> bool:
        return not about or bool(set(about) - gone)

    s = state.sheets
    sheets = s.model_copy(
        update={
            "features": [x for x in s.features if x.number not in gone],
            "journeys": [x for x in s.journeys if x.number not in gone],
            "screens": [x for x in s.screens if x.number not in gone],
            "look_ups": [x for x in s.look_ups if x.number not in gone],
            "contradictions": [c for c in s.contradictions if stays(c.about)],
        }
    )
    return state.model_copy(
        update={
            "sheets": sheets,
            "not_found": [z for z in state.not_found if stays(z.about)],
            "questions": [q for q in state.questions if set(q.orders) - gone],
            "builder_last": [q for q in state.builder_last if q.order not in gone],
        }
    )


def _moved(new: Sequence[Order], old: BookState) -> bool:
    """Is the app for another place now?"""
    before = {o.id: o.stamp.split("-")[2:] for o in old.orders}
    return any(
        before.get(o.id) and place and before[o.id] != place
        for o in new
        if (place := o.stamp.split("-")[2:])
    )


def _without_old_place(state: BookState, changed: Iterable[str]) -> BookState:
    """What was asked about the old place, and what was found for it, serves no order that is new now. Its numbers stay, a
    sheet that is kept may name them. A look-up says itself which place it means, so its questions stay as they are."""
    new = set(changed)
    look_ups = {o.id for o in state.orders if o.kind == "look_up"}

    def about_it(q: Question) -> bool:
        return any(s.place for s in q.searches) and not look_ups & set(q.orders)

    def left(orders: Sequence[str]) -> list[str]:
        return [o for o in orders if o not in new]

    ids = {q.id for q in state.questions if about_it(q)}
    texts = {q.text for q in state.questions if q.id in ids}
    questions = [
        q.model_copy(update={"orders": left(q.orders), "must": q.must and bool(left(q.orders))})
        if q.id in ids
        else q
        for q in state.questions
    ]
    finds = [
        f.model_copy(update={"orders": left(f.orders)}) if f.question in ids else f
        for f in state.finds
    ]
    not_found = [z for z in state.not_found if z.question not in texts or left(z.about)]
    return state.model_copy(update={"questions": questions, "finds": finds, "not_found": not_found})


def _pictures_used(folder: Path, state: BookState) -> dict[str, int]:
    """What the earlier run looked at, in all and for one app at most: it comes on top of both limits."""
    known = {y.id for y in state.layouts}
    seen = [x for x in looked_at(folder).values() if not x["id"] or x["id"] in known]
    apps = Counter(x["app"] for x in seen)
    return {"pictures": len(seen), "pictures_per_app": max(apps.values(), default=0)}


def take_over(ctx: BookContext, store: StepStore) -> LaterRun | None:
    """Prepares the folder of a run that has an earlier one, once. ``None``: there is no earlier run to build on."""
    later = _load(ctx.folder)
    if later is None:
        if ctx.earlier is None or store.done("orders"):
            return None
        old = StepStore(ctx.earlier).load_all()
        if not old.sheets.features and not old.sheets.screens and not old.sheets.journeys:
            ctx.trace.note("earlier", "the earlier run has no sheets; everything is written new")
            return None
        _copy(ctx.earlier, ctx.folder)
        ctx.trace = Trace(ctx.folder)
        _open_pool(ctx, {})
        orders, stop = make_orders(ctx)
        old = _with_stamps_of_today(ctx, orders, old)
        changed, removed = compare(orders, old)
        pool = ctx.pool
        used = {
            "searches": pool.searches_used,
            "store_searches": pool.store_searches_used,
            "pages": pool.pages_read,
            **_pictures_used(ctx.folder, old),
        }
        state = _without(old, removed).model_copy(
            update={"orders": orders, "stop": stop, "gaps": [], "gap_rounds": 0}
        )
        if _moved(orders, old):
            state = _without_old_place(state, changed)
        count_unchecked(state)
        state.drafts = state.sheets
        for name in KEPT:
            store.save(name, state)
        later = LaterRun(changed, removed, used)
        base = {"changed": changed, "removed": removed, "used": used}
        (ctx.folder / "earlier-state.json").write_text(state.model_dump_json(), encoding="utf-8")
        later.path(ctx.folder).write_text(json.dumps(base, indent=1) + "\n", encoding="utf-8")
        ctx.trace.note(
            "earlier",
            f"{len(orders) - len(changed)} orders keep their sheets; written new: {', '.join(changed) or 'none'}",
        )
    _open_pool(ctx, later.used)
    return later


def starting_state(folder: Path) -> BookState:
    """What the earlier run left, with the new orders."""
    text = (folder / "earlier-state.json").read_text(encoding="utf-8")
    return BookState.model_validate_json(text)


def _open_pool(ctx: BookContext, used: dict[str, int]) -> None:
    """The pool over the taken-over folder. What the earlier run used comes on top of the limits of this one. The files of its
    pictures are not taken over, so the pool counts only those this run loads."""
    own = {"pictures": ctx.limits.pictures}
    limits = ctx.limits.model_copy(
        update={name: getattr(ctx.limits, name) + n for name, n in used.items()}
    )
    old = ctx.pool
    ctx.pool = Pool(
        ctx.folder,
        old.ports,
        limits=limits.model_copy(update=own),
        trace=ctx.trace,
        as_of=old.as_of,
        private=old.private,
        refused=old.refused,
        own_words=ctx.pack.words,
    )
    ctx.limits = limits
