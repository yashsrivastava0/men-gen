"""The cost is said before a book run, a run the money cannot finish does not start, and what it used is written."""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path

import pytest

from mde_core.settings import load_settings
from mde_research_agent.book.cli import main
from mde_research_agent.book.estimate import COST_FILE, actual, estimate, planned, too_dear
from mde_research_agent.book.setup import read_book_input

PACKAGES = Path(__file__).resolve().parents[4] / "docs" / "compass" / "outputs"

LAUNDRY = PACKAGES / "stand-in-package-small-laundry-room.json"


def expected(**settings: object):
    given = read_book_input(json.loads(LAUNDRY.read_text(encoding="utf-8")))
    assert given is not None
    run = planned(given.pack)
    return run, estimate(run, load_settings(llm_mode="mock", **settings))


def test_calls_searches_and_money_are_counted_from_the_package() -> None:
    run, said = expected()
    assert said.full_sheets > 0 and said.orders >= said.full_sheets + said.short_sheets
    assert said.model_calls > said.full_sheets * 2  # at least written and improved once
    assert 0 < said.searches <= run.limits.searches
    assert said.model_usd > 0 and said.search_usd_if_reserve > 0


def test_the_money_follows_the_model_of_each_route() -> None:
    _, cheap = expected(
        model_routes=dict.fromkeys(("fast", "standard", "deep"), "claude-haiku-5-5")
    )
    _, dear = expected(
        model_routes=dict.fromkeys(("fast", "standard", "deep"), "claude-sonnet-5-5")
    )
    assert cheap.model_calls == dear.model_calls and cheap.model_usd < dear.model_usd


def test_a_run_the_money_cannot_finish_does_not_start() -> None:
    _, said = expected()
    need = Decimal(str(said.model_usd)) * Decimal("1.25")
    assert too_dear(said, need) == ""
    why = too_dear(said, need / 2)
    assert why.startswith("The budget cannot finish this run") and "Nothing was started" in why
    assert too_dear(said, need / 2, already=said.model_usd) == ""  # an earlier part paid it


def test_a_run_writes_what_it_used_beside_what_was_expected(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "run"
    main(["run", "--export", str(LAUNDRY), "--out", str(out), "--mock", "--until", "questions"])
    cost = json.loads((out / COST_FILE).read_text(encoding="utf-8"))
    assert cost["expected"]["model_calls"] > 0
    assert cost["actual"]["model_calls"] > 0 and cost["actual"]["model_usd"] == 0
    text = capsys.readouterr().out
    assert "expected: " in text and "fallbacks: 0" in text


def test_the_cost_of_a_run_is_what_the_ledger_holds_with_its_retries(tmp_path: Path) -> None:
    ledger = tmp_path / "ledger.jsonl"
    rows = [
        {
            "event": "reserve",
            "reservation_id": "r1",
            "scopes": ["research_run:mine"],
            "cost_micros": 9,
        },
        {
            "event": "commit",
            "reservation_id": "r1",
            "scopes": ["research_run:mine"],
            "cost_micros": 700_000,
        },
        {
            "event": "commit",
            "reservation_id": "r2",
            "scopes": ["research_run:other"],
            "cost_micros": 500_000,
        },
    ]
    ledger.write_text("".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")
    assert actual(tmp_path, ledger=ledger, run_id="mine").model_usd == 0.7
    assert actual(tmp_path).model_usd == 0
