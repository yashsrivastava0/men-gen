"""Layout references on the made-up pictures: what is read, what is skipped, what code corrects, and the basics."""

from __future__ import annotations

from pathlib import Path

import pytest
from support.book_world import TODAY, BookWorld
from support.testing import make_client

from mde_research_agent.book.ask import Asker
from mde_research_agent.book.context import BookContext, Evidence
from mde_research_agent.book.layout_basic import basic_layout, kind_for, kinds
from mde_research_agent.book.layout_check import LEFT_OUT, cleaned
from mde_research_agent.book.layout_image import sniff
from mde_research_agent.book.layouts import fill_layouts, read_pictures
from mde_research_agent.book.pages import save_picture
from mde_research_agent.book.run_folder import RunFolder
from mde_research_agent.book.tracing import Trace, read_trace
from mde_research_agent.calls.base import CallRunner
from mde_research_agent.calls.book.see_screen import DESCRIBE, SEE
from mde_research_agent.domain.book import Find, LayoutBody, Part, Zone
from mde_research_agent.domain.book_work import (
    AppBrief,
    BookLimits,
    CastApp,
    FindNote,
    Order,
    PageNote,
    PictureNote,
    WorkList,
)

ORDERS = [
    Order(id="S01", kind="screen", name="Tools", main=True, text="Every tool in a list. Search."),
    Order(id="S02", kind="screen", name="A tool", main=True, text="The details of one tool."),
    Order(id="S03", kind="screen", name="Settings", main=False, text="Choices."),
    Order(id="F01", kind="feature", name="Find a tool", main=True),
]


def context(tmp_path: Path, *, model: bool = True, pictures: int = 20) -> BookContext:
    folder = RunFolder(tmp_path)
    trace = Trace(folder)
    runner = None
    if model:
        runner = CallRunner(make_client([SEE, DESCRIBE]), run_id="run_layouts")
    limits = BookLimits(
        apps=5, searches=1, searches_extra=0, pages=1, gap_rounds=1, pictures=pictures
    )
    return BookContext(
        work=WorkList(app=AppBrief(), orders=ORDERS, stop=["deposit payment"]),
        limits=limits,
        ports=BookWorld().ports(),
        ask=Asker(runner, folder, trace),
        folder=folder,
        trace=trace,
        today=TODAY,
        label="mock",
    )


async def evidence(ctx: BookContext) -> Evidence:
    """The made-up web's pictures, fetched and saved the way the gathering step leaves them."""
    world = BookWorld()
    ev = Evidence(
        cast=[CastApp(id="X01", name="Toolnest", kind="rival", why="w")],
        pages=[PageNote(id="Q001", url="https://help.toolnest.example/find", title="Find")],
    )
    rows = [
        ("I001", "https://img.store.example/toolnest-1.png", "store", ["S01"]),
        ("I002", "https://help.toolnest.example/img/shed-list.png", "help", ["S01", "F01"]),
        ("I003", "https://ads.adnet.example/banner.png", "help", ["S01"]),
        ("I004", "https://img.store.example/toolnest-2.png", "store", ["S03"]),
    ]
    for pid, url, kind, helps in rows:
        fetched = await world.fetcher.fetch(url)
        note = PictureNote(
            id=pid,
            url=url,
            alt="The list of tools",
            page="Q001",
            app="X01",
            kind=kind,  # type: ignore[arg-type]
            helps=helps,
        )
        assert fetched.picture is not None
        save_picture(ctx.folder, note, fetched.picture, "image/png")
        ev.pictures.append(note)
    return ev


async def test_pictures_become_seen_layouts_and_adverts_are_skipped(tmp_path: Path) -> None:
    ctx = context(tmp_path)
    ev = await evidence(ctx)
    refs = await read_pictures(ctx, ev)
    states = {p.id: p.state for p in ev.pictures}
    assert states["I003"] == "advert"
    # the two "list" drawings are the same file: read once, both marked
    assert states["I001"] == states["I002"] == "read"
    assert "same picture" in ev.pictures[0].reason
    assert [r.id for r in refs] == ["Y01", "Y02"]
    first = refs[0]
    assert (first.mark, first.app, first.source) == ("seen", "X01", "Q001")
    assert first.seen_on == "2026-12-24" and "S01" in first.helps
    assert first.zones[0].from_pct == 0 and first.zones[-1].to_pct == 100
    assert any(line.kind == "picture" and "Y01" in line.refs for line in read_trace(ctx.folder))
    assert not ctx.notes


async def test_the_limit_and_broken_files_are_said(tmp_path: Path) -> None:
    ctx = context(tmp_path, pictures=1)
    ev = await evidence(ctx)
    broken = PictureNote(id="I009", url="u", kind="help", helps=["S01"])
    save_picture(ctx.folder, broken, b"<html>not a picture</html>", "image/png")
    ev.pictures.append(broken)
    await read_pictures(ctx, ev)
    by_id = {p.id: p for p in ev.pictures}
    assert by_id["I002"].state == "read"  # help comes before store
    assert by_id["I009"].state == "not_opened" and "picture file" in by_id["I009"].reason
    assert by_id["I004"].state == "not_opened" and "limit" in by_id["I004"].reason


async def test_without_a_model_nothing_is_seen_and_basics_still_come(tmp_path: Path) -> None:
    ctx = context(tmp_path, model=False)
    ev = await evidence(ctx)
    assert await read_pictures(ctx, ev) == []
    assert {p.state for p in ev.pictures} == {"not_opened"} and ctx.notes
    basics = await fill_layouts(ctx, ev)
    assert [(r.helps, r.mark, r.app) for r in basics] == [
        (["S01"], "basic", ""),
        (["S02"], "basic", ""),
    ]


def find(n: int, app: str, kind: str, fact: str, about: str = "S01") -> FindNote:
    return FindNote(
        find=Find(
            id=f"K00{n}",
            fact=fact,
            quote=fact,
            source=f"Q00{n}",
            app=app,
            kind=kind,  # type: ignore[arg-type]
            about=[about],
        )
    )


async def test_main_screens_are_described_from_words_then_get_a_basic_one(tmp_path: Path) -> None:
    ctx = context(tmp_path)
    ev = Evidence(
        finds=[
            find(1, "X01", "layout", "A search field stands at the top"),
            find(2, "X01", "steps", "Touch a row in the list"),
            find(3, "X02", "layout", "One button lies at the bottom"),
            find(4, "X03", "state", "Nothing found shows a line"),
            find(5, "X01", "layout", "A photo stands at the top", about="S02"),
        ]
    )
    refs = await fill_layouts(ctx, ev)
    s01 = [r for r in refs if r.helps == ["S01"]]
    assert [(r.mark, r.app) for r in s01] == [("described", "X01"), ("described", "X02")]
    assert s01[0].finds == ["K001", "K002"] and s01[0].source == "Q001"
    s02 = [r for r in refs if r.helps == ["S02"]]
    assert [(r.mark, r.app) for r in s02] == [("described", "X01"), ("basic", "")]
    assert not [r for r in refs if "S03" in r.helps]  # not a main screen
    assert len({r.id for r in refs}) == len(refs)


async def test_two_apps_shown_already_need_nothing_more(tmp_path: Path) -> None:
    ctx = context(tmp_path)
    ev = Evidence()
    ev.layouts = [
        basic_layout(ORDERS[0], "Y91").model_copy(update={"mark": "seen", "app": app})
        for app in ("X01", "X02")
    ]
    ev.layouts += [y.model_copy(update={"id": f"{y.id}b", "helps": ["S02"]}) for y in ev.layouts]
    assert await fill_layouts(ctx, ev) == []


def zone(top: int, bottom: int, *whats: str) -> Zone:
    return Zone(
        name="z", from_pct=top, to_pct=bottom, holds=[Part(what=w, place="p") for w in whats]
    )


def test_code_sorts_zones_cuts_overlaps_and_removes_refused_things() -> None:
    body = LayoutBody(
        in_short="A list with a deposit payment button.",
        zones=[
            zone(40, 100, "row", "deposit payment field"),
            zone(0, 50, "title"),
            zone(10, 20, "x"),
        ],
        states=["empty", "deposit payment failed"],
        not_to_take=["Their deposit payment."],
    )
    out = cleaned(body, ["deposit payment"])
    assert out is not None
    assert [(z.from_pct, z.to_pct) for z in out.zones] == [(0, 50), (50, 100)]
    assert [p.what for p in out.zones[1].holds] == ["row"]
    assert out.in_short == "" and out.states == ["empty"]
    assert out.not_to_take == ["Their deposit payment."]
    assert cleaned(LayoutBody(in_short="x", zones=[zone(0, 100)]), []) is None


def test_a_button_keeps_its_place_when_only_its_words_are_refused() -> None:
    button = Part(what="wide button", place="bottom", size="93%", content="reserve with the price")
    body = LayoutBody(
        in_short="A sheet.", zones=[Zone(name="End", from_pct=0, to_pct=100, holds=[button])]
    )
    assert cleaned(body, ["price"]) is None, "nothing else is left to learn from it"
    title = Part(what="title", place="top", content="review booking")
    body = body.model_copy(
        update={"zones": [*body.zones, Zone(name="Head", from_pct=0, to_pct=9, holds=[title])]}
    )
    out = cleaned(body.model_copy(update={"zones": body.zones[::-1]}), ["price"])
    assert out is not None
    kept = out.zones[-1].holds[0]
    assert (kept.what, kept.place, kept.size) == ("wide button", "bottom", "93%")
    assert "price" not in kept.content and kept.content == LEFT_OUT


def test_every_basic_kind_is_a_whole_screen_and_our_screens_find_theirs() -> None:
    assert [kind_for(o)["name"] for o in ORDERS[:3]] == ["List", "Detail", "Settings"]
    for kind in kinds():
        order = Order(id="S99", kind="screen", name=kind["name"])
        layout = basic_layout(order, "Y01")
        assert layout.zones[0].from_pct == 0 and layout.zones[-1].to_pct == 100
        assert all(z.holds for z in layout.zones)
        assert cleaned(layout, []) is not None


def test_a_basic_kind_is_not_chosen_by_what_else_can_be_done_from_a_screen() -> None:
    ways = "; ".join(f"Touch line {n} -> It opens. [S0{n} Other {n}]" for n in range(2, 7))
    text = (
        "What one wants to know here: Does everything work?\n"
        "Shows, in the order of importance: The machines; the closed days of the next 14 days.\n"
        f"What one can do: {ways}\n"
        "Rules: A slot of the calendar has a day, a time and a date."
    )
    house = Order(id="S01", kind="screen", name="House", text=text)
    assert kind_for(house)["name"] == "Overview"
    text = "Shows, in the order of importance: The seven days of the week; the free times of a day."
    assert kind_for(Order(id="S01", kind="screen", name="Plan", text=text))["name"] == "Calendar"


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        (
            b"GIF89a" + (20).to_bytes(2, "little") + (30).to_bytes(2, "little"),
            ("image/gif", 20, 30),
        ),
        (
            b"\xff\xd8\xff\xe0\x00\x04ab\xff\xc0\x00\x11\x08\x00\x1e\x00\x14\x03",
            ("image/jpeg", 20, 30),
        ),
        (
            b"RIFF\x00\x00\x00\x00WEBPVP8X\x0a\x00\x00\x00\x00\x00\x00\x00\x13\x00\x00\x1d\x00\x00",
            ("image/webp", 20, 30),
        ),
        (b"\xff\xd8\xff\xd9", None),
        (b"<svg/>", None),
    ],
)
def test_the_size_is_read_from_the_header(raw: bytes, expected: object) -> None:
    assert sniff(raw) == expected
