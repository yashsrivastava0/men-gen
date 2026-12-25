"""Step 4: what most of the apps have, and what our app says about it."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from support.book_run import open_run

from mde_research_agent.book.must_haves import count_must_haves, level_of
from mde_research_agent.book.orders import make_orders
from mde_research_agent.calls.base import RunResult
from mde_research_agent.calls.book.features import CALL_ID, FeaturesOut, GroupOut
from mde_research_agent.domain.book import AppFeature, AppProfile
from mde_research_agent.domain.book_run import BookState, CastApp

NAMES = {"X01": "Alpha", "X02": "Beta", "X03": "Gamma", "X04": "Delta"}


def state_with(**features: list[str]) -> BookState:
    """Apps X01.. with these features each."""
    return BookState(
        cast=[CastApp(id=i, name=NAMES[i], kind="rival", why="") for i in features],
        profiles=[
            AppProfile(
                id=i,
                name=NAMES[i],
                kind="rival",
                why="",
                features=[AppFeature(name=n) for n in names],
            )
            for i, names in features.items()
        ],
    )


async def table_of(folder: Path, state: BookState, *groups: GroupOut) -> BookState:
    """The table, with these groups as the answer of the model (none given: the mock)."""
    ctx = open_run(folder)
    state.orders, state.stop = make_orders(ctx)
    if groups:

        async def answer(cs: Any, inp: Any, **more: Any) -> RunResult[Any]:
            assert cs.id == CALL_ID
            return RunResult(output=FeaturesOut(groups=list(groups)))

        ctx.call = answer  # type: ignore[method-assign]
    await count_must_haves(ctx, state)
    return state


async def test_code_counts_the_apps_and_sets_the_level(tmp_path: Path) -> None:
    state = state_with(
        X01=["Search the shelf", "Reminder"], X02=["Search", "Wait in line"], X03=["Search field"]
    )
    await table_of(
        tmp_path,
        state,
        GroupOut(name="Wait in line", members=[4], ours=[]),
        GroupOut(name="Search", members=[1, 3, 5, 5, 99], ours=["F01", "F77"]),
        GroupOut(name="Reminder", members=[2, 1], ours=["F04"]),
    )
    first, *rest = state.must_haves
    assert (first.feature, first.seen_in, first.of) == ("Search", ["X01", "X02", "X03"], 3)
    assert (first.level, first.ours, first.numbers) == ("must_have", "there", ["F01"])
    assert {m.feature: (m.level, m.ours) for m in rest} == {
        "Wait in line": ("special", "missing"),
        "Reminder": ("special", "there"),
    }


async def test_a_refused_feature_is_marked_refused_whatever_the_model_says(tmp_path: Path) -> None:
    state = state_with(X01=["Stars for neighbours", "Photo of damage"], X02=["Ratings of people"])
    await table_of(
        tmp_path,
        state,
        GroupOut(name="Stars", members=[1, 3], ours=["F01"]),
        GroupOut(name="Photos of damage", members=[2], ours=["N03"]),
    )
    by_name = {m.feature: m for m in state.must_haves}
    assert by_name["Stars"].ours == "refused" and by_name["Stars"].numbers == []
    assert by_name["Photos of damage"].ours == "later"
    assert by_name["Photos of damage"].numbers == ["N03"]


async def test_a_name_the_model_forgot_is_still_in_the_table(tmp_path: Path) -> None:
    state = state_with(X01=["Search", "Lend a key"])
    await table_of(tmp_path, state, GroupOut(name="Search", members=[1], ours=[]))
    assert [m.feature for m in state.must_haves] == ["Search", "Lend a key"]


async def test_without_profiles_the_table_is_empty_and_nobody_is_asked(tmp_path: Path) -> None:
    assert (await table_of(tmp_path, BookState())).must_haves == []


def test_levels() -> None:
    assert [level_of(n, 5) for n in (1, 2, 3, 4, 5)] == [
        "special", "common", "common", "must_have", "must_have",
    ]  # fmt: skip
    assert level_of(1, 1) == "special"  # one app is no proof
    assert level_of(2, 2) == "must_have"
