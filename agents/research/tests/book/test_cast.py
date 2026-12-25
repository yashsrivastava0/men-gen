"""Step 2: apps are found by name, an app is one candidate however often it came, and code has the last word."""

from __future__ import annotations

from pathlib import Path

import pytest
from support.book_run import open_world
from support.book_world import BookWorld

from mde_research_agent.book.cast import NO_APPS, NO_RIVAL, _same_app, _store_of_chosen, choose_cast
from mde_research_agent.book.cast_candidates import names_in_list, web_name
from mde_research_agent.book.searching import desk_of
from mde_research_agent.calls.book.cast import (
    CandidateLine,
    CastIn,
    CastOut,
    CastWordsIn,
    CastWordsOut,
    Chosen,
    NeighbourIdea,
    plain_choice,
)
from mde_research_agent.domain.book_work import CastApp, StoreFacts
from mde_research_agent.ports.search import SearchError


async def test_the_made_up_world_gives_rivals_and_neighbours(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    cast = await choose_cast(world.ctx)
    by_name = {a.name: a for a in cast}
    assert by_name["Toolnest"].kind == "rival" and by_name["Borrowbarn"].kind == "rival"
    assert by_name["Toolnest"].store and by_name["Toolnest"].store.store_id == "9001"
    assert by_name["Shelfwise"].kind == "neighbour" and by_name["Shelfwise"].moment
    assert [a.id for a in cast] == [f"X{n:02d}" for n in range(1, len(cast) + 1)]
    assert "RentRocket" not in by_name, (
        "it is built around payment and deposits, which were refused"
    )
    assert not {n for n in by_name if "10 best" in n or "build a tool" in n}, (
        "no list and no agency"
    )
    assert all(a.why for a in cast) and world.ctx.notes == []


async def test_without_a_model_the_cast_is_the_same_plain_choice(tmp_path: Path) -> None:
    world = open_world(tmp_path, model=False)
    names = [a.name for a in await choose_cast(world.ctx)]
    assert names[:2] == ["Toolnest", "Borrowbarn"]
    assert world.gateway.calls == []


async def test_searches_are_neutral_and_within_the_numbers(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    await choose_cast(world.ctx)
    asked = " ".join(world.searches).casefold()
    assert world.ctx.work.app.name.casefold() not in asked
    assert "messenger" not in asked and "deposit" not in asked
    assert len(world.web.web.requests) <= 8 and len(world.web.store.requests) <= 14


async def test_the_words_of_the_model_are_checked_before_they_are_sent(tmp_path: Path) -> None:
    app = open_world(tmp_path / "a").ctx.work.app.name

    def words(_: CastWordsIn) -> CastWordsOut:
        return CastWordsOut(
            kind_names=["tool library app", "messenger for tools"],
            web=[f"apps like {app}", "app for sharing tools between households"],
            store=["tool library", "direct messages"],
            neighbours=[
                NeighbourIdea(
                    moment="give back", query="report a broken city bike app", store="city bike"
                )
            ],
        )

    world = open_world(tmp_path / "b", overrides={"rsch.book.cast_words": words})
    await choose_cast(world.ctx)
    assert "app for sharing tools between households" in world.searches
    assert "report a broken city bike app" in world.searches
    assert not [q for q in world.searches if app.casefold() in q.casefold() or "messages" in q]
    assert world.ctx.work.app.kind_words[0] == "tool library app"
    assert "messenger for tools" not in world.ctx.work.app.kind_words


async def test_a_chosen_app_must_be_a_candidate_once_and_not_too_many(tmp_path: Path) -> None:
    def choose(inp: CastIn) -> CastOut:
        first = inp.candidates[0].id
        rows = [first, "C99", first, *(c.id for c in inp.candidates[1:])]
        return CastOut(
            apps=[
                Chosen(candidate=i, kind="neighbour", why="seen", moment="give back") for i in rows
            ],
            no_rival=True,
        )

    world = open_world(tmp_path, overrides={"rsch.book.cast": choose})
    world.ctx.limits.apps = 3
    cast = await choose_cast(world.ctx)
    assert len(cast) == 3 and len({a.name for a in cast}) == 3
    assert world.ctx.notes == [NO_RIVAL], "the book says that nobody does the same"


async def test_a_list_of_apps_only_gives_names_the_store_knows(tmp_path: Path) -> None:
    web = BookWorld()
    web.pages["https://www.toplists.example/ten-best-borrowing-apps"]["text"] = (
        "# The 10 best tools borrows shed apps\n\n1. Pedalpoint\n2. Ghostapp\n3. **Shelfwise**\n"
    )
    for app in web.raw["stores"]:
        if app["name"] == "Pedalpoint":
            app["description"] = "City wheels."  # no search by words finds it any more
    world = open_world(tmp_path, web=web)
    await choose_cast(world.ctx)
    looked_up = [r.query for r in web.store.requests]
    assert "Ghostapp" in looked_up and "Pedalpoint" in looked_up


async def test_no_service_at_all_gives_no_cast_and_says_so(tmp_path: Path) -> None:
    web = BookWorld(fail=lambda _: SearchError("quota", "used up"))
    world = open_world(tmp_path, web=web)
    assert await choose_cast(world.ctx) == []
    assert world.ctx.notes == [NO_APPS]
    assert len(world.searches) == 2, "a service that says its credits are used up is asked once"


def test_the_name_of_an_app_on_the_web() -> None:
    assert web_name("https://www.toolnest.example/", "Toolnest | Share tools") == "Toolnest"
    assert (
        web_name("https://help.shelfwise.example/loans", "Your loans in Shelfwise") == "Shelfwise"
    )
    assert web_name("https://blog.somebody.example/p", "Why I like Toolnest") == ""


def test_names_in_a_list() -> None:
    text = "# Best apps\n\n## 1. Alfaro\nGood.\n\n## 2. Betula Go\nAlso good.\n"
    assert set(names_in_list(text)) >= {"Alfaro", "Betula Go"}


def line(i: str, **more: object) -> CandidateLine:
    return CandidateLine.model_validate({"id": i, "name": i, "says": "borrow tools", **more})


@pytest.mark.parametrize(("count", "most"), [(9, 5), (2, 5)])
def test_the_plain_choice_keeps_a_place_for_other_kinds(count: int, most: int) -> None:
    rivals = [line(f"C{n:02d}", fit=6, times_seen=3) for n in range(count)]
    near = line("C90", fit=0, moment="Give back")
    out = plain_choice(
        CastIn(
            app="x",
            kind_words=["borrow", "tools", "shed"],
            moments=[],
            candidates=[*rivals, near],
            most=most,
        )
    )
    assert len(out.apps) == min(most, count + 1)
    assert {"rival", "neighbour"} == {a.kind for a in out.apps} and not out.no_rival


def test_nobody_fits_nobody_is_chosen() -> None:
    out = plain_choice(CastIn(app="x", kind_words=["borrow"], moments=[], candidates=[line("C01")]))
    assert out.apps == [] and out.no_rival, "a fallback never invents a reason"


async def test_a_chosen_app_that_only_the_web_knew_gets_its_store_page(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    app = CastApp(id="X01", name="Toolnest", kind="rival", why="", home="https://toolnest.example/")
    other = CastApp(
        id="X02", name="Borrowbarn", kind="rival", why="", home="https://another-firm.example/"
    )
    await _store_of_chosen(world.ctx, desk_of(world.ctx), [app, other])
    assert app.store and app.store.store_id == "9001"
    assert other.store is None, "another firm with the same name"


def test_an_app_of_the_same_name_about_something_else_is_not_ours(tmp_path: Path) -> None:
    ctx = open_world(tmp_path).ctx
    page = StoreFacts(store="s", store_id="1", name="Toolnest!", url="https://apps.store.example/1")
    about = "Neighbours borrow tools from the shed and see when they come back."
    scanner = page.model_copy(update={"description": "Point the camera at a bar code: sugar, fat."})
    same = page.model_copy(update={"description": "Borrow a tool from the shed of your street."})
    assert not _same_app(ctx, scanner, "Toolnest", "https://toolnest.example/", about)
    assert _same_app(ctx, same, "Toolnest", "https://toolnest.example/", about)
