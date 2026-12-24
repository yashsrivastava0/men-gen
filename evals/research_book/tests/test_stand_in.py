"""The round driver and the judge without any model: the made-up web, one call, answers written by hand."""

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "agents/research/tests"))

from support.book_world import (  # noqa: E402  # pyright: ignore[reportMissingImports]
    EXAMPLE_BOOK,
    PACKAGE,
    BookWorld,
)

from evals.research_book import judge, stand_in  # noqa: E402
from mde_core.errors import CassetteMissing  # noqa: E402
from mde_research_agent.book.compose import BookRun  # noqa: E402


async def one_call(run: BookRun):
    """A stand-in for the whole run: one call of the model."""
    result = await run.ctx.ask.ask(judge.SPEC, judge.JudgeIn(app="a shed", text="one page"))
    run.ctx.folder.write_json(result.output, "seen.json")


def answer(score: float = 0.5) -> str:
    rows = [
        {"criterion": c, "score": score, "passed": True, "reason": "K001"} for c in judge.CRITERIA
    ]
    return json.dumps({"scores": rows})


@pytest.fixture(autouse=True)
def _private(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path / "data"))
    monkeypatch.delenv("LLM_MODE", raising=False)
    for name in ("KEENABLE_API_KEY", "keenable"):
        monkeypatch.delenv(name, raising=False)


async def test_a_round_asks_stops_and_goes_on_with_the_answer(tmp_path: Path) -> None:
    out = tmp_path / "work"
    args = {"ports": BookWorld().ports(), "make": one_call}
    first = await stand_in.run_round(PACKAGE, out, **args)
    assert first["status"] == "waiting" and len(first["pending"]) == 1
    stem = first["pending"][0]["stem"]
    assert (out / "requests" / f"{stem}.md").is_file() and (
        out / "inputs" / f"{stem}.json"
    ).is_file()
    assert "rsch.eval.book_judge: 1" in stand_in.report(first, out)

    (out / "answers" / f"{stem}.json").write_text('{"scores": []}', encoding="utf-8")
    assert "exactly one score" in stand_in.check_answers(out)[0]  # the call's own validator
    (out / "answers" / f"{stem}.json").write_text("not json", encoding="utf-8")
    assert "not a JSON object" in stand_in.check_answers(out)[0]
    assert stand_in.main(["run", "--package", str(PACKAGE), "--out", str(out)]) == 1

    (out / "answers" / f"{stem}.json").write_text(answer(), encoding="utf-8")
    assert stand_in.check_answers(out) == []
    second = await stand_in.run_round(PACKAGE, out, **args)
    assert second == {"status": "done", "answered": 1, "pending": []}
    assert json.loads((out / "seen.json").read_text())["scores"][0]["score"] == 0.5
    assert json.loads((out / "run.json").read_text())["label"] == "stand-in"


def test_a_slice_keeps_only_what_belongs_to_the_numbers() -> None:
    export = json.loads(PACKAGE.read_text(encoding="utf-8"))
    pack = stand_in.sliced_export(export, ["F02", "S03"])["brief"]["package"]
    assert [f["id"] for f in pack["features"]] == ["F02"] and [
        s["id"] for s in pack["screens"]
    ] == ["S03"]
    assert pack["paths"] == []
    assert pack["look"] == export["brief"]["package"]["look"]
    assert pack["not_included"] == export["brief"]["package"]["not_included"]
    assert "F01" not in json.dumps(pack) and "S01" not in json.dumps(pack["screens"])
    assert pack["look_ups"], "the look-up that helps F02 stays"
    assert export["brief"]["package"]["paths"], "the input is not changed"
    with pytest.raises(ValueError, match="F99"):
        stand_in.sliced_export(export, ["F99"])


async def test_the_judge_waits_for_its_file_and_reads_it(tmp_path: Path) -> None:
    run = tmp_path / "run"
    run.mkdir()
    (run / "research_book.json").write_bytes(EXAMPLE_BOOK.read_bytes())
    work = tmp_path / "judge"
    with pytest.raises(CassetteMissing) as waiting:
        await judge.judge(run, stand_in=work)
    (work / "answers" / f"{waiting.value.args[0]}.json").write_text(answer(0.8), encoding="utf-8")
    result = await judge.judge(run, stand_in=work)
    assert not result.used_fallback and [s.score for s in result.output.scores] == [0.8] * 5
