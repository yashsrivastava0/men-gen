"""The measures, the report, the judge (mock) and the query cases over the example book and the made-up web. No network."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

from evals.research_book import judge, metrics, queries, report

TESTS = Path(__file__).resolve().parents[3] / "agents" / "research" / "tests"
if str(TESTS) not in sys.path:
    sys.path.append(str(TESTS))

from support.book_example import example_book, example_run  # type: ignore[import-not-found]  # noqa: E402
from support.book_world import BookWorld, tool_shelf_export  # type: ignore[import-not-found]  # noqa: E402

from mde_research_agent.book.steps import NAMES, StepStore  # noqa: E402
from mde_research_agent.domain import book_run as r  # noqa: E402
from mde_research_agent.domain.book import BOOK_FILE  # noqa: E402
from mde_research_agent.ports.search import SearchHit, SearchRequest  # noqa: E402


async def make_run(folder: Path) -> None:
    ctx, state = await example_run(folder)
    await ctx.pool.search(
        SearchRequest(query="share tools with neighbours app", max_results=5), family="names"
    )
    state.orders = [
        r.Order(id=i, kind="screen", name="Shelf of tools") for i in ("S01", "S02", "S99")
    ]
    store = StepStore(folder)
    for name in NAMES:
        store.save(name, state)
    (folder / BOOK_FILE).write_text(json.dumps(example_book().to_json_dict()), encoding="utf-8")


@pytest.mark.asyncio
async def test_the_numbers_of_a_run(tmp_path: Path) -> None:
    await make_run(tmp_path)
    data = metrics.measure(tmp_path)
    assert data["orders"] == {"orders": 3, "with_sheet": 2, "not_found": 0, "neither": ["S99"]}
    assert data["main_screens"]["main_screens"] == 3 and data["main_screens"]["with_two_apps"] == 1
    assert data["main_screens"]["silent"] == []
    assert data["layouts"]["seen"] == {"count": 3, "share": 0.75}
    assert data["finds"] == {"kept": 26, "dropped": 1, "reasons": {"refused": 1}}
    assert data["quotes"]["not_on_page"] == [] and data["quotes"]["page_not_stored"] == []
    assert data["searches"]["searches"] == 1 and data["searches"]["hits"] > 0
    assert 0 <= data["wording"]["repeated_share"] < 0.2
    assert data["builder_questions"]["answerable_before"] == 1
    assert data["book_pages"] > 5


@pytest.mark.asyncio
async def test_a_search_that_never_went_out_is_not_counted(tmp_path: Path) -> None:
    await make_run(tmp_path)
    ctx, _ = await example_run(tmp_path)
    ctx.pool.limits = ctx.pool.limits.model_copy(update={"searches": 0, "extra_searches": 0})
    rec, _ = await ctx.pool.search(SearchRequest(query="sheds with tools nearby"), family="names")
    assert rec.error == "limit"
    assert metrics.measure(tmp_path)["searches"]["searches"] == 1


@pytest.mark.asyncio
async def test_the_report_prints_and_writes_them(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    await make_run(tmp_path)
    export = tmp_path / "export.json"
    export.write_text(json.dumps(tool_shelf_export()), encoding="utf-8")
    assert report.main([str(tmp_path), "--export", str(export)]) == 0
    out = capsys.readouterr().out
    assert "orders with a sheet or not found" in out and "2 of 3" in out
    saved = json.loads((tmp_path / "metrics.json").read_text(encoding="utf-8"))
    assert saved["schema"] == "research.book.metrics.v1"


def test_a_folder_without_a_book_is_said(tmp_path: Path) -> None:
    with pytest.raises(SystemExit, match="no readable"):
        metrics.measure(tmp_path)


def test_agencies_are_told_apart() -> None:
    assert metrics.is_agency("https://x.example/blog", "How to build an app like Y")
    assert not metrics.is_agency("https://help.x.example/a")


def test_the_judge_in_mock_mode_shows_the_form_only(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("LLM_MODE", "mock")
    (tmp_path / BOOK_FILE).write_text(json.dumps(example_book().to_json_dict()), encoding="utf-8")
    export = tmp_path / "export.json"
    export.write_text(json.dumps(tool_shelf_export()), encoding="utf-8")
    assert judge.main([str(tmp_path), "--export", str(export)]) == 2
    assert judge.main([str(tmp_path), "--export", str(export), "--mock"]) == 0
    out = json.loads((tmp_path / "judge.json").read_text(encoding="utf-8"))
    assert [m["name"] for m in out["marks"]] == list(judge.CRITERIA)
    assert out["mock"] is True and out["judged"] is False
    assert judge.nothing(judge.judge_input(tmp_path, tool_shelf_export())).marks == []


def test_twenty_cases_with_the_tested_pairs_first() -> None:
    cases = queries.load_cases()
    assert len(cases) == 20 and len({c["id"] for c in cases}) == 20
    assert all(c.get("bad") for c in cases[:5]) and not any(c.get("bad") for c in cases[5:])
    assert all(c["good"].get("words") for c in cases)


def test_what_a_good_hit_is() -> None:
    want = {
        "hosts": ["help.x.example"],
        "words": ["skip", "undo"],
        "min_words": 2,
        "kinds": ["help"],
    }
    assert queries.good(SearchHit(url="https://help.x.example/a", title="t"), want)
    assert queries.good(SearchHit(url="https://y.example/help/a", title="Skip or undo"), want)
    assert not queries.good(SearchHit(url="https://y.example/help/a", title="Skip"), want)
    assert not queries.good(SearchHit(url="https://y.example/blog", title="skip undo"), want)


@pytest.mark.asyncio
async def test_the_cases_run_over_the_made_up_web() -> None:
    port = BookWorld.made_up().ports().search
    assert port is not None
    case = {
        "id": "x",
        "family": "names",
        "query": "borrow a tool choose the day help",
        "bad": "zzz",
        "good": {"words": ["tool", "borrow"], "min_words": 2},
    }
    (row,) = await queries.run(port, [case])
    assert row["good"] > row["bad"]["good"] and row["hits"] > 0
    assert "good hits in all" in queries.table([row])


def test_the_check_names_a_request_nobody_answered(tmp_path: Path) -> None:
    from evals.research_book.stand_in import without_answer

    assert without_answer(tmp_path) == []
    (tmp_path / "answers").mkdir()
    (tmp_path / "answers" / "one.json").write_text("{}", encoding="utf-8")
    pending = [{"stem": "one"}, {"stem": "two"}]
    (tmp_path / "pending.json").write_text(json.dumps(pending), encoding="utf-8")
    assert without_answer(tmp_path) == ["two"]
