"""What this project is running on this computer, and how much memory it holds.

Usage:  uv run python scripts/ram.py [--stop] [--stop-apps]      (or: just ram)

It looks at every checkout and worktree of this repository, so it sees what other sessions started too. Nothing is
stopped unless asked: ``--stop`` ends leftovers (a test run, build or browser whose starter is gone, after half an hour,
longer than any of them takes), ``--stop-apps``
also ends the agents, the website and the preview servers. It never touches anything outside this project, the
database, or a Claude session.
"""

from __future__ import annotations

import argparse
import os
import re
import signal
import subprocess
import sys
import time
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

from mde_core.paths import git_executable

ROOT = Path(__file__).resolve().parent.parent
LEFT_OVER_AFTER_S = 30 * 60

# first match wins; the second value says whether a person starts it to keep it running
KINDS: tuple[tuple[str, bool, re.Pattern[str]], ...] = (
    ("database", True, re.compile(r"\bpostgres\b")),
    ("type check", False, re.compile(r"\btsc\b|pyright|tsserver")),
    ("harness studio or build", True, re.compile(r"src/cli/main\.ts")),
    ("agent", True, re.compile(r"-m mde_\w+|scripts/flow\.py")),
    # the last one is how a parallel test worker of pytest shows itself
    (
        "tests",
        False,
        re.compile(r"vitest|\bjest\b|pytest|playwright\b.*\btest|eval\(sys\.stdin\.readline\(\)\)"),
    ),
    ("app build", False, re.compile(r"\bexpo\b|metro|jest-worker|lightningcss")),
    ("browser of the tests", False, re.compile(r"chrom|headless", re.I)),
    ("website or preview", True, re.compile(r"\bvite\b|react-router|runtime/server/main\.ts")),
)


@dataclass(frozen=True)
class Proc:
    pid: int
    parent: int
    mb: float
    age: str
    command: str

    @property
    def seconds(self) -> int:
        days, _, clock = self.age.rpartition("-")
        total = 0
        for part in clock.split(":"):
            total = total * 60 + int(part)
        return total + int(days or 0) * 86_400


def read_processes() -> dict[int, Proc]:
    out = subprocess.run(
        ["ps", "-axo", "pid=,ppid=,rss=,etime=,command="],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    found: dict[int, Proc] = {}
    for line in out.splitlines():
        parts = line.split(None, 4)
        if len(parts) == 5 and parts[0].isdigit():
            found[int(parts[0])] = Proc(
                int(parts[0]), int(parts[1]), int(parts[2]) / 1024, parts[3], parts[4]
            )
    return found


def worktrees() -> list[str]:
    """Every checkout of this repository on this computer, this one included."""
    git = git_executable()
    if git is None:
        return [str(ROOT)]
    out = subprocess.run(
        [git, "worktree", "list", "--porcelain"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=False,
    ).stdout
    folders = [line[9:] for line in out.splitlines() if line.startswith("worktree ")]
    return sorted({str(ROOT), *folders}, key=len, reverse=True)


def working_folders(pids: list[int]) -> dict[int, str]:
    """Where each process runs: from /proc on Linux, from lsof on the Mac."""
    if Path("/proc/self/cwd").exists():
        found: dict[int, str] = {}
        for pid in pids:
            try:
                found[pid] = os.readlink(f"/proc/{pid}/cwd")
            except OSError:
                continue
        return found
    if not pids:
        return {}
    out = subprocess.run(
        ["lsof", "-a", "-d", "cwd", "-p", ",".join(map(str, pids)), "-Fpn"],
        capture_output=True,
        text=True,
        check=False,
    ).stdout
    found, pid = {}, 0
    for line in out.splitlines():
        if line.startswith("p"):
            pid = int(line[1:])
        elif line.startswith("n"):
            found[pid] = line[1:]
    return found


def kind_of(command: str) -> tuple[str, bool]:
    for name, is_kept, pattern in KINDS:
        if pattern.search(command):
            return name, is_kept
    return "other", True  # never called a leftover


def is_inside(path: str, folder: str) -> bool:
    return path == folder or path.startswith(folder + "/")


def of_this_project(processes: dict[int, Proc], folders: list[str]) -> dict[int, str]:
    """Process id -> the checkout it belongs to. Programs a project process started belong to it too."""
    tools = {
        p.pid
        for p in processes.values()
        if re.search(r"node|python|chrom|postgres|tsc|\buv\b|pnpm", p.command.split(" -")[0], re.I)
    }
    places = working_folders(sorted(tools))
    mine: dict[int, str] = {}
    for pid in tools:
        command = processes[pid].command
        for folder in folders:
            if is_inside(places.get(pid, ""), folder) or f"{folder}/" in command:
                mine[pid] = folder
                break
    for pid in processes:
        chain, at = [], pid
        while at in processes and at not in mine and at > 1 and len(chain) < 40:
            chain.append(at)
            at = processes[at].parent
        if at in mine:
            mine.update(dict.fromkeys(chain, mine[at]))
    return mine


def is_claude(command: str) -> bool:
    return bool(re.search(r"(^|/)claude(\.app|-code|\b)", command.split(" -")[0], re.I))


def not_to_touch(processes: dict[int, Proc]) -> set[int]:
    """This script and everything above it, and every Claude session."""
    keep = {p.pid for p in processes.values() if is_claude(p.command)}
    at = os.getpid()
    while at in processes and at > 1:
        keep.add(at)
        at = processes[at].parent
    return keep


def stop(pids: list[int]) -> None:
    for how in (signal.SIGTERM, signal.SIGKILL):
        left = []
        for pid in pids:
            try:
                os.kill(pid, how)
                left.append(pid)
            except (ProcessLookupError, PermissionError):
                continue
        if not left or how == signal.SIGKILL:
            return
        time.sleep(3)
        pids = left


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="What this project is running, and its memory")
    parser.add_argument("--stop", action="store_true", help="end the leftovers")
    parser.add_argument(
        "--stop-apps", action="store_true", help="also end the agents and the website"
    )
    args = parser.parse_args(argv)

    processes = read_processes()
    mine = of_this_project(processes, worktrees())
    keep = not_to_touch(processes)
    groups: dict[tuple[str, str], list[Proc]] = defaultdict(list)
    leftovers: list[Proc] = []
    apps: list[Proc] = []
    for pid, folder in mine.items():
        proc = processes[pid]
        if pid in keep:
            continue
        kind, is_kept = kind_of(proc.command)
        top = proc
        while top.parent in mine and top.parent not in keep:
            top = processes[top.parent]
        if kind == "other":
            kind, is_kept = kind_of(top.command)
        is_orphan = top.parent <= 1 and proc.seconds > LEFT_OVER_AFTER_S
        if is_orphan and not is_kept and not kind_of(top.command)[1]:
            leftovers.append(proc)
            kind += " (left over)"
        elif is_kept and kind not in ("database", "other"):
            apps.append(proc)
        groups[(folder, kind)].append(proc)

    total = sum(p.mb for group in groups.values() for p in group)
    print(f"This project holds {total / 1024:.1f} GB in {sum(map(len, groups.values()))} programs.")
    for (folder, kind), group in sorted(groups.items(), key=lambda g: -sum(p.mb for p in g[1])):
        oldest = max(group, key=lambda p: p.seconds)
        where = "" if folder == str(ROOT) else f"  in {folder}"
        mb = sum(p.mb for p in group)
        print(f"  {mb:7.0f} MB  {kind}: {len(group)}, oldest {oldest.age}{where}")
    sessions = [p for p in processes.values() if is_claude(p.command)]
    if sessions:
        print(
            f"Claude itself holds {sum(p.mb for p in sessions) / 1024:.1f} GB in {len(sessions)}."
        )

    wanted = [
        *(leftovers if args.stop or args.stop_apps else []),
        *(apps if args.stop_apps else []),
    ]
    if wanted:
        stop([p.pid for p in wanted])
        print(f"Stopped {len(wanted)}, which held {sum(p.mb for p in wanted) / 1024:.1f} GB.")
    elif leftovers:
        print("Left over from something that ended: run `just ram --stop` to end them.")
    elif args.stop:
        print("Nothing is left over.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
