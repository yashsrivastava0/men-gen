"""``scripts/flow.py`` starts the agents alone or together and leaves the mode to ``LLM_MODE`` (CLAUDE.md rule 13)."""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path
from types import ModuleType
from typing import Any

import pytest

ROOT = Path(__file__).resolve().parents[2]


def _load() -> ModuleType:
    spec = importlib.util.spec_from_file_location("flow_under_test", ROOT / "scripts" / "flow.py")
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module  # its dataclass looks itself up
    spec.loader.exec_module(module)
    return module


flow = _load()


def _plan(parts: tuple[str, ...] = (), *, live: bool, environ: dict[str, str] | None = None) -> Any:
    return flow.plan(
        parts or flow.PARTS,
        live=live,
        memory=not live,
        environ=environ or {},
        research_data=Path("real-research"),
        python="py",
    )


@pytest.mark.parametrize("live", [False, True])
def test_the_mode_is_left_to_llm_mode(live: bool) -> None:
    for service in _plan(live=live):
        assert "LLM_MODE" not in service.env
        assert not any("LLM_MODE" in part for part in service.cmd)


def test_practice_runs_research_offline_and_keeps_its_runs_apart() -> None:
    compass, research, spec, web = _plan(live=False)
    assert "--memory" in compass.cmd
    traced = {"LLM_TRACE_FILE": str(flow.TRACE)}
    assert compass.env == {
        "COMPASS_INTERVIEW_ENGINE": "planner",
        "COMPASS_STRUCTURE": "on",
        **traced,
    }
    assert research.cmd[1].endswith("fake_app.py")
    # Spec looks where the offline Research saves
    assert spec.env["RESEARCH_DATA_DIR"] == str(flow.PRACTICE / "research" / "data")
    assert spec.env["SPEC_DATA_DIR"] == str(flow.PRACTICE / "spec")
    assert web.cmd == ["pnpm", "dev"]


def test_live_runs_the_real_apps_on_one_research_folder() -> None:
    compass, research, spec, _web = _plan(live=True)
    assert "--memory" not in compass.cmd and set(compass.env) == {"LLM_TRACE_FILE"}
    assert research.cmd[1:3] == ["-m", "mde_research_agent"]
    assert spec.env == {"RESEARCH_DATA_DIR": "real-research", "LLM_TRACE_FILE": str(flow.TRACE)}


def test_what_is_set_already_wins() -> None:
    _, _, spec, _ = _plan(live=False, environ={"RESEARCH_DATA_DIR": "mine"})
    assert "RESEARCH_DATA_DIR" not in spec.env


def test_one_part_alone_or_a_few_in_the_order_of_the_flow() -> None:
    assert [s.part for s in _plan(("spec",), live=False)] == ["spec"]
    assert [s.part for s in _plan(("web", "compass"), live=False)] == ["compass", "web"]


def test_the_ports_are_the_ones_the_website_asks() -> None:
    proxy = (ROOT / "apps" / "web" / "app" / "scripts" / "agents-proxy.ts").read_text(
        encoding="utf-8"
    )
    for part in ("compass", "research", "spec"):
        assert str(flow.PORTS[part]) in proxy


@pytest.mark.parametrize(
    ("line", "shown"),
    [
        ('INFO:     127.0.0.1:1 - "GET /api/runs HTTP/1.1" 200 OK', False),
        ('INFO:     127.0.0.1:1 - "POST /api/runs HTTP/1.1" 500 Internal Server Error', True),
        ("2026-12-26 00:00:00 [error    ] research_book_run_failed", True),
        ("Traceback (most recent call last):", True),
        ("2026-12-26 00:00:00 [info     ] llm_call status=ok", False),
    ],
)
def test_only_lines_of_trouble_are_shown(line: str, shown: bool) -> None:
    assert bool(flow.TROUBLE.search(line)) is shown
