"""Step 2: the cast, the few apps the book learns from.

Code collects: store searches with short wordings, "app for ..." searches, the app the user likes, and the main moments of the
package searched for on their own (they bring the neighbours). A model chooses; code checks the choice, makes sure that the
liked app and enough neighbours are in it, and then finds the help centre of each app with one search. An address is only
ever taken from what a store or a search returned.
"""

from __future__ import annotations

import math
import re
from collections.abc import Sequence
from dataclasses import dataclass, field

from mde_research_agent.book.answers import clean
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.facts import our_app
from mde_research_agent.book.loose import sentences
from mde_research_agent.book.numbers import number
from mde_research_agent.book.page_kinds import (
    domain_of,
    ends_with,
    help_root,
    is_home,
    is_name,
    is_shared_host,
    kind_of,
    name_in_title,
    same_home,
    same_name,
)
from mde_research_agent.book.steering import knob, load
from mde_research_agent.book.wording import (
    content_words,
    left_out_words,
    place_names,
    runs,
    words_of,
)
from mde_research_agent.calls.book.cast import (
    SPEC,
    WORDS_SPEC,
    CandidateIn,
    CastIn,
    CastWordsIn,
    CastWordsOut,
    ChosenApp,
    MomentWords,
)
from mde_research_agent.core.privacy import bare_name
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import stem_set, tokens
from mde_research_agent.core.urls import host_of
from mde_research_agent.domain.book_run import BookState, Candidate, CastApp, Order, SearchRecord
from mde_research_agent.ports.search import SearchHit, SearchRequest


@dataclass
class _Found:
    """A candidate while it is being collected."""

    c: Candidate
    moments: list[int] = field(default_factory=list)
    web: bool = False  # a page of the web named it for the job, not only the store


# --- wordings ------------------------------------------------------------------------------------------------------------
def moments_of(ctx: BookContext, state: BookState) -> list[Order]:
    """The moments of the package that may be solved better elsewhere: main paths, then main screens."""
    paths = [o for o in state.orders if o.kind == "path" and o.main]
    screens = [o for o in state.orders if o.kind == "screen" and o.main]
    rows = sorted(paths, key=lambda o: o.rank) + screens
    return rows[: knob("cast", "moments")]


def _moment(ctx: BookContext, order: Order) -> str:
    """The moment in full: its first steps say where it starts, its end says what it is good for."""
    done = getattr(ctx.pack.find(order.id), "done_when", None)
    parts = [order.in_short, f"Done when: {done.text}" if done and done.text else ""]
    return f"{order.name}: {' '.join(p for p in parts if p)}".rstrip(": ")


def own_wordings(ctx: BookContext, most: int = 24) -> list[str]:
    """Short wordings cut out of the package: neighbouring words of the app's one sentence, then names of its things."""
    pack, language = ctx.pack, ctx.pack.language or "en"
    text = pack.app.sentence.text
    names = [" ".join(content_words(x.name, language)[:3]) for x in (*pack.features, *pack.things)]
    rows = [*runs(text, language, (3, 2)), *(n for n in names if len(n.split()) > 1)]
    return [w for w in dict.fromkeys(rows) if _may_go(ctx, w)][:most]


def _may_go(ctx: BookContext, words: str) -> bool:
    if not words.strip() or len(words) > knob("questions", "words")["chars"]:
        return False
    if ctx.pool.blocked(words) or names_refused(words, left_out_words()):
        return False
    return not place_names(ctx) & set(tokens(words))


async def _wordings(ctx: BookContext, moments: Sequence[Order]) -> CastWordsOut:
    rule = load("steering")["cast"]
    inp = CastWordsIn(
        app=our_app(ctx),
        moments=[_moment(ctx, o) for o in moments],
        made=own_wordings(ctx),
        refused=list(ctx.pack.refused()),
        languages=list(ctx.languages),
        store_most=rule["store_words"],
        web_most=rule["web_words"],
    )
    out = (await ctx.call(WORDS_SPEC, inp, note="search words")).output
    store = [w for w in dict.fromkeys((*out.store, *inp.made)) if _may_go(ctx, w)]
    web = [w for w in dict.fromkeys(out.web) if _may_go(ctx, w)]
    said = {m.moment: m.search for m in out.moments if _may_go(ctx, m.search)}
    near = [
        (i, said.get(i) or f"app {words_of(ctx, o)}")
        for i, o in enumerate(moments, 1)
        if said.get(i) or _may_go(ctx, words_of(ctx, o))
    ]
    return CastWordsOut(
        store=store[: rule["store_words"]],
        web=web[: rule["web_words"]],
        moments=[MomentWords(moment=i, search=s) for i, s in near],
    )


# --- collecting ----------------------------------------------------------------------------------------------------------
def _platforms(hit: SearchHit) -> list[str]:
    given = [p.strip() for p in str(hit.facts.get("platforms", "")).split(",") if p.strip()]
    host = host_of(hit.url)
    if not given and ends_with(host, ("apps.apple.com",)):
        return ["ios"]
    if not given and ends_with(host, ("play.google.com",)):
        return ["android"]
    return given


def _number(text: object) -> int:
    digits = "".join(c for c in str(text or "") if c.isdigit())
    return int(digits) if digits else 0


def _short_name(title: str) -> str:
    """The name without the slogan that stores let makers put behind it."""
    name = title
    for mark in load("pages")["title_marks"]:
        name = name.split(mark)[0]
    return name.strip() or title.strip()


def _from_store(hit: SearchHit) -> Candidate:
    facts, chars = hit.facts, knob("cast", "about_chars")
    name = _short_name(str(facts.get("name") or hit.title))
    return Candidate(
        key=" ".join(tokens(name)),
        name=name,
        maker=str(facts.get("maker", "")),
        about=" ".join(hit.snippet.split())[:chars],
        platforms=_platforms(hit),
        site=str(facts.get("site", "")),
        store=hit.url,
        store_id=str(facts.get("app_id", "")),
        store_country=str(facts.get("country", "")),
        rating=str(facts.get("rating", "")),
        ratings=_number(facts.get("ratings")),
        pictures=list(hit.images),
        reviews=str(facts.get("reviews", "")),
        seen=0,
    )


def _from_web(hit: SearchHit) -> Candidate | None:
    """The app a web page belongs to, when the page is its own: the name in the title fits the address."""
    host, kind = host_of(hit.url), kind_of(hit.url, hit.title)
    if ends_with(host, load("pages")["never_open"]):
        return None
    about = " ".join(hit.snippet.split())[: knob("cast", "about_chars")]
    if kind == "store":
        name = _short_name(hit.title).removesuffix(" App")  # how one store ends its page titles
        found = _STORE_ID.search(hit.url)
        return Candidate(key=" ".join(tokens(name)), name=name, about=about, seen=0,
                         platforms=_platforms(hit), store=hit.url,
                         store_id=found[1] if found else "") if name else None  # fmt: skip
    if kind not in ("other", "maker", "help") or is_shared_host(host):
        return None
    name = name_in_title(hit.title, host)
    if not name:
        return None
    site = "" if kind == "help" else f"https://{host}/"  # a help host says nothing about the site
    return Candidate(key=" ".join(tokens(name)), name=name, about=about, seen=0, site=site)


_STORE_ID = re.compile(r"(?:/id|[?&]id=)([\w.]{5,})")  # in the address of an app in a store


def _core(c: Candidate) -> list[str]:
    """The name without the maker and without the words that only tell versions apart."""
    maker, plain = set(tokens(c.maker)), set(load("words")["versions"])
    rest = [w for w in tokens(c.name) if w not in plain and w not in maker]
    return rest or tokens(c.name)


def _twin(rows: Sequence[_Found], new: Candidate) -> _Found | None:
    """The same app under another address: the same store number, the same name, or the site that its store page names. Two
    store pages are never one app because of their site: a maker has several apps on it."""
    for row in rows:
        c = row.c
        if new.store_id and new.store_id == c.store_id:
            return row
        two = bool(new.store_id and c.store_id and new.maker and c.maker)
        if two and new.maker != c.maker:
            continue  # two makers can use one name
        if same_name(new.name, c.name, also=tokens(f"{new.maker} {c.maker}")):
            return row
        if new.maker and new.maker == c.maker and _core(new) == _core(c):
            return row  # the old and the new version of one app
        if not (new.store and c.store) and same_home(new.site, c.site):
            return row
    return None


class _Collector:
    def __init__(self, ctx: BookContext) -> None:
        self.ctx = ctx
        self.rows: list[_Found] = []
        self.app_words = stem_set(ctx.pack.app.sentence.text)

    def add(self, new: Candidate | None, rec: SearchRecord, moment: int = 0) -> None:
        if new is None or not new.name or names_refused(new.name, self.ctx.pack.refused()):
            return
        if find_own(self.ctx, new.name):
            return
        row = _twin(self.rows, new)
        if row is None:
            row = _Found(new)
            self.rows.append(row)
        else:
            row.c = _merged(row.c, new)
        if rec.id not in row.c.searches:
            row.c = row.c.model_copy(
                update={"seen": row.c.seen + 1, "searches": [*row.c.searches, rec.id]}
            )
        if moment and moment not in row.moments:
            row.moments.append(moment)
        row.web = row.web or (rec.family == "names" and not moment)

    def score(self, row: _Found) -> float:
        c = row.c
        words = stem_set(f"{c.name} {c.about}")
        fit = len(words & self.app_words) / max(1, min(len(self.app_words), 12))
        home = 1.0 if c.site else 0.0
        return 2 * c.seen + math.log10(c.ratings + 1) + 5 * fit + home + (100 if c.liked else 0)

    def ranked(self, most: int) -> list[_Found]:
        """The best ones of each source: the web knows small services that do exactly this job, the store knows what many
        people use, the moments bring apps of other fields. One list for all would show only what has many ratings."""
        rows = sorted(self.rows, key=lambda r: (-self.score(r), r.c.key))
        near = [r for r in rows if r.moments and len(r.c.searches) == len(r.moments)]
        web = [r for r in rows if r.web and r not in near]
        store = [r for r in rows if r not in near and r not in web]
        share = knob("cast", "places")
        chosen = [
            r
            for group, part in ((web, share["web"]), (near, share["moments"]), (store, 1.0))
            for r in group[: int(most * part)]
        ][:most]
        chosen += [r for r in rows if r not in chosen][: most - len(chosen)]
        liked = [r for r in rows if r.c.liked and r not in chosen]
        chosen = [*liked, *chosen][:most]
        return sorted(chosen, key=lambda r: (-self.score(r), r.c.key))


def find_own(ctx: BookContext, name: str) -> bool:
    """The user's own app is no candidate."""
    own = tokens(bare_name(ctx.pack.app.name.text))
    return bool(own) and own == tokens(name)


def _merged(a: Candidate, b: Candidate) -> Candidate:
    """What the first one lacks is taken from the second."""
    better = b if b.ratings > a.ratings or (b.store and not a.store) else a
    fields = (
        "maker", "about", "site", "store", "store_id", "store_country", "rating", "reviews",
    )  # fmt: skip
    data = {f: getattr(better, f) or getattr(a, f) or getattr(b, f) for f in fields}
    return a.model_copy(
        update={
            **data,
            "name": better.name if better.store else a.name,
            "key": better.key if better.store else a.key,
            "ratings": max(a.ratings, b.ratings),
            "platforms": list(dict.fromkeys((*a.platforms, *b.platforms))),
            "pictures": better.pictures or a.pictures or b.pictures,
            "liked": a.liked or b.liked,
        }
    )


async def _collect(ctx: BookContext, words: CastWordsOut, liked: str) -> _Collector:
    """All searches side by side, then the candidates in the order of the searches."""
    rule = load("steering")["cast"]
    got = _Collector(ctx)
    country = ctx.country or None
    jobs: list[tuple[str, str, str | None, int]] = [("store", w, country, 0) for w in words.store]
    if country:  # the strongest apps are often not of this country
        jobs += [("store", w, None, 0) for w in words.store[: len(words.store) // 2]]
    jobs += [("store", m.search, country, m.moment) for m in words.moments]
    jobs += [("names", w, None, 0) for w in words.web]
    jobs += [("names", m.search, None, m.moment) for m in words.moments]
    if liked:
        jobs += [("store", liked, country, 0), ("names", f"{liked} app", None, 0)]

    def request(family: str, query: str, where: str | None) -> SearchRequest:
        size = rule["store_results"] if family == "store" else ctx.limits.hits_per_search
        return SearchRequest(query=query, country=where, max_results=size)

    results = await ctx.together(
        ctx.pool.search(request(f, q, where), family=f) for f, q, where, _ in jobs
    )
    want = tokens(liked)
    for (family, query, _, moment), (rec, hits) in zip(jobs, results, strict=True):
        for hit in hits:
            new = _from_store(hit) if family == "store" else _from_web(hit)
            if new and want and tokens(new.name)[: len(want)] == want:
                new = new.model_copy(update={"liked": True})
            elif query == liked and liked:
                continue  # the search for the liked app only looks for that one
            got.add(new, rec, moment)
    return got


# --- choosing ------------------------------------------------------------------------------------------------------------
async def _choose(
    ctx: BookContext, rows: Sequence[_Found], moments: Sequence[Order]
) -> tuple[list[tuple[_Found, ChosenApp]], str]:
    """The apps of the cast, then the reserves (``reserve`` is set)."""
    size = "small" if ctx.pack.size == "small" else "medium"
    neighbours = knob("cast", "neighbours")[size]
    inp = CastIn(
        app=our_app(ctx),
        moments=[_moment(ctx, o) for o in moments],
        candidates=[
            CandidateIn(
                n=i,
                name=r.c.name,
                maker=r.c.maker,
                about=r.c.about,
                platforms=r.c.platforms,
                rating=r.c.rating,
                ratings=r.c.ratings,
                seen=r.c.seen,
                moments=r.moments,
                liked=r.c.liked,
                site=bool(r.c.site),
            )
            for i, r in enumerate(rows, 1)
        ],
        want=ctx.limits.apps,
        neighbours=neighbours,
        reserves=knob("cast", "reserves"),
    )
    out = (await ctx.call(SPEC, inp, note=f"{len(rows)} candidates")).output
    by_n = dict(enumerate(rows, 1))
    once = {a.candidate: a for a in reversed(out.apps) if a.candidate in by_n}
    every = [(a.candidate, a) for a in out.apps if once.get(a.candidate) is a]
    picked = [x for x in every if not x[1].reserve]
    picked = _with_the_liked(picked, by_n)[: ctx.limits.apps]
    picked = _with_neighbours(picked, by_n, neighbours, ctx.limits.apps)
    have = {n for n, _ in picked}
    spare = [
        (n, a.model_copy(update={"reserve": True})) for n, a in every if n not in have
    ]  # what was one too many is a reserve as well
    return [(by_n[n], a) for n, a in (*picked, *spare[: inp.reserves])], out.no_rival


def _with_the_liked(
    picked: list[tuple[int, ChosenApp]], by_n: dict[int, _Found]
) -> list[tuple[int, ChosenApp]]:
    have = {n for n, _ in picked}
    why = "The user named this app as one they like."
    more = [
        (n, ChosenApp(candidate=n, kind="leader", why=why))
        for n, r in by_n.items()
        if r.c.liked and n not in have
    ]
    liked = {n for n, r in by_n.items() if r.c.liked}
    rest = [p for p in picked if p[0] not in liked]
    return [*more, *(p for p in picked if p[0] in liked), *rest]


def _with_neighbours(
    picked: list[tuple[int, ChosenApp]], by_n: dict[int, _Found], least: int, most: int
) -> list[tuple[int, ChosenApp]]:
    """Enough apps from other fields: the best ones that turned up for one of our moments."""
    lack = least - sum(1 for _, a in picked if a.kind == "neighbour")
    have = {n for n, _ in picked}
    spare = [(n, r) for n, r in by_n.items() if r.moments and n not in have and not r.c.liked]
    for n, r in spare[: max(0, lack)]:
        if len(picked) >= most:
            at = max((i for i, p in enumerate(picked) if p[1].kind == "leader"), default=-1)
            if at < 0 or by_n[picked[at][0]].c.liked:
                break
            picked.pop(at)
        why = "It turned up when one of our moments was searched for on its own."
        picked.append((n, ChosenApp(candidate=n, kind="neighbour", why=why, moment=r.moments[0])))
    return picked


# --- where each app explains itself -------------------------------------------------------------------------------------
def _own_help(app: CastApp, hits: Sequence[SearchHit]) -> tuple[str, str]:
    """The help centre and the site of an app among the hits of "<name> help"."""
    name = "".join(tokens(app.name))
    domain = domain_of(host_of(app.site)) if app.site else ""
    help_, site = "", ""
    for hit in hits:
        host = host_of(hit.url)
        shared = is_shared_host(host)
        mine = (
            any(is_name(app.name, part) for part in re.split(r"[./]", hit.url.split("//", 1)[-1]))
            if shared
            else domain_of(host) == domain or is_home(app.name, domain_of(host), app.site)
        )
        if not mine or not name:
            continue
        kind = kind_of(hit.url, hit.title, app.name)
        if kind == "help" and not help_:
            help_ = help_root(hit.url)
        elif kind == "maker" and not site:
            site = hit.url.split("?")[0].split("#")[0] if shared else f"https://{host}/"
    return help_, site


async def _find_help(ctx: BookContext, cast: list[CastApp]) -> tuple[list[CastApp], dict[str, int]]:
    """The apps with their help centre and site, and how much can be read about each: 2 a help centre, 1 enough pages of
    its own, 0 hardly anything."""
    results = await ctx.together(
        ctx.pool.search(
            SearchRequest(query=f"{a.name} help", max_results=ctx.limits.hits_per_search),
            family="help",
        )
        for a in cast
    )
    out: list[CastApp] = []
    known: dict[str, int] = {}
    for app, (_, hits) in zip(cast, results, strict=True):
        help_, site = _own_help(app, hits)
        new = app.model_copy(update={"help": help_, "site": app.site or site})
        own = sum(1 for h in hits if same_home(new.site, h.url))
        known[app.id] = 2 if help_ else 1 if own >= knob("cast", "own_pages") else 0
        out.append(new)
    return out, known


def _with_reserves(
    cast: Sequence[CastApp], spare: Sequence[CastApp], known: dict[str, int], liked: set[str]
) -> list[CastApp]:
    """An app about which hardly anything can be read teaches nothing: a reserve takes its place, unless the user named it.
    A reserve must be readable itself, and one of the same kind goes first."""
    out = list(cast)
    left = [a for a in spare if known[a.id]]
    for i, app in enumerate(out):
        if known[app.id] or app.name in liked or not left:
            continue
        same = next((a for a in left if a.kind == app.kind), left[0])
        left.remove(same)
        out[i] = same
    return out


def _reason(text: str, refused: Sequence[str]) -> str:
    """Why an app was chosen, without a sentence that praises what the user refused or that speaks to a machine."""
    return clean(" ".join(s for s in sentences(clean(text)) if not names_refused(s, refused)))


async def choose_cast(ctx: BookContext, state: BookState) -> None:
    """Fills ``candidates``, ``cast`` and ``no_rival``."""
    moments = moments_of(ctx, state)
    lk = ctx.pack.look.liked_app
    liked = lk.label.strip() if lk and lk.label and lk.mark != "open" else ""
    liked = "" if liked and ctx.pool.blocked(liked) else liked
    words = await _wordings(ctx, moments)
    got = await _collect(ctx, words, liked)
    rows = got.ranked(knob("cast", "candidates"))
    state.candidates = [r.c for r in rows]
    if not rows:
        state.cast, state.no_rival = [], load("steering")["texts"]["no_app"]
        return
    chosen, no_rival = await _choose(ctx, rows, moments)
    no_rival = _reason(no_rival, ctx.pack.refused())
    order = {"rival": 0, "leader": 1, "neighbour": 2}
    cast: list[CastApp] = []
    for i, (row, a) in enumerate(chosen, 1):
        moment = moments[a.moment - 1] if 1 <= a.moment <= len(moments) else None
        if a.kind == "neighbour" and moment is None and row.moments:
            moment = moments[row.moments[0] - 1]
        c = row.c
        cast.append(
            CastApp(
                id=number("X", i),
                name=c.name,
                kind=a.kind,
                why=_reason(a.why, ctx.pack.refused()),
                moment=moment.name if moment and a.kind == "neighbour" else "",
                helps=[moment.id] if moment and a.kind == "neighbour" else [],
                platforms=c.platforms or ([] if c.store else ["web"]),
                site=c.site,
                store=c.store,
                store_id=c.store_id,
                store_country=c.store_country,
                rating=c.rating,
                ratings=c.ratings,
                reviews=c.reviews,
                pictures=c.pictures,
            )
        )
    cast, known = await _find_help(ctx, cast)
    reserve = {number("X", i) for i, (_, a) in enumerate(chosen, 1) if a.reserve}
    first, spare = [a for a in cast if a.id not in reserve], [a for a in cast if a.id in reserve]
    named = {r.c.name for r, _ in chosen if r.c.liked}
    cast = sorted(_with_reserves(first, spare, known, named), key=lambda a: order[a.kind])
    state.cast = [a.model_copy(update={"id": number("X", i)}) for i, a in enumerate(cast, 1)]
    rival = any(a.kind == "rival" for a in cast)
    state.no_rival = "" if rival else no_rival or load("steering")["texts"]["no_rival"]
    for app in state.cast:
        await ctx.events.emit("entity.discovered", detail={"name": app.name, "kind": app.kind})
