"""Step 2: search wide for apps and choose direct rivals, leaders and neighbours."""

from __future__ import annotations

import asyncio
from collections.abc import Sequence
from typing import NamedTuple
from urllib.parse import urlsplit

from mde_research_agent.book.cast_candidates import (
    Candidates,
    built_on_refused,
    lines_for,
    names_in_list,
)
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import (
    book_data,
    known_languages,
    meaning,
    shared,
    step_number,
)
from mde_research_agent.book.fill import fill, kind_phrase, planned, strong_words
from mde_research_agent.book.order_words import key_words
from mde_research_agent.book.page_kind import kind_of, name_in_title, site_of, squeeze
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.searching import SavedSearch, SearchDesk, desk_of
from mde_research_agent.calls.book.cast import (
    SPEC,
    WORDS,
    CastIn,
    CastOut,
    CastWordsIn,
    about_app,
    block,
)
from mde_research_agent.core.text import stem
from mde_research_agent.domain.book_work import Candidate, CastApp, Order, StoreFacts

NO_RIVAL = (
    "No app that does the same for the same people was found. Leaders of the nearest category and apps from other "
    "categories that solve one of our moments carry this book."
)
NO_APPS = (
    "No app was found to look at: the search brought none. The book rests on other pages only."
)


class Asked(NamedTuple):
    query: str
    in_store: bool = False
    moment: str = ""  # a search for apps of another kind: which of our moments it is for


def moments_of(ctx: BookContext) -> list[Order]:
    """What our app must do well: its main features and paths."""
    orders = ctx.work.of("feature", "path")
    return [o for o in orders if o.main] or orders


async def choose_cast(ctx: BookContext) -> list[CastApp]:
    """The cast. Without a model: the candidates that were seen most often and fit the kind words best."""
    desk = desk_of(ctx)
    found = Candidates()
    liked = ctx.work.app.look.liked_app
    asked = await _searches(ctx)
    answers = await _ask(ctx, desk, asked)
    lists: list[tuple[str, str]] = []
    for x, answer in zip(asked, answers, strict=True):
        if answer is None:
            continue
        for hit in answer.hits:
            if x.in_store:
                found.add_store(hit, answer.note.id, liked=liked, moment=x.moment)
            else:
                found.add_web(hit, answer.note.id, liked=liked, moment=x.moment)
                if kind_of(hit.url, hit.title) == "list":
                    lists.append((hit.url, answer.note.id))
    lists_say = await _from_lists(ctx, desk, found, lists)
    await _store_facts(ctx, desk, found)
    cast = await _choose(ctx, desk, found, lists_say)
    await _store_of_chosen(ctx, desk, cast)
    desk.save()
    return cast


# --------------------------------------------------------------------------------------------------------- searching
async def _searches(ctx: BookContext) -> list[Asked]:
    """The wide searches: what a model proposes and code allows, then the plain patterns, up to the limits."""
    app, data = ctx.work.app, book_data("search_families")["cast"]
    moments = moments_of(ctx)
    words = await ctx.ask.ask(
        WORDS,
        CastWordsIn(
            text=about_app(
                app.sentence, app.problem, app.niche[:1500], [o.name for o in moments[:14]]
            ),
            refused=ctx.work.stop,
            place="" if app.place_open else app.place,
            languages=[
                info.name
                for code in app.languages
                if code != "en" and (info := known_languages().get(code.split("-")[0]))
            ],
        ),
        takes=f"{len(moments)} moments",
    )
    desk = desk_of(ctx)
    names = [n for n in words.output.kind_names if not desk.guard.problem(n)]
    single = [w for w in app.kind_words if " " not in w]
    app.kind_words = list(dict.fromkeys([*names[:3], *single]))
    slots = {"kind": kind_phrase(app, 4), "liked": app.look.liked_app}
    slots |= {f"word{n}": w for n, w in enumerate(single, 1)}
    ideas = words.output.neighbours
    near = [] if ideas else _without_our_thing(ctx, moments)  # the model's own words are better
    web = [
        *([fill(data["liked_web"], slots)] if app.look.liked_app else []),
        *words.output.web,
        *([] if words.output.web else [fill(p, slots) for p in data["web"]]),
    ]
    store = [
        *([fill(data["liked_store"], slots)] if app.look.liked_app else []),
        *words.output.store,
        *(fill(p, slots) for p in data["store"]),
    ]
    other_web = {n.query: n.moment for n in ideas}
    other_web |= {fill(data["moment_web"], {"moment": m}): m for m in near}
    other_store = {n.store: n.moment for n in ideas} | {
        fill(data["moment_store"], {"moment": m}): m for m in near
    }
    moment = other_web | other_store
    web = _once([*web, *other_web], int(step_number("cast", "web_searches")), last=len(other_web))
    store = _once(
        [*store, *other_store], int(step_number("cast", "store_searches")), last=len(other_store)
    )
    return [
        *(Asked(q, False, moment.get(q, "")) for q in web),
        *(Asked(q, True, moment.get(q, "")) for q in store),
    ]


def _without_our_thing(ctx: BookContext, moments: Sequence[Order]) -> list[str]:
    """Our moments without the words for our own thing: "borrow a tool" is a loan everywhere else too. This is how
    apps of other categories are found."""
    ours = {stem(w.casefold()) for name in ctx.work.app.kind_words[:6] for w in key_words(name)}
    out = []
    for o in moments:
        for phrase in o.search_words[:3]:
            words = [w for w in strong_words(phrase, 5).split() if stem(w.casefold()) not in ours]
            if key_words(" ".join(words)):  # "keep per" says nothing
                out.append(" ".join(words[:4]))
                break
    return list(dict.fromkeys(out))[: int(step_number("cast", "neighbour_moments"))]


def _once(queries: Sequence[str], most: int, *, last: int) -> list[str]:
    """Each search once. The last ones (for neighbours) keep their place when there are too many."""
    seen: dict[str, str] = {}
    for q in queries:
        key = " ".join(sorted(meaning(q))) or q.casefold()
        if q.strip():
            seen.setdefault(key, q)
    out = list(seen.values())
    if len(out) <= most:
        return out
    tail = out[-min(last, most // 2) :] if last else []
    return [*out[: most - len(tail)], *tail]


async def _ask(
    ctx: BookContext, desk: SearchDesk, asked: Sequence[Asked]
) -> list[SavedSearch | None]:
    country = ctx.work.app.countries[0] if ctx.work.app.countries else ""
    return await asyncio.gather(
        *(
            desk.ask(
                planned(x.query, "names", country=country if x.in_store else ""),
                store=x.in_store,
                round=0,
            )
            for x in asked
        )
    )


async def _from_lists(
    ctx: BookContext, desk: SearchDesk, found: Candidates, lists: Sequence[tuple[str, str]]
) -> list[str]:
    """A list of the best apps gives names; an app comes in only when the store knows it under this name."""
    pool = Pool(ctx, Evidence())
    pages = await asyncio.gather(
        *(
            pool.read(url, kind="list", found_by=[sid])
            for url, sid in list(dict(lists).items())[: int(step_number("cast", "list_pages"))]
        )
    )
    names: list[str] = []
    says = []
    for page in pages:
        if page is not None and page.file:
            here = names_in_list(pool.text(page))
            names += here
            if here:
                says.append(f"{page.title}: {', '.join(here)}")
    known = {squeeze(c.name) for c in found.all}
    new = [n for n in dict.fromkeys(names) if squeeze(n) not in known]
    new = new[: int(step_number("cast", "names_from_lists"))]
    for name, answer in zip(new, await _ask(ctx, desk, [Asked(n, True) for n in new]), strict=True):
        for hit in answer.hits if answer else ():
            if hit.store and squeeze(name) in squeeze(hit.store.name):
                found.add_store(hit, answer.note.id if answer else "")
                break
    return says


async def _store_facts(ctx: BookContext, desk: SearchDesk, found: Candidates) -> None:
    """An app that only the web knows is looked up in the store by its name; an app without a store page stays."""
    bare = [c for c in found.all if c.store is None]
    bare.sort(key=lambda c: (not c.liked, -c.times_seen, c.id))
    bare = bare[: int(step_number("cast", "look_up_in_store"))]
    for c, answer in zip(
        bare, await _ask(ctx, desk, [Asked(c.name, True) for c in bare]), strict=True
    ):
        for hit in answer.hits if answer else ():
            if hit.store and _same_app(ctx, hit.store, c.name, c.url, c.says):
                found.add_store(hit, answer.note.id if answer else "")
                break


async def _store_of_chosen(ctx: BookContext, desk: SearchDesk, cast: Sequence[CastApp]) -> None:
    """The store page of a chosen app that only the web knew: it holds the pictures, the reviews and the full text."""
    bare = [a for a in cast if a.store is None]
    answers = await _ask(ctx, desk, [Asked(a.name, True) for a in bare])
    for app, answer in zip(bare, answers, strict=True):
        for hit in answer.hits if answer else ():
            if hit.store and _same_app(ctx, hit.store, app.name, app.home, app.why):
                app.store = hit.store
                break


def _same_app(ctx: BookContext, store: StoreFacts, name: str, home: str, about: str) -> bool:
    """Is this store page the app we know from the web? Another firm may have an app of the same name: the maker's site
    decides, and where the store does not say it, what the two texts are about."""
    if squeeze(name_in_title(store.name)) != squeeze(name):
        return False
    if store.site and home:
        return site_of(store.site) == site_of(home)
    ours = " ".join([about, *ctx.work.app.kind_words, *(o.name for o in moments_of(ctx))])
    return shared(meaning(store.description), frozenset(meaning(ours))) >= int(
        step_number("cast", "same_app_words")
    )


# ---------------------------------------------------------------------------------------------------------- choosing
async def _choose(
    ctx: BookContext, desk: SearchDesk, found: Candidates, lists_say: Sequence[str]
) -> list[CastApp]:
    app, moments = ctx.work.app, moments_of(ctx)
    usable = [c for c in found.all if not built_on_refused(c, desk.guard)]
    for c in found.all:
        if c not in usable:
            ctx.trace.note("app left out", f"{c.name}: built around something the user refused")
    lines = lines_for(usable, app.kind_words, moments, found.help_urls)
    if not lines:
        if not ctx.ask.stopped:  # else nobody searched, and the book says why
            ctx.notes.append(NO_APPS)
        return []
    inp = CastIn(
        app=app.sentence,
        problem=app.problem,
        niche=app.niche[:1500],
        kind_words=app.kind_words,
        moments=[o.name for o in moments[:14]],
        refused=ctx.work.stop,
        liked=app.look.liked_app,
        candidates=lines,
        lists_say=list(lists_say),
        most=ctx.limits.apps,
        text=block(lines, list(lists_say)),
    )
    result = await ctx.ask.ask(SPEC, inp, takes=f"{len(lines)} candidates")
    return _checked(ctx, found, {line.id for line in lines}, result.output)


def _checked(ctx: BookContext, found: Candidates, shown: set[str], out: CastOut) -> list[CastApp]:
    """Only candidates that were shown, each once, at most so many as the limits allow."""
    by_id = {c.id: c for c in found.all if c.id in shown}
    cast: list[CastApp] = []
    for chosen in out.apps:
        c = by_id.pop(chosen.candidate, None)
        if c is None:
            ctx.trace.note("choice dropped", f"{chosen.candidate} is no candidate or came twice")
            continue
        if len(cast) >= ctx.limits.apps:
            break
        cast.append(
            CastApp(
                id=ctx.numbers.new("X"),
                name=c.name,
                kind=chosen.kind,
                why=" ".join(chosen.why.split()),
                moment=chosen.moment if chosen.kind == "neighbour" else "",
                home=_home(c),
                help_url=found.help_urls.get(c.id, ""),
                store=c.store,
            )
        )
    if not any(a.kind == "rival" for a in cast):
        ctx.notes.append(NO_RIVAL if cast else NO_APPS)
    ctx.trace.note("cast", "; ".join(f"{a.id} {a.name} ({a.kind})" for a in cast))
    return cast


def _home(c: Candidate) -> str:
    if c.store and c.store.site:
        return c.store.site
    if c.store and c.url == c.store.url:
        return ""
    parts = urlsplit(c.url)
    return f"{parts.scheme}://{parts.netloc}/" if parts.netloc else ""
