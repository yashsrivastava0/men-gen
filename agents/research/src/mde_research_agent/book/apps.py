"""Step 3: take each app apart as a whole (help centre, store page, reviews, design stories, pictures).

Plain code collects the pages of an app, each once. Then every page is read with all orders at the same time: what one
help page says about borrowing helps the feature, the screen and the path. These finds are round 0. Pictures are fetched
and saved at once, because their addresses expire.
"""

from __future__ import annotations

import asyncio
from collections import Counter
from collections.abc import Iterable, Sequence
from urllib.parse import urlsplit

from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import book_data, meaning, shared, step_number
from mde_research_agent.book.fill import fill, in_words, planned, slots_for
from mde_research_agent.book.finds import check_finds
from mde_research_agent.book.gather import count_finds, save_dropped
from mde_research_agent.book.page_kind import app_of, kind_of, squeeze
from mde_research_agent.book.pool import Pool
from mde_research_agent.book.pool_pictures import keep_pictures
from mde_research_agent.book.question_store import remember
from mde_research_agent.book.reading import Reading, fitting, read_pages
from mde_research_agent.book.searching import Hit, SearchDesk, desk_of
from mde_research_agent.core.urls import canonical_url, host_of
from mde_research_agent.domain.book import FindKind
from mde_research_agent.domain.book_work import (
    AppMaterial,
    CastApp,
    OrderKind,
    PageNote,
    Question,
)

_WANTS: dict[OrderKind, FindKind] = {
    "feature": "steps",
    "path": "steps",
    "screen": "layout",
    "look": "look",
    "content": "content",
    "figure": "rule",
    "look_up": "rule",
}
_HELP_PATHS = ("help", "support", "hc", "faq", "docs", "guide", "learn")
BESIDES = 4  # pages of an app that are no help pages: index, reviews, maker, story


async def gather_apps(ctx: BookContext, ev: Evidence) -> None:
    """Fill ``ev.material``, ``ev.pages``, ``ev.pictures`` and the first finds (round 0) for ``ev.cast``."""
    if not ev.cast:
        return
    desk, pool = desk_of(ctx), Pool(ctx, ev)
    done = await asyncio.gather(*(_collect(ctx, ev, desk, pool, app) for app in ev.cast))
    ev.material = list(done)
    pages = [p for p in ev.pages if p.app and p.kind != "review"]
    stores = [
        (app, pool.find(app.store.url) if app.store and app.store.url else None) for app in ev.cast
    ]
    pictures = await keep_pictures(ctx, ev, pool, pages, stores=stores)
    for m in ev.material:
        m.pictures = [p.id for p in pictures if p.app == m.app.id and p.state == "saved"]
    await _first_reading(ctx, ev, pages)
    count_finds(desk, ev)
    desk.save()


# ------------------------------------------------------------------------------------------- the pages of one app
async def _collect(
    ctx: BookContext, ev: Evidence, desk: SearchDesk, pool: Pool, app: CastApp
) -> AppMaterial:
    room = ctx.limits.pages * int(step_number("apps", "pages_share")) // 100 // len(ev.cast)
    pages: list[PageNote | None] = [_store_text(desk, pool, app)]
    pages += await _help_centre(ctx, ev, desk, pool, app, max(1, room - BESIDES))
    if app.home:
        pages.append(
            await pool.read(app.home, kind="maker", app=app.id, found_by=_found_by(desk, app.home))
        )
    pages.append(await _story(ctx, ev, desk, pool, app))
    reviews = [
        await pool.read(url, title=f"Reviews of {app.name}", kind="review", app=app.id)
        for url in (app.store.review_urls if app.store else ())
    ]
    return AppMaterial(app=app, pages=_ids(pages), review_pages=_ids(reviews))


def _ids(pages: Iterable[PageNote | None]) -> list[str]:
    return list(dict.fromkeys(p.id for p in pages if p is not None and p.file))


def _store_text(desk: SearchDesk, pool: Pool, app: CastApp) -> PageNote | None:
    store = app.store
    if store is None or not store.url:
        return None
    return pool.add_text(
        store.url,
        store.name or app.name,
        store.description,
        kind="store",
        app=app.id,
        found_by=_found_by(desk, store.url),
    )


def _found_by(desk: SearchDesk, url: str) -> list[str]:
    """The searches that brought this address."""
    want = canonical_url(url)
    return [n.id for n in desk.notes() if any(canonical_url(h.url) == want for h in n.hits)]


def _hits_of(ev: Evidence, desk: SearchDesk, app: CastApp, kinds: Sequence[str]) -> list[Hit]:
    """What every search so far brought from this app's own sites, each address once."""
    out: dict[str, Hit] = {}
    for saved in desk.saved.values():
        for hit in saved.hits:
            owner = app_of(ev.cast, hit.url, hit.title)
            if owner is app and kind_of(hit.url, hit.title, own_site=True) in kinds:
                out.setdefault(canonical_url(hit.url), hit)
    return list(out.values())


async def _help_centre(
    ctx: BookContext, ev: Evidence, desk: SearchDesk, pool: Pool, app: CastApp, room: int
) -> list[PageNote | None]:
    """The first page of the help centre, and the pages it links to that stand in the same help centre: one level,
    the ones that fit our orders best first."""
    slots = {"app": app.name}
    query = fill(book_data("search_families")["app"]["help"], slots)
    await desk.ask(planned(query, "help"), round=0)
    hits = _hits_of(ev, desk, app, ("help",))
    app.help_url = app.help_url or (hits[0].url if hits else "")
    if not app.help_url:
        return []
    start = _first_page(app.help_url)
    index = await pool.read(start, kind="help", app=app.id, found_by=_found_by(desk, app.help_url))
    links = dict[str, str]()
    if index is not None and index.file:
        app.help_url = index.url
        moved = _moved_to(index, start)
        links |= {u: words for u, words in index.links if _inside(u, moved)}
    links |= {h.url: h.title for h in hits if canonical_url(h.url) != canonical_url(start)}
    most = min(room, int(step_number("apps", "help_pages")))
    chosen = _best_links(ctx, desk, links)[:most]
    pages = await asyncio.gather(
        *(
            pool.read(
                url,
                title=links[url],
                kind="help",
                app=app.id,
                found_by=_found_by(desk, url) or (index.found_by if index else ()),
            )
            for url in chosen
        )
    )
    return [index, *pages]


def _first_page(url: str) -> str:
    """The start of the help centre a page belongs to: its own site, or the part of the site named "help"."""
    parts = urlsplit(url)
    root = f"{parts.scheme}://{parts.netloc}/"
    if parts.netloc.split(".")[0] in _HELP_PATHS:
        return root
    path = [p for p in parts.path.split("/") if p]
    for n, part in enumerate(path):
        if part.casefold() in _HELP_PATHS:
            return root + "/".join(path[: n + 1])
    return url


def _moved_to(index: PageNote, start: str) -> str:
    """Where the help centre really stands: some send their old address on to the site of a help service. Then no link of
    the page leads to the old address, and the one most links lead to counts."""
    hosts = Counter(host_of(u) for u, _ in index.links)
    if not hosts or host_of(start) in hosts:
        return start
    return f"https://{hosts.most_common(1)[0][0]}/"


def _inside(url: str, start: str) -> bool:
    """In the same help centre, below its first page, and not that page itself."""
    if host_of(url) != host_of(start) or canonical_url(url) == canonical_url(start):
        return False
    return urlsplit(url).path.startswith(urlsplit(start).path.rstrip("/"))


def _best_links(ctx: BookContext, desk: SearchDesk, links: dict[str, str]) -> list[str]:
    """Links whose words fit what we need first; one that names a refused thing is not opened at all."""
    orders = [meaning(f"{o.name} {' '.join(o.search_words)}") for o in ctx.work.orders]
    ranked = []
    for n, (url, words) in enumerate(links.items()):
        if desk.guard.refused_in(words):
            continue
        said = meaning(words)
        fits = [shared(said, o) for o in orders]
        ranked.append((-max(fits, default=0), -sum(f > 0 for f in fits), n, url))
    return [r[3] for r in sorted(ranked)]


async def _story(
    ctx: BookContext, ev: Evidence, desk: SearchDesk, pool: Pool, app: CastApp
) -> PageNote | None:
    """One page in which the makers, or a designer, say why the app looks the way it does."""
    if not int(step_number("apps", "story_searches")):
        return None
    query = fill(book_data("search_families")["app"]["story"], {"app": app.name})
    answer = await desk.ask(planned(query, "story"), round=0)
    hits = answer.hits if answer else []
    for hit in hits:
        named = app_of(ev.cast, hit.url, hit.title) is app or squeeze(app.name) in squeeze(
            hit.title
        )
        if named and kind_of(hit.url, hit.title, own_site=True) == "story":
            return await pool.read(
                hit.url,
                title=hit.title,
                kind="story",
                app=app.id,
                found_by=[answer.note.id] if answer else (),
                published=hit.published,
            )
    return None


# ----------------------------------------------------------------------------------------------- the first reading
def first_questions(ctx: BookContext) -> list[Question]:
    """One question for each order: what this app does about it. They are asked of the pages of the apps only."""
    texts = book_data("search_families")["first_reading"]
    out = []
    for o in ctx.work.orders:
        text = fill(str(texts.get(o.kind, "")), in_words(slots_for(ctx.work.app, o), o))
        if text:
            out.append(
                Question(
                    id=ctx.numbers.new("q"),
                    orders=[o.id],
                    text=text,
                    wants=_WANTS.get(o.kind, "other"),
                    round=0,
                )
            )
    return out


async def _first_reading(ctx: BookContext, ev: Evidence, pages: Sequence[PageNote]) -> None:
    questions = first_questions(ctx)
    remember(ctx, questions)
    readings = [
        Reading(
            p,
            tuple(fitting(ctx, ev, p, questions, most=int(step_number("read", "orders")), score=1)),
        )
        for p in pages
        if p.file
    ]
    good, dropped = await check_finds(ctx, ev, await read_pages(ctx, ev, readings))
    ev.finds.extend(good)
    save_dropped(ctx, "03-dropped", dropped)
