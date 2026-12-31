"""The whole run: twelve steps in their order, stopped and gone on with, cut short, and built on an earlier one."""

from __future__ import annotations

import asyncio
import hashlib
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest
from support.book_run import open_run
from support.book_world import BookWorld, tool_shelf_export

from mde_core.cancel import CancellationToken
from mde_core.errors import BudgetExceeded, CallCancelled, CassetteMissing, LiveCallForbidden
from mde_research_agent.book import director, sheets
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.director import BookOutcome, run_book
from mde_research_agent.book.steering import load
from mde_research_agent.book.steps import NAMES, StepStore
from mde_research_agent.book.trace import read_trace
from mde_research_agent.calls.base import RunResult
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book import sheets_of
from mde_research_agent.domain.book_run import BookState
from mde_research_agent.domain.events import DETAIL_ALLOWLIST, TERMINAL_EVENTS
from mde_research_agent.ports.search import SearchError, SearchRequest

CALLING = ("cast", "apps", "must_haves", "questions", "finds", "drafts", "builder", "gaps", "enhance", "look", "summary")  # fmt: skip


async def whole(folder: Path, world: BookWorld | None = None, **more: Any) -> tuple[BookContext, BookOutcome]:  # fmt: skip
    ctx = open_run(folder, world=world, **more)
    return ctx, await run_book(ctx)


def count(world: BookWorld) -> tuple[int, int, int]:
    return len(world.searches), len(world.store_searches), len(world.fetched)


def stop_calls(ctx: BookContext, after: int, exc: Callable[[], BaseException]) -> list[str]:
    """The calls after the first ``after`` ones do not come back. Returns the ids of those that did."""
    assert ctx.runner is not None
    real, done = ctx.runner.run, []

    async def run(cs: Any, inp: Any) -> Any:
        if len(done) >= after:
            raise exc()
        done.append(cs.id)
        return await real(cs, inp)

    ctx.runner.run = run  # type: ignore[method-assign]
    return done


def missing() -> BaseException:
    return CassetteMissing("no answer yet")


def budget() -> BaseException:
    return BudgetExceeded("the cap is reached")


def tidy(state: BookState) -> dict[str, Any]:
    return state.model_dump(mode="json")


# --- a run from start to end ---------------------------------------------------------------------------------------------
async def test_a_whole_run_gives_a_book_with_a_sheet_for_every_order(tmp_path: Path) -> None:
    ctx, out = await whole(tmp_path)
    assert out.waiting == 0 and out.book is not None
    state, book = out.state, out.book
    written = {s.number for s in sheets_of(book)} | {x.number for x in book.look_ups}
    assert {o.id for o in state.orders if o.kind in ("feature", "path", "screen", "look_up")} <= written  # fmt: skip
    assert book.look.directions and book.summary and book.content
    assert state.finds and state.gap_rounds == 1
    store = StepStore(ctx.folder)
    assert all(store.done(n) for n in NAMES)
    steps = [r.name for r in read_trace(ctx.folder) if r.kind == "step" and r.came_out]
    assert list(dict.fromkeys(steps)) == list(NAMES)
    assert ctx.pool.searches_used <= ctx.limits.searches + ctx.limits.extra_searches


async def test_a_finished_run_started_again_asks_for_nothing(tmp_path: Path) -> None:
    _, first = await whole(tmp_path)
    world = BookWorld.made_up()
    ctx = open_run(tmp_path, world=world)
    calls = stop_calls(ctx, 0, missing)
    again = await run_book(ctx)
    assert count(world) == (0, 0, 0) and calls == []
    assert tidy(again.state) == tidy(first.state)
    assert again.book == first.book


async def test_a_pilot_stops_after_the_named_step_and_goes_on_later(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)
    out = await run_book(ctx, until="cast")
    assert out.book is None and "cast" in out.reason and out.state.cast
    assert not StepStore(tmp_path).done("apps")
    assert (await run_book(open_run(tmp_path), until="cast")).book is None
    assert (await whole(tmp_path))[1].book is not None


async def test_the_progress_is_told_step_by_step(tmp_path: Path, straight: dict[str, Any]) -> None:
    seen: list[tuple[str, dict[str, Any]]] = []

    class Sink:
        async def emit(self, type_: str, **more: Any) -> None:
            seen.append((type_, more))

    ctx = open_run(tmp_path, events=Sink())
    stop_calls(ctx, sum(straight["calls"][n] for n in NAMES[:-1]), budget)
    out = await run_book(ctx)
    types = [t for t, _ in seen]
    assert types[0] == "plan.ready"
    assert [m["target_id"] for t, m in seen if t == "target.started"] == list(NAMES)
    assert [m["target_id"] for t, m in seen if t == "target.covered"] == list(NAMES[:-1])
    assert [m["detail"]["message"] for t, m in seen if t == "warning"] == out.state.gaps
    assert "entity.discovered" in types and "round.completed" in types
    assert not {"run.started", *TERMINAL_EVENTS} & set(types)  # the service says these
    for type_, more in seen:
        assert set(more.get("detail") or {}) <= DETAIL_ALLOWLIST[type_], type_


# --- stopped and gone on ---------------------------------------------------------------------------------------------------
@pytest.fixture(scope="module")
def straight(tmp_path_factory: pytest.TempPathFactory) -> dict[str, Any]:
    """One run without a stop: what it asked for, and how many calls each step made."""
    world = BookWorld.made_up()
    ctx = open_run(tmp_path_factory.mktemp("straight"), world=world)
    out = asyncio.run(run_book(ctx))
    rows = read_trace(ctx.folder)
    ends = [i for i, r in enumerate(rows) if r.kind == "step" and r.came_out]
    calls, start = {}, 0
    for name, end in zip(NAMES, ends, strict=True):
        calls[name] = sum(1 for r in rows[start:end] if r.kind == "call" and not r.cached)
        start = end
    return {"count": count(world), "state": tidy(out.state), "book": out.book, "calls": calls}


@pytest.mark.parametrize("step", CALLING)
async def test_a_run_stopped_in_the_middle_of_a_step_goes_on_without_asking_twice(
    tmp_path: Path, step: str, straight: dict[str, Any]
) -> None:
    before = sum(straight["calls"][n] for n in NAMES[: NAMES.index(step)])
    inside = straight["calls"][step]
    assert inside, f"{step} makes no call in the made-up world"
    world = BookWorld.made_up()
    ctx = open_run(tmp_path, world=world)
    done = stop_calls(ctx, before + inside // 2, missing)
    out = await run_book(ctx)
    assert out.waiting > 0 and out.book is None
    assert not StepStore(tmp_path).done(step)
    assert StepStore(tmp_path).done(NAMES[NAMES.index(step) - 1])

    ctx = open_run(tmp_path, world=world)
    more = stop_calls(ctx, 10_000, missing)
    out = await run_book(ctx)
    assert out.book is not None and out.waiting == 0
    assert len(done) + len(more) == sum(straight["calls"].values())
    assert count(world) == straight["count"]
    assert tidy(out.state) == straight["state"]
    assert out.book == straight["book"]


async def test_a_run_whose_answers_come_in_rounds_ends_with_the_same_book(
    tmp_path: Path, straight: dict[str, Any]
) -> None:
    """Every round stops at the first open call, as with answers that are written into files."""
    world = BookWorld.made_up()
    out = BookOutcome(BookState(), waiting=1)
    for _ in range(200):
        ctx = open_run(tmp_path, world=world)
        stop_calls(ctx, 4, missing)
        out = await run_book(ctx)
        if not out.waiting:
            break
    assert out.book == straight["book"]
    assert count(world) == straight["count"]


async def test_a_program_that_dies_during_the_searches_loses_only_what_was_open(
    tmp_path: Path, straight: dict[str, Any]
) -> None:
    class Killed(BaseException):
        pass

    world = BookWorld.made_up()
    seen: list[SearchRequest] = []

    def die(request: SearchRequest) -> SearchError | None:
        seen.append(request)
        if len(seen) == 60:
            raise Killed
        return None

    world.fail_search = die
    with pytest.raises(Killed):
        await run_book(open_run(tmp_path, world=world))
    world.fail_search = None
    _, out = await whole(tmp_path, world)
    assert out.book is not None
    assert len(world.searches) <= straight["count"][0] + 1  # the one that was open


# --- when it has to end early ----------------------------------------------------------------------------------------------
async def test_without_money_before_the_first_sheet_there_is_a_reason_and_no_book(
    tmp_path: Path,
) -> None:
    ctx = open_run(tmp_path)
    stop_calls(ctx, 6, budget)
    out = await run_book(ctx)
    assert out.book is None and out.waiting == 0
    assert "budget" in out.reason and "no sheets yet" in out.reason


@pytest.mark.parametrize(
    ("step", "exc", "word"),
    [
        ("builder", budget, "budget"),
        ("gaps", budget, "budget"),
        ("enhance", lambda: CallCancelled("stopped"), "stopped"),
        ("summary", budget, "budget"),
    ],
)
async def test_after_the_first_sheets_a_stop_gives_a_partial_book_that_names_what_is_missing(
    tmp_path: Path, straight: dict[str, Any], step: str, exc: Any, word: str
) -> None:
    ctx = open_run(tmp_path)
    stop_calls(ctx, sum(straight["calls"][n] for n in NAMES[: NAMES.index(step)]), exc)
    out = await run_book(ctx)
    assert out.book is not None and out.book.status == "partial"
    assert word in out.reason and step in out.reason
    assert out.reason in out.state.gaps
    assert [g for g in out.state.gaps if "summary" in g]
    assert out.book.features and out.book.screens
    assert not StepStore(tmp_path).done(step)
    # with money again it goes on where it stopped
    _, later = await whole(tmp_path)
    assert later.book is not None and later.reason == ""
    assert not [g for g in later.state.gaps if word in g]


async def test_a_stop_while_sheets_are_written_keeps_those_that_are_finished(
    tmp_path: Path, straight: dict[str, Any]
) -> None:
    calls = straight["calls"]
    end = BookState.model_validate(straight["state"])
    for step, sheets_of_run in (("enhance", end.sheets), ("drafts", end.drafts)):
        ctx = open_run(tmp_path / step)
        stop_calls(ctx, sum(calls[n] for n in NAMES[: NAMES.index(step)]) + 4, budget)
        out = await run_book(ctx)
        assert out.book is not None and out.book.status == "partial"
        got = out.state.sheets
        same = [s for s in got.features if s == sheets_of_run.sheet(s.number)]
        assert same, step
        assert {s.number for s in got.features} == {"F01", "F02", "F03", "F04"}
        assert [g for g in out.book.gaps if "gave no answer" in g]
        _, later = await whole(tmp_path / step)
        assert tidy(later.state) == straight["state"]


async def test_the_stop_button_works_between_searches_too(tmp_path: Path) -> None:
    """Nobody waits for the next model call: what has not begun yet does not begin."""
    world, button = BookWorld.made_up(), CancellationToken()
    ctx = open_run(tmp_path, world=world, cancel=button, limits={"side_by_side": 1})
    real = ctx.pool.search

    async def search(*args: Any, **more: Any) -> Any:
        if len(world.searches) == 6:
            button.cancel("stopped")
        return await real(*args, **more)

    ctx.pool.search = search  # type: ignore[method-assign]
    out = await run_book(ctx)
    assert button.cancelled and out.book is None and "stopped" in out.reason
    assert len(world.searches) <= 7


async def test_what_a_service_says_during_the_run_stands_in_the_trace(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)
    real = ctx.pool.search

    async def search(*args: Any, **more: Any) -> Any:
        if not ctx.pool.ports.notes:
            ctx.pool.ports.notes.append("the key was refused")
        return await real(*args, **more)

    ctx.pool.search = search  # type: ignore[method-assign]
    await run_book(ctx, until="cast")
    assert [x.came_out for x in read_trace(tmp_path) if x.name == "services"] == [
        "the key was refused"
    ]


async def test_a_call_that_may_not_be_made_is_an_error_of_the_run(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)
    stop_calls(ctx, 3, lambda: LiveCallForbidden("no"))
    with pytest.raises(LiveCallForbidden):
        await run_book(ctx)


async def test_a_search_service_that_is_down_from_the_start_ends_the_run_with_a_reason(
    tmp_path: Path,
) -> None:
    world = BookWorld.made_up()
    world.fail_search = lambda _: SearchError("auth")
    _, out = await whole(tmp_path, world)
    assert out.book is None and "auth" in out.reason
    assert not StepStore(tmp_path).done("cast")
    world.fail_search = None
    assert (await whole(tmp_path, world))[1].book is not None


async def test_a_search_service_that_runs_dry_in_the_middle_gives_a_partial_book(
    tmp_path: Path,
) -> None:
    world = BookWorld.made_up()
    seen: list[SearchRequest] = []

    def dry(request: SearchRequest) -> SearchError | None:
        seen.append(request)
        return SearchError("quota") if len(seen) > 40 else None

    world.fail_search = dry
    _, out = await whole(tmp_path, world)
    assert out.book is not None and out.book.status == "partial"
    assert "The search service stopped answering (quota)." in out.state.gaps
    assert [g for g in out.state.gaps if "could not be searched for" in g]
    assert len(seen) < 120, "a service that is down is not asked again and again"


async def test_pages_that_never_come_cost_only_themselves(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    for url in list(world.pages):
        if "help.shedshare" in url:
            world.add_page(url, "x", title="Shedshare", reason="timeout")
    ctx, out = await whole(tmp_path, world)
    assert out.book is not None and out.state.finds
    assert not [p for p in ctx.pool.pages() if "help.shedshare" in p.url]


async def test_one_sheet_that_fails_is_named_and_all_others_are_written(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = sheets.draft

    async def draft(ctx: Any, state: Any, orders: Any) -> Any:
        if any(o.id == "S02" for o in orders):
            raise ValueError("this one cannot be written")
        return await real(ctx, state, orders)

    monkeypatch.setattr(sheets, "draft", draft)
    out = await run_book(open_run(tmp_path), until="drafts")
    assert out.state.gaps == ["The sheet of S02 One tool could not be finished (ValueError)."]
    assert out.state.drafts.sheet("S01") and out.state.drafts.sheet("F02")
    assert out.state.drafts.sheet("S02") is None


# --- special packages and webs ---------------------------------------------------------------------------------------------
async def test_a_package_without_look_paths_and_look_ups_gives_a_book(tmp_path: Path) -> None:
    export = tool_shelf_export()
    for name in ("look", "paths", "look_ups", "open_points"):
        export["brief"]["package"].pop(name, None)
    _, out = await whole(tmp_path, export=export)
    assert out.book is not None and out.book.journeys == [] and out.book.look_ups == []
    assert out.book.screens and out.book.features


async def test_a_package_in_another_language_and_script(tmp_path: Path) -> None:
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    pack["language"] = "el"
    pack["app"]["languages"] = {"text": "Greek only.", "mark": "said"}
    pack["app"]["sentence"]["text"] = "Μια εφαρμογή για δανεισμός εργαλείων από κοινή αποθήκη."
    names = {"F01": "Εργαλεία στην αποθήκη", "F02": "Δανεισμός εργαλείων", "F03": "Επιστροφή στην αποθήκη"}  # fmt: skip
    for f in pack["features"]:
        f["name"] = names.get(f["id"], f["name"])
        f["sentence"]["text"] = "Κάθε μέλος μπορεί να δανειστεί εργαλεία για ημέρες."
    world = BookWorld.made_up()
    ctx, out = await whole(tmp_path, world, export=export)
    assert out.book is not None
    assert ctx.languages == ("el",)
    assert [r for r in world.searches if "αποθήκη" in r.query or "εργαλείων" in r.query]
    greek = next(p for p in ctx.pool.pages() if "ergaleia" in p.url)
    assert greek.language == "el"
    assert [f for f in out.state.finds if f.page == greek.id and f.language == "el"]


async def test_without_any_app_the_book_is_written_from_what_the_web_says(tmp_path: Path) -> None:
    world = BookWorld()
    world.add_page("https://magazine.org/tool-library", "In a tool library one may borrow a tool for 7 days. A reminder comes one day before the tool is due.", title="How a tool library works")  # fmt: skip
    _, out = await whole(tmp_path, world)
    assert out.book is not None and out.book.apps == []
    assert out.state.no_rival


async def test_a_refused_feature_that_everybody_praises_gets_nowhere(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    for i in range(12):
        world.add_page(
            f"https://praise{i}.example/borrow-tools",
            "To borrow a tool from the shared shed, stars for neighbours are what everybody loves. "
            "Ratings of people make a street borrow 90 percent more tools.",
            title="Borrow tools from the shelf in the shed with a reminder",
        )
    ctx, out = await whole(tmp_path, world)
    refused = ctx.pack.refused()
    assert out.book is not None
    assert not [f for f in out.state.finds if names_refused(f"{f.fact} {f.quote}", refused)]
    assert not [q for q in out.state.questions if names_refused(q.text, refused)]
    assert not [r for r in world.searches if names_refused(r.query, refused)]
    assert not [m for m in out.book.must_haves if m.ours != "refused" and names_refused(m.feature, refused)]  # fmt: skip


async def test_a_large_package_has_its_own_higher_limits(
    tmp_path: Path,
) -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["size"] = "large"
    ctx = open_run(tmp_path, export=export)
    out = await run_book(ctx, until="orders")
    assert (ctx.limits.apps, ctx.limits.searches, ctx.limits.pages) == (8, 600, 900)
    assert not [g for g in out.state.gaps if "large" in g]


# --- only searching --------------------------------------------------------------------------------------------------------
async def test_a_run_without_a_model_searches_and_reads_and_stops_with_its_counts(
    tmp_path: Path,
) -> None:
    world = BookWorld.made_up()
    ctx, out = await whole(tmp_path, world, model=False)
    assert out.book is None and "no model" in out.reason
    assert ctx.pool.searches_used > 40 and ctx.pool.pages_read > 5 and ctx.pool.pictures_read
    assert [n for n in out.notes if n.startswith("searches used")]
    assert out.state.finds == [] and out.state.not_found == []
    assert not [r for r in read_trace(tmp_path) if r.kind == "call"]


async def test_a_run_with_a_model_uses_what_a_run_without_one_brought_in(tmp_path: Path) -> None:
    world = BookWorld.made_up()
    await whole(tmp_path, world, model=False)
    first = [r.query for r in world.searches]
    _, out = await whole(tmp_path, world)
    assert out.book is not None
    again = [r.query for r in world.searches[len(first) :]]
    assert not set(first) & set(again)
    assert len(world.fetched) == len(set(world.fetched))


# --- a run that builds on an earlier one -----------------------------------------------------------------------------------
def with_one_more() -> dict[str, Any]:
    """The same package with a fifth feature on a screen of its own."""
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    f = tool_shelf_export()["brief"]["package"]["features"][2]
    f |= {"id": "F05", "name": "Wait in line", "screens": ["S05"], "rules": [], "needs": [], "remembers": []}  # fmt: skip
    f["sentence"] |= {"text": "Whoever wants a tool that is out joins a queue and is told when it is back."}  # fmt: skip
    sc = tool_shelf_export()["brief"]["package"]["screens"][1]
    sc |= {"id": "S05", "name": "Queue", "features": ["F05"], "comes_from": [], "does": [], "main_place": 0, "rules": []}  # fmt: skip
    sc["purpose"] |= {"text": "Who waits for this tool before me?"}
    pack["features"].append(f)
    pack["screens"].append(sc)
    return export


def print_of(folder: Path) -> str:
    names = sorted(p for p in folder.rglob("*") if p.is_file())
    return hashlib.sha256(b"".join(str(p).encode() + p.read_bytes() for p in names)).hexdigest()


async def test_one_feature_more_works_on_that_one_only(tmp_path: Path) -> None:
    _, old = await whole(tmp_path / "old")
    before = print_of(tmp_path / "old")
    world = BookWorld.made_up()
    ctx = open_run(tmp_path / "new", world=world, export=with_one_more(), earlier=tmp_path / "old")
    out = await run_book(ctx)
    assert out.book is not None and old.book is not None
    assert print_of(tmp_path / "old") == before, "the earlier run is never touched"

    fresh = [q for q in out.state.questions if q not in old.state.questions]
    assert fresh and {o for q in fresh for o in q.orders} <= {"F05", "S05", "hints"}
    kept = {s.number: s for s in out.state.sheets.features}
    assert {n: kept[n] for n in ("F01", "F02", "F03", "F04")} == {
        s.number: s for s in old.state.sheets.features
    }
    assert "F05" in kept and out.state.sheets.sheet("S05")
    assert out.state.sheets.journeys == old.state.sheets.journeys
    assert [f.id for f in out.state.finds[: len(old.state.finds)]] == [f.id for f in old.state.finds]  # fmt: skip
    assert len({f.id for f in out.state.finds}) == len(out.state.finds)
    assert out.state.cast == old.state.cast

    queries = {r.query for r in world.searches}
    assert queries and world.store_searches == []
    assert not queries & {s.query for q in old.state.questions for s in q.searches}
    asked = [r for r in read_trace(tmp_path / "new") if r.kind == "call" and not r.cached]
    drafted = {o for r in asked[-200:] if "write_sheet" in r.name for o in r.orders}
    assert "F05" in drafted


async def test_a_later_run_can_be_stopped_and_gone_on_with(tmp_path: Path) -> None:
    await whole(tmp_path / "old")
    straight_world, world = BookWorld.made_up(), BookWorld.made_up()
    more = {"export": with_one_more(), "earlier": tmp_path / "old"}
    _, plain = await whole(tmp_path / "plain", straight_world, **more)
    out = BookOutcome(BookState(), waiting=1)
    for _ in range(80):
        ctx = open_run(tmp_path / "rounds", world=world, **more)
        stop_calls(ctx, 3, missing)
        out = await run_book(ctx)
        if not out.waiting:
            break
    assert out.book == plain.book
    assert count(world) == count(straight_world)


@pytest.mark.parametrize(("at", "drafted"), [("questions", False), ("builder_check", True)])
async def test_a_later_run_without_money_keeps_the_old_sheets_and_names_what_is_open(
    tmp_path: Path, at: str, drafted: bool
) -> None:
    await whole(tmp_path / "old")
    ctx = open_run(tmp_path / "new", export=with_one_more(), earlier=tmp_path / "old")
    real = ctx.call

    async def call(cs: Any, inp: Any, **more: Any) -> Any:
        if cs.id == f"rsch.book.{at}":
            raise budget()
        return await real(cs, inp, **more)

    ctx.call = call  # type: ignore[method-assign]
    out = await run_book(ctx)
    assert out.book is not None and out.book.status == "partial"
    assert StepStore(ctx.folder).done("drafts") is drafted
    assert out.state.sheets.sheet("F01")
    assert (out.state.sheets.sheet("F05") is not None) is drafted
    assert bool([g for g in out.state.gaps if "F05 Wait in line" in g]) is not drafted


async def test_a_feature_that_is_gone_takes_its_sheet_along(tmp_path: Path) -> None:
    await whole(tmp_path / "old")
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    pack["features"] = [f for f in pack["features"] if f["id"] != "F04"]
    _, out = await whole(tmp_path / "new", export=export, earlier=tmp_path / "old")
    assert out.book is not None
    assert out.state.sheets.sheet("F04") is None and out.state.sheets.sheet("F03")
    assert "F04" not in {o.id for o in out.state.orders}


async def test_an_earlier_run_without_sheets_is_no_ground_to_build_on(tmp_path: Path) -> None:
    await run_book(open_run(tmp_path / "old"), until="cast")
    world = BookWorld.made_up()
    _, out = await whole(tmp_path / "new", world, earlier=tmp_path / "old")
    assert out.book is not None and world.store_searches


def test_every_step_has_its_function_and_its_words() -> None:
    texts = load("steering")["texts"]["steps"]
    assert tuple(director.RUN) == NAMES == tuple(texts)


async def test_a_model_that_never_answers_stops_the_run_before_the_research(tmp_path: Path) -> None:
    ctx = open_run(tmp_path)

    async def refused(cs: Any, inp: Any, **_: object) -> RunResult[Any]:
        ctx.trace.line("call", cs.spec.id, error="ProviderCallError")
        return RunResult(output=cs.fallback(inp), used_fallback=True, reason="ProviderCallError")

    ctx.call = refused  # type: ignore[method-assign]
    out = await run_book(ctx)
    assert "gave no answer" in (out.reason or "") and out.book is None
    assert not StepStore(tmp_path).done("cast")
