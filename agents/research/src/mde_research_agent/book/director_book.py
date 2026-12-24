"""Put the finished book together: what stayed empty, the counts, the honest notes."""

from __future__ import annotations

from collections.abc import Iterable

from mde_research_agent.book.context import BookContext, Evidence, Sheets
from mde_research_agent.book.director_state import Run
from mde_research_agent.book.gather import DOWN
from mde_research_agent.book.question_store import known_questions
from mde_research_agent.book.searching import desk_of
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.domain.book import (
    AppProfile,
    BookAbout,
    BookCounts,
    NotFound,
    ResearchBook,
    Sheet,
)
from mde_research_agent.domain.book_lines import lines_of
from mde_research_agent.domain.book_work import LOOK_ORDER, CastApp, Order

SHEET_PLACES = (
    "features",
    "paths",
    "screens",
    "content",
    "build_hints",
    "answers",
    "figure_checks",
)
SEARCH_ONLY = (
    "No model was asked. The searches are real and the pages were read and saved, but nobody has taken facts out of them "
    "yet: this book has apps, sources and searches, and no sheets."
)
STOPPED = (
    "This book is not finished: {why}. What was found until then is in it; the sheets after that point were put together "
    "by plain code from these finds. The same run can go on from here."
)
NOBODY_READ = "{name}: pages were looked for, and nobody has read them for facts yet."
NOTHING = "Nothing was found for: {name}."


# -------------------------------------------------------------------------------------------------- what stays empty
def tried_for(ctx: BookContext, order_id: str, question: str = "") -> list[str]:
    """The searches that were made for an order (or for one question), each once."""
    asked = known_questions(ctx)
    ids = {i for i, q in asked.items() if question and q.text == question}
    notes = desk_of(ctx).notes()
    own = [n.query for n in notes if ids & set(n.questions)]
    return list(dict.fromkeys(own or [n.query for n in notes if order_id in n.orders]))


def not_found(ctx: BookContext, orders: Iterable[Order], what: str) -> list[NotFound]:
    return [
        NotFound(
            id=ctx.numbers.new("Z"),
            about=[o.id],
            what=what.format(name=o.name),
            tried=tried_for(ctx, o.id),
        )
        for o in orders
    ]


def holes_of(ctx: BookContext, ev: Evidence, sheets: Sheets) -> tuple[list[NotFound], Sheets]:
    """A record for every order without a find, and for every question research could have answered and did not. The
    sheets come back with the numbers of these records."""
    helped = {i for n in ev.finds for i in n.find.about}
    records = not_found(
        ctx,
        (o for o in ctx.work.orders if o.id not in helped and o.id != LOOK_ORDER),
        NOTHING,
    )
    empty = {z.about[0]: [z.id] for z in records}
    changed: dict[str, list[Sheet]] = {}
    for place in SHEET_PLACES:
        rows = []
        for sheet in getattr(sheets, place):
            mine = list(empty.get(sheet.id, []))
            for point in sheet.open_points if not _has_nothing(sheet) else ():
                if point.who == "research":
                    records.append(
                        NotFound(
                            id=ctx.numbers.new("Z"),
                            about=[sheet.id],
                            what=point.question,
                            tried=tried_for(ctx, sheet.id, point.question),
                        )
                    )
                    mine.append(records[-1].id)
            rows.append(sheet.model_copy(update={"not_found": mine}) if mine else sheet)
        changed[place] = rows
    return records, Sheets(look=sheets.look, **changed)  # type: ignore[arg-type]


def _has_nothing(sheet: Sheet) -> bool:
    """No line rests on a find: one record for the whole sheet says enough."""
    return not any(line.mark == "found" for _, line in lines_of(sheet, sheet.id))


# ------------------------------------------------------------------------------------------------------- about it
def about(run: Run, *, rounds: int, partial: bool = False) -> BookAbout:
    ctx, app = run.ctx, run.ctx.work.app
    raw = ctx.folder.read_json("run.json") or {}
    stopped = ctx.ask.stopped
    return BookAbout(
        run_id=str(raw.get("run_id", "")),
        label=ctx.label,
        status="partial" if partial or stopped or DOWN in ctx.notes else "complete",
        made_on=ctx.today.isoformat(),
        app=app.sentence,
        size=app.size,
        place="open" if app.place_open else app.place,
        languages=app.languages,
        package_hash=str(raw.get("package_hash", "")),
        notes=list(
            dict.fromkeys([*([STOPPED.format(why=stopped)] if stopped else []), *ctx.notes])
        ),
        counts=counts(ctx, run.ev, rounds),
    )


def counts(ctx: BookContext, ev: Evidence, rounds: int) -> BookCounts:
    """From the trace and the notes, over every start of this run: what was really asked, read and paid."""
    trace = read_trace(ctx.folder)
    calls = [x for x in trace if x.kind == "call"]
    return BookCounts(
        searches=sum(not n.problem for n in desk_of(ctx).notes()),
        pages_read=sum(bool(p.file) for p in ev.pages),
        pictures_read=sum(p.state == "read" for p in ev.pictures),
        model_calls=sum(not x.saved and not x.error for x in calls),
        gap_rounds=rounds,
        finds_kept=len(ev.finds),
        finds_dropped=dropped_so_far(ctx),
        cost_micros=sum(x.cost_micros for x in trace),
    )


def dropped_so_far(ctx: BookContext) -> int:
    steps = ctx.folder.root / "steps"
    rows = (ctx.folder.read_json("steps", p.name) for p in sorted(steps.glob("*-dropped*.json")))
    return sum(len(r) for r in rows if isinstance(r, list))


# ------------------------------------------------------------------------------------------------------- the book
def put_together(run: Run, *, rounds: int) -> ResearchBook:
    ev = run.ev
    records, sheets = holes_of(run.ctx, ev, run.sheets)
    return ResearchBook(
        about=about(run, rounds=rounds),
        summary=run.summary,
        apps=ev.apps,
        must_have=ev.must_have,
        features=sheets.features,
        paths=sheets.paths,
        screens=sheets.screens,
        layouts=ev.layouts,
        look=sheets.look,
        content=sheets.content,
        build_hints=sheets.build_hints,
        answers=sheets.answers,
        figure_checks=sheets.figure_checks,
        offers=run.offers,
        not_found=records,
        finds=[n.find for n in ev.finds],
        sources=ev.sources(),
    )


def without_model(run: Run) -> ResearchBook:
    """The book of a run that only searched: the apps as their stores show them, the pages, and what was asked."""
    ctx, ev = run.ctx, run.ev
    ctx.notes.append(SEARCH_ONLY)
    return ResearchBook(
        about=about(run, partial=True, rounds=0),
        apps=[store_profile(ev, a) for a in ev.cast],
        not_found=not_found(ctx, (o for o in ctx.work.orders if o.id != LOOK_ORDER), NOBODY_READ),
        sources=ev.sources(),
    )


def store_profile(ev: Evidence, app: CastApp) -> AppProfile:
    """What a store says about an app. The words of its own text are an advert, so they are not made into lines."""
    store = app.store
    return AppProfile(
        id=app.id,
        name=app.name,
        kind=app.kind,
        why=app.why,
        category=store.category if store else "",
        store_url=store.url if store else "",
        help_url=app.help_url,
        sources=_pages_of(ev, app.id),
        rating=f"{store.rating} of 5, {store.ratings:,} ratings" if store and store.rating else "",
    )


def _pages_of(ev: Evidence, app_id: str) -> list[str]:
    return [p.id for p in ev.pages if p.app == app_id and not p.problem]
