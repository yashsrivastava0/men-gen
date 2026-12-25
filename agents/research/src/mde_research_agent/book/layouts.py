"""Layout references: read from pictures (seen), from text (described), or a basic structure."""

from __future__ import annotations

from collections.abc import Sequence

from mde_llm_gateway.pictures import MAX_PICTURE_BYTES, Picture
from mde_research_agent.book.context import BookContext, Evidence, with_gist
from mde_research_agent.book.layout_basic import basic_layout
from mde_research_agent.book.layout_check import cleaned
from mde_research_agent.book.layout_image import sniff
from mde_research_agent.book.pages import picture_bytes
from mde_research_agent.calls.base import RunResult
from mde_research_agent.calls.book.see_screen import (
    DESCRIBE,
    SEE,
    Ours,
    SeeIn,
    SeeOut,
    WordsIn,
    WordsOut,
)
from mde_research_agent.domain.book import Find, LayoutReference
from mde_research_agent.domain.book_work import Order, PictureNote

KIND_ORDER = {"help": 0, "store": 1, "story": 2, "other": 3}
MAX_SIDE = 8_000  # the gateway refuses larger ones
MAX_OURS = 40
MAX_NEAR = 1_500
APPS_WANTED = 2  # a main screen should show how at least this many apps build it
WORD_KINDS = ("layout", "steps", "state")
NEAR_KINDS = ("layout", "steps")


# ------------------------------------------------------------------------------------------------------- seen


async def read_pictures(ctx: BookContext, ev: Evidence) -> list[LayoutReference]:
    """One reference for each picture in ``ev.pictures`` that shows a screen; adverts are skipped. Sets their state."""
    seen = {p.sha: p for p in ev.pictures if p.sha and p.state in ("read", "advert")}
    for picture in ev.pictures:  # an earlier round looked at this file under another address
        if picture.state == "saved" and (old := seen.get(picture.sha)):
            _close(picture, old.state, f"the same picture as {old.id}")
    waiting = [p for p in ev.pictures if p.state == "saved"]
    if not waiting:
        return []
    if not ctx.ask.may_answer:
        for picture in waiting:
            _close(picture, "not_opened", "no model to look at it")
        ctx.notes.append(
            "No picture was looked at (no model): there are no layouts marked as seen."
        )
        return []
    main = {o.id for o in ctx.work.orders if o.main}
    waiting.sort(key=lambda p: (KIND_ORDER[p.kind], not main & set(p.helps), p.id))

    jobs: list[tuple[PictureNote, SeeIn]] = []
    copies: dict[str, list[PictureNote]] = {}  # the same file again: read once, same state
    for picture in waiting:
        if picture.sha and picture.sha in copies:
            copies[picture.sha].append(picture)
            continue
        inp = _see_input(ctx, ev, picture)
        if inp is None:
            continue
        if len(jobs) >= ctx.limits.pictures:
            _close(picture, "not_opened", f"over the limit of {ctx.limits.pictures} pictures")
            continue
        jobs.append((picture, inp))
        if picture.sha:
            copies[picture.sha] = []

    results = await ctx.ask.all(
        ctx.ask.ask(SEE, inp, orders=picture.helps, takes=f"{picture.id} {picture.url}")
        for picture, inp in jobs
    )
    out: list[LayoutReference] = []
    failed = 0
    for (picture, inp), result in zip(jobs, results, strict=True):
        ref = _seen(ctx, picture, inp, result)
        failed += result.used_fallback
        if ref is not None:
            out.append(ref)
        for copy in copies.get(picture.sha, []):
            _close(copy, picture.state, f"the same picture as {picture.id}")
        with ctx.trace.span("picture", picture.id, orders=picture.helps, takes=picture.url) as line:
            refs = [picture.page, ref.id] if ref else [picture.page]
            line.note(refs=[r for r in refs if r], gives=f"{picture.state} {picture.reason}")
    if failed:
        ctx.notes.append(f"{failed} of {len(jobs)} pictures could not be read.")
    return out


def _close(picture: PictureNote, state: str, reason: str = "") -> None:
    picture.state = state  # type: ignore[assignment]
    picture.reason = reason


def _see_input(ctx: BookContext, ev: Evidence, picture: PictureNote) -> SeeIn | None:
    raw = picture_bytes(ctx.folder, picture)
    found = sniff(raw) if raw else None
    if raw is None or found is None:
        _close(picture, "not_opened", "no picture file that can be read")
        return None
    mime, width, height = found
    if len(raw) > MAX_PICTURE_BYTES or max(width, height) > MAX_SIDE:
        _close(picture, "not_opened", f"too large: {len(raw)} bytes, {width} x {height}")
        return None
    page = ev.page(picture.page)
    lines = [
        f"App: {ev.app_name(picture.app)}",
        f"Page title: {page.title if page else ''}",
        f"Words for the picture: {picture.alt}",
        f"Words near it: {' '.join(picture.near.split())[:MAX_NEAR]}",
    ]
    return SeeIn(
        picture=Picture.of(raw, mime, width=width, height=height),
        text="\n".join(lines),
        ours=_ours(ctx, picture),
    )


def _ours(ctx: BookContext, picture: PictureNote) -> list[Ours]:
    """Our screens and features, the ones this picture was collected for first."""
    orders = sorted(ctx.work.of("screen", "feature"), key=lambda o: o.id not in picture.helps)
    return [Ours(number=o.id, name=with_gist(o)) for o in orders[:MAX_OURS]]


def _seen(
    ctx: BookContext, picture: PictureNote, inp: SeeIn, result: RunResult[SeeOut]
) -> LayoutReference | None:
    """The checked reference of one answer; sets the state of its picture."""
    out = result.output
    if result.used_fallback:
        _close(picture, "not_opened", result.reason or "the call failed")
        return None
    if out.shows == "advert":
        _close(picture, "advert")
        return None
    if out.shows == "other":
        _close(picture, "read", "shows no screen")
        return None
    body = cleaned(out, ctx.work.stop)
    if body is None:
        _close(picture, "read", "no component could be told apart")
        return None
    _close(picture, "read")
    known = {o.number for o in inp.ours}
    return LayoutReference(
        **dict(body),
        id=ctx.numbers.new("Y"),
        app=picture.app,
        screen=out.screen or picture.alt,
        helps=list(dict.fromkeys(h for h in out.helps if h in known)),
        mark="seen",
        source=picture.page,
        seen_on=ctx.today.isoformat(),
    )


# ------------------------------------------------------------------------------------------ described and basic


async def fill_layouts(ctx: BookContext, ev: Evidence) -> list[LayoutReference]:
    """More references for main screens that have fewer than two apps: from the words of help pages, else basic."""
    wanted: list[tuple[Order, int]] = []  # screen, how many more apps it needs
    jobs: list[tuple[Order, str, list[Find]]] = []
    for order in ctx.work.of("screen"):
        if not order.main:
            continue
        have = _apps(ev.layouts_for(order.id))
        if len(have) >= APPS_WANTED:
            continue
        wanted.append((order, APPS_WANTED - len(have)))
        if ctx.ask.may_answer:
            groups = _groups(_words_about(ctx, ev, order), have)
            # one more than needed: some words place nothing
            jobs += [(order, app, finds) for app, finds in groups[: APPS_WANTED - len(have) + 1]]

    results = await ctx.ask.all(
        ctx.ask.ask(DESCRIBE, _words_input(order, finds), orders=[order.id], takes=app)
        for order, app, finds in jobs
    )
    out: list[LayoutReference] = []
    for order, needed in wanted:
        made = 0
        for (other, app, finds), result in zip(jobs, results, strict=True):
            if other.id == order.id and made < needed:
                ref = _described(ctx, order, app, finds, result)
                if ref is not None:
                    out.append(ref)
                    made += 1
        has_basic = any(y.mark == "basic" for y in ev.layouts_for(order.id))
        if made < needed and not has_basic:
            out.append(basic_layout(order, ctx.numbers.new("Y")))
    return out


def _apps(layouts: Sequence[LayoutReference]) -> set[str]:
    return {y.app for y in layouts if y.app and y.mark != "basic"}


def _words_about(ctx: BookContext, ev: Evidence, order: Order) -> list[Find]:
    """What words say about how this screen looks elsewhere: its own finds, and where things stand by the finds of its
    features (a help page about reserving tells where the day is chosen, and is filed under the feature)."""
    found = {f.id: f for f in ev.finds_for(order.id, WORD_KINDS)}
    for near in order.neighbours:
        other = ctx.work.order(near)
        if other is not None and other.kind == "feature":
            found.update({f.id: f for f in ev.finds_for(near, NEAR_KINDS)})
    return list(found.values())


def _groups(finds: Sequence[Find], have: set[str]) -> list[tuple[str, list[Find]]]:
    """Finds by app, the app with most to say about places first; an app already shown is left out."""
    by_app: dict[str, list[Find]] = {}
    for find in finds:
        if find.app and find.app not in have:
            by_app.setdefault(find.app, []).append(find)
    usable = [(a, f) for a, f in by_app.items() if any(x.kind != "state" for x in f)]
    return sorted(usable, key=lambda g: (-sum(f.kind == "layout" for f in g[1]), -len(g[1]), g[0]))


def _words_input(order: Order, finds: Sequence[Find]) -> WordsIn:
    lines = [f"{f.id}: {' '.join(f.fact.split())} | {' '.join(f.quote.split())}" for f in finds]
    return WordsIn(ours=Ours(number=order.id, name=order.name), text="\n".join(lines))


def _described(
    ctx: BookContext,
    order: Order,
    app: str,
    finds: Sequence[Find],
    result: RunResult[WordsOut],
) -> LayoutReference | None:
    out = result.output
    by_id = {f.id: f for f in finds}
    used = [k for k in dict.fromkeys(out.finds) if k in by_id]
    body = cleaned(out, ctx.work.stop)
    if result.used_fallback or body is None or not used:  # described must rest on finds
        return None
    return LayoutReference(
        **dict(body),
        id=ctx.numbers.new("Y"),
        app=app,
        screen=out.screen or order.name,
        helps=[order.id],
        mark="described",
        source=by_id[used[0]].source,
        seen_on=ctx.today.isoformat(),
        finds=used,
    )
