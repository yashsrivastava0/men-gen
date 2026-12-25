"""A book for a part of the app: the rest is known, and neither researched nor called missing."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from support.book_run import export, open_world, with_cast
from support.book_world import BookWorld

from mde_research_agent.book.compose import make_book
from mde_research_agent.book.must_have import must_have_table
from mde_research_agent.book.part import part_of, slice_package
from mde_research_agent.calls.book.features import FeaturesIn, FeaturesOut
from mde_research_agent.domain.book import Find
from mde_research_agent.domain.book_work import FindNote


def test_a_part_keeps_only_what_belongs_to_the_numbers() -> None:
    whole = export()["brief"]["package"]
    pack = slice_package(whole, ["F02", "S03"])
    assert [f["id"] for f in pack["features"]] == ["F02"]
    assert [s["id"] for s in pack["screens"]] == ["S03"]
    assert pack["paths"] == []
    assert pack["look"] == whole["look"] and pack["not_included"] == whole["not_included"]
    assert "F01" not in json.dumps(pack) and "S01" not in json.dumps(pack["screens"])
    assert pack["look_ups"], "the look-up that helps F02 stays"
    assert whole == export()["brief"]["package"], "the input is not changed"
    with pytest.raises(ValueError, match="F99"):
        slice_package(whole, ["F99"])


def test_the_work_list_of_a_part_knows_the_rest() -> None:
    brief = export()["brief"]
    part, work = part_of(brief, ["F02", "S03"])
    assert {o.id for o in work.of("feature", "path", "screen")} == {"F02", "S03"}
    assert "F01" in work.outside and work.outside["F01"] and "F02" not in work.outside
    assert work.package_numbers["F01"] and work.package_numbers["P01"]
    assert len(part["package"]["features"]) == 1 and len(brief["package"]["features"]) > 1


async def test_a_book_for_a_part_says_so_and_calls_nothing_missing_that_was_ordered(
    tmp_path: Path,
) -> None:
    asked: list[FeaturesIn] = []

    def group(inp: FeaturesIn) -> FeaturesOut:
        asked.append(inp)
        return FeaturesOut(rows=[])

    world = open_world(
        tmp_path, web=BookWorld(), overrides={"rsch.book.features": group}, only=["F02", "S03"]
    )
    ev = with_cast(world, "Toolnest")
    fact = "Touch Borrow on the page of the tool."
    ev.finds = [
        FindNote(
            find=Find(id="K001", fact=fact, quote=fact, source="Q001", app="X01", about=["F02"])
        )
    ]
    await must_have_table(world.ctx, ev)
    ours = {f.id: f.says for f in asked[0].ours}
    assert ours["F01"] and ours["F02"], "every feature of the app stands there with its words"
    assert asked[0].paths and all(": " in p and len(p) > 40 for p in asked[0].paths)
    book = await make_book(world.run)
    assert [f.id for f in book.features] == ["F02"] and [s.id for s in book.screens] == ["S03"]
    assert any("Only a part" in n and "F02" in n for n in book.about.notes)
