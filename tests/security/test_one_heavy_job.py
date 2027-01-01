"""One heavy job at a time on a small computer, and the overview of what runs (D-525)."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import pytest

from scripts import heavy, ram

ROOT = Path(__file__).resolve().parents[2]
pytestmark = pytest.mark.skipif(os.name != "posix", reason="the lock is for the Mac and Linux")


def _env(tmp_path: Path) -> dict[str, str]:
    env = {k: v for k, v in os.environ.items() if k != "MDE_HEAVY"}
    return {**env, "TMPDIR": str(tmp_path)}


def _python(code: str, tmp_path: Path) -> subprocess.Popen[str]:
    return subprocess.Popen(
        [sys.executable, "-c", code],
        cwd=ROOT,
        env=_env(tmp_path),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )


HOLD = """
import sys, time
from scripts import heavy
heavy.is_small_machine = lambda: True
heavy.HEAVY_JOB = {name!r}
with heavy.heavy_turn({what!r}, look_again=0.05):
    print("in", flush=True)
    time.sleep({seconds})
"""


def test_the_second_job_waits_and_a_killed_one_gives_its_place_back(tmp_path: Path) -> None:
    name = f"mobigen-heavy-test-{os.getpid()}"
    first = _python(HOLD.format(name=name, what="the first", seconds=60), tmp_path)
    try:
        assert first.stdout is not None
        assert first.stdout.readline().strip() == "in"
        second = _python(HOLD.format(name=name, what="the second", seconds=0), tmp_path)
        assert second.stderr is not None
        told = second.stderr.readline()
        assert f"process {first.pid}" in told
        assert "the first" in told
        assert second.poll() is None
    finally:
        first.kill()
        first.wait(10)
    out, _ = second.communicate(timeout=20)
    assert out.strip() == "in"


@pytest.mark.skipif(shutil.which("node") is None, reason="needs Node")
def test_the_harness_takes_the_same_place(tmp_path: Path) -> None:
    """Both sides name the place the same way, so a test run there and a type check here take turns."""
    lock = (ROOT / "harness/src/core/machine-lock.ts").as_uri()
    code = (
        f"import {{ takePlace }} from {json.dumps(lock)};"
        f"const a = await takePlace({json.dumps(f'mobigen-both-{os.getpid()}')}, 1, new Date(), 'node');"
        "console.log('say' in a ? a.say : 'in'); setTimeout(() => process.exit(0), 20000);"
    )
    python = _python(
        HOLD.format(name=f"mobigen-both-{os.getpid()}", what="python", seconds=20), tmp_path
    )
    try:
        assert python.stdout is not None
        assert python.stdout.readline().strip() == "in"
        node = subprocess.Popen(
            ["node", "--input-type=module", "-e", code],
            cwd=ROOT / "harness",
            env=_env(tmp_path),
            stdout=subprocess.PIPE,
            text=True,
        )
        try:
            assert node.stdout is not None
            assert f"process {python.pid}" in node.stdout.readline()
        finally:
            node.kill()
            node.wait(10)
    finally:
        python.kill()
        python.wait(10)


def test_a_job_inside_a_job_does_not_wait_for_itself(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("MDE_HEAVY", "1")
    monkeypatch.setattr(heavy, "is_small_machine", lambda: True)
    began = time.monotonic()
    with heavy.heavy_turn("inner"):
        pass
    assert time.monotonic() - began < 1


def test_the_command_ends_with_its_own_code() -> None:
    os.environ.setdefault("MDE_HEAVY", "1")
    done = subprocess.run(
        [sys.executable, "scripts/heavy.py", f"{sys.executable} -c 'raise SystemExit(7)'"],
        cwd=ROOT,
        env={**os.environ, "MDE_HEAVY": "1"},
        check=False,
    )
    assert done.returncode == 7


# ------------------------------------------------------------------ what is running


def _proc(pid: int, parent: int, command: str, age: str = "01:00:00") -> ram.Proc:
    return ram.Proc(pid, parent, 100.0, age, command)


def _run(
    monkeypatch: pytest.MonkeyPatch, processes: list[ram.Proc], *flags: str
) -> tuple[list[int], int]:
    stopped: list[int] = []
    monkeypatch.setattr(ram, "read_processes", lambda: {p.pid: p for p in processes})
    monkeypatch.setattr(ram, "worktrees", lambda: ["/work/men-gen"])
    monkeypatch.setattr(
        ram,
        "working_folders",
        lambda pids: {p: "/work/men-gen" if p < 900 else "/other" for p in pids},
    )
    monkeypatch.setattr(ram, "stop", lambda pids: stopped.extend(pids))
    code = ram.main(list(flags))
    return sorted(stopped), code


PROCESSES = [
    _proc(10, 1, "node /work/men-gen/harness/node_modules/.bin/vitest run"),  # its starter is gone
    _proc(11, 10, "node (vitest 1)"),
    _proc(
        20, 5, "node /work/men-gen/harness/node_modules/.bin/vitest run"
    ),  # somebody waits for it
    _proc(5, 1, "/bin/zsh -c pnpm test"),
    _proc(30, 1, "python -m mde_compass --port 8110"),  # started to keep running
    _proc(40, 1, "node /work/men-gen/harness/node_modules/.bin/vitest run", "10:00"),  # too young
    _proc(50, 1, "postgres -D /work/men-gen/data/pg"),
    _proc(60, 1, "/Applications/Claude.app/Contents/MacOS/claude --resume"),
    _proc(901, 1, "node /home/me/another-project/node_modules/.bin/vitest run"),
]


def test_it_only_lists_unless_asked(monkeypatch: pytest.MonkeyPatch) -> None:
    assert _run(monkeypatch, PROCESSES) == ([], 0)


def test_stop_ends_leftovers_and_nothing_else(monkeypatch: pytest.MonkeyPatch) -> None:
    assert _run(monkeypatch, PROCESSES, "--stop") == ([10, 11], 0)


def test_stop_apps_ends_the_agents_too_but_never_the_database_or_claude(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert _run(monkeypatch, PROCESSES, "--stop-apps") == ([10, 11, 30], 0)
