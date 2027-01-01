"""Starts the agents and the website, together or one at a time (``just flow``).

    uv run python scripts/flow.py                the whole flow: Compass, Research, Spec and the website
    uv run python scripts/flow.py compass        one agent alone, with its own page
    uv run python scripts/flow.py spec web       any mix
    uv run python scripts/flow.py verify [book]  Verify reads one build book, prints what it found and ends
    uv run python scripts/flow.py harness [book or app]   the builder (Studio): the app built last, or the one named

Verify and the harness run alone, in front, and take what stands behind their name. They are never part of the whole flow.

The mode is the agents' own ``LLM_MODE`` (environment or ``.env``); this file never sets it. ``live``: the real apps,
real models and web search, which cost money. Anything else is practice: stand-in answers, no network, no money, and
Research is its offline test app (its findings are made up, about a tool library, whatever the idea is).

Each part writes its log to ``.cache/flow/<part>.log``; errors in them are also shown here. Every model call is listed
in ``data/trace/calls.jsonl`` (``just trace``). Ctrl+C stops everything this started, and nothing else.
"""

from __future__ import annotations

import argparse
import os
import re
import shutil
import signal
import socket
import subprocess
import sys
import time
import urllib.request
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "apps" / "web" / "app"
HARNESS = ROOT / "harness"
LOGS = ROOT / ".cache" / "flow"
PRACTICE = ROOT / "data" / "practice"
TRACE = ROOT / "data" / "trace" / "calls.jsonl"
# a line of a log that the person at the keyboard should see at once
TROUBLE = re.compile(
    r'\[error|\[critical|^Traceback|" 5\d\d |\[vite\].*error|"level": ?"(error|critical)"', re.I
)
# fixed: the website's proxy asks exactly these (apps/web/app/scripts/agents-proxy.ts)
PORTS = {"compass": 8110, "research": 8120, "spec": 8130, "web": 5180}
PARTS = tuple(PORTS)
PAGES = {"compass": "/ui/", "research": "/", "spec": "/", "web": "/"}
NAMES = {
    "compass": "Compass (questions and Brief)",
    "research": "Research",
    "spec": "Spec (the plan)",
    "web": "The website (all of them in one flow)",
}
START_SECONDS = 90
ALONE = ("verify", "harness")
NODE = (24, 3)  # the harness runs its TypeScript as it is


@dataclass(frozen=True)
class Service:
    part: str
    cmd: list[str]
    cwd: Path = ROOT
    env: dict[str, str] = field(default_factory=dict[str, str])

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{PORTS[self.part]}{PAGES[self.part]}"


def plan(
    parts: Sequence[str],
    *,
    live: bool,
    memory: bool,
    environ: Mapping[str, str],
    research_data: Path,
    python: str = sys.executable,
    pnpm: str = "pnpm",
) -> list[Service]:
    """What to start, in the order of the flow. ``environ`` wins over everything this would set."""

    def only_unset(**more: str) -> dict[str, str]:
        return {name: value for name, value in more.items() if not environ.get(name)}

    port = {part: str(number) for part, number in PORTS.items()}
    services: dict[str, Service] = {}
    store = ["--memory"] if memory else []
    services["compass"] = Service(
        "compass", [python, "-m", "mde_compass", "--port", port["compass"], *store]
    )
    if live:
        research = [python, "-m", "mde_research_agent", "--port", port["research"]]
        spec_env = only_unset(RESEARCH_DATA_DIR=str(research_data))
    else:
        fake = ROOT / "agents" / "research" / "tests" / "e2e" / "fake_app.py"
        practice = PRACTICE / "research"
        research = [
            python,
            str(fake),
            "--port",
            port["research"],
            "--slow",
            "--data-dir",
            str(practice),
        ]
        spec_env = only_unset(
            RESEARCH_DATA_DIR=str(practice / "data"), SPEC_DATA_DIR=str(PRACTICE / "spec")
        )
    services["research"] = Service("research", research)
    services["spec"] = Service(
        "spec", [python, "-m", "mde_spec_agent", "serve", "--port", port["spec"]], env=spec_env
    )
    services["web"] = Service("web", [pnpm, "dev"], cwd=WEB)
    traced = only_unset(LLM_TRACE_FILE=str(TRACE))
    for service in services.values():
        if service.part != "web":
            service.env.update(traced)
    return [services[part] for part in PARTS if part in parts]


def _taken(port: int) -> bool:
    with socket.socket() as probe:
        probe.settimeout(0.5)
        return probe.connect_ex(("127.0.0.1", port)) == 0


def _answers(url: str) -> bool:
    direct = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with direct.open(url, timeout=2) as reply:
            return reply.status == 200
    except OSError:
        return False


def _start(service: Service) -> subprocess.Popen[bytes]:
    LOGS.mkdir(parents=True, exist_ok=True)
    env = {**os.environ, "PYTHONPYCACHEPREFIX": str(ROOT / ".cache" / "pycache"), **service.env}
    with (LOGS / f"{service.part}.log").open("wb") as log:
        if sys.platform == "win32":
            flags = subprocess.CREATE_NEW_PROCESS_GROUP
            return subprocess.Popen(
                service.cmd, cwd=service.cwd, env=env, stdout=log, stderr=log, creationflags=flags
            )
        return subprocess.Popen(
            service.cmd, cwd=service.cwd, env=env, stdout=log, stderr=log, start_new_session=True
        )


def _stop(process: subprocess.Popen[bytes]) -> None:
    """The process and what it started (``pnpm`` starts the server as a child)."""
    if process.poll() is not None:
        return
    if sys.platform == "win32":
        subprocess.run(
            ["taskkill", "/T", "/F", "/PID", str(process.pid)], check=False, capture_output=True
        )
        return
    os.killpg(process.pid, signal.SIGTERM)
    try:
        process.wait(timeout=10)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGKILL)


def _tail(part: str, lines: int = 20) -> str:
    path = LOGS / f"{part}.log"
    return "\n".join(path.read_text("utf-8", errors="replace").splitlines()[-lines:])


def _show_trouble(part: str, seen: dict[str, int]) -> None:
    """The lines of trouble that a log got since the last look."""
    with (LOGS / f"{part}.log").open("rb") as log:
        log.seek(seen.get(part, 0))
        new = log.read()
    whole = new[: new.rfind(b"\n") + 1]
    seen[part] = seen.get(part, 0) + len(whole)
    for line in whole.decode("utf-8", "replace").splitlines():
        if TROUBLE.search(line):
            print(f"  [{part}] {line[:240]}", flush=True)


def newest(pattern: str, *folders: Path) -> Path | None:
    """The file changed last among those that fit."""
    found = [path for folder in folders for path in folder.glob(pattern)]
    return max(found, key=lambda path: path.stat().st_mtime, default=None)


def newest_book(environ: Mapping[str, str]) -> Path | None:
    """The book Spec wrote last, live or in practice."""
    own = environ.get("SPEC_DATA_DIR")
    homes = [Path(own)] if own else [ROOT / "agents" / "spec" / ".runtime", PRACTICE / "spec"]
    file = newest("runs/*/book/records.json", *homes)
    return file.parent if file else None


def _from_here(path: Path) -> str:
    return str(path.relative_to(ROOT) if path.is_relative_to(ROOT) else path)


def alone(
    part: str, rest: Sequence[str], environ: Mapping[str, str], *, python: str, node: str
) -> list[str] | str:
    """The command of ``verify`` or ``harness``, or what to say when there is nothing to start it with."""
    if part == "verify":
        command = [python, "-m", "mde_verify_agent", *rest]
        if rest:
            return command
        book = newest_book(environ)
        if book is None:
            return "Spec has written no book here yet. Name one: just flow verify <book folder>"
        return [*command, str(book)]
    studio = [node, str(HARNESS / "src" / "cli" / "main.ts"), "studio"]
    if rest:
        return [*studio, *rest]
    builds = Path(environ.get("HARNESS_BUILDS_DIR") or HARNESS / "builds")
    app = newest("*/state/build.json", builds)
    if app is not None:
        return [*studio, app.parents[1].name]
    # a build takes long and, live, costs money: it starts only from a book that was named
    book = newest_book(environ)
    which = _from_here(book) if book else "<book folder>"
    return f"No app was built here yet. Name a book to build one: just flow harness {which}"


def _in_front(command: Sequence[str], env: Mapping[str, str]) -> int:
    """Runs until it ends by itself. Ctrl+C reaches it directly, and it says what it does with it."""
    with subprocess.Popen(command, env=env) as process:
        signal.signal(signal.SIGINT, lambda *_: None)
        signal.signal(signal.SIGTERM, lambda *_: process.terminate())
        return process.wait()


def _start_alone(part: str, rest: Sequence[str]) -> int:
    node = shutil.which("node") or ""
    if part == "harness":
        said = subprocess.run([node, "--version"], capture_output=True, text=True) if node else None
        have = tuple(int(n) for n in re.findall(r"\d+", said.stdout)[:2]) if said else ()
        if have < NODE or not (HARNESS / "node_modules").is_dir():
            print(
                f"The harness needs Node {NODE[0]}.{NODE[1]} or later and its packages: cd harness, then pnpm install."
            )
            return 2
    command = alone(part, rest, os.environ, python=sys.executable, node=node)
    if isinstance(command, str):
        print(command)
        return 2
    return _in_front(command, {"LLM_TRACE_FILE": str(TRACE), **os.environ})


def _interrupt(*_: object) -> None:
    raise KeyboardInterrupt


def run(services: Sequence[Service]) -> int:
    running: list[tuple[Service, subprocess.Popen[bytes]]] = []
    signal.signal(signal.SIGTERM, _interrupt)
    try:
        for service in services:
            running.append((service, _start(service)))
        waiting = list(services)
        until = time.monotonic() + START_SECONDS
        seen: dict[str, int] = {}
        while True:
            for service, process in running:
                _show_trouble(service.part, seen)
                if process.poll() is not None:
                    print(
                        f"\n{NAMES[service.part]} stopped. The end of {LOGS / service.part}.log:\n"
                    )
                    print(_tail(service.part))
                    return 1
            for service in [s for s in waiting if _answers(s.url)]:
                waiting.remove(service)
                print(f"  ready  {NAMES[service.part]:<40} {service.url}", flush=True)
                if not waiting:
                    print("\nAll up. Ctrl+C stops them.", flush=True)
            if waiting and time.monotonic() > until:
                names = ", ".join(s.part for s in waiting)
                print(f"\nNo answer from {names} after {START_SECONDS} s. Logs: {LOGS}")
                return 1
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping.")
        return 0
    finally:
        for _, process in reversed(running):
            _stop(process)


def main(argv: Sequence[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    if argv and argv[0] in ALONE:
        return _start_alone(argv[0], argv[1:])
    parser = argparse.ArgumentParser(
        description="Start the agents and the website, together or one at a time.",
        epilog="Alone, and with what stands behind it: verify [book folder] | harness [book folder or app]",
    )
    parser.add_argument(
        "parts", nargs="*", metavar="part", help=f"any of: {', '.join(PARTS)} (none: all four)"
    )
    parser.add_argument(
        "--memory", action="store_true", help="live: Compass keeps projects in memory, not Postgres"
    )
    args = parser.parse_args(argv)
    for part in [p for p in args.parts if p in ALONE]:
        parser.error(f"{part} runs alone: just flow {part}, in a terminal of its own")
    unknown = [p for p in args.parts if p not in PARTS]
    if unknown:
        parser.error(
            f"unknown part: {', '.join(unknown)} (choose from {', '.join([*PARTS, *ALONE])})"
        )
    parts = args.parts or list(PARTS)

    from mde_core.settings import load_settings
    from mde_research_agent.config import data_dir, load_research_settings

    live = load_settings().llm_mode == "live"
    pnpm = shutil.which("pnpm")
    if "web" in parts and (pnpm is None or not (WEB / "node_modules").is_dir()):
        print("The website needs pnpm and its packages: cd apps/web/app, then pnpm install.")
        return 2
    services = plan(
        parts,
        live=live,
        # practice needs no database
        memory=args.memory or not live,
        environ=os.environ,
        research_data=data_dir(load_research_settings()),
        pnpm=pnpm or "pnpm",
    )
    busy = [f"{s.part} ({PORTS[s.part]})" for s in services if _taken(PORTS[s.part])]
    if busy:
        print(f"Already in use: {', '.join(busy)}. Stop what runs there, or leave that part out.")
        return 2

    if live:
        print("Mode: LIVE. Real models and web search: this costs money.")
        if "compass" in parts and not args.memory:
            print(
                "Compass keeps projects in Postgres: run `just db-up` and `just compass-migrate` first."
            )
    else:
        print("Mode: practice (LLM_MODE is not 'live'). Stand-in answers: no network, no money.")
        if "research" in parts:
            print(
                "Research is its offline test app: what it finds is made up, whatever your idea is."
            )
    print(f"Logs: {LOGS}. Model calls: just trace. Grades: just eval.\n", flush=True)
    return run(services)


if __name__ == "__main__":
    raise SystemExit(main())
