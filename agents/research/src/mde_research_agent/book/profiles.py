"""Step 3, the writing half: one profile for each app.

What people praise and hate is counted here, not by the model: it names the reviews, code counts them, takes their dates and
copies the quote. Each such statement also becomes a find, so it can be checked and can stand on the sheets it helps.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass

from mde_research_agent.book.context import BookContext, Evidence, with_gist
from mde_research_agent.book.finds import speaks_to_reader
from mde_research_agent.book.pages import page_text
from mde_research_agent.book.sheet_build import ids
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.book.sheet_input import find_row
from mde_research_agent.calls.book.profile import (
    SPEC,
    OurRow,
    ProfileIn,
    ProfileOut,
    ReviewRec,
    ReviewRow,
)
from mde_research_agent.core.numbers import figures, missing_figures
from mde_research_agent.core.quotes import verify_quote
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import AppProfile, Find, FindKind, Line, ReviewLine
from mde_research_agent.domain.book_work import AppMaterial, CastApp, FindNote, PageNote

_REVIEW = re.compile(r"^\s*(\d+)\.\s*(\d)(?:[.,]\d)?/5\s*\|\s*([^|]*)\|\s*(.+)$")
OURS = ("feature", "path", "screen")


@dataclass(frozen=True)
class Review:
    n: int  # counted through all review pages of the app
    page: PageNote
    stars: int
    date: str
    text: str


def read_reviews(ctx: BookContext, ev: Evidence, material: AppMaterial | None) -> list[Review]:
    """The reviews of an app, the newest first, as many as fit into one call. One line of a review page is one review."""
    out: list[Review] = []
    for page_id in material.review_pages if material else ():
        page = ev.page(page_id)
        for line in page_text(ctx.folder, page).splitlines() if page else ():
            if (m := _REVIEW.match(line)) and page is not None and not speaks_to_reader(m[4]):
                out.append(Review(0, page, int(m[2]), m[3].strip()[:10], m[4].strip()))
    room = writing().review_chars
    kept: list[Review] = []
    for r in sorted(out, key=lambda r: r.date, reverse=True):
        room -= len(r.text) + 30
        if room < 0:
            ctx.trace.note("reviews left out", f"{len(out) - len(kept)} older ones of {len(out)}")
            break
        kept.append(Review(len(kept) + 1, r.page, r.stars, r.date, r.text))
    return kept


async def write_profiles(
    ctx: BookContext, ev: Evidence, apps: Sequence[CastApp] | None = None
) -> tuple[list[AppProfile], list[FindNote]]:
    """The profiles for ``apps`` (all of them when nothing is said), and the new finds taken from reviews. Praise and
    hate are counted by code."""
    apps = ev.cast if apps is None else apps
    material = {m.app.id: m for m in ev.material}
    reviews = {app.id: read_reviews(ctx, ev, material.get(app.id)) for app in apps}
    inputs = {app.id: _input(ctx, ev, app, reviews[app.id]) for app in apps}
    asked = [app for app in apps if inputs[app.id].finds or inputs[app.id].reviews]
    results = await ctx.ask.all(
        ctx.ask.ask(
            SPEC,
            inputs[app.id],
            takes=f"{app.name}: {len(inputs[app.id].finds)} finds, {len(reviews[app.id])} reviews",
        )
        for app in asked
    )
    answers = {app.id: r.output for app, r in zip(asked, results, strict=True)}
    profiles: list[AppProfile] = []
    new: list[FindNote] = []
    for app in apps:
        profile, finds = _profile(
            ctx, ev, app, material.get(app.id), reviews[app.id], answers.get(app.id, ProfileOut())
        )
        profiles.append(profile)
        new += finds
    return profiles, new


def _finds_of(ev: Evidence, app: CastApp) -> list[Find]:
    return [n.find for n in ev.finds if n.find.app == app.id]


def _input(ctx: BookContext, ev: Evidence, app: CastApp, reviews: Sequence[Review]) -> ProfileIn:
    store = app.store
    said = "\n".join(p for p in (store.category, store.description[:3000]) if p) if store else ""
    rows, room = [], writing().sheet_chars
    for find in _finds_of(ev, app):
        row = find_row(ev, find)
        room -= sum(map(len, row.lines()))
        if room < 0:
            break
        rows.append(row)
    return ProfileIn(
        id=app.id,
        name=app.name,
        kind=app.kind,
        why=app.why,
        store=said,
        finds=rows,
        reviews=[ReviewRow(n=r.n, stars=r.stars, date=r.date, text=r.text) for r in reviews],
        ours=[OurRow(id=o.id, name=with_gist(o)) for o in ctx.work.of(*OURS)],
    )


def _profile(
    ctx: BookContext,
    ev: Evidence,
    app: CastApp,
    material: AppMaterial | None,
    reviews: Sequence[Review],
    out: ProfileOut,
) -> tuple[AppProfile, list[FindNote]]:
    mine = {f.id for f in _finds_of(ev, app)}
    parts: dict[str, list[Line]] = {}
    for r in out.lines:
        rests = [i for i in ids(r.rests_on) if i in mine]
        if not rests or not r.text.strip():
            ctx.trace.note("record left out", f"{app.id}: no find of this app says: {r.text}")
            continue
        parts.setdefault(r.part, []).append(Line(text=r.text.strip(), mark="found", rests_on=rests))
    new: list[FindNote] = []
    sides: dict[str, list[ReviewLine]] = {"praise": [], "hate": []}
    for rec in out.reviews:
        made = _statement(ctx, app, rec, reviews)
        if made is not None:
            line, note = made
            sides[rec.side].append(line)
            new.append(note)
    dates = sorted(r.date for r in reviews if r.date)
    store = app.store
    profile = AppProfile(
        id=app.id,
        name=app.name,
        kind=app.kind,
        why=app.why,
        category=store.category if store else "",
        store_url=store.url if store else "",
        help_url=app.help_url,
        sources=_sources(ev, app, material),
        rating=f"{store.rating} of 5, {store.ratings:,} ratings" if store and store.rating else "",
        reviews_from=dates[0] if dates else "",
        reviews_to=dates[-1] if dates else "",
        reviews_read=len(reviews),
        praised=_most(sides["praise"]),
        hated=_most(sides["hate"]),
        **parts,  # type: ignore[arg-type]
    )
    return profile, new


def _most(lines: Iterable[ReviewLine]) -> list[ReviewLine]:
    return sorted(lines, key=lambda x: -x.count)


def _sources(ev: Evidence, app: CastApp, material: AppMaterial | None) -> list[str]:
    """Every page that was read about this app."""
    known = [*material.pages, *material.review_pages] if material else []
    known += [p.id for p in ev.pages if p.app == app.id]
    readable = {p.id for p in ev.pages if not p.problem}
    return [i for i in dict.fromkeys(known) if i in readable]


def _statement(
    ctx: BookContext, app: CastApp, rec: ReviewRec, reviews: Sequence[Review]
) -> tuple[ReviewLine, FindNote] | None:
    """One statement with its count, and the same as a find with a quote from one of its reviews."""
    by_n = {r.n: r for r in reviews}
    named = [by_n[n] for n in dict.fromkeys(rec.reviews) if n in by_n]
    text = rec.text.strip()
    if not named or not text or names_refused(text, ctx.work.stop) or speaks_to_reader(text):
        ctx.trace.note(
            "record left out", f"{app.id}: a statement without a review, or refused: {text}"
        )
        return None
    best = next((r for r in named if _backs(r, text)), None)
    if best is None:
        ctx.trace.note("record left out", f"{app.id}: no review it names can be quoted for: {text}")
        return None
    kind: FindKind = "praise" if rec.side == "praise" else "problem"
    find = Find(
        id=ctx.numbers.new("K"),
        fact=text,
        quote=best.text,
        source=best.page.id,
        app=app.id,
        kind=kind,
        about=[i for i in ids(rec.helps) if ctx.work.order(i) is not None],
        read_on=best.page.read_on or ctx.today.isoformat(),
        published=best.date,
        language=best.page.language,
    )
    line = ReviewLine(
        text=text, mark="found", rests_on=[find.id], count=len(named), of=len(reviews)
    )
    return line, FindNote(find=find, page=best.page.id)


def _backs(review: Review, text: str) -> bool:
    """Can this review be quoted for the statement: long enough, and with every number the statement holds?"""
    return verify_quote(review.text, review.text).ok and not missing_figures(
        figures(text, claim_side=True), figures(review.text)
    )
