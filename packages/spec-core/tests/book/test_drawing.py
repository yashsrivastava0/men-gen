"""The drawing: honest, the same every time, nothing foreign in it, and readable for every script."""

from __future__ import annotations

import re
from pathlib import Path
from typing import get_args
from xml.etree import ElementTree

import pytest

from mde_spec_core.book import Book, loads
from mde_spec_core.book.drawing import draw_layout
from mde_spec_core.book.look_colours import grow
from mde_spec_core.book.looks import Look
from mde_spec_core.book.screens import DrawnAs, Layout, Placed, ScreenBrief, Zone
from mde_spec_core.book.works import Person

EXAMPLE = loads(
    (Path(__file__).parents[1] / "fixtures" / "book" / "appendix-a.json").read_text(
        encoding="utf-8"
    )
)
SVG = "{http://www.w3.org/2000/svg}"


def words(svg: str) -> str:
    root = ElementTree.fromstring(svg)  # noqa: S314 - our own drawing
    return " ".join("".join(t.itertext()) for t in root.iter(f"{SVG}text"))


def one(*parts: Placed, name: str = "things", stays: bool = False, **k: object) -> Layout:
    zone = Zone(name=name, from_percent=0, to_percent=100, parts=list(parts), stays=stays)
    return Layout(id="SCR-001.layout.A", name="A", idea="x", zones=[zone], **k)  # type: ignore[arg-type]


def put(component: str, content: str = "", place: str = "", **k: object) -> Placed:
    return Placed(component=component, content=content, place=place, **{"width_percent": 90, **k})  # type: ignore[arg-type]


LOOK = Look(number=1, name="a", idea="b", colours=grow({"ground": "#F4F7FA", "text": "#17212B", "main": "#1D4E89"}), corner_points=6)  # fmt: skip


@pytest.mark.parametrize("dark", [False, True])
@pytest.mark.parametrize("n", [0, 1, 2])
def test_the_layouts_of_the_example(n: int, dark: bool) -> None:
    layout, look = EXAMPLE.screen_looks[0].layouts[n], EXAMPLE.looks[0]
    svg = draw_layout(EXAMPLE, "SCR-003", layout, look, dark=dark)
    assert svg == draw_layout(EXAMPLE, "SCR-003", layout, look, dark=dark)
    root = ElementTree.fromstring(svg)  # noqa: S314 - our own drawing
    assert root.get("viewBox") == "0 0 390 844"
    colours = {c.role: (c.dark if dark else c.light) for c in look.colours}
    assert colours["ground"] in svg and colours["main"] in svg
    seen = words(svg)
    main = next(p for z in layout.zones for p in z.parts if p.component == "MainButton")
    assert main.content in seen
    assert "…" not in seen  # nothing of the example is cut


def test_what_opens_later_is_named_and_not_drawn() -> None:
    svg = draw_layout(Book(), "SCR-001", one(put("ItemRow", "A drill"), put("TakeSheet", "For how long?", "a sheet from below")), LOOK)  # fmt: skip
    assert "For how long?" not in words(svg)
    assert "For how long?" in svg.partition("<desc>")[2].partition("</desc>")[0]


def test_nothing_foreign_gets_into_the_picture() -> None:
    bad = '<script>alert(1)</script><image href="https://x.example/a.png"/>&"\u0000\u202e'
    parts = [put(c, bad) for c in ("Title", "TakeButton", "ItemRow", "Tag", "Notice", "CodeField", "ItemPicture", "Counter")]  # fmt: skip
    layout = one(*parts)
    layout.name = layout.idea = bad
    svg = draw_layout(Book(), "SCR-001", layout, LOOK)
    tags = {e.tag.removeprefix(SVG) for e in ElementTree.fromstring(svg).iter()}  # noqa: S314
    assert tags <= {"svg", "title", "desc", "g", "rect", "circle", "polyline", "text", "tspan", "clipPath"}  # fmt: skip
    assert "href" not in re.sub(r">[^<]*<", "><", svg)
    assert not re.search(r"\son\w+=", re.sub(r">[^<]*<", "><", svg))


def test_long_words_never_leave_the_phone() -> None:
    long = "Unverwechselbarkeitsprüfungsbescheinigungsausgabestelle " * 6
    svg = draw_layout(Book(), "SCR-001", one(put("Title", long, text_role="title"), put("TakeButton", long)), LOOK)  # fmt: skip
    assert "…" in words(svg)
    for t in ElementTree.fromstring(svg).iter(f"{SVG}text"):  # noqa: S314
        size, text = float(t.get("font-size", "0")), "".join(t.itertext())
        assert len(text) * size * 0.4 < 390


@pytest.mark.parametrize("kind", get_args(DrawnAs))
def test_no_part_is_too_small_or_too_empty_to_be_drawn(kind: str) -> None:
    """An empty tag in a narrow place ended a finished run of twenty screens at the very last step."""
    for content in ("", " ", ";", "a; ; b", "Rye loaf, 2 of them; Roll", "x" * 400):
        for wide in (1, 8, 40, 100):
            for text_role in ("", "display", "small"):
                part = put("Tag", content, width_percent=wide, drawn_as=kind, text_role=text_role)
                for layout in (one(part), one(part, part, part, stays=True)):
                    svg = draw_layout(Book(), "SCR-001", layout, LOOK)
                    assert not re.search(r"\b(nan|inf)\b", svg)
                    # what says nothing is not cut off either; a button without words shows the name of its part
                    assert "…" not in words(svg) or content.strip() or kind == "button"


def test_the_main_places_stand_at_the_foot_when_the_layout_says_so() -> None:
    book = Book()
    book.briefs = [ScreenBrief(id="SCR-001", name="Shelf"), ScreenBrief(id="SCR-002", name="Mine")]
    book.people = [Person(id="ROL-001", name="Neighbour", main_places=["SCR-001", "SCR-002"])]
    row = put("ItemRow", "A drill")
    assert "Mine" in words(draw_layout(book, "SCR-001", one(row, bar="two places at the foot"), LOOK))  # fmt: skip
    assert "Mine" not in words(draw_layout(book, "SCR-001", one(row, bar="none"), LOOK))


def test_right_to_left_is_mirrored() -> None:
    layout = one(put("BackArrow", "", "left", width_percent=12, height_points=48), stays=True)
    book = Book()
    left = draw_layout(book, "SCR-001", layout, LOOK)
    book.meta.language = "ar"
    right = draw_layout(book, "SCR-001", layout, LOOK)
    arrow = r'<polyline points="([\d.]+),'
    assert float(re.findall(arrow, left)[0]) < 100 < 290 < float(re.findall(arrow, right)[0])
    assert 'direction="rtl"' in right and 'direction="rtl"' not in left


def test_a_named_colour_that_is_hard_to_see_gets_an_edge_and_no_letters() -> None:
    colours = grow({"ground": "#FFFFFF", "text": "#141414", "main": "#FFC800"}, keep=["main"], said=["main"])  # fmt: skip
    look = Look(number=1, name="a", idea="b", colours=colours)
    svg = draw_layout(Book(), "SCR-001", one(put("Title", "New today", colour_role="main"), put("TakeButton", "Take it", height_points=52)), look)  # fmt: skip
    assert re.search(r'<rect [^>]*fill="#FFC800" stroke="#141414"', svg)
    assert not re.search(r'<text [^>]*fill="#FFC800"', svg)


@pytest.mark.parametrize("look", [None, LOOK])
def test_thin_layouts_still_give_a_picture(look: Look | None) -> None:
    for layout in (one(), one(put("Something")), Layout(id="SCR-001.layout.A", name="A", idea="")):
        assert ElementTree.fromstring(draw_layout(Book(), "SCR-001", layout, look)) is not None  # noqa: S314  # fmt: skip


def test_the_writer_says_what_a_piece_looks_like_and_when_it_stands_there() -> None:
    """With ``drawn_as`` the writer decides, not the name. A piece with ``only_when`` is not in the picture of the usual
    case, but named in its description."""

    def drawn(**more: str) -> str:
        return draw_layout(EXAMPLE, "SCR-003", one(put("Thing", "Bring it back", "left", **more)), LOOK)  # fmt: skip

    kinds = ("text", "button", "field", "message", "tag", "picture")
    assert len({drawn(drawn_as=k) for k in kinds}) == len(kinds)
    away = drawn(only_when="nobody is signed in; instead of Take it")
    assert "Bring it back" in away and "Bring it back" not in words(away)
    assert "Bring it back" in words(drawn())


def test_two_drawings_in_one_page_do_not_cut_each_other_off() -> None:
    """A name inside a drawing counts for the whole page it is put into."""
    layouts, look = EXAMPLE.screen_looks[0].layouts, EXAMPLE.looks[0]
    drawn = [draw_layout(EXAMPLE, "SCR-003", x, y, dark=d) for x in layouts for y in (look, None) for d in (False, True)]  # fmt: skip
    ids = [set(re.findall(r'<clipPath id="([^"]+)"', x)) for x in drawn]
    assert any(ids) and sum(map(len, ids)) == len(set().union(*ids))
    assert all(set(re.findall(r"url\(#([^)]+)\)", x)) == y for x, y in zip(drawn, ids, strict=True))
