"""Layout references from pictures and from text (``Y01`` ...), the part of the book that must not be thin.

Code chooses, the model describes, code cleans. For every app of the cast the pictures on its help pages come first, then
its other pages, then the store. Pictures that show our main screens and that no two apps cover yet are preferred. Each is
looked at once: ``layouts-seen.json`` in the run folder remembers what was looked at, so a later round of the same run takes
only new pictures. Main screens that still lack a second app get the text form, from passages of help and design pages;
those references say "described", never "seen". Pictures stay in the pool; the director deletes them after their last use.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_llm_gateway.pictures import Picture
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.limits import DATA
from mde_research_agent.book.numbers import last_number, number
from mde_research_agent.calls.book.see_screen import (
    SEE_PICTURE,
    SEE_TEXT,
    PassageIn,
    ScreenIn,
    ScreenOut,
    Source,
)
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.safety import forbidden_in
from mde_research_agent.core.text import jaccard, stem_set, tokens
from mde_research_agent.core.urls import canonical_url
from mde_research_agent.domain.book import ColourUse, LayoutMark, LayoutRef, Part, Zone
from mde_research_agent.domain.book_run import BookState, CastApp, PageRecord, PictureRecord
from mde_research_agent.intake.pack import PScreen

SEEN_FILE = "layouts-seen.json"


@lru_cache(maxsize=1)
def _rules() -> dict[str, Any]:
    return yaml.safe_load((DATA / "layouts.yaml").read_text(encoding="utf-8"))  # type: ignore[no-any-return]


@dataclass(frozen=True)
class Candidate:
    app: CastApp
    url: str
    page: str  # a Q id or ""
    source: Source
    words: str  # alt and nearby text
    screens: frozenset[str]  # main screens whose words it shares
    score: int
    at: int  # order of discovery


# --------------------------------------------------------------------------------------------------------- what is ours
def _main_screens(ctx: BookContext, state: BookState) -> list[PScreen]:
    named = {o.id for o in state.orders if o.kind == "screen" and o.main}
    mine = [s for s in ctx.pack.screens if s.id in named]
    return mine or [s for s in ctx.pack.screens if s.main_place]


def _terms(ctx: BookContext, screen: PScreen) -> list[str]:
    features = [ctx.pack.name_of(n) for n in screen.features]
    return [screen.name, screen.purpose.text, *(x.text for x in screen.shows), *features]


def _screen_list(ctx: BookContext) -> str:
    return "\n".join(f"{s.id}: {s.name}, {s.purpose.text}".rstrip(", ") for s in ctx.pack.screens)


def _covered(layouts: Iterable[LayoutRef], screen: str) -> set[str]:
    return {x.app or x.app_name for x in layouts if screen in x.helps}


# ------------------------------------------------------------------------------------------------- choosing the pictures
def _decoration(url: str, alt: str) -> bool:
    name = url.split("?")[0].rsplit("/", 1)[-1]
    return bool(set(_rules()["skip_words"]) & set(tokens(f"{name} {alt}")))


def _photo(url: str, source: Source) -> bool:
    """Makers save screens as png or webp and photos of happy people as jpg; the store turns everything into jpg."""
    name = url.split("?")[0].casefold()
    return source != "store_page" and name.endswith(tuple(_rules()["photo_endings"]))


def _key(app: CastApp) -> str:
    return app.id or app.name


def _met(ctx: BookContext, state: BookState) -> list[tuple[CastApp, PageRecord]]:
    """Help pages of apps outside the cast, which the search for an answer brought: the finds say whose page it is."""
    names: dict[str, set[str]] = {}
    for f in state.finds:
        names.setdefault(f.page, set()).add(f.app or f.app_name)
    out: list[tuple[CastApp, PageRecord]] = []
    for page in ctx.pool.pages():
        whose = names.get(page.id, set()) - {""}
        if page.app or page.kind != "help" or not page.pictures or len(whose) != 1:
            continue
        name = whose.pop()
        app = next((a for a in state.cast if a.id == name), None)
        out.append(
            (app or CastApp(id="", name=name, kind="neighbour", why="met in a search"), page)
        )
    return out


def _candidates(ctx: BookContext, state: BookState, mains: Sequence[PScreen]) -> list[Candidate]:
    """Every picture of every app of the cast, once, the best of each app first; then what help pages of other apps show of
    our main screens."""
    wanted = {s.id: stem_set(" ".join(_terms(ctx, s))) for s in mains}
    out: list[Candidate] = []
    seen: set[str] = set()

    def add(app: CastApp, url: str, page: str, source: Source, words: str, title: str) -> None:
        if not url or url in seen or url.startswith("data:") or _decoration(url, words):
            return
        seen.add(url)
        have = stem_set(f"{words} {title}")
        shared = {sid: len(have & terms) for sid, terms in wanted.items()}
        best = max(shared.values(), default=0)
        screens = frozenset(sid for sid, n in shared.items() if n and n == best)
        words = " ".join(words.split())[: _rules()["words_chars"]]
        out.append(Candidate(app, url, page, source, words, screens, best, len(out)))

    for app in state.cast:
        pages = [p for p in ctx.pool.pages(app=app.id) if p.kind not in ("reviews", "agency")]
        for page in sorted(pages, key=lambda p: (p.kind != "help", p.kind == "store")):
            source: Source = (
                "help_page"
                if page.kind == "help"
                else "store_page"
                if page.kind == "store"
                else "other_page"
            )
            for pic in page.pictures:
                said = " ".join(dict.fromkeys(x for x in (pic.alt, pic.near) if x))
                add(app, pic.url, page.id, source, said, page.title)
        store = canonical_url(app.store) if app.store else ""
        shown = next((p.id for p in pages if store and canonical_url(p.url) == store), "")
        for url in app.pictures:
            add(app, url, shown, "store_page", "", "")
    for app, page in _met(ctx, state):
        for pic in page.pictures:
            said = " ".join(dict.fromkeys(x for x in (pic.alt, pic.near) if x))
            add(app, pic.url, page.id, "help_page", said, page.title)
    return out


def _ordered(
    candidates: Sequence[Candidate], layouts: Sequence[LayoutRef], wanted: int
) -> list[Candidate]:
    """Pictures that may give a main screen its second app first, then the apps in turns, help pages before the store. What
    stands on a page without a word about a screen beside it is mostly a photo of people: it waits behind the store."""
    lacking = {s for c in candidates for s in c.screens if len(_covered(layouts, s)) < wanted}

    def need(c: Candidate) -> bool:
        return any(s in lacking and _key(c.app) not in _covered(layouts, s) for s in c.screens)

    # an app outside the cast is only looked at where a main screen lacks a second app
    least = _rules()["picture_score"]
    candidates = [c for c in candidates if c.app.id or (need(c) and c.score >= least)]

    rank = {"help_page": 0, "other_page": 1, "store_page": 2}
    turn: dict[str, int] = {}
    nth: dict[int, int] = {}

    told = set(_rules()["screen_words"]) | set(_rules()["picture_words"])

    def late(c: Candidate) -> int:
        if c.source == "store_page":
            return 0
        silent = c.score < _rules()["picture_score"] and not told & set(tokens(c.words))
        return 2 * _photo(c.url, c.source) + silent

    for c in sorted(
        candidates, key=lambda c: (late(c), not need(c), rank[c.source], -c.score, c.at)
    ):
        nth[c.at] = turn.get(_key(c.app), 0)
        turn[_key(c.app)] = nth[c.at] + 1
    return sorted(
        candidates, key=lambda c: (late(c), not need(c), nth[c.at], rank[c.source], _key(c.app))
    )


async def _load(
    ctx: BookContext, queue: list[Candidate], done: dict[str, dict[str, str]], most: int
) -> list[tuple[Candidate, PictureRecord]]:
    """The first pictures of ``queue`` that can be loaded and are new, within the limits per app and over all."""
    per_app: dict[str, int] = {}
    for entry in done.values():
        per_app[entry["app"]] = per_app.get(entry["app"], 0) + 1
    slots = most - len(done)
    taken: list[tuple[Candidate, PictureRecord]] = []
    hashes = set(done)
    urls = {entry["url"] for entry in done.values()}
    queue = [c for c in queue if c.url not in urls]
    while queue and len(taken) < slots:
        batch: list[Candidate] = []
        rest: list[Candidate] = []
        planned = dict(per_app)
        for c in queue:
            full = len(batch) >= slots - len(taken)
            each = ctx.limits.pictures_per_app if c.app.id else _rules()["pictures_met"]
            if full or planned.get(_key(c.app), 0) >= each:
                rest.append(c)
                continue
            planned[_key(c.app)] = planned.get(_key(c.app), 0) + 1
            batch.append(c)
        if not batch:
            break
        records = await ctx.together(
            [ctx.pool.picture(c.url, page=c.page, orders=sorted(c.screens)) for c in batch]
        )
        for c, rec in zip(batch, records, strict=True):
            if rec is None:
                _note(ctx, f"{_key(c.app)}: a picture could not be used")
            elif rec.sha256 in hashes:
                _note(ctx, f"{_key(c.app)}: the same picture twice")
            elif 0 < max(rec.width, rec.height) < _rules()["min_side"]:
                _note(ctx, f"{_key(c.app)}: a picture too small to be a screen")
            elif rec.height and rec.width / rec.height >= _rules()["strip"]:
                _note(ctx, f"{_key(c.app)}: a flat strip of a page, not a screen")
            else:
                hashes.add(rec.sha256)
                per_app[_key(c.app)] = per_app.get(_key(c.app), 0) + 1
                taken.append((c, rec))
        queue = rest
    return taken


# ------------------------------------------------------------------------------------------------------------- cleaning
def _percent(value: int) -> int:
    return max(0, min(100, value))


def _clean(
    ctx: BookContext, out: ScreenOut, *, ref_id: str, app: CastApp, page: str, mark: LayoutMark
) -> LayoutRef:
    """The answer as a record of the book: figures in range, refused features and orders to a machine gone, only screen
    numbers we have. A described layout has no sizes, whatever the answer said."""
    refused = ctx.pack.refused()

    def ok(*texts: str) -> bool:
        text = " . ".join(texts)
        return not (forbidden_in(text) or (refused and names_refused(text, refused)))

    def keep(items: Iterable[str]) -> list[str]:
        return list(dict.fromkeys(t.strip() for t in items if t.strip() and ok(t)))

    def said(text: str) -> str:
        return text.strip() if ok(text) else ""

    def size(value: int) -> int:
        return _percent(value) if mark == "seen" else 0

    zones: list[Zone] = []
    for z in out.zones:
        parts = [
            Part(
                what=p.what.strip(),
                place=p.place.strip(),
                width=size(p.width),
                height=size(p.height),
                shape=p.shape.strip(),
                content=p.content.strip(),
                text_style=p.text_style.strip(),
                colour=p.colour.strip(),
                tap=said(p.tap),
                states=said(p.states),
            )
            for p in z.parts
            if p.what.strip() and ok(p.what, p.content, p.place, p.shape, p.text_style, p.colour)
        ]
        if not parts:
            continue
        top, bottom = sorted((size(z.top), size(z.bottom)))
        zones.append(
            Zone(
                name=said(z.name) or "zone",
                top=top,
                bottom=bottom,
                behaves=z.behaves,
                above=said(z.above),
                parts=parts,
            )
        )
    if mark == "seen":
        zones.sort(key=lambda z: (z.top, z.bottom))
    known = {s.id for s in ctx.pack.screens}
    helps = [h.split(":", 1)[0].strip() for h in out.helps]
    return LayoutRef(
        id=ref_id,
        app=app.id,
        app_name=app.name,
        screen=said(out.screen) or "not named",
        mark=mark,
        read=ctx.as_of,
        page=page,
        helps=list(dict.fromkeys(h for h in helps if h in known)),
        idea=said(out.idea),
        zones=zones,
        after=keep(out.after),
        colours=[
            ColourUse(role=c.role.strip(), colour=c.colour.strip())
            for c in out.colours
            if c.role.strip() and c.colour.strip() and ok(c.role, c.colour)
        ],
        letters=said(out.letters),
        density=said(out.density),
        states=keep(out.states),
        good=keep(out.good),
        not_to_take=keep(out.not_to_take),
    )


def _note(ctx: BookContext, text: str) -> None:
    ctx.trace.note("layouts", text)


def made_from_pictures(folder: Path) -> set[str]:
    """The references for which code loaded a picture and had it looked at."""
    path = folder / SEEN_FILE
    if not path.is_file():
        return set()
    entries = json.loads(path.read_text(encoding="utf-8")).get("pictures", {})
    return {v["id"] for v in entries.values() if v["id"]}


class _Book:
    """The references of this call and what was looked at, so a number is given once."""

    def __init__(self, ctx: BookContext, state: BookState) -> None:
        self.ctx = ctx
        self.finds = state.finds
        self.path = ctx.folder / SEEN_FILE
        kept = json.loads(self.path.read_text(encoding="utf-8")) if self.path.is_file() else {}
        self.layouts = list(state.layouts)
        ids = {x.id for x in self.layouts}
        entries: dict[str, dict[str, str]] = {**kept.get("pictures", {})}
        texts: dict[str, dict[str, str]] = {**kept.get("passages", {})}
        # an entry whose reference is no longer in the state (the step was written again) is looked at again
        self.pictures = {k: v for k, v in entries.items() if not v["id"] or v["id"] in ids}
        self.passages = {k: v for k, v in texts.items() if not v["id"] or v["id"] in ids}
        self.last = last_number("Y", ids)

    def take(self, out: ScreenOut, *, app: CastApp, page: str, mark: LayoutMark, what: str) -> str:
        """The number of the reference made from ``out``, or "" when there is none (noted in the trace)."""
        if out.kind not in ("full_screen", "part"):
            _note(self.ctx, f"{_key(app)}: {what} skipped, it is not a screen ({out.kind})")
            return ""
        ref = _clean(
            self.ctx, out, ref_id=number("Y", self.last + 1), app=app, page=page, mark=mark
        )
        parts = sum(len(z.parts) for z in ref.zones)
        if parts < _rules()["min_parts"]:
            _note(self.ctx, f"{_key(app)}: {what} skipped, too thin ({parts} parts)")
            return ""
        if mark == "described" and page:
            finds = [f.id for f in self.finds if f.page == page]
            ref = ref.model_copy(update={"finds": finds})
        self.last += 1
        self.layouts.append(ref)
        return ref.id

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".tmp")
        data = {"pictures": self.pictures, "passages": self.passages}
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        tmp.replace(self.path)


# ------------------------------------------------------------------------------------------------------------- pictures
async def _see_pictures(
    ctx: BookContext, state: BookState, book: _Book, mains: Sequence[PScreen], most: int
) -> None:
    if ctx.pool.ports.pictures is None:
        _note(ctx, "no picture reader: layouts from text only")
        return
    queue = _ordered(_candidates(ctx, state, mains), book.layouts, _rules()["apps_wanted"])
    chosen = await _load(ctx, queue, book.pictures, most)
    screens = _screen_list(ctx)
    answers = await ctx.together(
        [
            ctx.call(
                SEE_PICTURE,
                ScreenIn(
                    picture=Picture.from_file(
                        ctx.folder / rec.file,
                        media_type=rec.media_type,
                        sha256=rec.sha256,
                        width=rec.width,
                        height=rec.height,
                    ),
                    source=c.source,
                    app=c.app.name,
                    words=c.words,
                    screens=screens,
                ),
                orders=sorted(c.screens),
                parent=c.page,
                note=f"a picture of {_key(c.app)}",
            )
            for c, rec in chosen
        ]
    )
    for (c, rec), res in zip(chosen, answers, strict=True):
        if res.used_fallback:
            _note(ctx, f"{_key(c.app)}: no answer about a picture ({res.reason})")
            continue
        ref = book.take(res.output, app=c.app, page=c.page, mark="seen", what="a picture")
        book.pictures[rec.sha256] = {"id": ref, "app": _key(c.app), "url": c.url}


# ----------------------------------------------------------------------------------------------------------------- text
def _passage(ctx: BookContext, page: PageRecord, terms: Sequence[str]) -> tuple[int, str]:
    """The one stretch of a page that describes a screen like ours, with how well it fits (0: not at all). It is never put
    together from several places: that would give one layout out of parts of three screens."""
    rules, wanted = _rules(), stem_set(" ".join(terms))
    telling = set(rules["screen_words"])
    blocks = [b for b in re.split(r"\n\s*\n", ctx.pool.text(page.id)) if b.strip()]
    best: tuple[int, str] = (0, "")
    for at in range(len(blocks)):
        text = blocks[at][: rules["passage_chars"]]
        for block in blocks[at + 1 :]:
            if len(text) + len(block) + 2 > rules["passage_chars"]:
                break
            text = f"{text}\n\n{block}"
        told = len(telling & set(tokens(text)))
        if told < rules["screen_words_least"]:
            continue
        shared = len(stem_set(f"{page.title} {text}") & wanted)
        if shared and shared + 2 * told > best[0]:
            best = shared + 2 * told, text
    return best


async def _read_text(
    ctx: BookContext, state: BookState, book: _Book, mains: Sequence[PScreen]
) -> None:
    """For each main screen that lacks a second app: the best passage of as many other apps as are missing."""
    wanted = _rules()["apps_wanted"]
    kinds: list[str] = _rules()["text_page_kinds"]
    asked: dict[str, tuple[CastApp, PageRecord, str, str]] = {}
    for screen in mains:
        have = _covered(book.layouts, screen.id)
        missing = wanted - len(have)
        if missing <= 0:
            continue
        found: list[tuple[int, int, CastApp, PageRecord, str]] = []
        for at, app in enumerate(state.cast):
            if app.id in have:
                continue
            fits: list[tuple[int, int, int, PageRecord, str]] = []
            for n, page in enumerate(ctx.pool.pages(app=app.id)):
                if page.kind not in kinds:
                    continue
                score, text = _passage(ctx, page, _terms(ctx, screen))
                if score:
                    fits.append((kinds.index(page.kind), -score, n, page, text))
            if fits:
                _, score, _, page, text = min(fits, key=lambda f: f[:3])
                found.append((score, at, app, page, text))
        for _, _, app, page, text in sorted(found, key=lambda f: f[:2])[:missing]:
            key = hashlib.sha256(f"{page.url}|{text}".encode()).hexdigest()[:24]
            same = [t for a, p, t, _ in asked.values() if p.id == page.id]
            if any(jaccard(stem_set(t), stem_set(text)) > 0.5 for t in same):
                continue  # one passage, asked once, says itself which of our screens it helps
            if key not in book.passages:  # only a new or better page is asked in a later round
                asked.setdefault(key, (app, page, text, screen.id))
    todo = list(asked.items())[: ctx.limits.pictures]
    screens = _screen_list(ctx)
    answers = await ctx.together(
        [
            ctx.call(
                SEE_TEXT,
                PassageIn(app=app.name, passage=text, screens=screens),
                orders=[screen_id],
                parent=page.id,
                note=f"a passage about a screen of {app.id}",
            )
            for _, (app, page, text, screen_id) in todo
        ]
    )
    for (key, (app, page, _, _)), res in zip(todo, answers, strict=True):
        if res.used_fallback:
            _note(ctx, f"{app.id}: no answer about a passage ({res.reason})")
            continue
        ref = book.take(res.output, app=app, page=page.id, mark="described", what="a passage")
        book.passages[key] = {"id": ref, "app": app.id, "url": page.url}


# ---------------------------------------------------------------------------------------------------------------- entry
async def read_layouts(
    ctx: BookContext, state: BookState, *, first: bool = False
) -> list[LayoutRef]:
    """``state.layouts`` and new ones from the pages and store pictures that were not looked at yet. ``first``: only a share
    of the pictures, because the questions of the next steps bring pages about exactly our screens."""
    most = int(ctx.limits.pictures * (_rules()["first_share"] if first else 1))
    book = _Book(ctx, state)
    mains = _main_screens(ctx, state)
    await _see_pictures(ctx, state, book, mains, most)
    await _read_text(ctx, state, book, mains)
    book.save()
    return book.layouts
