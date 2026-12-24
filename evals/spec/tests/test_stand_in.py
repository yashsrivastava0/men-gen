"""The stand-in loop: a missing answer becomes a request file, an answered one is used, and the real engine finishes."""

from __future__ import annotations

import asyncio
from pathlib import Path

import pytest

from evals.spec import stand_in
from evals.spec.packs import from_dir
from mde_core.errors import CassetteMissing

MAX_ROUNDS = 12


def _round(work: Path, **kw):
    return asyncio.run(stand_in.run_round(work, None, synth="tiny", **kw))


def test_the_first_round_writes_the_request_and_makes_no_pack(tmp_path: Path) -> None:
    out = _round(tmp_path)
    assert out["status"] == "failed" and out["answered"] == 0
    stems = [p["stem"] for p in out["pending"]]
    assert stems and all((tmp_path / "requests" / f"{s}.md").is_file() for s in stems)
    text = (tmp_path / "requests" / f"{stems[0]}.md").read_text(encoding="utf-8")
    for part in ("# SYSTEM", "# USER", "# OUTPUT JSON SCHEMA", f"answers/{stems[0]}.json"):
        assert part in text


def test_answering_round_after_round_ends_in_an_approved_pack(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    real = stand_in.FileProvider.complete

    async def complete(self, request):
        try:
            return await real(self, request)
        except CassetteMissing as exc:  # play the person who writes the answer for the next round
            text = (await self._mock.complete(request)).text
            (self.answers / f"{exc.args[0]}.json").write_text(text, encoding="utf-8")
            raise

    monkeypatch.setattr(stand_in.FileProvider, "complete", complete)
    out = {}
    for _ in range(MAX_ROUNDS):
        out = _round(tmp_path)
        if not out["pending"]:
            break
    assert out["pending"] == [] and out["status"] == "approved"
    assert out["answered"] > 0 and out["mocked"] == 0
    assert stand_in.check_answers(tmp_path) == []

    pack_dir = Path(out["run_dir"]) / "pack"
    task = from_dir(pack_dir).tasks[-1]
    text = stand_in.task_text(pack_dir, task["id"])
    assert text.startswith("=== TASK CARD") and task["id"] in text
    for path in task["reads"]["screens"]:
        assert f"=== {path} (" in text


def test_a_call_can_be_left_to_its_mock_handler(tmp_path: Path) -> None:
    first = _round(tmp_path)["pending"][0]["call"]
    out = _round(tmp_path, mock_calls=[first])
    assert out["mocked"] > 0 and first not in {p["call"] for p in out["pending"]}


def test_a_wrong_answer_file_is_named_before_a_round_is_spent_on_it(tmp_path: Path) -> None:
    answers = tmp_path / "answers"
    answers.mkdir()
    (answers / "spec.plan-main-0000000000000000.json").write_text("not json", encoding="utf-8")
    (answers / "no.such_call-main-0000000000000000.json").write_text("{}", encoding="utf-8")
    problems = stand_in.check_answers(tmp_path)
    assert any("not a JSON object" in p for p in problems)
    assert any("no call is named no.such_call" in p for p in problems)


def test_a_larger_reading_limit_keeps_the_budgets_consistent() -> None:
    own, larger = stand_in.config_for(None).budgets, stand_in.config_for(42_000).budgets
    assert (own.task_read_budget, larger.task_read_budget) == (28_000, 42_000)
    assert larger.task_shards_cap - own.task_shards_cap == 14_000
    assert larger.slice_cap == own.slice_cap  # only the shared files get the room
