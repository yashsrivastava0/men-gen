"""Step 3: every app of the cast is taken apart as a whole.

Its help centre first: the index, the shelves it is sorted into, then the articles, only inside the same help centre and those
first whose words fit our orders. An app without a help centre explains itself on its own site, so pages of the site take that
place. Then its store page, its reviews and at most two stories about its design.
The pages are read for all our orders at once and the finds are checked; from them come the profile of the app and the layout
references. Later steps look into these pages before they search.
"""

from __future__ import annotations

from collections.abc import Sequence
from urllib.parse import urlsplit

from mde_research_agent.book import layouts, sheets
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.finds import Raw, check, take
from mde_research_agent.book.guard import guarded
from mde_research_agent.book.page_kinds import domain_of, is_locale, kind_of, rank_hits
from mde_research_agent.book.reading import ToRead, page_language, read
from mde_research_agent.book.steering import load
from mde_research_agent.book.wording import words_of
from mde_research_agent.core.text import stem_set, tokens
from mde_research_agent.core.urls import canonical_url, host_of
from mde_research_agent.domain.book import AppProfile, LayoutRef
from mde_research_agent.domain.book_run import BookState, CastApp, Order, PageRecord
from mde_research_agent.ports.search import SearchRequest

NO_READING = ("reviews",)  # the profile call reads them as a whole
THIN_PAGE = 25  # words; an index page has links and hardly any text


def pages_per_app(ctx: BookContext, state: BookState) -> int:
    """How many pages one app may take, so that enough is left for the questions."""
    share = load("steering")["apps"]["share_of_pages"]
    return max(3, int(ctx.limits.pages * share / max(1, len(state.cast))))


# --- choosing pages --------------------------------------------------------------------------------------------------------
def _same_centre(url: str, help_url: str) -> bool:
    a, b = urlsplit(url), urlsplit(help_url)
    root = b.path.rstrip("/")
    return host_of(url) == host_of(help_url) and (a.path == root or a.path.startswith(f"{root}/"))


def rank_links(
    links: Sequence[tuple[str, str]], help_url: str, words: Sequence[tuple[frozenset[str], int]]
) -> list[str]:
    """The addresses inside the help centre, those first whose words (and address) fit our orders best."""
    best: dict[str, tuple[float, int, str]] = {}
    for i, (url, text) in enumerate(links):
        clean = url.split("#", 1)[0]
        key = canonical_url(clean)
        if not _same_centre(clean, help_url) or key == canonical_url(help_url) or key in best:
            continue
        if not _path_words(clean):
            continue  # the front page again, in one language or another
        have = stem_set(f"{text} {' '.join(tokens(urlsplit(clean).path))}")
        score = sum(weight * len(have & w) for w, weight in words)
        best[key] = (-score, i, clean)
    return [url for _, _, url in sorted(best.values())]


def _path_words(url: str) -> list[str]:
    return [x for x in urlsplit(url).path.split("/") if x and not is_locale(x)]


def _is_shelf(url: str) -> bool:
    """A page of a help centre that only lists articles."""
    path = f"{urlsplit(url).path.casefold()}/"
    return any(x in path for x in load("pages")["help_shelves"])


def _one_language(links: Sequence[tuple[str, str]]) -> list[tuple[str, str]]:
    """A site that has a part in the language the book is written in is read there: its other languages say the same again,
    under addresses that do not tell which page is the twin of which."""
    ours = load("steering")["apps"]["site_language"]
    mine = [
        (u, t)
        for u, t in links
        if ours in [x.casefold() for x in urlsplit(u).path.split("/") if is_locale(x)]
    ]
    front = [x for x in mine if not _path_words(x[0])]
    return mine if len(mine) > len(front) else [*front, *(x for x in links if x not in front)]


def rank_site(
    links: Sequence[tuple[str, str]], site: str, words: Sequence[tuple[frozenset[str], int]]
) -> list[str]:
    """The pages of the maker's own site that say most about our orders; sign-up, law and price pages are left out."""
    home, skip = domain_of(host_of(site)), set(load("pages")["site_skip"])
    links = _one_language(links)
    best: dict[str, tuple[float, int, str]] = {}
    for i, (url, text) in enumerate(links):
        clean = url.split("#", 1)[0]
        path = _path_words(clean)
        key = "/".join(path).casefold() or host_of(clean)
        if domain_of(host_of(clean)) != home or canonical_url(clean) == canonical_url(site):
            continue
        if key in best or skip & set(tokens(f"{host_of(clean)} {' '.join(path)}")):
            continue
        have = stem_set(f"{text} {' '.join(path)}")
        best[key] = (-sum(weight * len(have & w) for w, weight in words), i, clean)
    return [url for _, _, url in sorted(best.values())]


def _order_words(orders: Sequence[Order]) -> list[tuple[frozenset[str], int]]:
    return [
        (stem_set(f"{o.name} {o.in_short}"), 3 if o.main and o.must else 2 if o.must else 1)
        for o in orders
        if o.kind in ("feature", "path", "screen")
    ]


async def _help_pages(
    ctx: BookContext, app: CastApp, orders: Sequence[Order], room: int
) -> list[PageRecord]:
    """The index of the help centre and the articles that fit us best."""
    if not app.help or room <= 0:
        return []
    ids = [o.id for o in orders if o.main][:6]
    index = await ctx.pool.page(app.help, kind="help", app=app.id, orders=ids)
    links = list(index.links) if index else []
    first = f"{app.name} help"  # the search that found the help centre
    found = [r for r in ctx.pool.search_records() if r.query == first and not r.question]
    links += [(u, "") for r in found for u in r.urls if _same_centre(u, app.help)]
    words = _order_words(orders)
    rule = load("steering")["apps"]
    most = min(ctx.limits.help_links_per_app, room - 1)

    async def opened(urls: Sequence[str]) -> list[PageRecord]:
        got = await ctx.together(
            ctx.pool.page(u, kind="help", app=app.id, orders=ids, parent=index.id if index else "")
            for u in urls
        )
        return [p for p in got if p is not None]

    ranked = rank_links(links, app.help, words)
    shelves = await opened(
        [u for u in ranked if _is_shelf(u)][: min(rule["help_shelves"], most // 2)]
    )
    if shelves:
        links += [link for shelf in shelves for link in shelf.links]
        ranked = rank_links(links, app.help, words)
    ranked = [u for u in ranked if not _is_shelf(u)]
    most -= len(shelves)
    if len(ranked) < min(rule["few_links"], most):
        more = await _inside(ctx, app, orders, rule["help_searches"], app.help)
        ranked = rank_links([*((u, "") for u in ranked), *more], app.help, words)
    pages = await opened(ranked[:most])
    return [p for p in (index, *shelves, *pages) if p is not None]


async def _site_pages(
    ctx: BookContext, app: CastApp, orders: Sequence[Order], room: int
) -> list[PageRecord]:
    """For an app without a help centre: the pages of its own site that say how it works. Those the front page links to, and
    those a search inside the site brings."""
    rule = load("steering")["apps"]
    most = min(rule["site_pages"], room)
    if app.help or not app.site or most <= 0:
        return []
    front = await ctx.pool.page(app.site, kind="maker", app=app.id)
    found = await _inside(ctx, app, orders, rule["help_searches"], app.site)
    links = [*(front.links if front else []), *found]
    pages = await ctx.together(
        ctx.pool.page(
            u,
            kind="help" if kind_of(u) == "help" else "maker",
            app=app.id,
            parent=front.id if front else "",
        )
        for u in rank_site(links, app.site, _order_words(orders))[:most]
    )
    return [p for p in pages if p is not None]


async def _inside(
    ctx: BookContext, app: CastApp, orders: Sequence[Order], most: int, where: str
) -> list[tuple[str, str]]:
    """A help centre or a site that shows hardly any links gets searched inside, with the words of our first orders."""
    port = ctx.pool.ports.search
    restrict = bool(port and port.capabilities.domain_restrict)
    first = sorted((o for o in orders if o.must or o.main), key=lambda o: o.rank)[:most]
    results = await ctx.together(
        ctx.pool.search(
            SearchRequest(
                query=f"{app.name} help {words_of(ctx, o, 3)}",
                domain_mode="restrict" if restrict else "none",
                domains=(host_of(where),) if restrict else (),
                max_results=ctx.limits.hits_per_search,
            ),
            family="help",
            orders=[o.id],
        )
        for o in first
    )
    return [(h.url, h.title) for _, hits in results for h in hits]


async def _design_stories(ctx: BookContext, app: CastApp, most: int) -> list[PageRecord]:
    """Pages that tell how this app was designed or changed."""
    if most <= 0:
        return []
    query = f"{app.name} app redesign case study"
    rec, hits = await ctx.pool.search(
        SearchRequest(query=query, max_results=ctx.limits.hits_per_search), family="design"
    )
    name = f" {' '.join(tokens(app.name))} "  # the whole name: one word of it is often an ordinary word
    own = domain_of(host_of(app.site)) if app.site else ""
    about = [
        h
        for h in hits
        if name in f" {' '.join(tokens(f'{h.title} {h.snippet}'))} "
        # on the maker's own site a "case study" tells about a customer, not about the design
        and not (domain_of(host_of(h.url)) == own and "case-stud" in h.url.casefold())
    ]
    ranked = rank_hits(about, stem_set(query), family="design", refused=ctx.pack.refused())
    good = [r for r in ranked if r.kind == "design"][:most]
    pages = await ctx.together(
        ctx.pool.page(r.hit.url, search=rec, kind=r.kind, app=app.id) for r in good
    )
    return [p for p in pages if p is not None]


async def pages_of(ctx: BookContext, app: CastApp, orders: Sequence[Order], room: int) -> None:
    """Brings the pages of one app into the pool, each with its app and its kind."""
    stories = min(load("steering")["apps"]["design_stories"], max(0, room - 5))
    fixed: list[tuple[str, str]] = [
        (u, k)
        for u, k in ((app.store, "store"), (app.reviews, "reviews"), (app.site, "maker"))
        if u
    ]
    if app.help:  # with little room the help centre is worth more than what the maker praises
        fixed = fixed[: max(1, room // 3)]
    await ctx.together(
        ctx.pool.page(u, kind=k, app=app.id)  # type: ignore[arg-type]
        for u, k in fixed
    )
    design = await _design_stories(ctx, app, stories)
    left = room - len(fixed) - len(design)
    await _help_pages(ctx, app, orders, left)
    await _site_pages(ctx, app, orders, left)


# --- the step -----------------------------------------------------------------------------------------------------------------
def _own_pages(ctx: BookContext, app: CastApp) -> list[PageRecord]:
    """The pages this step read for an app, in an order that does not depend on which one was faster."""
    asked = {r.id for r in ctx.pool.search_records() if r.question}
    pages = [p for p in ctx.pool.pages(app=app.id) if p.search not in asked]
    rank = {"help": 0, "maker": 1, "store": 2, "design": 3}
    return sorted(pages, key=lambda p: (rank.get(p.kind, 4), p.url))


def _worth_reading(ctx: BookContext, app: CastApp) -> list[PageRecord]:
    """The pages of an app that go to a reading call. A shelf of a help centre is only followed, and a front page in another
    language says what the front page in ours says."""
    ours = load("steering")["apps"]["site_language"]
    pages = [
        page_language(ctx, p)
        for p in _own_pages(ctx, app)
        if p.kind not in NO_READING
        and p.words >= THIN_PAGE
        and not (p.kind == "help" and _is_shelf(p.url))
    ]
    fronts = [p for p in pages if p.kind == "maker" and not _path_words(p.url)]
    if any(p.language == ours for p in fronts):
        return [p for p in pages if p not in fronts or p.language == ours]
    return pages


async def _pictures(ctx: BookContext, state: BookState) -> None:
    """A run without a model still loads the pictures a later run will look at."""
    jobs = []
    for app in state.cast:
        shown = [
            (pic.url, p.id) for p in _own_pages(ctx, app) if p.kind == "help" for pic in p.pictures
        ]
        shown += [(u, "") for u in app.pictures]
        jobs += [ctx.pool.picture(u, page=q) for u, q in shown[: ctx.limits.pictures_per_app]]
    await ctx.together(jobs)


async def take_apart(ctx: BookContext, state: BookState) -> None:
    """Fills ``finds``, ``dropped``, ``profiles`` and ``layouts`` from the pages of the cast."""
    orders = [o for o in state.orders if o.kind != "look_up"]
    room = pages_per_app(ctx, state)
    await ctx.together(
        guarded(ctx, state, f"the pages of {a.name}", pages_of(ctx, a, orders, room))
        for a in state.cast
    )
    if ctx.search_only:
        await _pictures(ctx, state)
        return
    ids = [o.id for o in orders]
    jobs = []
    for app in state.cast:
        pages = [ToRead(p) for p in _worth_reading(ctx, app)]
        jobs.append(
            guarded(ctx, state, f"reading {app.name}", read(ctx, state, pages, app=app, order_ids=ids))
        )  # fmt: skip
    raws: list[Raw] = [r for rows in await ctx.together(jobs) for r in rows or []]
    take(state, await check(ctx, state, raws))
    await _describe(ctx, state)


async def _describe(ctx: BookContext, state: BookState) -> None:
    """Profiles and layout references do not need each other, so they are written side by side."""

    made: list[AppProfile] = []
    seen: list[LayoutRef] = list(state.layouts)

    async def profiles() -> None:
        got = await guarded(ctx, state, "the app profiles", sheets.write_profiles(ctx, state))
        made.extend(got or [])

    async def references() -> None:
        got = await guarded(
            ctx, state, "the layout references", layouts.read_layouts(ctx, state, first=True)
        )
        if got is not None:
            seen[:] = got

    await ctx.together((profiles(), references()))
    state.profiles, state.layouts = made, seen
