"""``read_layouts`` in the made-up world: what is looked at, in which order, how often, and what becomes of it."""

from __future__ import annotations

import zlib
from pathlib import Path
from typing import Any

from support.book_run import open_run
from support.book_world import BookWorld, WorldReader, png

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.layouts import (
    SEEN_FILE,
    _candidates,
    _main_screens,
    _passage,
    read_layouts,
)
from mde_research_agent.calls.book import see_screen as s
from mde_research_agent.domain.book import Find, LayoutRef
from mde_research_agent.domain.book_run import BookState, CastApp, Order
from mde_research_agent.ports.fetch import FetchedPicture

SHED = "https://help.shedshare.example/"
STORE = "https://img.store.example/"
BEE = "https://help.borrowbee.example/loans"
MARK = "https://help.shelfmark.example/renew"


SCREEN_TEXT = """The tab My loans is the third one in the menu at the bottom.

At the top of the screen a header shows how many tools you have. Below it each tool is a card with its picture on the left.
Tap a card to see the day it has to be back. The button Give back stands at the bottom right and is grey until somebody is
at home."""
FEATURE_LIST = """Borrowbee keeps every loan of your street in one place.

See who has which tool, open a loan, choose a day and select a neighbour from the list on any page.

Loans are grouped by tool, so you can see its whole story. There is no fee per tool."""


class Distinct(WorldReader):
    """The made-up pictures differ by address (the world draws the same PNG for every screen), and it notes the order."""

    async def fetch_picture(self, url: str) -> FetchedPicture:
        got = await super().fetch_picture(url)
        if not got.ok or got.width < 20:
            return got
        width = 90 + zlib.crc32(url.encode()) % 500
        data = png(self.world.pictures[url], width=width)
        return FetchedPicture(url, data=data, media_type="image/png", width=width, height=195)


def _cast() -> list[CastApp]:
    def app(n: int, name: str, pictures: list[str], help_: str = "") -> CastApp:
        return CastApp(
            id=f"X0{n}", name=name, kind="rival", why="the same job", help=help_, pictures=pictures
        )

    return [
        app(1, "Shedshare", [f"{STORE}shedshare/{x}.png" for x in ("1", "advert", "2")], SHED),
        app(2, "Borrowbee", [f"{STORE}borrowbee/1.png", f"{STORE}borrowbee/2.png"]),
        app(3, "Shelfmark", [f"{STORE}shelfmark/1.png"]),
    ]


def _state(cast: list[CastApp] | None = None) -> BookState:
    orders = [
        Order(id=i, kind="screen", name=n, main=True)
        for i, n in (("S01", "Shelf"), ("S02", "One tool"), ("S03", "My tools"))
    ]
    return BookState(orders=orders, cast=cast or _cast())


async def _read_pages(ctx: BookContext) -> None:
    for app, url in (
        ("X01", f"{SHED}borrow-a-tool"),
        ("X01", f"{SHED}shelf"),
        ("X02", BEE),
        ("X03", MARK),
    ):
        assert await ctx.pool.page(url, app=app, kind="help")


async def _open(
    folder: Path, *, model: bool = True, world: BookWorld | None = None, **more: Any
) -> tuple[BookContext, BookWorld]:
    world = world or BookWorld.made_up()
    ctx = open_run(folder, world=world, model=model, **more)
    ctx.pool.ports.pictures = Distinct(world)
    await _read_pages(ctx)
    return ctx, world


def _notes(ctx: BookContext) -> str:
    return (ctx.folder / "trace.jsonl").read_text(encoding="utf-8")


def _looked(ctx: BookContext) -> list[str]:
    return [c for c in _notes(ctx).splitlines() if f'"name":"{s.CALL_ID}"' in c]


async def test_screens_are_described_adverts_icons_and_gone_pictures_are_not(
    tmp_path: Path,
) -> None:
    ctx, world = await _open(tmp_path)
    layouts = await read_layouts(ctx, _state())
    assert [x.id for x in layouts] == [f"Y{n:02d}" for n in range(1, len(layouts) + 1)]
    seen = [x for x in layouts if x.mark == "seen"]
    # help pictures: 2 + 1 + 1; store pictures: 2 (+ 1 advert) + 1 (+ 1 gone) + 1
    assert len(seen) == 8
    assert not any("icon" in url for url in world.loaded)
    assert f"{STORE}shedshare/advert.png" in world.loaded
    assert "it is not a screen (advert)" in _notes(ctx)
    assert "a picture could not be used" in _notes(ctx)
    pages = {x.page for x in seen}
    assert {p.id for p in ctx.pool.pages()} >= pages - {""}
    for x in seen:
        assert x.app in ("X01", "X02", "X03") and x.app_name and x.read == ctx.as_of
        assert sum(len(z.parts) for z in x.zones) >= 3
        assert set(x.helps) <= {"S01", "S02", "S03", "S04"}
        assert [z.top for z in x.zones] == sorted(z.top for z in x.zones)
    assert (tmp_path / SEEN_FILE).is_file()


async def test_help_pictures_of_every_app_come_before_the_store(tmp_path: Path) -> None:
    ctx, world = await _open(tmp_path)
    await read_layouts(ctx, _state())
    first = world.loaded[:4]
    assert not [u for u in first if u.startswith(STORE)], world.loaded
    assert {u.split("/")[2] for u in first} == {
        f"img.{name}.example" for name in ("shedshare", "borrowbee", "shelfmark")
    }


async def test_photos_come_last_and_strips_of_a_page_never(tmp_path: Path) -> None:
    ctx, world = await _open(tmp_path)
    photo, strip = (
        "https://img.shedshare.example/street.jpg",
        "https://img.shedshare.example/bar.png",
    )
    world.add_page(
        f"{SHED}new", "# New\n\nThe shelf.", images=[(photo, "Borrow", ""), (strip, "Borrow", "")]
    )
    world.pictures |= {photo: "screen", strip: "screen"}
    real = ctx.pool.ports.pictures
    assert real is not None

    class Flat(Distinct):
        async def fetch_picture(self, url: str) -> FetchedPicture:
            if url != strip:
                return await super().fetch_picture(url)
            data = png("screen", width=900, height=200)
            return FetchedPicture(url, data=data, media_type="image/png", width=900, height=200)

    ctx.pool.ports.pictures = Flat(world)
    assert await ctx.pool.page(f"{SHED}new", app="X01", kind="help")
    await read_layouts(ctx, _state())
    assert world.loaded[-1] == photo
    assert "a flat strip of a page" in _notes(ctx)


async def test_a_second_run_looks_at_nothing_twice(tmp_path: Path) -> None:
    ctx, world = await _open(tmp_path)
    state = _state()
    state.layouts = await read_layouts(ctx, state)
    loaded, calls = list(world.loaded), len(_looked(ctx))
    again = await read_layouts(ctx, state)
    assert again == state.layouts and len(_looked(ctx)) == calls
    assert world.loaded == loaded
    # a later round with a new page takes only its new picture
    world.add_page(
        f"{SHED}new",
        "# New\n\nThe shelf.",
        images=[("https://img.shedshare.example/new.png", "The shelf", "")],
    )
    world.pictures["https://img.shedshare.example/new.png"] = "screen"
    assert await ctx.pool.page(f"{SHED}new", app="X01", kind="help")
    more = await read_layouts(ctx, state)
    assert len(more) == len(state.layouts) + 1 and more[-1].id == f"Y{len(more):02d}"
    assert more[:-1] == state.layouts


async def test_a_run_that_lost_its_step_writes_the_same_references_without_new_calls(
    tmp_path: Path,
) -> None:
    ctx, _ = await _open(tmp_path)
    first = await read_layouts(ctx, _state())
    second = await read_layouts(ctx, _state())  # the state was never saved
    seen = [x for x in second if x.mark == "seen"]
    assert [x for x in first if x.mark == "seen"] == seen
    assert all('"cached":true' in line for line in _looked(ctx)[-len(seen) :])


async def test_the_limits_per_app_and_over_all(tmp_path: Path) -> None:
    ctx, _ = await _open(tmp_path / "a", limits={"pictures_per_app": 1})
    layouts = await read_layouts(ctx, _state())
    assert sorted(x.app for x in layouts if x.mark == "seen") == ["X01", "X02", "X03"]
    ctx, world = await _open(tmp_path / "b", limits={"pictures": 2})
    layouts = await read_layouts(ctx, _state())
    assert sum(x.mark == "seen" for x in layouts) == 2 and len(world.loaded) == 2


async def test_a_main_screen_gets_a_second_app_first(tmp_path: Path) -> None:
    ctx, world = await _open(tmp_path, limits={"pictures": 1})
    have = LayoutRef(
        id="Y01", app="X01", app_name="Shedshare", screen="My tools", mark="seen", read=ctx.as_of,
        helps=["S01", "S02", "S03"], idea="x",
    )  # fmt: skip
    other = have.model_copy(
        update={"id": "Y02", "app": "X02", "app_name": "Borrowbee", "helps": ["S01", "S02"]}
    )
    state = _state()
    state.layouts = [have, other]  # S01 and S02 have two apps, S03 only one
    layouts = await read_layouts(ctx, state)
    (url,) = world.loaded
    assert "shedshare" not in url  # that app shows S03 already
    assert layouts[2].id == "Y03"


async def test_without_a_picture_reader_only_text_and_nothing_is_called_seen(
    tmp_path: Path,
) -> None:
    world = BookWorld.made_up()
    world.add_page(BEE, SCREEN_TEXT, title="Your loans | Borrowbee help")
    ctx, _ = await _open(tmp_path, world=world)
    ctx.pool.ports.pictures = None
    layouts = await read_layouts(ctx, _state())
    assert layouts and {x.mark for x in layouts} == {"described"}
    assert "no picture reader" in _notes(ctx)
    for x in layouts:
        assert x.page and {z.top for z in x.zones} == {0}
        assert all(p.width == p.height == 0 for z in x.zones for p in z.parts)
    assert len({x.app for x in layouts}) >= 2


async def test_a_list_of_features_is_no_screen_and_nothing_is_put_together_from_two_places(
    tmp_path: Path,
) -> None:
    world = BookWorld.made_up()
    world.add_page(BEE, FEATURE_LIST, title="Loans | Borrowbee")
    ctx, _ = await _open(tmp_path / "a", world=world)
    ctx.pool.ports.pictures = None
    assert "X02" not in {x.app for x in await read_layouts(ctx, _state())}
    far = "\n\n".join(f"A paragraph about something else, number {n}. " * 12 for n in range(9))
    top, rest = SCREEN_TEXT.split("\n\n")
    world.add_page(BEE, f"{top}\n\n{far}\n\n{rest}", title="Your loans | Borrowbee help")
    ctx, _ = await _open(tmp_path / "b", world=world)
    page = next(p for p in ctx.pool.pages(app="X02") if p.url == BEE)
    score, text = _passage(ctx, page, ["My tools", "the tools somebody has at home"])
    assert score and "Give back" in text and "third one in the menu" not in text


async def test_when_every_picture_is_gone_the_text_form_takes_over(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    world.pictures = {}
    ctx, _ = await _open(tmp_path, world=world)
    layouts = await read_layouts(ctx, _state())
    assert layouts and {x.mark for x in layouts} == {"described"}


async def test_what_the_user_refused_and_unknown_numbers_are_dropped(
    tmp_path: Path, monkeypatch
) -> None:
    real = s.handle

    def planted(inp: s.ScreenIn) -> s.ScreenOut:
        out = real(inp)
        zone = out.zones[1]
        bad = zone.parts[0].model_copy(update={"what": "Ratings of people", "width": 400})
        wide = zone.parts[1].model_copy(update={"width": 400})
        return out.model_copy(
            update={
                "zones": [
                    out.zones[0],
                    zone.model_copy(update={"parts": [bad, wide, *zone.parts]}),
                    out.zones[2],
                ],
                "good": ["The deposit is easy to see.", "Calm."],
                "helps": ["S01: Shelf", "S99", "S01"],
            }
        )

    monkeypatch.setattr(s, "handle", planted)
    ctx, _ = await _open(tmp_path, limits={"pictures": 1})
    ref = (await read_layouts(ctx, _state()))[0]
    text = ref.model_dump_json().casefold()
    assert "ratings of people" not in text and "deposit" not in text
    assert ref.helps == ["S01"] and ref.good == ["Calm."]
    assert max(p.width for z in ref.zones for p in z.parts) == 100


async def test_a_thin_answer_is_not_kept(tmp_path: Path, monkeypatch) -> None:
    real = s.handle
    monkeypatch.setattr(
        s, "handle", lambda inp: real(inp).model_copy(update={"zones": real(inp).zones[:1]})
    )
    ctx, _ = await _open(tmp_path)
    layouts = await read_layouts(ctx, _state())
    assert not [x for x in layouts if x.mark == "seen"]
    assert "too thin" in _notes(ctx)


async def test_a_search_only_run_loads_pictures_and_invents_nothing(tmp_path: Path) -> None:
    ctx, world = await _open(tmp_path, model=False)
    assert await read_layouts(ctx, _state()) == []
    assert world.loaded


async def test_the_picture_files_stay_in_the_pool_only(tmp_path: Path) -> None:
    ctx, _ = await _open(tmp_path)
    await read_layouts(ctx, _state())
    pictures = list(tmp_path.rglob("*.png"))  # noqa: ASYNC240
    assert pictures and {p.parent for p in pictures} == {tmp_path / "pool" / "pictures"}
    assert ctx.pool.forget_pictures() == len(pictures)


async def test_the_first_step_leaves_pictures_for_the_pages_of_the_questions(
    tmp_path: Path,
) -> None:
    ctx, _ = await _open(tmp_path)
    everything = len({c.url for c in _candidates(ctx, _state(), _main_screens(ctx, _state()))})
    ctx.limits = ctx.limits.model_copy(update={"pictures": 5})
    assert everything > 5
    state = _state()
    state.layouts = await read_layouts(ctx, state, first=True)
    assert ctx.pool.pictures_read == 3
    await read_layouts(ctx, state)
    assert ctx.pool.pictures_read == 5


async def test_a_picture_without_a_word_about_a_screen_waits_behind_the_store(
    tmp_path: Path,
) -> None:
    ctx, world = await _open(tmp_path)
    people = "https://img.shedshare.example/family.png"
    world.add_page(f"{SHED}about", "# About us", images=[(people, "Nina is happy at last", "")])
    world.pictures |= {people: "screen"}
    assert await ctx.pool.page(f"{SHED}about", app="X01", kind="maker")
    await read_layouts(ctx, _state())
    assert world.loaded[-1] == people


async def test_the_help_of_an_app_outside_the_cast_gives_a_missing_second_app(
    tmp_path: Path,
) -> None:
    ctx, world = await _open(tmp_path)
    help_, other = "https://help.toolio.example/shelf", "https://help.lendit.example/billing"
    shelf, bill = "https://img.toolio.example/shelf.png", "https://img.lendit.example/bill.png"
    said = "The shelf with every tool that is free, open one tool"
    world.add_page(help_, "# The shelf\n\nEvery tool.", images=[(shelf, said, "")])
    world.add_page(other, "# Billing", images=[(bill, "The invoice", "")])
    world.pictures |= {shelf: "screen", bill: "screen"}
    pages = [await ctx.pool.page(u, app="", kind="help") for u in (help_, other)]
    alone = _state(cast=_cast()[:1])  # one app: every main screen lacks a second one
    for n, (page, name) in enumerate(zip(pages, ("Toolio", "Lendit"), strict=True), 1):
        assert page
        alone.finds.append(
            Find(
                id=f"K0{n}",
                fact="It shows tools.",
                kind="how",
                app_name=name,
                page=page.id,
                quote="tool",
            )
        )
    got = await read_layouts(ctx, alone)
    assert shelf in world.loaded
    assert bill not in world.loaded  # nothing about one of our screens
    [ref] = [y for y in got if y.app_name == "Toolio"]
    assert (ref.app, ref.mark) == ("", "seen")
    before = len(world.loaded)
    await read_layouts(ctx, alone)
    assert len(world.loaded) == before
