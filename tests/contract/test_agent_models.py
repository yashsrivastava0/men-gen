"""``COMPASS_``, ``RESEARCH_``, ``SPEC_`` and ``VERIFY_MODEL_ROUTES`` change what the gateway is really asked for, and only
for that agent. Each agent runs offline from its own start; the trace file holds the model of every call it made."""

from __future__ import annotations

import json
from collections.abc import Callable
from datetime import date
from pathlib import Path

import pytest

from evals.spec_book import mock_inputs
from mde_compass.compose import build_service as compass_service
from mde_compass.live_smoke import run_smoke, smoke_config
from mde_research_agent.api.app import create_app as research_app
from mde_research_agent.book.cli import main as research_book
from mde_research_agent.config import model_route_problems
from mde_research_agent.run import run_export
from mde_spec_agent.service import run_to_end
from mde_verify_agent.__main__ import main as verify_alone

ROOT = Path(__file__).resolve().parents[2]
EXPORT = ROOT / "agents/research/tests/fixtures/exports/quick-yoga-studio-bengaluru.json"
OWN = {
    "compass": "claude-haiku-5-5",
    "research": "gemini-3.5-flash-lite",
    "spec": "muse-spark-1.3",
    "verify": "meta-llama/llama-4-maverick",
}
ALL = "gpt-6-luna"
Asked = Callable[[], dict[str, set[str]]]


@pytest.fixture
def asked(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Asked:
    """``{first part of a call's id: the models asked}``, with a model of its own for every agent."""
    trace = tmp_path / "calls.jsonl"
    monkeypatch.setenv("LLM_TRACE_FILE", str(trace))
    monkeypatch.setenv("MODEL_ROUTES", ALL)
    for agent, model in OWN.items():
        monkeypatch.setenv(f"{agent.upper()}_MODEL_ROUTES", model)
    monkeypatch.setenv("SPEC_DATA_DIR", str(tmp_path / "spec"))
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path / "research"))

    def read() -> dict[str, set[str]]:
        out: dict[str, set[str]] = {}
        for line in trace.read_text(encoding="utf-8").splitlines():
            call = json.loads(line)
            out.setdefault(call["spec_id"].split(".")[0], set()).add(call["model"])
        return out

    return read


async def test_compass(asked: Asked) -> None:
    await run_smoke(compass_service(memory=True, compass_config=smoke_config()))
    assert asked() == {"cmp": {OWN["compass"]}}


async def test_research(asked: Asked) -> None:
    export = json.loads(EXPORT.read_text(encoding="utf-8"))
    await run_export(export, mock=True, program_id="p", as_of=date(2026, 11, 11))
    assert set().union(*asked().values()) == {OWN["research"]}
    assert research_app().state.core.model_for_route("deep") == OWN["research"]
    assert OWN["research"] in str(model_route_problems())  # what a live run still needs


def test_the_research_of_a_build_book(asked: Asked, tmp_path: Path) -> None:
    export = tmp_path / "export.json"
    export.write_text(json.dumps(mock_inputs.small()), encoding="utf-8")
    assert (
        research_book(["run", "--export", str(export), "--out", str(tmp_path / "out"), "--mock"])
        == 0
    )
    assert set().union(*asked().values()) == {OWN["research"]}


@pytest.mark.parametrize("own", [True, False])
def test_spec_and_verify_inside_it_and_alone(
    own: bool, asked: Asked, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    if not own:  # then Verify follows MODEL_ROUTES, not Spec
        monkeypatch.delenv("VERIFY_MODEL_ROUTES")
    verify = {OWN["verify"] if own else ALL}
    export = tmp_path / "export.json"
    export.write_text(json.dumps(mock_inputs.small()), encoding="utf-8")
    done = run_to_end(export, offline=True)
    assert done["status"] == "approved"
    assert asked() == {"spec": {OWN["spec"]}, "ver": verify}

    (tmp_path / "calls.jsonl").unlink()
    verify_alone([done["run_dir"]])
    assert asked() == {"ver": verify}
