"""A run that builds on an earlier one: what makes an order new, and what the sheets that stay bring along."""

from __future__ import annotations

import asyncio
import json
import re
import shutil
from pathlib import Path
from typing import Any

import pytest
from support.book_run import open_run
from support.book_world import BookWorld, tool_shelf_export

from mde_core.errors import BudgetExceeded
from mde_research_agent.book.cli import write_book
from mde_research_agent.book.director import _in_place, run_book
from mde_research_agent.book.earlier import starting_state, take_over
from mde_research_agent.book.finds import UNCHECKED
from mde_research_agent.book.layouts import SEEN_FILE
from mde_research_agent.book.pool_files import LOOKED_AT, looked_at
from mde_research_agent.book.steps import StepStore
from mde_research_agent.book.trace import read_trace
from mde_research_agent.domain.book import (
    BOOK_FILE,
    Contradiction,
    FeatureSheet,
    Side,
    sheets_of,
)
from mde_research_agent.domain.book_run import BuilderQuestion, SheetSet

PLACED = {"F02", "content", "L01"}  # F02 speaks of a price


def package(place: str = "Norway, one street in Oslo.", languages: str = "English only.") -> dict[str, Any]:  # fmt: skip
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    pack["app"]["place"] = {"text": place, "mark": "said"}
    pack["app"]["languages"] = {"text": languages, "mark": "said"}
    pack["features"][1]["sentence"]["text"] = "Borrow a tool for a price per day."
    return export


def with_a_queue(export: dict[str, Any], *, main: bool = False) -> dict[str, Any]:
    """The same package with a fifth feature on a screen of its own."""
    pack, more = export["brief"]["package"], tool_shelf_export()["brief"]["package"]
    f, sc = more["features"][2], more["screens"][1]
    f |= {"id": "F05", "name": "Wait in line", "screens": ["S05"], "rules": [], "needs": [], "remembers": []}  # fmt: skip
    f["sentence"]["text"] = "Whoever wants a tool that is out joins a queue."
    sc |= {"id": "S05", "name": "Queue", "features": ["F05"], "comes_from": [], "does": [], "rules": []}  # fmt: skip
    sc |= {"main_place": 5 if main else 0}
    sc["purpose"]["text"] = "Who waits for this tool before me?"
    pack["features"].append(f)
    pack["screens"].append(sc)
    return export


# ceilings for the made-up web: with more, other questions find its pages first
FEW = {"searches": 120, "pages": 200}


@pytest.fixture(scope="module")
def norway(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """A finished run for one street in Norway. Nobody may change it: a test that has to takes a copy."""
    folder = tmp_path_factory.mktemp("norway")
    out = asyncio.run(run_book(open_run(folder, export=package(), limits=FEW)))
    assert out.book is not None
    write_book(folder, out.book)
    return folder


def changed(folder: Path, earlier: Path, export: dict[str, Any]) -> set[str]:
    """The orders a later run has to work on. The build hints are left out: the made-up web has none, so they are always open."""
    ctx = open_run(folder, export=export, earlier=earlier)
    later = take_over(ctx, StepStore(ctx.folder))
    assert later is not None
    return set(later.changed) - {"hints"}


def old_stamps(source: Path, target: Path) -> Path:
    """The run as it was saved before the stamps named languages and place."""
    shutil.copytree(source, target)
    for path in (StepStore(target).path("orders"), target / BOOK_FILE):
        text = path.read_text(encoding="utf-8")
        assert re.search(r'"stamp": "\w{16}-\w{8}', text)
        path.write_text(re.sub(r'("stamp": "\w{16})[-\w]*', r"\1", text), encoding="utf-8")
    return target


# --- another place, another language ----------------------------------------------------------------------------------------
@pytest.mark.parametrize("saved_before", [False, True])
def test_the_same_app_keeps_every_sheet(tmp_path: Path, norway: Path, saved_before: bool) -> None:
    earlier = old_stamps(norway, tmp_path / "old") if saved_before else norway
    told = package(
        "One street in Oslo, Norway.", "English, nothing else."
    )  # the same in other words
    assert changed(tmp_path / "a", earlier, told) == set()
    assert changed(tmp_path / "b", earlier, with_a_queue(package())) == {"F05", "S05"}


@pytest.mark.parametrize("saved_before", [False, True])
def test_other_languages_make_every_order_new(
    tmp_path: Path, norway: Path, saved_before: bool
) -> None:
    earlier = old_stamps(norway, tmp_path / "old") if saved_before else norway
    greek = package(languages="Greek and English.")
    got = changed(tmp_path / "new", earlier, greek)
    assert got == {o.id for o in starting_state(tmp_path / "new").orders} - {"hints"}


@pytest.mark.parametrize("saved_before", [False, True])
def test_another_place_makes_the_orders_new_whose_answer_belongs_to_a_place(
    tmp_path: Path, norway: Path, saved_before: bool
) -> None:
    earlier = old_stamps(norway, tmp_path / "old") if saved_before else norway
    assert changed(tmp_path / "new", earlier, package("Greece, one street in Athens.")) == PLACED


def test_another_town_of_the_same_country_is_another_place(tmp_path: Path, norway: Path) -> None:
    assert changed(tmp_path / "a", norway, package("Norway, one street in Bergen.")) == PLACED
    # the book of an old run names only the country: then the sheets stay
    earlier = old_stamps(norway, tmp_path / "old")
    assert changed(tmp_path / "b", earlier, package("Norway, one street in Bergen.")) == set()


def test_an_old_run_without_a_book_keeps_its_sheets_and_says_so(
    tmp_path: Path, norway: Path
) -> None:
    earlier = old_stamps(norway, tmp_path / "old")
    (earlier / BOOK_FILE).unlink()
    assert changed(tmp_path / "new", earlier, package("Greece, one street in Athens.")) == set()
    said = [x.came_out for x in read_trace(tmp_path / "new") if x.name == "earlier"]
    assert [s for s in said if "does not say its languages and its country" in s]


async def test_after_a_move_nobody_works_with_what_was_found_for_the_old_place(
    tmp_path: Path, norway: Path
) -> None:
    before = StepStore(norway).load_all()
    asked = {q.id for q in before.questions if any("norway" in s.query for s in q.searches)}
    assert asked
    world = BookWorld.made_up()
    export = package("Greece, one street in Athens.")
    out = await run_book(open_run(tmp_path, world=world, export=export, earlier=norway, limits=FEW))
    assert out.book is not None and out.book.country.casefold() == "greece"
    queries = [r.query.casefold() for r in world.searches]
    assert [q for q in queries if "greece" in q] and not [q for q in queries if "norway" in q]
    begun = starting_state(tmp_path)  # later a new question may find the same thing again
    assert [f for f in begun.finds if f.question in asked]
    assert all(not PLACED & set(f.orders) for f in begun.finds if f.question in asked)
    assert all(not q.orders for q in out.state.questions if q.id in asked)
    assert [f.id for f in out.state.finds[: len(before.finds)]] == [f.id for f in before.finds]
    assert out.state.sheets.sheet("F01") == before.sheets.sheet("F01")


async def test_the_content_is_written_in_the_new_language(tmp_path: Path, norway: Path) -> None:
    export = package(languages="Greek and English.")
    out = await run_book(open_run(tmp_path, export=export, earlier=norway))
    assert out.book is not None and "el" in {c.language for c in out.book.content}


# --- what the sheets that stay bring along ------------------------------------------------------------------------------------
async def test_the_open_points_of_the_sheets_that_stay_stay(tmp_path: Path, norway: Path) -> None:
    before = StepStore(norway).load_all()
    ctx = open_run(tmp_path, export=with_a_queue(package()), earlier=norway)
    out = await run_book(ctx)
    assert out.book is not None
    old = [q for q in before.builder_last if out.state.sheets.sheet(q.order)]
    assert old and out.state.builder_last[: len(old)] == old
    assert {q.order for q in out.state.builder_last[len(old) :]} <= {"F05", "S05"}
    points = {s.number: [p.question for p in s.open_points] for s in sheets_of(out.book)}
    assert all(q.text in points[q.order] for q in old)


async def test_a_new_draft_does_not_carry_the_questions_about_the_old_sheet(
    tmp_path: Path, norway: Path
) -> None:
    earlier = shutil.copytree(norway, tmp_path / "old")
    store = StepStore(earlier)
    state = store.load_all()
    rows = [BuilderQuestion(order=n, text=f"What about {n}?", answer_by="spec") for n in ("F01", "F03")]  # fmt: skip
    store.save("enhance", state.model_copy(update={"builder_last": rows}))
    export = package()
    export["brief"]["package"]["features"][0]["sentence"]["text"] = "All tools of the street, by name."  # fmt: skip
    ctx = open_run(tmp_path / "new", export=export, earlier=earlier)
    real = ctx.call

    async def call(cs: Any, inp: Any, **more: Any) -> Any:
        if cs.id == "rsch.book.builder_check":
            raise BudgetExceeded("the cap is reached")
        return await real(cs, inp, **more)

    ctx.call = call  # type: ignore[method-assign]
    out = await run_book(ctx)
    assert out.book is not None and out.book.status == "partial"
    points = {s.number: [p.question for p in s.open_points] for s in out.book.features}
    assert "What about F03?" in points["F03"] and "What about F01?" not in points["F01"]


def clash(topic: str, *about: str) -> Contradiction:
    sides = [Side(text="a", find="K01"), Side(text="b", find="K02")]
    return Contradiction(topic=topic, about=list(about), sides=sides)


def sheet(number: str, name: str = "") -> FeatureSheet:
    return FeatureSheet(number=number, name=name or number)


def test_contradictions_stay_with_their_sheets_and_new_ones_join_them() -> None:
    old = SheetSet(
        features=[sheet("F02"), sheet("F03")],
        contradictions=[clash("How long a loan lasts", "F02"), clash("The reminder", "F03")],
    )
    new = SheetSet(
        features=[sheet("F03", "new"), sheet("F05")],
        contradictions=[
            clash("Length of the queue", "F05"),
            clash("how long a loan lasts?", "F05"),
        ],  # fmt: skip
    )
    got = _in_place(old, new).contradictions
    assert [(c.topic, c.about) for c in got] == [
        ("how long a loan lasts?", ["F02", "F05"]),  # said again: it stands once
        ("Length of the queue", ["F05"]),
    ]
    assert _in_place(old, SheetSet()).contradictions == old.contradictions


def test_what_is_gone_takes_its_questions_and_contradictions_along(
    tmp_path: Path, norway: Path
) -> None:
    earlier = shutil.copytree(norway, tmp_path / "old")
    store = StepStore(earlier)
    state = store.load_all()
    state.sheets.contradictions = [clash("One", "F04"), clash("Two", "F03", "F04")]
    state.builder_last = [BuilderQuestion(order=n, text="What now?", answer_by="spec") for n in ("F03", "F04")]  # fmt: skip
    store.save("enhance", state)
    export = package()
    pack = export["brief"]["package"]
    pack["features"] = [f for f in pack["features"] if f["id"] != "F04"]
    changed(tmp_path / "new", earlier, export)
    got = starting_state(tmp_path / "new")
    assert [c.topic for c in got.sheets.contradictions] == ["Two"]
    assert [q.order for q in got.builder_last] == ["F03"]


def test_finds_nobody_checked_are_still_counted_in_a_later_run(
    tmp_path: Path, norway: Path
) -> None:
    earlier = shutil.copytree(norway, tmp_path / "old")
    store = StepStore(earlier)
    state = store.load_all()
    state.finds = [
        f.model_copy(update={"note": UNCHECKED}) if i < 2 else f for i, f in enumerate(state.finds)
    ]
    store.save("gaps", state)
    changed(tmp_path / "new", earlier, package())
    assert [g for g in starting_state(tmp_path / "new").gaps if "no second reader saw: 2." in g]


# --- pictures ------------------------------------------------------------------------------------------------------------------
def queue_world() -> BookWorld:
    """Two help centres show the new screen."""
    world = BookWorld.made_up()
    for host in ("help.shedshare.example", "help.borrowbee.example"):
        picture = f"https://img.{host}/queue.png"
        world.add_page(
            f"https://{host}/queue",
            "# The queue\n\nWho waits for this tool before me? The queue screen shows every person who waits in line for the "
            "tool, one below the other. Tap Leave the queue to go. You are told when the tool is back.",
            title="Queue: who waits for this tool before me",
            images=[(picture, "Queue", "Who waits before me? Queue, waits, queue")],
        )
        world.pictures[picture] = "screen"
    return world


@pytest.mark.parametrize("limits", [{"pictures": 3}, {"pictures_per_app": 1}])
async def test_a_later_run_looks_at_new_pictures_also_when_the_earlier_one_used_the_limit(
    tmp_path: Path, limits: dict[str, int]
) -> None:
    await run_book(open_run(tmp_path / "old", limits=limits))
    before = looked_at(tmp_path / "old")
    assert before
    world = queue_world()
    export = with_a_queue(tool_shelf_export(), main=True)
    more: dict[str, Any] = {"export": export, "earlier": tmp_path / "old", "limits": limits}
    out = await run_book(open_run(tmp_path / "new", world=world, **more))
    new = [x["url"] for sha, x in looked_at(tmp_path / "new").items() if sha not in before]
    assert [u for u in new if u.endswith("queue.png")]
    assert len(new) <= limits.get("pictures", 40)
    assert [y for y in out.state.layouts if "S05" in y.helps and y.mark == "seen"]
    used = json.loads((tmp_path / "new" / "later-run.json").read_text(encoding="utf-8"))["used"]
    assert used["pictures"] == len(before)


def test_a_later_run_that_was_begun_before_goes_on(tmp_path: Path, norway: Path) -> None:
    changed(tmp_path / "new", norway, with_a_queue(package()))
    path = tmp_path / "new" / "later-run.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    data["used"] = {k: v for k, v in data["used"].items() if "pictures" not in k}
    path.write_text(json.dumps(data), encoding="utf-8")
    ctx = open_run(tmp_path / "new", export=with_a_queue(package()), earlier=norway)
    assert take_over(ctx, StepStore(ctx.folder)) is not None
    assert ctx.limits.pictures == 40 and ctx.limits.searches > 120


def test_the_list_of_pictures_has_one_name() -> None:
    assert LOOKED_AT == SEEN_FILE
