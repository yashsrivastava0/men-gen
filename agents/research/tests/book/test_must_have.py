"""Step 4: the counts are made by code, and "not seen" is never "not there"."""

from __future__ import annotations

from pathlib import Path

import pytest
from support.book_run import World, open_world, with_cast

from mde_research_agent.book.context import Evidence
from mde_research_agent.book.must_have import level_of, must_have_table, with_all_finds
from mde_research_agent.calls.book.features import FeatureRow, FeaturesIn, FeaturesOut
from mde_research_agent.domain.book import Find, FindKind, MustHaveRow
from mde_research_agent.domain.book_work import FindNote


def find(n: int, app: str, fact: str, about: list[str], kind: FindKind = "steps") -> FindNote:
    return FindNote(
        find=Find(
            id=f"K{n:03d}", fact=fact, quote=fact, source="Q001", app=app, about=about, kind=kind
        )
    )


def seen(world: World) -> Evidence:
    ev = with_cast(world, "Toolnest", "Borrowbarn", "Shelfwise", "Pedalpoint")
    ev.finds = [
        find(1, "X01", "Touch Borrow on the page of the tool.", ["F02"]),
        find(2, "X02", "Touch Scan and hold the phone over the code.", ["F02"]),
        find(3, "X03", "Touch Keep longer on the card.", []),
        find(4, "X04", "Touch the part of the bike that is broken.", ["F03"]),
        find(5, "X01", "The app looks lovely.", ["F02"], "praise"),
        find(6, "X01", "Write a direct message to a neighbour.", []),
    ]
    return ev


async def test_rows_are_counted_and_compared_with_the_package(tmp_path: Path) -> None:
    def group(inp: FeaturesIn) -> FeaturesOut:
        by_text = {x.says: x.n for x in inp.lines}
        assert "The app looks lovely." not in by_text, "praise shows no feature"
        n = {k.split(" ")[1]: v for k, v in by_text.items()}
        return FeaturesOut(
            rows=[
                FeatureRow(
                    feature="Borrow a thing",
                    lines=[n["Borrow"], n["Scan"], 999],
                    ours=["F02", "F77"],
                ),
                FeatureRow(feature="Keep a loan longer", lines=[n["Keep"]], ours=[]),
                FeatureRow(feature="Direct messages", lines=[n["a"]], ours=["F01"]),
                FeatureRow(
                    feature="Reserve a tool for later", lines=[n["Keep"], n["Borrow"]], ours=[]
                ),
                FeatureRow(feature="Nothing shows it", lines=[1000], ours=[]),
            ]
        )

    world = open_world(tmp_path, overrides={"rsch.book.features": group})
    rows = {r.feature: r for r in await must_have_table(world.ctx, seen(world))}
    borrow = rows["Borrow a thing"]
    assert (borrow.seen_in, borrow.not_seen_in, borrow.of) == (["X01", "X02"], ["X03", "X04"], 4)
    assert (borrow.level, borrow.ours, borrow.ours_ids) == ("must", "there", ["F02"])
    assert borrow.finds == ["K001", "K002"]
    assert rows["Keep a loan longer"].ours == "missing"
    assert rows["Keep a loan longer"].level == "special"
    assert rows["Direct messages"].ours == "refused", "refused wins, whatever the model matched"
    assert rows["Reserve a tool for later"].ours == "later"
    assert "Nothing shows it" not in rows


async def test_the_mock_groups_only_by_our_own_features(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    rows = await must_have_table(world.ctx, seen(world))
    assert {r.feature for r in rows} == {
        "Borrow a tool",
        "Bring a tool back and say if it is damaged",
    }


async def test_no_app_or_no_find_no_table(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    assert await must_have_table(world.ctx, Evidence()) == []
    assert await must_have_table(world.ctx, with_cast(world, "Toolnest")) == []
    assert world.gateway.calls == []


@pytest.mark.parametrize(
    ("n", "of", "level"),
    [
        (1, 1, "special"),
        (1, 2, "special"),
        (2, 2, "must"),
        (2, 4, "must"),
        (2, 5, "common"),
        (3, 5, "must"),
    ],
)
def test_levels(n: int, of: int, level: str) -> None:
    assert level_of(n, of) == level


async def test_later_things_refused_things_and_rules_have_numbers_too(tmp_path: Path) -> None:
    asked: list[FeaturesIn] = []

    def group(inp: FeaturesIn) -> FeaturesOut:
        asked.append(inp)
        names = {"A": ["later1"], "B": ["refused1"], "C": [inp.rules[0].split()[0]], "D": ["R99"]}
        return FeaturesOut(
            rows=[
                FeatureRow(feature=f"Something {word} quite else", lines=[1], ours=ids)
                for word, ids in names.items()
            ]
        )

    world = open_world(tmp_path, overrides={"rsch.book.features": group})
    rows = await must_have_table(world.ctx, seen(world))
    assert {r.feature.split()[1]: r.ours for r in rows} == {
        "A": "later",
        "B": "refused",
        "C": "there",
        "D": "missing",
    }
    assert asked[0].later[0].startswith("later1 ") and asked[0].refused[0].startswith("refused1 ")


async def test_an_app_nobody_could_read_is_not_counted(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    ev = seen(world)
    ev.finds = [n for n in ev.finds if n.find.app in ("X01", "X02")]
    rows = await must_have_table(world.ctx, ev)
    assert rows and {r.of for r in rows} == {2}
    assert not {x for r in rows for x in r.not_seen_in} & {"X03", "X04"}


async def test_the_paths_and_the_whole_app_can_already_have_it(tmp_path: Path) -> None:
    """A thing that stands in the steps of a path, or holds for the whole app, is not missing."""
    asked: list[FeaturesIn] = []

    def group(inp: FeaturesIn) -> FeaturesOut:
        asked.append(inp)
        named = {"Alpha": ["P01"], "Beta": ["APP"], "Gamma": ["P99"]}
        return FeaturesOut(
            rows=[
                FeatureRow(feature=f"Something {word} quite else", lines=[1], ours=ids)
                for word, ids in named.items()
            ]
        )

    world = open_world(tmp_path, overrides={"rsch.book.features": group})
    world.ctx.work.app.offline = ["Without internet the list opens as it was."]
    rows = {r.feature.split()[1]: r for r in await must_have_table(world.ctx, seen(world))}
    assert (rows["Alpha"].ours, rows["Alpha"].ours_ids) == ("there", ["P01"])
    assert (rows["Beta"].ours, rows["Beta"].ours_ids) == ("there", ["APP"])
    assert rows["Gamma"].ours == "missing"
    path = world.ctx.work.of("path")[0]
    assert asked[0].paths[0].startswith(f"{path.id} {path.name}: ") and "1." in asked[0].paths[0]
    assert asked[0].whole == ["APP: Without internet the list opens as it was."]


def test_an_app_with_a_fact_on_the_same_feature_is_not_called_not_seen() -> None:
    """The table is older than the last facts. A fact that uses the words of the row takes its app out of "not seen"; a
    fact on the same number about something else, and a complaint, do not."""

    def row(feature: str, ours: list[str]) -> MustHaveRow:
        return MustHaveRow(
            feature=feature,
            level="special",
            seen_in=["X01"],
            not_seen_in=["X02", "X03", "X04"],
            of=4,
            ours="there",
            ours_ids=ours,
        )

    finds = [
        find(7, "X02", "The app cancels a loan with one touch.", ["F02"]),
        find(8, "X03", "The list shows who has the thing.", ["F02"]),
        find(9, "X04", "I cannot cancel anything.", ["F02"], "problem"),
        find(10, "X03", "Cancel the order in the shop.", ["F09"]),
    ]
    cancel, borrow = with_all_finds(
        [row("Cancel a loan", ["F02"]), row("Borrow a thing", ["F02", "R01"])],
        (n.find for n in finds),
    )
    assert (cancel.seen_in, cancel.maybe_in, cancel.not_seen_in) == (
        ["X01"],
        ["X02"],
        ["X03", "X04"],
    )
    assert cancel.maybe_finds == ["K007"]
    assert borrow.maybe_in == ["X03"], "the word thing stands in both"
