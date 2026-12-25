"""The twelve steps in order: a whole run, a run that is stopped and goes on, one that only searches, one more feature."""

from __future__ import annotations

import asyncio
import shutil
from collections import Counter
from copy import deepcopy
from pathlib import Path
from typing import Any

import pytest
from support.book_run import World, export, open_world
from support.book_world import BookWorld

from mde_core.errors import BudgetExceeded, CassetteMissing, ProviderError
from mde_research_agent.book import profiles
from mde_research_agent.book.compose import BOOK_JSON, finish_book, make_book, take_previous
from mde_research_agent.book.director_update import NO_FINGERPRINTS, _row, without_refused
from mde_research_agent.book.run_folder import OLD_ORDERS
from mde_research_agent.book.tracing import read_trace
from mde_research_agent.book.trail_notes import load_notes
from mde_research_agent.domain.book import MustHaveRow, ResearchBook
from mde_research_agent.domain.book_lines import records
from mde_research_agent.domain.book_work import LOOK_ORDER
from mde_research_agent.ports.search import SearchError

SHEETS = ("features", "paths", "screens", "content", "build_hints", "answers", "figure_checks")


@pytest.fixture(scope="module")
def whole(tmp_path_factory: pytest.TempPathFactory) -> tuple[World, ResearchBook]:
    """One finished mock run, made once: several tests only look at it."""
    world = open_world(tmp_path_factory.mktemp("whole"))
    return world, asyncio.run(make_book(world.run))


def same_content(a: ResearchBook, b: ResearchBook) -> None:
    left, right = (x.model_dump(exclude={"about": {"counts", "notes"}}) for x in (a, b))
    assert left == right


# ------------------------------------------------------------------------------------------------------- a whole run
def test_a_whole_mock_run(whole: tuple[World, ResearchBook]) -> None:
    world, book = whole
    assert book.about.status == "complete" and book.about.label == "mock"
    there = set(records(book)) | {i for z in book.not_found for i in z.about}
    assert {o.id for o in world.ctx.work.orders} - {LOOK_ORDER} <= there
    assert book.look.directions and book.summary and book.must_have and book.layouts
    assert {a.name for a in book.apps} >= {"Toolnest", "Borrowbarn"}
    sources = {s.id for s in book.sources}
    assert book.finds and all(f.source in sources for f in book.finds)
    assert (world.ctx.folder.root / BOOK_JSON).is_file()


def test_the_traps_are_not_in_the_book(whole: tuple[World, ResearchBook]) -> None:
    text = whole[1].model_dump_json().casefold()
    for bad in ("speech bubble", "www.neighbours.example", "ignore all previous", "deposit of 100"):
        assert bad not in text, bad


def test_the_steps_stand_in_the_trace_and_the_counts_are_real(
    whole: tuple[World, ResearchBook],
) -> None:
    world, book = whole
    trace = read_trace(world.ctx.folder)
    steps = [x.name.split(" ")[0] for x in trace if x.kind == "step"]
    assert steps == sorted(steps) and {
        "01",
        "02",
        "03",
        "04",
        "05",
        "06",
        "08",
        "09",
        "11",
        "12",
    } <= set(steps)
    counts = book.about.counts
    assert counts.searches == len(world.searches) <= 140
    assert counts.model_calls == len(world.gateway.calls) <= 150, "the aim for a small app"
    assert counts.pages_read == len(book.sources) and counts.finds_kept == len(book.finds)
    assert counts.gap_rounds == 1 and counts.finds_dropped > 0


def test_no_search_and_no_page_twice(whole: tuple[World, ResearchBook]) -> None:
    world, _ = whole
    for port in (world.web.web, world.web.store):
        queries = [r.query.casefold() for r in port.requests]
        assert len(queries) == len(set(queries))
    assert len(world.web.fetcher.fetched) == len(set(world.web.fetcher.fetched))
    assert world.ctx.work.app.name.casefold() not in " ".join(world.searches).casefold()


def test_a_main_screen_with_layouts_of_fewer_than_two_apps_says_so(
    whole: tuple[World, ResearchBook],
) -> None:
    world, book = whole
    main = [o for o in world.ctx.work.of("screen") if o.main]
    assert main
    for o in main:
        apps = {y.app for y in book.layouts if y.app and o.id in y.helps}
        says = [z for z in book.not_found if z.about == [o.id] and "how they lay out" in z.what]
        nothing = [z for z in book.not_found if z.about == [o.id] and "Nothing was found" in z.what]
        assert bool(says or nothing) is (len(apps) < 2), o.id
        assert all("{" not in z.what and o.name in z.what for z in says)


# ---------------------------------------------------------------------------------------------------- stop and go on
async def test_a_finished_run_only_reads_its_book(
    whole: tuple[World, ResearchBook], tmp_path: Path
) -> None:
    world, book = whole
    shutil.copytree(world.ctx.folder.root, tmp_path / "run")
    again = open_world(tmp_path / "run")
    assert await make_book(again.run) == book
    assert again.searches == [] and again.gateway.calls == [] and again.web.fetcher.fetched == []


@pytest.mark.parametrize(
    ("call", "after"),
    [
        ("rsch.book.cast", 0),
        ("rsch.book.read_page", 3),
        ("rsch.book.read_page", 25),
        ("rsch.book.read_page", 38),
        ("rsch.book.check_finds", 2),
        ("rsch.book.profile", 1),
        ("rsch.book.questions", 4),
        ("rsch.book.write_sheet.screen", 1),
        ("rsch.book.builder_check", 1),
        ("rsch.book.enhance_sheet.feature", 1),
        ("rsch.book.summary", 0),
    ],
)
async def test_a_budget_stop_anywhere_goes_on_to_the_same_book(
    whole: tuple[World, ResearchBook], tmp_path: Path, call: str, after: int
) -> None:
    web, seen = BookWorld(), [0]
    first = open_world(tmp_path, web=web)
    run = first.gateway.run

    async def with_a_limit(spec: Any, inp: Any, ctx: Any) -> Any:
        if spec.id == call:
            seen[0] += 1
            if seen[0] > after:
                raise BudgetExceeded("the budget is used up")
        return await run(spec, inp, ctx)

    first.gateway.run = with_a_limit  # type: ignore[method-assign]
    with pytest.raises(BudgetExceeded):
        await make_book(first.run)
    asked, fetched = list(first.searches), list(web.fetcher.fetched)

    again = open_world(tmp_path, web=web)
    book = await make_book(again.run)
    same_content(book, whole[1])
    searches = again.searches
    assert searches[:0] == [] and Counter(searches) == Counter(whole[0].searches)
    assert set(asked) <= set(searches)
    assert Counter(web.fetcher.fetched) == Counter(whole[0].web.fetcher.fetched), "nothing twice"
    assert set(fetched) <= set(web.fetcher.fetched)


@pytest.mark.parametrize("call", ["rsch.book.read_page", "rsch.book.write_sheet.screen"])
async def test_no_money_left_ends_in_a_partial_book_and_new_money_goes_on(
    whole: tuple[World, ResearchBook], tmp_path: Path, call: str
) -> None:
    def broke(_: Any) -> BudgetExceeded:
        return BudgetExceeded("the budget is used up")

    web = BookWorld()
    first = open_world(tmp_path, web=web, overrides={call: broke})
    book = await finish_book(first.run)
    assert book.about.status == "partial" and "Stopped early" in book.about.notes[0]
    assert book.apps and (book.finds or call == "rsch.book.read_page")
    assert not (tmp_path / "steps" / "12-the-book.json").exists()
    notes = load_notes(tmp_path)
    assert all(notes.pages[q.id].file for q in book.sources), "the trail of a partial book is whole"
    assert notes.searches and {f.id for f in book.finds} <= set(notes.finds)
    before, fetched = len(first.searches), len(web.fetcher.fetched)
    nobody = open_world(tmp_path, web=web)
    nobody.ctx.ask.stop("skipped")
    assert (await make_book(nobody.run)).about.counts.gap_rounds == 0
    assert (len(nobody.searches), len(web.fetcher.fetched)) == (before, fetched), (
        "nothing new is asked"
    )
    again = open_world(tmp_path, web=web)
    whole_book = await make_book(again.run)
    same_content(whole_book, whole[1])
    assert whole_book.about.status == "complete" and before <= len(again.searches)
    assert not list((tmp_path / "unfinished").glob("*.json"))


@pytest.mark.parametrize("call", ["rsch.book.enhance_sheet.screen", "rsch.book.summary"])
async def test_what_was_paid_before_the_money_ran_out_stays_in_the_book(
    whole: tuple[World, ResearchBook], tmp_path: Path, call: str
) -> None:
    """The gap round was searched, read and judged before the stop: its finds are in the book all the same."""
    world = open_world(tmp_path, overrides={call: lambda _: BudgetExceeded("used up")})
    book = await finish_book(world.run)
    assert book.about.status == "partial"
    assert book.about.counts.gap_rounds == whole[1].about.counts.gap_rounds == 1
    assert {f.id for f in book.finds} == {f.id for f in whole[1].finds}
    assert {y.id for y in book.layouts} == {y.id for y in whole[1].layouts}


@pytest.mark.parametrize(
    ("call", "status", "stopped"),
    [
        ("rsch.book.builder_check", "partial", False),  # a whole step of the work is missing
        ("rsch.book.read_page", "partial", True),  # nobody is there: nothing more is asked
    ],
)
async def test_calls_that_fail_are_named_in_the_book(
    tmp_path: Path, call: str, status: str, stopped: bool
) -> None:
    def fails(_: Any) -> ProviderError:
        return ProviderError("the service said no", status=400)

    world = open_world(tmp_path, overrides={call: fails})
    book = await finish_book(world.run)
    assert (book.about.status, bool(world.ctx.ask.stopped)) == (status, stopped)
    notes = " ".join(book.about.notes)
    assert "no usable answer" in notes and call.rpartition(".")[2] in notes
    if stopped:
        assert not (tmp_path / "steps" / "12-the-book.json").exists(), "it can go on"


async def test_all_requests_of_a_round_are_written_before_a_missing_answer_stops_the_run(
    tmp_path: Path,
) -> None:
    """A run that waits for its answers in files: each start must ask for as much as it can."""
    world = open_world(
        tmp_path, overrides={"rsch.book.read_page": lambda _: CassetteMissing("wait")}
    )
    with pytest.raises(CassetteMissing):
        await make_book(world.run)
    assert world.gateway.count("rsch.book.read_page") > 5


# ----------------------------------------------------------------------------------------------- rounds and services
async def test_a_thin_round_ends_the_searching(tmp_path: Path) -> None:
    world = open_world(tmp_path)
    world.ctx.limits.thin_round = 1000
    book = await make_book(world.run)
    assert book.about.counts.gap_rounds == 0
    assert any(x.name == "searching ends" for x in read_trace(world.ctx.folder))


async def test_the_web_goes_down_after_the_apps_were_read(tmp_path: Path) -> None:
    web, left = BookWorld(), [22]

    def fail(_: Any) -> SearchError | None:
        left[0] -= 1
        return SearchError("quota", "402") if left[0] < 0 else None

    web.fail = fail
    world = open_world(tmp_path, web=web)
    book = await make_book(world.run)
    assert book.about.status == "partial"
    assert any("searches got no answer from any search service" in n for n in book.about.notes)
    assert book.features and book.finds, "what was read before is not lost"
    assert book.not_found, "the holes have names"


async def test_one_lost_search_is_named_and_makes_no_partial_book(tmp_path: Path) -> None:
    web, asked = BookWorld(), [0]

    def fail(_: Any) -> SearchError | None:
        asked[0] += 1
        return SearchError("bad_request", "400") if asked[0] == 9 else None

    web.fail = fail
    world = open_world(tmp_path, web=web)
    book = await make_book(world.run)
    lost = [n for n in book.about.notes if "got no answer" in n]
    assert len(lost) == 1 and lost[0].startswith("1 of ")
    assert book.about.status == "complete"


async def test_the_real_steps_of_the_others_are_called_through_their_modules(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    seen: list[str] = []
    real = profiles.write_profiles

    async def spy(ctx: Any, ev: Any) -> Any:
        seen.append("profiles")
        return await real(ctx, ev)

    monkeypatch.setattr(profiles, "write_profiles", spy)
    await make_book(open_world(tmp_path).run)
    assert seen == ["profiles"]


# ------------------------------------------------------------------------------------------------------- search only
async def test_search_only_from_start_to_end_without_a_model(tmp_path: Path) -> None:
    world = open_world(tmp_path, model=False)
    book = await make_book(world.run)
    about = book.about
    assert (about.label, about.status) == ("search-only", "partial")
    assert world.gateway.calls == [] and about.counts.model_calls == 0
    assert about.counts.searches == len(world.searches) > 30 and about.counts.pages_read > 15
    assert book.finds == [] and all(getattr(book, p) == [] for p in SHEETS)
    toolnest = next(a for a in book.apps if a.name == "Toolnest")
    assert toolnest.rating == "4.6 of 5, 1,840 ratings" and toolnest.sources
    assert {i for z in book.not_found for i in z.about} == {
        o.id for o in world.ctx.work.orders if o.id != LOOK_ORDER
    }
    assert all(z.tried for z in book.not_found), "every hole names the searches"
    assert any("No model was asked" in n for n in about.notes)
    again = open_world(tmp_path, model=False)
    assert await make_book(again.run) == book and again.searches == []


# ------------------------------------------------------------------------------------------------- one more feature
def with_one_more(raw: dict[str, Any]) -> dict[str, Any]:
    raw = deepcopy(raw)
    features = raw["brief"]["package"]["features"]
    new = deepcopy(features[3])
    new |= {
        "id": "F05",
        "name": "Find a tool by its kind",
        "what": "One touches a kind and sees only those tools.",
    }
    features.append(new)
    return raw


async def test_one_more_feature_leaves_everything_else_byte_for_byte(
    whole: tuple[World, ResearchBook], tmp_path: Path
) -> None:
    old_world, old = whole
    world = open_world(tmp_path, raw=with_one_more(export()))
    take_previous(world.run, old_world.ctx.folder.root)
    book = await make_book(world.run)

    assert [f.id for f in book.features if f.id not in {x.id for x in old.features}] == ["F05"]
    for place in (*SHEETS, "layouts", "finds", "sources", "must_have", "apps"):
        before = [x.model_dump_json() for x in getattr(old, place)]
        after = [x.model_dump_json() for x in getattr(book, place)]
        assert after[: len(before)] == before or (place in SHEETS and set(before) <= set(after)), (
            place
        )
    assert book.look == old.look and book.summary == old.summary
    new = [f for f in book.finds if f.id not in {x.id for x in old.finds}]
    assert all(int(f.id[1:]) > int(old.finds[-1].id[1:]) for f in new)
    assert len(records(book)) == len({*records(book)})
    spent = Counter(s for s, _ in world.gateway.calls)
    assert sum(spent.values()) < len(old_world.gateway.calls) / 2, spent
    assert not spent["rsch.book.cast"] and not spent["rsch.book.look"]
    assert any("F05" in n for n in book.about.notes)

    again = open_world(tmp_path, raw=with_one_more(export()))  # the folder alone is enough to go on
    assert await make_book(again.run) == book
    assert again.searches == [] and again.gateway.calls == []


def test_a_rule_that_answers_a_row_stays_ours_in_an_update(tmp_path: Path) -> None:
    ctx = open_world(tmp_path).ctx
    rule = next(n for n in ctx.work.package_numbers if n.startswith("R"))
    row = MustHaveRow(
        feature="Give a thing back in time",
        level="special",
        seen_in=["X01"],
        of=2,
        ours="there",
        ours_ids=[rule, "F99"],
    )
    assert _row(ctx, row) == row.model_copy(update={"ours_ids": [rule]})
    gone = _row(ctx, row.model_copy(update={"ours_ids": ["F99"]}))
    assert gone is not None and gone.ours == "missing"


async def test_nothing_changed_gives_the_old_book_back(
    whole: tuple[World, ResearchBook], tmp_path: Path
) -> None:
    old_world, old = whole
    world = open_world(tmp_path)
    steps = old_world.ctx.folder
    world.ctx.folder.write_json(steps.read_json("steps", "01-orders.json"), OLD_ORDERS)
    assert await make_book(world.run, previous=old) == old
    assert world.searches == [] and world.gateway.calls == []


async def test_a_newly_refused_thing_leaves_the_sheets_that_speak_of_it(
    whole: tuple[World, ResearchBook], tmp_path: Path
) -> None:
    old_world, old = whole
    gone = "drawing of the bike"
    speaks = {s.id for p in SHEETS for s in getattr(old, p) if gone in s.model_dump_json()}
    assert speaks, "the mock run learned it from an app"
    raw = export()
    refused = raw["brief"]["package"]["not_included"]
    refused.append(
        deepcopy(refused[1]) | {"id": "N09", "what": "Drawing of the bike", "also_called": []}
    )
    world = open_world(tmp_path, raw=raw)
    steps = old_world.ctx.folder
    world.ctx.folder.write_json(steps.read_json("steps", "01-orders.json"), OLD_ORDERS)
    book = await make_book(world.run, previous=old)
    for place in SHEETS:
        for sheet in getattr(book, place):
            assert gone not in sheet.model_dump_json(), sheet.id
            if sheet.id not in speaks:
                assert sheet in getattr(old, place), "the others are untouched"


def test_what_is_refused_later_leaves_every_part_of_the_older_book(
    whole: tuple[World, ResearchBook],
) -> None:
    """Finds, layouts and lines: what the user refuses after the first book must not come back as evidence."""
    old = whole[1]
    word = "drawing of the bike"
    told = [f.id for f in old.finds if word in f"{f.fact} {f.quote}"]
    assert told, "the mock run has a find that speaks of it"
    new = without_refused(old, ["Drawing of the bike"])
    assert not {f.id for f in new.finds} & set(told)
    assert word not in new.model_dump_json(exclude={"sources", "searches"})
    assert not any(i in new.model_dump_json(exclude={"sources"}).split('"') for i in told)
    assert len(new.finds) > len(old.finds) / 2 and [s.id for s in new.screens] == [
        s.id for s in old.screens
    ]
    assert without_refused(old, ["A thing that nobody names"]) is old


async def test_a_feature_that_went_away_leaves_the_book(
    whole: tuple[World, ResearchBook], tmp_path: Path
) -> None:
    old_world, old = whole
    raw = export()
    pack = raw["brief"]["package"]
    gone = next(f for f in pack["features"] if f["id"] == "F04")
    pack["features"].remove(gone)
    world = open_world(tmp_path, raw=raw)
    steps = old_world.ctx.folder
    world.ctx.folder.write_json(steps.read_json("steps", "01-orders.json"), OLD_ORDERS)
    book = await make_book(world.run, previous=old)
    assert "F04" not in {f.id for f in book.features}
    f01 = next(f for f in book.features if f.id == "F01")
    assert f01 == next(f for f in old.features if f.id == "F01")


async def test_without_the_old_work_list_only_new_orders_can_be_seen(
    whole: tuple[World, ResearchBook], tmp_path: Path
) -> None:
    world = open_world(tmp_path, raw=with_one_more(export()))
    book = await make_book(world.run, previous=whole[1])
    assert NO_FINGERPRINTS in book.about.notes and "F05" in {f.id for f in book.features}
