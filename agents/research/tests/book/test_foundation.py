"""What every step stands on: the package reader, the pool, the saved steps and calls, the trace, the offline guard."""

from __future__ import annotations

import json
import os
import re
import socket
from dataclasses import replace
from pathlib import Path
from typing import Any

import pytest
from pydantic import BaseModel
from support.book_example import example_run, example_state
from support.book_run import open_run
from support.book_world import BookWorld, tool_shelf_export

from mde_contracts.gateway import CallSpec
from mde_core.errors import CassetteMissing
from mde_research_agent.book.context import BookContext, Waiting, call_key
from mde_research_agent.book.limits import limits_for
from mde_research_agent.book.places import country_in, language_codes, scripts_for
from mde_research_agent.book.setup import read_book_input
from mde_research_agent.book.steps import NAMES, STEPS, StepStore
from mde_research_agent.book.trace import read_trace
from mde_research_agent.book.wording import example_names
from mde_research_agent.calls.base import ResearchCallSpec, RunResult
from mde_research_agent.domain.book_run import BookState, SheetSet
from mde_research_agent.intake.pack_cards import app_card, card, fixed_words, look_card
from mde_research_agent.ports.search import SearchError, SearchRequest

REPO = Path(__file__).resolve().parents[4]


# --- the package ----------------------------------------------------------------------------------------------------
def test_the_package_is_read_with_all_its_parts() -> None:
    given = read_book_input(tool_shelf_export())
    assert given is not None
    pack = given.pack
    assert (len(pack.features), len(pack.paths), len(pack.screens), len(pack.rules)) == (4, 2, 4, 3)
    assert (len(pack.people), len(pack.things), len(pack.messages), len(pack.look_ups)) == (
        2,
        2,
        1,
        1,
    )
    assert pack.look.palette["main"] == "#1F6F4A"
    assert "Stars for neighbours" in pack.refused()
    assert "Photos of damage" not in pack.refused()  # wanted later: not refused


def test_an_export_without_a_package_gives_none() -> None:
    assert read_book_input({"brief": {"program_id": "prg_x"}}) is None
    assert read_book_input({}) is None


@pytest.mark.parametrize(
    "broken",
    [
        {"features": "none"},
        {"screens": [None, 3, {"id": ""}]},
        {"look": []},
        {"app": None},
        {"paths": [{"id": "P01", "steps": "x"}]},
    ],
)
def test_a_broken_part_is_left_out_and_never_an_exception(broken: dict[str, Any]) -> None:
    export = tool_shelf_export()
    export["brief"]["package"].update(broken)
    given = read_book_input(export)
    assert given is not None
    assert app_card(given.pack)


def test_a_card_never_prints_the_users_own_sentences_or_the_name_of_the_app() -> None:
    given = read_book_input(tool_shelf_export())
    assert given is not None
    pack = given.pack
    text = "\n".join([app_card(pack), look_card(pack), *(card(pack, n) for n in pack.index())])
    assert "Corner Shed" not in text
    assert "nobody ever knows" not in text
    assert "grandfather" not in text


@pytest.mark.parametrize(
    "name", ["stand-in-package-small-laundry-room", "stand-in-package-medium-trek-partners"]
)
def test_the_real_packages_are_read(name: str) -> None:
    given = read_book_input(
        json.loads((REPO / f"docs/compass/outputs/{name}.json").read_text(encoding="utf-8"))
    )
    assert given is not None
    assert len(given.pack.features) > 10
    assert all(card(given.pack, s.id) for s in given.pack.screens)


def test_people_of_the_little_stories_are_known_as_such() -> None:
    path = REPO / "docs/compass/outputs/stand-in-package-medium-trek-partners.json"
    given = read_book_input(json.loads(path.read_text(encoding="utf-8")))
    assert given is not None
    names = example_names(given.pack)
    assert {"asha", "rohan"} <= names
    assert not names & {"trek", "chat", "report", "profile"}


def test_the_words_fixed_by_other_records_are_handed_on_once() -> None:
    path = REPO / "docs/compass/outputs/stand-in-package-small-laundry-room.json"
    given = read_book_input(json.loads(path.read_text(encoding="utf-8")))
    assert given is not None
    lines = fixed_words(given.pack, "P02", ["S02", "S03", "S05"])
    assert any(line.startswith("S03 Book a slot: ") and "Booking …" in line for line in lines)
    words = [w for line in lines for w in re.findall(r'"([^"]+)"', line)]
    assert len(words) == len(set(words)) and "Booked" not in words  # that one stands in P02 itself
    assert "Rules that hold on its screens" in card(given.pack, "P02")


def test_places_and_languages_come_from_the_words_of_the_package() -> None:
    assert country_in("One house in Thessaloniki, Greece. All times are local.") == "gr"
    assert country_in("in the town, no country named") == ""
    assert language_codes("Greek and English, later German") == ("el", "en", "de")
    assert scripts_for(("el", "en")) == ("Greek", "Latin")


def test_a_country_that_is_left_open_stays_open(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)
    assert (ctx.country, ctx.country_name) == ("", "")
    assert ctx.languages == ("en",)


# --- the pool ---------------------------------------------------------------------------------------------------------
async def test_a_search_is_made_once_also_after_a_stop(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    ctx = open_run(tmp_path, world=world)
    first, hits = await ctx.pool.search(
        SearchRequest("tool shelf search field photo"), family="help", orders=["S01"]
    )
    again, _ = await ctx.pool.search(
        SearchRequest("tool shelf search field photo"), family="help", orders=["S02"]
    )
    later = open_run(tmp_path, world=world)
    third, hits3 = await later.pool.search(
        SearchRequest("tool shelf search field photo"), family="help"
    )
    assert first.id == again.id == third.id == "s0001"
    assert [h.url for h in hits] == [h.url for h in hits3]
    assert len(world.searches) == 1
    assert later.pool.searches_used == 1


@pytest.mark.parametrize(
    ("query", "why"),
    [
        ("Corner Shed app layout", "private_term"),
        ("nobody ever knows who has the big drill right now", "own_words"),
        ("how sharing apps show stars for neighbours", "refused"),
    ],
)
async def test_what_may_not_leave_is_not_sent(tmp_path: Path, query: str, why: str) -> None:
    world = BookWorld.made_up()
    ctx = open_run(tmp_path, world=world)
    rec, hits = await ctx.pool.search(SearchRequest(query), family="help")
    assert (rec.error, hits, world.searches) == (why, (), [])
    if why != "refused":
        assert query not in (tmp_path / "trace.jsonl").read_text(encoding="utf-8")


async def test_the_objective_is_checked_like_a_query(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    ctx = open_run(tmp_path, world=world)
    await ctx.pool.search(
        SearchRequest("borrow a tool help", objective="For Corner Shed"), family="help"
    )
    assert world.searches[0].objective == ""


async def test_searches_side_by_side_do_not_pass_the_limit_and_holes_get_the_extra_ones(
    tmp_path: Path,
) -> None:
    world = BookWorld.made_up()
    ctx = open_run(tmp_path, world=world, limits={"searches": 3, "extra_searches": 1})
    done = await ctx.together(
        ctx.pool.search(SearchRequest(f"tool number {i}"), family="help") for i in range(6)
    )
    assert sum(1 for r, _ in done if r.error == "limit") == 3
    extra, _ = await ctx.pool.search(SearchRequest("a hole in a must"), hole=True)
    assert extra.error == ""
    assert len(world.searches) == 4


async def test_a_failed_search_says_why_and_may_be_tried_again(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    world.fail_search = lambda _: SearchError("quota")
    ctx = open_run(tmp_path, world=world)
    rec, _ = await ctx.pool.search(SearchRequest("borrow a tool"), family="help")
    assert rec.error == "quota"
    world.fail_search = None
    rec, hits = await open_run(tmp_path, world=world).pool.search(
        SearchRequest("borrow a tool"), family="help"
    )
    assert rec.error == "" and hits


async def test_a_page_is_read_once_and_keeps_its_number(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    ctx, _ = await example_run(tmp_path, world=world)
    n = len(world.fetched)
    page = await ctx.pool.page("https://help.shedshare.example/late", orders=["F03"])
    assert page is not None and page.id == "Q04" and page.orders == ["F03"]
    later = open_run(tmp_path, world=world)
    assert later.pool.pages(app="X01")[3].id == "Q04"
    assert "3 days late" in later.pool.text("Q04")
    assert len(world.fetched) == n


@pytest.mark.parametrize(
    "url",
    ["https://empty.example/tools", "https://blocked.example/tools", "https://nowhere.example/x"],
)
async def test_a_page_that_cannot_be_read_is_none_and_said_in_the_trace(
    tmp_path: Path, url: str
) -> None:
    ctx = open_run(tmp_path)
    assert await ctx.pool.page(url) is None
    assert read_trace(tmp_path)[-1].error


async def test_a_page_whose_text_was_taken_down_counts_as_gone(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    url = "https://talk.example/r/1"
    world.add_page(url, title="[deleted by user]", text="Join the talk. Log in to answer.")
    assert await open_run(tmp_path, world=world).pool.page(url) is None


async def test_pictures_are_loaded_once_icons_never_and_forgotten_after_use(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    ctx = open_run(tmp_path, world=world)
    pic = await ctx.pool.picture("https://img.shedshare.example/shelf-1.png")
    assert pic is not None and ctx.pool.picture_bytes(pic).startswith(b"\x89PNG")
    assert await ctx.pool.picture("https://img.shedshare.example/icon.png") is None
    await ctx.pool.picture("https://img.shedshare.example/shelf-1.png")
    assert world.loaded.count("https://img.shedshare.example/shelf-1.png") == 1
    assert ctx.pool.forget_pictures() == 1
    assert ctx.pool.picture_bytes(pic) == b""


# --- steps, calls, trace ----------------------------------------------------------------------------------------------
def test_every_field_of_a_step_is_a_field_of_the_state() -> None:
    assert {f for fields in STEPS.values() for f in fields} | {"gaps"} == set(
        BookState.model_fields
    )


def test_a_saved_step_comes_back_and_can_be_forgotten(tmp_path: Path) -> None:
    store, state = StepStore(tmp_path), example_state()
    for name in NAMES:
        store.save(name, state)
    assert store.load_all().model_dump() == state.model_dump()
    assert store.forget_from("enhance") == ["enhance", "look", "summary"]
    assert store.load_all().sheets == SheetSet()
    assert store.load_all().drafts == state.drafts


def test_newer_sheets_take_the_place_of_the_old_ones() -> None:
    old = example_state().sheets
    changed = old.screens[1].model_copy(update={"name": "New name"})
    both = old.merged(SheetSet(screens=[changed]))
    assert [s.number for s in both.screens] == [s.number for s in old.screens]
    assert both.sheet("S02") == changed


class _In(BaseModel):
    text: str


class _Out(BaseModel):
    text: str


def _call() -> ResearchCallSpec[_In, _Out]:
    spec: CallSpec[_In, _Out] = CallSpec(
        id="rsch.book.test",
        version=1,
        input_model=_In,
        output_model=_Out,
        system_template="",
        user_template="",
        template_root=Path("."),
        route="fast",
        reasoning_effort="low",
        max_output_tokens=100,
        mock_handler="",
    )
    return ResearchCallSpec(spec=spec, timeout_s=1, fallback=lambda _: _Out(text="fallback"))


class _Runner:
    """Stands in for the CallRunner."""

    def __init__(self, answer: Any) -> None:
        self.answer, self.asked = answer, 0

    async def run(self, cs: Any, inp: Any) -> RunResult[_Out]:
        self.asked += 1
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer  # type: ignore[no-any-return]


def _with(ctx: BookContext, answer: Any) -> _Runner:
    ctx.runner = runner = _Runner(answer)  # type: ignore[assignment]
    return runner


async def test_a_finished_call_is_not_asked_again_and_a_fallback_is(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)
    cs = _call()
    runner = _with(ctx, RunResult(output=_Out(text="good"), tokens_in=5))
    await ctx.call(cs, _In(text="a"))
    assert (await ctx.call(cs, _In(text="a"))).output.text == "good"
    assert runner.asked == 1
    runner = _with(ctx, RunResult(output=_Out(text="fallback"), used_fallback=True))
    await ctx.call(cs, _In(text="b"))
    await ctx.call(cs, _In(text="b"))
    assert runner.asked == 2


def test_a_changed_part_of_a_template_asks_the_call_again(tmp_path: Path) -> None:
    (tmp_path / "s.jinja").write_text('{% include "part.jinja" %} Say one word.', encoding="utf-8")
    (tmp_path / "u.jinja").write_text("{{ text }}", encoding="utf-8")
    part = tmp_path / "part.jinja"
    part.write_text("Be exact.", encoding="utf-8")
    cs = _call()
    files = {"system_template": "s.jinja", "user_template": "u.jinja", "template_root": tmp_path}
    cs = replace(cs, spec=replace(cs.spec, **files))
    first = call_key(cs, _In(text="a"))
    assert call_key(cs, _In(text="a")) == first != call_key(cs, _In(text="b"))
    part.write_text("Be exact and short.", encoding="utf-8")
    assert call_key(cs, _In(text="a")) != first


async def test_all_open_calls_are_written_down_before_the_run_stops(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)
    runner = _with(ctx, CassetteMissing("no answer yet"))
    with pytest.raises(Waiting) as stopped:
        await ctx.together(ctx.call(_call(), _In(text=str(i))) for i in range(5))
    assert stopped.value.open_calls == runner.asked == 5


async def test_a_search_only_run_makes_no_model_call(tmp_path: Path) -> None:
    ctx = open_run(tmp_path, model=False)
    assert ctx.search_only
    assert (await ctx.call(_call(), _In(text="a"))).output.text == "fallback"


def test_a_folder_of_another_package_is_refused(tmp_path: Path) -> None:
    open_run(tmp_path)
    other = tool_shelf_export()
    other["brief"]["package"]["features"].pop()
    with pytest.raises(ValueError, match="another package"):
        open_run(tmp_path, export=other)


def test_limits_come_from_the_file_and_can_be_changed_for_one_run() -> None:
    assert (limits_for("small").apps, limits_for("medium").apps, limits_for("large").apps) == (
        5,
        8,
        8,
    )
    assert (limits_for("small").searches, limits_for("medium").searches) == (150, 360)
    assert (limits_for("small").pages, limits_for("medium").pages) == (250, 550)
    assert (limits_for("large").searches, limits_for("large").pages) == (600, 900)
    grown = limits_for("large", parts=150)
    assert (grown.searches, grown.pages) == (900, 1350)
    assert limits_for("small", parts=500).searches == 150  # only a large app grows
    assert limits_for("small", {"pages": 80}).pages == 80
    with pytest.raises(ValueError):
        limits_for("small", {"pagez": 80})


# --- offline ----------------------------------------------------------------------------------------------------------
def test_offline_tests_find_no_search_key_and_no_network() -> None:
    assert not {"KEENABLE_API_KEY", "keenable", "TAVILY_API_KEY", "SERPER_API_KEY"} & set(
        os.environ
    )
    with pytest.raises(RuntimeError, match="offline test"), socket.socket() as s:
        s.connect(("192.0.2.1", 443))
