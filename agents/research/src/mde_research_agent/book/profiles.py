"""Step 3, second half: one profile for each app of the cast. The judgement comes from one call, every count from code."""

from __future__ import annotations

from collections.abc import Sequence

from mde_research_agent.book.answers import Shown, clean
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.quoting import quote_on_page
from mde_research_agent.book.sheet_text import cut
from mde_research_agent.book.writing import find_in, most, ranking, words
from mde_research_agent.calls.book import profile as call
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain import reviews as rv
from mde_research_agent.domain.book import (
    AppFeature,
    AppProfile,
    Find,
    Line,
    ReviewPoint,
    ReviewStats,
)
from mde_research_agent.domain.book_run import BookState, CastApp
from mde_research_agent.intake.pack_cards import app_card


async def write_profiles(ctx: BookContext, state: BookState) -> list[AppProfile]:
    """One profile for each app of ``state.cast``, from its finds, its store facts and its reviews."""
    return await ctx.together(_one(ctx, state, app) for app in state.cast)


def reviews_of(ctx: BookContext, app: CastApp) -> list[rv.Review]:
    """The reviews one call reads, the newest first; those without a day come last."""
    pages = [p for p in ctx.pool.pages(app=app.id) if p.kind == "reviews"]
    every = dict.fromkeys(r for p in pages for r in rv.parse(ctx.pool.text(p.id)))
    newest = sorted(every, key=lambda r: -(r.when.toordinal() if r.when else 0))
    return newest[: most("reviews")]


def stats(app: CastApp, reviews: Sequence[rv.Review]) -> ReviewStats:
    days = sorted(r.when for r in reviews if r.when)
    return ReviewStats(
        read=len(reviews),
        low=sum(r.stars <= 2 for r in reviews),
        high=sum(r.stars >= 4 for r in reviews),
        first=days[0] if days else None,
        last=days[-1] if days else None,
        rating=app.rating,
        ratings=app.ratings,
    )


def _facts(app: CastApp, counted: ReviewStats) -> list[str]:
    out = [f"kind: {app.kind}", f"why it was chosen: {app.why}"]
    out += [f"answers best: {app.moment}"] if app.moment else []
    out += [f"runs on: {', '.join(app.platforms)}"] if app.platforms else []
    out += [f"store rating: {app.rating} from {app.ratings} ratings"] if app.rating else []
    if counted.read:
        out.append(f"reviews below: {counted.read}, {counted.low} with one or two stars")
    return out


async def _one(ctx: BookContext, state: BookState, app: CastApp) -> AppProfile:
    reviews = reviews_of(ctx, app)
    counted = stats(app, reviews)
    key = ranking(ctx, state, "app")
    finds = sorted((f for f in state.finds if f.app == app.id), key=key)[: most("profile_finds")]
    if not finds and not reviews:
        return _filled(app, counted, not_seen=list(words()["not_seen"].values()))
    inp = call.ProfileIn(
        our_app=app_card(ctx.pack),
        app=f"{app.id} {app.name}",
        facts=_facts(app, counted),
        finds=[find_in(ctx, state, f) for f in finds],
        reviews=[
            call.ReviewIn(
                number=i,
                stars=r.stars,
                when=r.when.isoformat() if r.when else "no day",
                text=cut(r.text, most("review_chars")),
            )
            for i, r in enumerate(reviews, 1)
        ],
    )
    res = await ctx.call(call.SPEC, inp, orders=[app.id], note=app.name)
    shown = Shown(
        finds={f.id: f for f in finds},
        apps={x.id: x.name for x in state.cast},
        numbers=frozenset(ctx.pack.index()),
    )
    return _profile(ctx, app, res.output, shown, reviews, counted)


def _filled(app: CastApp, counted: ReviewStats, **parts: object) -> AppProfile:
    return AppProfile(
        id=app.id,
        name=app.name,
        kind=app.kind,
        why=f"{app.why} {app.moment}".strip(),
        platforms=app.platforms,
        site=app.site,
        store=app.store,
        help=app.help,
        reviews=counted,
        **parts,  # type: ignore[arg-type]
    )


def _profile(
    ctx: BookContext,
    app: CastApp,
    out: call.ProfileOut,
    shown: Shown,
    reviews: Sequence[rv.Review],
    counted: ReviewStats,
) -> AppProfile:
    parts: dict[str, list[Line]] = {}
    for name in call.SECTIONS:
        rows = [r for r in out.rows if r.section == name]
        # what is said about one real app stands on a find; everything else would be a memory of the model
        parts[name] = [x for x in shown.lines(rows) if x.finds]
    short = shown.line(out.in_short)
    refused = ctx.pack.refused()
    features: dict[str, AppFeature] = {}
    for row in out.features:
        finds, name = shown.refs(row.finds), clean(row.name, 80)
        if finds and name and not names_refused(name, refused):
            have = features.setdefault(name.casefold(), AppFeature(name=name))
            have.finds = list(dict.fromkeys([*have.finds, *finds]))
    missing = [text for name, text in words()["not_seen"].items() if not parts[name]]
    said = [t for x in out.not_seen if (t := clean(x)) and not names_refused(t, refused)]
    return _filled(
        app,
        counted,
        in_short=short if short and short.finds else None,
        praise=_voices(out.voices, "praise", shown, reviews),
        hate=_voices(out.voices, "hate", shown, reviews),
        features=list(features.values()),
        not_seen=list(dict.fromkeys([*said, *missing])),
        **parts,
    )


def _voices(
    rows: Sequence[call.VoiceRow], side: str, shown: Shown, reviews: Sequence[rv.Review]
) -> list[ReviewPoint]:
    """The points of one side, most often said first. Code counts the reviews: those the model named that exist, and those
    that hold the quote of a named find. A find whose quote stands in a counted review is linked to the point."""
    out: list[ReviewPoint] = []
    for row in rows:
        if row.side != side or not (text := clean(row.text)):
            continue
        finds = shown.refs(row.finds)
        quoted = [shown.finds[k] for k in finds]
        named = {n for n in row.reviews if 1 <= n <= len(reviews)}
        named |= {n for n, r in enumerate(reviews, 1) if any(_in(f, [r.text]) for f in quoted)}
        said = [reviews[n - 1].text for n in sorted(named)]
        finds += [k for k, f in shown.finds.items() if _in(f, said)]
        if named or finds:
            finds = list(dict.fromkeys(finds))
            out.append(ReviewPoint(text=text, mark="found", finds=finds, reviews=len(named)))
    return sorted(out, key=lambda p: -p.reviews)


def _in(find: Find, texts: Sequence[str]) -> bool:
    return any(quote_on_page(find.quote, t) for t in texts)
