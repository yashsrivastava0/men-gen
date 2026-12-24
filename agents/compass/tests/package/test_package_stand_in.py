"""The stand-in: a whole talk and the package with answers out of files (``evals/compass/stand_in.py``)."""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from typing import Any

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.domain.package import Package
from mde_compass.engine.package_checks import run_checks
from mde_llm_gateway.providers.mock import MockProvider

ROOT = str(Path(__file__).resolve().parents[4])
if ROOT not in sys.path:  # the proof tools live next to the packages, not in one
    sys.path.insert(0, ROOT)

from evals.compass import stand_in  # noqa: E402

SCRIPT: dict[str, Any] = {
    "messages": ["An app where people lend each other tools and bring them back"],
    "answers": [{"about": "type:features", "say": "no payments"}],
    "otherwise": "recommended",
    "changes": [{"action": "set_size", "value": "large"}, {"say": "Who can see this?"}],
}


@pytest.fixture
def somebody(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Somebody writes the answer of every request before the next round: here the mock handlers do it."""
    written: list[str] = []
    write = stand_in.WaitingProvider._write_request

    def answered(self: Any, stem: str, request: Any) -> None:
        write(self, stem, request)
        done: Any = MockProvider().complete(request)
        try:  # the mock never waits, so one step runs it to its end
            done.send(None)
        except StopIteration as end:
            (self.answers / f"{stem}.json").write_text(end.value.text, encoding="utf-8")
            written.append(stem)

    monkeypatch.setattr(stand_in.WaitingProvider, "_write_request", answered)
    return written


def rounds(run: Any, most: int = 14) -> tuple[dict[str, Any], list[list[str]]]:
    asked: list[list[str]] = []
    for _ in range(most):
        result = asyncio.run(run())
        if result["status"] == "done":
            return result, asked
        assert result["pending"], result
        asked.append([p["call"] for p in result["pending"]])
    raise AssertionError(f"never done: {asked}")


def test_a_whole_talk_ends_with_a_package(tmp_path: Path, somebody: list[str]) -> None:
    script = stand_in.Script.model_validate(SCRIPT)
    result, asked = rounds(lambda: stand_in.run_talk(tmp_path, script))
    assert len(somebody) == len(set(somebody)) == result["answered"]  # nothing was asked twice
    calls = [c for r in asked for c in r]
    assert {"cmp.plan_questions", "cmp.propose_features", "cmp.package_outline"} <= set(calls)
    # nothing is written on a guess: the slices wait for the outline, and stand next to each other
    first = next(i for i, r in enumerate(asked) if "cmp.package_outline" in r)
    assert "cmp.package_slice" not in [c for r in asked[: first + 1] for c in r]
    assert {"cmp.package_slice", "cmp.package_shared"} <= set(asked[first + 1])
    assert result["questions"] and result["fallbacks"] == [] and result["findings"] == []
    assert "cmp.package_text" in calls and "error" in result["changes"][1]  # a question: no change
    pack = Package.model_validate_json((tmp_path / "out" / "package.json").read_text("utf-8"))
    assert pack.written and (pack.size, pack.size_from) == ("large", "user")
    assert any("lend each other tools" in u.text for u in pack.words)
    assert (tmp_path / "out" / "package.md").read_text("utf-8").startswith("# ")
    assert json.loads((tmp_path / "out" / "view.json").read_text("utf-8"))["ready"]
    assert stand_in.check_answers(tmp_path) == []


def test_only_the_package_from_a_brief(
    tmp_path: Path, somebody: list[str], example: Package
) -> None:
    brief = Brief(package=example)
    result, asked = rounds(lambda: stand_in.run_write(tmp_path, brief))
    assert asked[0] == ["cmp.package_outline"] and result["findings"] == []
    pack = Package.model_validate_json((tmp_path / "out" / "package.json").read_text("utf-8"))
    assert {f.name for f in example.features} <= {f.name for f in pack.features}
    assert run_checks(pack) == []


def test_a_wrong_answer_file_is_named_before_a_round(tmp_path: Path) -> None:
    folder = tmp_path / "answers"
    folder.mkdir()
    (folder / "cmp.package_read-main-0123.json").write_text("{}", encoding="utf-8")
    (folder / "cmp.package_slice-main-0123.json").write_text('{"features": 3}', encoding="utf-8")
    (folder / "cmp.nothing-main-0123.json").write_text("{}", encoding="utf-8")
    problems = stand_in.check_answers(tmp_path)
    assert any("package_slice" in p and "features" in p for p in problems)
    assert any("cmp.nothing" in p for p in problems)
