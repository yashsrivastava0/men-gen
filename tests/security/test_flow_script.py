"""``scripts/flow.py`` starts the agents alone or together and leaves the mode to ``LLM_MODE`` (CLAUDE.md rule 13)."""

from __future__ import annotations

import importlib.util
import os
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
    assert compass.env == {"LLM_TRACE_FILE": str(flow.TRACE)}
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


def _touch(file: Path, at: int) -> Path:
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text("{}", encoding="utf-8")
    os.utime(file, (at, at))
    return file


def test_the_whole_flow_leaves_verify_and_the_builder_out() -> None:
    assert flow.PARTS == ("compass", "research", "spec", "web")
    assert not set(flow.ALONE) & set(flow.PARTS)


def test_verify_reads_the_book_named_or_the_one_written_last(tmp_path: Path) -> None:
    def command(*rest: str) -> Any:
        environ = {"SPEC_DATA_DIR": str(tmp_path)}
        return flow.alone("verify", rest, environ, python="py", node="node")

    assert "Name one: just flow verify" in command()
    _touch(tmp_path / "runs" / "run_old" / "book" / "records.json", 1)
    newest = _touch(tmp_path / "runs" / "run_new" / "book" / "records.json", 2).parent
    assert command() == ["py", "-m", "mde_verify_agent", str(newest)]
    assert command("mine", "--out", "x.json")[3:] == ["mine", "--out", "x.json"]


def test_the_builder_opens_the_last_app_and_builds_only_from_a_named_book(tmp_path: Path) -> None:
    builds, runs = tmp_path / "builds", tmp_path / "spec"
    environ = {"HARNESS_BUILDS_DIR": str(builds), "SPEC_DATA_DIR": str(runs)}

    def command(*rest: str) -> Any:
        return flow.alone("harness", rest, environ, python="py", node="node")

    book = _touch(runs / "runs" / "run_1" / "book" / "records.json", 1).parent
    assert command().endswith(f"just flow harness {book}")  # a build takes long and can cost money
    _touch(builds / "first" / "state" / "build.json", 1)
    _touch(builds / "second" / "state" / "build.json", 2)
    assert command()[2:] == ["studio", "second"]
    assert command("first", "--model", "some-model")[2:] == ["studio", "first", "--model", "some-model"]  # fmt: skip


def test_a_part_alone_gets_the_mode_as_it_is(monkeypatch: pytest.MonkeyPatch) -> None:
    started: list[tuple[list[str], dict[str, str]]] = []

    def start(command: list[str], env: dict[str, str]) -> int:
        started.append((command, env))
        return 7

    monkeypatch.setattr(flow, "_in_front", start)
    monkeypatch.delenv("LLM_MODE", raising=False)
    monkeypatch.delenv("LLM_TRACE_FILE", raising=False)
    assert flow.main(["verify", "a-book"]) == 7
    ((command, env),) = started
    assert "LLM_MODE" not in env and not any("LLM_MODE" in x for x in command)
    assert env["LLM_TRACE_FILE"] == str(flow.TRACE)


def test_verify_and_the_builder_do_not_start_with_others(
    capsys: pytest.CaptureFixture[str],
) -> None:
    with pytest.raises(SystemExit):
        flow.main(["compass", "harness"])
    assert "harness runs alone: just flow harness" in capsys.readouterr().err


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
