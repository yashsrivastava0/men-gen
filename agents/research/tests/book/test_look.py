"""The look directions: contrast, typefaces, the user's colours and a refused dark look are judged by code."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest
from book.test_sheets_doubles import Scripted, run_with
from support.book_world import tool_shelf_export

from mde_research_agent.book import colour
from mde_research_agent.book.look import allowed_faces, dark_refused, typeface, write_look
from mde_research_agent.book.setup import read_book_input
from mde_research_agent.calls.book.look import LookIn, LookOut, mock_look
from mde_research_agent.domain.book import Palette


def _export(**look: Any) -> dict[str, Any]:
    export = tool_shelf_export()
    export["brief"]["package"]["look"].update(look)
    return export


def _pack(export: dict[str, Any]) -> Any:
    given = read_book_input(export)
    assert given is not None
    return given.pack


def _said(text: str) -> dict[str, str]:
    return {"text": text, "mark": "said"}


async def test_three_complete_directions_in_the_frame_of_the_user(tmp_path: Path) -> None:
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner)
    look = await write_look(ctx, state)
    assert [d.id for d in look.directions] == ["D01", "D02", "D03"]
    assert len(runner.inputs("look")) == 1  # nothing to mend
    assert look.colours_open is False
    for d in look.directions:
        assert d.light.main == "#1F6F4A" and colour.unreadable(d.light) == []
        assert d.dark is not None and colour.unreadable(d.dark) == []
        assert d.typefaces and all(t.scripts == ["Latin"] for t in d.typefaces)
        assert (
            d.idea and d.shapes and d.density and d.pictures and d.icons and d.motion and d.moment
        )
    assert look.all_do and all(x.finds for x in look.all_do)


async def test_a_weak_answer_is_sent_back_once_with_its_problems(tmp_path: Path) -> None:
    def weak(inp: LookIn) -> LookOut:
        out = mock_look(inp)
        out.directions[0].light.quiet_text = "#D0D0D0"
        out.directions[1].typefaces[0].family = "No Such Face"
        out.directions[2].light.main = "#C2185B"
        return out

    runner = Scripted(look=[weak, mock_look])
    ctx, state = await run_with(tmp_path, runner)
    look = await write_look(ctx, state)
    first, second = runner.inputs("look")
    assert first.problems == []
    said = "\n".join(second.problems)
    assert "quiet_text" in said and "contrast" in said
    assert "No Such Face" in said
    assert "leaves the user's colours" in said
    assert second.before and "PROBLEMS" in "\n".join(second.text)
    assert colour.unreadable(look.directions[0].light) == []


async def test_what_is_still_wrong_is_not_replaced_silently(tmp_path: Path) -> None:
    def weak(inp: LookIn) -> LookOut:
        out = mock_look(inp)
        out.directions[1].typefaces[0].family = "No Such Face"
        return out

    runner = Scripted(look=weak)
    ctx, state = await run_with(tmp_path, runner)
    look = await write_look(ctx, state)
    assert len(runner.inputs("look")) == 2  # one repair, no loop
    assert look.directions[1].typefaces[0].family == "No Such Face"
    assert look.directions[1].typefaces[0].scripts == []


@pytest.mark.parametrize(
    ("avoid", "refused"),
    [
        ("Nothing dark, no shop look.", True),
        ("No dark ground", True),
        ("Dark mode", True),
        ("No dark green letters", False),
        ("Nothing that looks like a shop.", False),
        ("Keine dunklen Seiten", True),
        ("Pas de fond sombre", True),
    ],
)
def test_a_dark_look_is_refused_in_words(avoid: str, refused: bool) -> None:
    assert dark_refused(_pack(_export(avoid=[_said(avoid)]))) is refused


async def test_no_dark_palette_when_the_user_refused_one(tmp_path: Path) -> None:
    def dark_anyway(inp: LookIn) -> LookOut:
        assert inp.dark_refused
        return mock_look(inp.model_copy(update={"dark_refused": False}))

    export = _export(avoid=[_said("No dark mode")])
    ctx, state = await run_with(tmp_path, Scripted(look=dark_anyway), export=export)
    look = await write_look(ctx, state)
    assert [d.dark for d in look.directions] == [None, None, None]


async def test_a_package_without_a_look_leaves_the_colours_open(tmp_path: Path) -> None:
    export = tool_shelf_export()
    del export["brief"]["package"]["look"]
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner, export=export)
    look = await write_look(ctx, state)
    assert look.colours_open and look.frame
    assert len(look.directions) == 3
    assert runner.inputs("look")[0].palette == {}


async def test_two_scripts_leave_only_typefaces_that_write_both(tmp_path: Path) -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["app"]["languages"] = _said("Greek and English")
    runner = Scripted()
    ctx, state = await run_with(tmp_path, runner, export=export)
    look = await write_look(ctx, state)
    offered = {n for t in runner.inputs("look")[0].typefaces for n in t.names}
    assert "Abel" not in offered and "Alegreya Sans" in offered  # Latin alone; Latin and Greek
    assert all(set(t.scripts) == {"Greek", "Latin"} for d in look.directions for t in d.typefaces)
    assert typeface("abel", ["Latin"]) == ("Abel", ("Latin",))
    assert typeface("Abel", ["Latin", "Greek"]) is None
    assert (
        len(allowed_faces(["Latin"])) > len([x for x in allowed_faces(["Ethiopic"]) if x.names]) - 1
    )


async def test_without_a_model_there_is_a_frame_and_no_invented_direction(tmp_path: Path) -> None:
    ctx, state = await run_with(tmp_path, model=False)
    look = await write_look(ctx, state)
    assert look.directions == [] and look.frame
    facts = {f.fact for f in state.finds}
    assert look.all_do and all(x.text in facts for x in look.all_do)


def test_colours() -> None:
    p = Palette(
        ground="#FFFFFF", card="#FFFFFF", text="#111111", quiet_text="#AAAAAA", main="#1F6F4A",
        text_on_main="#1F6F4A", second="#EEEEEE", text_on_second="#111111", line="#DDDDDD",
        good="#1B6B3A", warning="#9C2F14",
    )  # fmt: skip
    assert {t for t, _, _ in colour.unreadable(p)} == {"quiet_text", "text_on_main"}
    fixed = colour.mended(p)
    assert fixed is not None and colour.unreadable(fixed) == []
    assert (fixed.text, fixed.main) == (p.text, p.main)  # only what was weak has moved
    assert colour.broken(p.model_copy(update={"line": "grey"})) == ["line"]
    assert colour.mended(p.model_copy(update={"line": "grey"})) is None
    assert round(colour.contrast("#000000", "#FFFFFF")) == 21
    assert colour.hue_apart("#808080", ["#1F6F4A"]) is None
    near, far = colour.hue_apart("#2F8F5A", ["#1F6F4A"]), colour.hue_apart("#C2185B", ["#1F6F4A"])
    assert near is not None and far is not None and near < 10 < 90 < far


async def test_the_look_is_made_of_what_our_screens_show_and_a_refused_thing_is_named(
    tmp_path: Path,
) -> None:
    def names_it(inp: LookIn) -> LookOut:
        out = mock_look(inp)
        out.directions[0].components.append(f"A row for {refused[0]}")
        return out

    runner = Scripted(look=[names_it, mock_look])
    ctx, state = await run_with(tmp_path, runner)
    refused = ctx.pack.refused()
    await write_look(ctx, state)
    first, second = runner.inputs("look")
    main = next(o for o in state.orders if o.main and o.kind == "screen")
    shown = ctx.pack.find(main.id).shows[0].text  # type: ignore[union-attr]
    assert main.name in first.screens and shown in first.screens
    [problem] = second.problems
    assert refused[0] in problem and "A row for" in problem
