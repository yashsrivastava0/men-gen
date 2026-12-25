"""Pictures of screens: chosen by plain code, fetched and saved at once (their addresses expire), looked at later.

Help pages come first: they show real screens and the steps between them. Then design stories, then store pictures. The
limit is shared between the apps, so that one app with fifty pictures does not take the place of the others.
"""

from __future__ import annotations

import asyncio
import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping, Sequence
from typing import Literal

from mde_research_agent.book.cast import store_of_chosen
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.data_files import book_data, meaning, patterns, shared, step_number
from mde_research_agent.book.layout_image import sniff
from mde_research_agent.book.pages import picture_bytes, save_picture
from mde_research_agent.book.pool import Pool, Shot, saved_ids
from mde_research_agent.book.run_folder import key_of
from mde_research_agent.book.searching import desk_of
from mde_research_agent.core.markdown import plain
from mde_research_agent.core.urls import host_of
from mde_research_agent.domain.book_work import CastApp, Order, PageNote, PictureNote

FOLDER = "pictures"
MOST_HELPS = 4
PictureKind = Literal["help", "store", "story", "other"]
_KINDS: dict[str, PictureKind] = {
    "help": "help",
    "store": "store",
    "story": "story",
    "maker": "story",
}


def near(text: str, shot: Shot, chars: int) -> str:
    """The words of the page around a picture: they say what it shows."""
    at = text.find(shot.url)
    if at < 0 and shot.alt:
        at = text.find(shot.alt)
    if at < 0:
        return plain(text[:chars])
    return plain(text[max(0, at - chars // 2) : at + len(shot.url) + chars // 2])


def helps(words: Iterable[str], orders: Sequence[Order]) -> list[str]:
    """The screens and features a picture may show something for; without a sign all main screens."""
    words = set(words)
    scored = [
        (shared(words, meaning(f"{o.name} {' '.join(o.search_words)}")), -o.rank, o.id)
        for o in orders
        if o.kind in ("screen", "feature")
    ]
    best = sorted((s for s in scored if s[0] > 0), reverse=True)[:MOST_HELPS]
    return [x[2] for x in best] or [o.id for o in orders if o.kind == "screen" and o.main]


def _candidates(ctx: BookContext, pool: Pool, pages: Sequence[PageNote]) -> list[PictureNote]:
    skip, adverts = patterns("pictures", "skip"), patterns("pictures", "advert")
    chars = int(step_number("apps", "near_chars"))
    out = []
    for page in pages:
        text = pool.text(page) if pool.shots.get(page.id) else ""
        for shot in pool.shots.get(page.id, []):
            if any(p.search(shot.url) or p.search(shot.alt) for p in skip):
                continue
            around = near(text, shot, chars)
            note = PictureNote(
                id="",
                url=shot.url,
                alt=shot.alt,
                page=page.id,
                app=page.app,
                kind=_KINDS.get(page.kind, "other"),
                near=around,
                helps=helps(meaning(f"{shot.alt} {around} {page.title}"), ctx.work.orders),
            )
            if any(p.search(shot.url) for p in adverts):
                note.state, note.reason = "advert", "the address of an advert server"
            out.append(note)
    return out


def _from_store(ctx: BookContext, app: CastApp, page: PageNote | None) -> list[PictureNote]:
    larger = book_data("pictures")["larger"]
    shots = [
        re.sub(larger["find"], larger["put"], url)
        for url in (app.store.screenshots if app.store else ())
    ]
    return [
        PictureNote(
            id="",
            url=url,
            page=page.id if page else "",
            app=app.id,
            kind="store",
            helps=helps((), ctx.work.orders),
        )
        for url in dict.fromkeys(shots)
    ]


def _in_turn(
    notes: Sequence[PictureNote], per_app: int, opened: Mapping[str, int]
) -> list[PictureNote]:
    """The best picture of every app, then the second best of every app, and so on, until each has its number."""
    order = list(book_data("pictures")["order"])
    by_app: dict[str, list[PictureNote]] = defaultdict(list)
    for note in sorted(notes, key=lambda n: order.index(n.kind)):
        by_app[note.app].append(note)
    rows = [group[: max(0, per_app - opened.get(app, 0))] for app, group in by_app.items()]
    longest = max(map(len, rows), default=0)
    return [row[i] for i in range(longest) for row in rows if i < len(row)]


async def keep_pictures(
    ctx: BookContext,
    ev: Evidence,
    pool: Pool,
    pages: Sequence[PageNote],
    *,
    stores: Sequence[tuple[CastApp, PageNote | None]] = (),
) -> list[PictureNote]:
    """Choose, fetch and save new pictures of these pages (and stores); adds them to ``ev.pictures``."""
    known = {_address(p.url) for p in ev.pictures}
    found = _candidates(ctx, pool, pages)
    for app, page in stores:
        found += _from_store(ctx, app, page)
    fresh: dict[str, PictureNote] = {}
    for note in found:
        if _address(note.url) not in known:
            fresh.setdefault(_address(note.url), note)
    adverts = [n for n in fresh.values() if n.state == "advert"]
    ctx.numbers.seen(saved_ids(ctx.folder, FOLDER))
    out = [_known(ctx, note) for note in adverts]
    waiting = _without_twins([n for n in fresh.values() if n.state == "new"])
    opened = Counter(p.app for p in ev.pictures if p.state in ("saved", "read"))
    per_app = int(step_number("apps", "pictures_per_app"))
    if ev.pictures:  # a later round: the pages found for one screen may bring a few more
        per_app += int(step_number("apps", "pictures_later"))
    closed: set[str] = (
        set()
    )  # hosts that let nobody in: their places go to the other pictures of the app
    gate = asyncio.Semaphore(max(1, ctx.limits.side_by_side))
    for _ in range(int(step_number("apps", "picture_waves"))):
        room = ctx.limits.pictures - sum(p.state in ("saved", "read") for p in [*ev.pictures, *out])
        wanted = _in_turn(
            [n for n in waiting if host_of(n.url) not in closed],
            per_app,
            opened,
        )[: max(0, room)]
        if not wanted:
            break
        waiting = [n for n in waiting if n not in wanted]
        wave = [_known(ctx, note) for note in wanted]
        new = [note for note in wave if note.state == "new"]
        if ctx.ask.stopped:
            # nobody could look at new ones; the saved ones may have been looked at by an earlier start
            for note in new:
                note.state, note.reason = "not_opened", ctx.ask.stopped
        else:
            await asyncio.gather(*(_open(ctx, note, gate) for note in new))
        opened.update(n.app for n in wave if n.state == "saved")
        closed |= {host_of(n.url) for n in wave if n.reason == "robots"}
        out += wave
    ev.pictures.extend(out)
    return out


def _without_twins(notes: Sequence[PictureNote]) -> list[PictureNote]:
    """One picture for each caption of an app: many pages show the same screen twice, light and dark."""
    seen: set[tuple[str, str]] = set()
    kept = []
    for n in notes:
        caption = " ".join(n.alt.casefold().split())
        if len(caption.split()) >= 3:
            if (n.app, caption) in seen:
                continue
            seen.add((n.app, caption))
        kept.append(n)
    return kept


def _address(url: str) -> str:
    return url.partition("://")[2] or url


async def pictures_for_bare_apps(ctx: BookContext, ev: Evidence) -> None:
    """An app without one picture so far gets those of its store page, also when only a later search found that page."""
    have = {p.app for p in ev.pictures if p.state in ("saved", "read")}
    bare = [a for a in ev.cast if a.id not in have]
    if not bare:
        return
    await store_of_chosen(ctx, desk_of(ctx), bare)
    await keep_pictures(ctx, ev, Pool(ctx, ev), [], stores=[(a, None) for a in bare if a.store])


def _file(note: PictureNote) -> str:
    return f"{key_of('picture', note.url)}.json"


def _known(ctx: BookContext, note: PictureNote) -> PictureNote:
    """The picture as an earlier start of this run saved it, else a new number."""
    raw = ctx.folder.read_json(FOLDER, _file(note))
    try:
        old = PictureNote.model_validate(raw) if raw else None
    except ValueError:
        old = None
    if old is not None and picture_bytes(ctx.folder, old) is not None:
        return old
    note.id = ctx.numbers.new("I")
    return note


async def _open(ctx: BookContext, note: PictureNote, gate: asyncio.Semaphore) -> None:
    async with gate:
        with ctx.trace.span("picture", note.kind, orders=note.helps, takes=note.url) as line:
            page = await ctx.ports.fetch.fetch(note.url)
            found = sniff(page.picture) if page.picture else None
            if page.picture and found and min(found[1:]) < book_data("pictures")["shortest_side"]:
                note.state = "not_opened"
                note.reason = f"too small to show a screen: {found[1]} x {found[2]}"
            elif page.picture:
                save_picture(ctx.folder, note, page.picture, page.content_type.split(";")[0])
                ctx.folder.write_json(note, FOLDER, _file(note))
            else:
                note.state, note.reason = "not_opened", page.reason or "no picture at this address"
            line.note(refs=[note.id, note.page], gives=note.state, error=note.reason)
