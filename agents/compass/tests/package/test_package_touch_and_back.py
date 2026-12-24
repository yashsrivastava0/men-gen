"""What test users broke on the approval page by touching lines again and again (D-285)."""

from __future__ import annotations

from typing import Any

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.domain.events import PackageAction
from mde_compass.domain.package import Finding, Package, ReadingResult
from mde_compass.engine import look_contrast as lc
from mde_compass.engine import look_words
from mde_compass.engine.package_change import ChangePlan, plan_change
from mde_compass.views.package_doc import print_package
from mde_compass.views.package_view import approval_view, plain

from .conftest import CTX, Player


@pytest.fixture
def brief(example: Package) -> Brief:
    return Brief(package=example)


async def _change(brief: Brief, *, earlier: Any = None, **kw: Any) -> ChangePlan:
    do = PackageAction.model_validate({"event_id": "e1", "type": "package_action", **kw})
    assert brief.package is not None
    ports = Player(brief.package).ports
    return await plan_change(brief, do, ports, CTX, turn_id="t1", earlier=earlier)


def _pack(plan: ChangePlan) -> Package:
    assert plan.package is not None, plan.error
    return plan.package


async def test_every_feature_comes_back_as_it_was(brief: Brief) -> None:
    was = brief.package
    assert was is not None
    for card in was.features:
        out = _pack(await _change(brief, action="set_feature", target=card.id, value="later"))
        entry = next(n for n in out.not_included if n.what == card.name)
        gone = brief.model_copy(update={"package": out})
        back = _pack(
            await _change(
                gone,
                earlier={entry.id: (was, out)},
                action="set_feature",
                target=entry.id,
                value="first",
            )
        )
        for name in ("features", "screens", "rules", "messages", "things", "paths", "people"):
            assert [r.id for r in getattr(back, name)] == [r.id for r in getattr(was, name)], (
                card.id,
                name,
            )
        assert {s.id: {a.to for a in s.does} for s in back.screens} == {
            s.id: {a.to for a in s.does} for s in was.screens
        }
        assert "[taken out]" not in print_package(back)


async def test_i_do_not_know_is_no_answer(brief: Brief) -> None:
    assert brief.package is not None
    point = brief.package.open_points[0].id
    for text in ("I don't know", "you decide", "पता नहीं"):
        plan = await _change(brief, action="answer_open", target=point, text=text)
        assert plan.error and not plan.ops
        row = brief.package.assumed[0].id
        plan = await _change(brief, action="assumed", target=row, text=text)
        assert plan.error and not plan.ops


async def test_a_rule_that_still_says_the_old_figure_is_shown(brief: Brief) -> None:
    pack = brief.package
    assert pack is not None
    row, rule = next(
        (a, r)
        for a in pack.assumed
        for r in pack.rules
        if r.id in a.about and any(c.isdigit() for c in r.text)
    )
    said = "At most 93 weeks, and nothing else"
    out = _pack(await _change(brief, action="assumed", target=row.id, text=said))
    now = out.find(rule.id)
    assert now is not None
    left = [f for f in (out.reading.left if out.reading else []) if f.code == "not_followed"]
    assert "93" in now.text or any(rule.id in f.ids for f in left)


async def test_a_name_is_one_short_line(brief: Brief) -> None:
    out = _pack(await _change(brief, action="change_line", target="app.name", text="Tool\n\nBox"))
    assert "Tool Box" in print_package(out).splitlines()[0]
    assert (await _change(brief, action="change_line", target="F01.name", text="x" * 300)).error


async def test_a_mended_fault_leaves_the_page(brief: Brief) -> None:
    pack = brief.package
    assert pack is not None
    pack.reading = ReadingResult(
        left=[
            Finding(code="contradiction", text="two figures", ids=["R01"]),
            Finding(code="contradiction", text="gone", ids=["S99"]),
            Finding(code="contradiction", text="other", ids=["R02"]),
        ]
    )
    out = _pack(await _change(brief, action="change_line", target="R01.text", text="Only 4 a day"))
    assert out.reading is not None
    texts = [f.text for f in out.reading.left]
    assert "two figures" not in texts and "gone" not in texts and "other" in texts


def test_no_record_number_and_no_double_name_on_the_page(brief: Brief) -> None:
    pack = brief.package
    assert pack is not None
    s = pack.screens[0]
    assert plain(pack, f"nothing leads to {s.id} {s.name}") == f'nothing leads to "{s.name}"'
    f = pack.features[0]
    said = plain(pack, f'{s.id} "{s.name}" was refused, but {f.id} says: x')
    assert said == f'"{s.name}" was refused, but "{f.name}" says: x'
    assert approval_view(brief).ready


@pytest.mark.parametrize(
    "text", ["black text on a white background", "white background with black text"]
)
def test_the_word_beside_a_colour_says_what_it_is_of(example: Package, text: str) -> None:
    base = example
    assert base.look.palette is not None
    p = look_words.palette_from_own(text, base.look.palette)
    assert p is not None
    assert lc.luminance(p.ground) > 0.8 and lc.luminance(p.text) < 0.1
    assert p.main == base.look.palette.main


async def test_dark_means_a_dark_ground(brief: Brief) -> None:
    out = _pack(await _change(brief, action="change_look", target="style", text="dark and calm"))
    assert out.look.palette is not None and out.look.style_look is not None
    assert out.look.style_look.dark and lc.luminance(out.look.palette.ground) < 0.2
    assert out.look.style.label == "dark and calm"
