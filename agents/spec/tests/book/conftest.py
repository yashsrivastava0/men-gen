"""The build book lane under test: made-up inputs, a real store and the mock gateway, or scripted answers.

``open_book(export, research=, only=, answers=)`` gives a ``BookRun`` whose package is sorted; ``answers`` maps a call id to
a function from its input to its answer (it may raise ``Truncated``), everything else answers with its baseline.
``whole_run(export, ...)`` runs the service offline from start to approval and gives the run's folder."""

from __future__ import annotations

import json
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[4]
if str(ROOT) not in sys.path:  # the made-up inputs stand in evals/, which is no installed package
    sys.path.insert(0, str(ROOT))

from evals.spec_book import mock_inputs  # noqa: E402
from mde_compass_intake import intake as read_intake  # noqa: E402
from mde_compass_intake.book_package import package_of_export  # noqa: E402
from mde_spec_agent.calls.base import RunResult  # noqa: E402
from mde_spec_agent.lanes.book.engine import BookRun, open_run  # noqa: E402
from mde_spec_agent.lanes.book.maker import lane_version  # noqa: E402
from mde_spec_agent.lanes.book.sorting import apply_changes, fill_from_package  # noqa: E402
from mde_spec_agent.service import run_to_end  # noqa: E402
from mde_spec_agent.testing import make_test_context  # noqa: E402


class ScriptedRunner:
    """Stands in for the call runner: counts what was asked, answers from ``answers`` or with the baseline."""

    def __init__(self, answers: dict[str, Callable[[Any], Any]] | None = None) -> None:
        self.answers = answers or {}
        self.asked: list[tuple[str, str]] = []  # call id, node
        self.given: list[Any] = []

    async def run(self, call: Any, given: Any, *, node_ids: Any = (), step: str = "") -> Any:
        self.asked.append((call.id, node_ids[0]))
        self.given.append(given)
        make = self.answers.get(call.id)
        out = make(given) if make else call.fallback(given)
        return out if isinstance(out, RunResult) else RunResult(output=out)


@pytest.fixture
def small() -> dict[str, Any]:
    return mock_inputs.small()


@pytest.fixture
def research_file(tmp_path: Path) -> Path:
    path = tmp_path / "research_book.json"
    path.write_text(json.dumps(mock_inputs.research_book()), encoding="utf-8")
    return path


@pytest.fixture
def open_book(tmp_path: Path) -> Callable[..., BookRun]:
    count = iter(range(1000))

    def build(
        export: dict[str, Any],
        *,
        research: Path | None = None,
        only: tuple[str, ...] = (),
        answers: dict[str, Callable[[Any], Any]] | None = None,
        from_run: str = "",
        sort: bool = True,
        previous: str = "",
        changes: dict[str, Any] | None = None,
    ) -> BookRun:
        n = next(count)
        ctx = make_test_context(tmp_path, program=f"prog-{n}", input_hash=f"h{n}")
        ctx.store.update_run(
            ctx.run_id,
            book=True,
            only=list(only),
            from_run=from_run,
            research_path=str(research) if research else None,
        )
        if previous:
            ctx.store.write_text(ctx.run_id, "book-previous.json", previous)
            ctx.store.update_run(ctx.run_id, book_version=lane_version())
        if changes:
            ctx.store.write_text(ctx.run_id, "changes.json", json.dumps(changes))
        ctx.spec_input = read_intake(export).spec_input
        ctx.package = package_of_export(export)
        ctx.runner = ScriptedRunner(answers)  # type: ignore[assignment]
        run = open_run(ctx).for_step("test")
        if sort:
            fill_from_package(run.book, run.package)
            apply_changes(run.book, run.previous, run.changes)
        return run

    return build


@pytest.fixture
def whole_run(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Callable[..., Path]:
    monkeypatch.setenv("MDE_ENV_FILE", "")
    monkeypatch.setenv("SPEC_DATA_DIR", str(tmp_path / "spec"))
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path / "no-research"))

    def run(export: dict[str, Any], *, name: str = "input", **options: Any) -> Path:
        path = tmp_path / f"{name}.json"
        path.write_text(json.dumps(export), encoding="utf-8")
        out = run_to_end(path, offline=True, **options)
        assert out["status"] == "approved", out
        return Path(out["run_dir"])

    return run
