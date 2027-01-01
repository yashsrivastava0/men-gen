"""Run the checks that matter for a change, sorted by part of the repository.

    just check                     what is near the files changed since origin/main (committed or not)
    just check compass verify      every offline test and check of the parts named
    just check --dry-run           say what would run

"Near" is a test file that imports a changed file, or imports a file that does, or is changed itself; passing through a
test helper or an index file does not count as a step. For a data file or a template it is the same question for the code
files of its folder and the ones that name it. The whole suite is not for a person's computer:
GitHub runs every test of every changed part on each push to ``main`` (.github/workflows/ci.yml uses this file too).

Under 24 GB of memory one such run at a time on the computer, with three test workers (scripts/heavy.py).
"""

from __future__ import annotations

import argparse
import ast
import json
import os
import re
import subprocess
import sys
import time
from collections import defaultdict, deque
from collections.abc import Iterable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from functools import cache
from pathlib import Path

from mde_core.paths import git_executable

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from scripts.heavy import heavy_turn, is_small_machine

ROOT = Path(__file__).resolve().parent.parent
OFFLINE = "not integration and not live"
WITH_DATABASE = "not live"
HOPS = 2
WORKERS = 3 if is_small_machine() else 6


@dataclass(frozen=True)
class Part:
    folders: tuple[str, ...]  # its code, its tests, its evaluations; the longest match owns a file
    used_by: tuple[str, ...] = ()  # the parts whose tests a change here can break
    node: str = ""  # a folder with its own package.json


PYTHON_PARTS = ("compass", "research", "spec", "verify")
PARTS: dict[str, Part] = {
    "compass": Part(("agents/compass", "evals/compass")),
    "research": Part(("agents/research", "apps/research-console", "evals/research_book")),
    "spec": Part(("agents/spec", "apps/spec-bench", "evals/spec", "evals/spec_book", "tests/edge")),
    "verify": Part(("agents/verify",)),
    "spec-core": Part(("packages/spec-core",), ("spec", "verify")),
    "shared": Part(
        (
            "packages/core",
            "packages/contracts",
            "packages/llm-gateway",
            "packages/persistence",
            "packages/compass-intake",
            "tests/contract",
        ),
        (*PYTHON_PARTS, "spec-core"),
    ),
    "web": Part(("apps/web",), node="apps/web/app"),
    "harness": Part(("harness",), node="harness"),
    "repo": Part(("",)),  # scripts, tests/security, docs and everything at the root
}
REPO_TESTS = ("tests/security",)
TYPED = ("packages", "apps", "agents", "scripts", "tests", "evals")
CODE = (".py", ".ts", ".tsx")
SKIPPED = ("docs/ai/sessions/",)


# ------------------------------------------------------------------ what changed


def git(*args: str) -> list[str]:
    exe = git_executable()
    if exe is None:
        raise SystemExit("check: git was not found on PATH")
    out = subprocess.run([exe, *args], cwd=ROOT, capture_output=True, text=True, check=False)
    return [line for line in out.stdout.split("\0" if "-z" in args else "\n") if line]


def changed_files(base: str) -> list[str]:
    start = git("merge-base", base, "HEAD") or [base]
    found = {
        *git("diff", "--name-only", "-z", start[0]),
        *git("ls-files", "--others", "--exclude-standard", "-z"),
    }
    return sorted(f for f in found if not f.startswith(SKIPPED))


def part_of(path: str) -> str:
    best, name = -1, "repo"
    for part, its in PARTS.items():
        for folder in its.folders:
            if folder and path.startswith(folder + "/") and len(folder) > best:
                best, name = len(folder), part
    return name


def parts_of(files: Iterable[str]) -> list[str]:
    """The parts whose tests the files can break, in the order of the table."""
    hit: set[str] = set()
    for path in files:
        part = part_of(path)
        if path in ("pyproject.toml", "uv.lock", "conftest.py"):
            hit.update(("shared", *PARTS["shared"].used_by))
        hit.update((part, *PARTS[part].used_by))
    return [name for name in PARTS if name in hit]


# ------------------------------------------------------------------ what is near


@cache
def read(path: str) -> str:
    try:
        return (ROOT / path).read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""


def _python_imports(path: str, names: dict[str, str]) -> set[str]:
    try:
        tree = ast.parse(read(path))
    except (SyntaxError, ValueError):
        return set()
    me = module_name(path)
    package = me if path.endswith("__init__.py") else me.rpartition(".")[0]
    found: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            found.update(a.name for a in node.names)
        elif isinstance(node, ast.ImportFrom):
            base = node.module or ""
            if node.level:
                above = package.split(".")
                above = above[: len(above) - node.level + 1]
                base = ".".join([*above, *([base] if base else [])])
            found.add(base)
            found.update(f"{base}.{a.name}" for a in node.names)
    return {names[n] for n in found if n in names and names[n] != path}


_JS_IMPORT = re.compile(r"""(?:from|import|import\()\s*['"]([^'"\n]+)['"]""")


def _node_imports(path: str, known: set[str]) -> set[str]:
    found: set[str] = set()
    for target in _JS_IMPORT.findall(read(path)):
        if target.startswith("~/"):  # the website's own shorthand for its app folder
            at = os.path.normpath(f"apps/web/app/app/{target[2:]}")
        elif target.startswith("."):
            at = os.path.normpath(os.path.join(os.path.dirname(path), target))
        else:
            continue
        for end in ("", ".ts", ".tsx", "/index.ts", "/index.tsx"):
            if at + end in known and at + end != path:
                found.add(at + end)
                break
    return found


def module_name(path: str) -> str:
    parts = list(Path(path).with_suffix("").parts)
    if "src" in parts:
        parts = parts[parts.index("src") + 1 :]
    if parts[-1] == "__init__":
        parts = parts[:-1]
    return ".".join(parts)


def is_test(path: str) -> bool:
    name = Path(path).name
    return (name.startswith("test_") and name.endswith(".py")) or name.endswith(
        (".test.ts", ".test.tsx")
    )


def near_tests(changed: list[str], files: list[str]) -> list[str]:
    """Every test file within ``HOPS`` imports of a changed file."""
    code = [f for f in files if f.endswith(CODE)]
    known = set(code)
    names = {module_name(f): f for f in code if f.endswith(".py")}
    users: dict[str, set[str]] = defaultdict(set)
    for path in code:
        found = _python_imports(path, names) if path.endswith(".py") else _node_imports(path, known)
        for used in found:
            users[used].add(path)
    by_folder: dict[str, set[str]] = defaultdict(set)
    for path in code:
        by_folder[str(Path(path).parent)].add(path)

    start: set[str] = set()
    for path in changed:
        if path in known:
            start.add(path)
            if Path(path).name == "conftest.py":  # every test below it
                start.update(f for f in known if f.startswith(str(Path(path).parent) + "/"))
        elif part_of(path) != "repo" and not path.endswith(".md"):
            start.update(by_folder.get(str(Path(path).parent), set()))
            name = Path(path).name
            start.update(f for f in code if part_of(f) == part_of(path) and name in read(f))
    steps = dict.fromkeys(start, 0)
    queue = deque(start)
    while queue:  # the fewest steps to each file; a helper or an index file is passed for nothing
        path = queue.popleft()
        cost = steps[path] + (0 if is_pass_through(path) else 1)
        if cost > HOPS:
            continue
        for user in users[path]:
            if cost < steps.get(user, HOPS + 1):
                steps[user] = cost
                queue.append(user)
    return sorted(f for f in steps if is_test(f))


def is_pass_through(path: str) -> bool:
    return Path(path).name == "index.ts" or ("/tests/" in path and not is_test(path))


# ------------------------------------------------------------------ what runs


@dataclass(frozen=True)
class Job:
    name: str
    command: list[str]
    folder: str = ""


def tool(name: str) -> list[str]:
    return [sys.executable, "-m", name]


def pytest_job(name: str, targets: list[str], marks: str) -> Job:
    workers = ["-n", str(min(WORKERS, max(1, len(targets)))), "--dist", "worksteal"]
    return Job(name, [*tool("pytest"), "-q", "--tb=short", "-m", marks, *workers, *targets])


def node_job(name: str, folder: str, *command: str) -> Job:
    return Job(name, [str(ROOT / folder / "node_modules/.bin" / command[0]), *command[1:]], folder)


def jobs_for_changes(changed: list[str]) -> tuple[list[Job], list[Job]]:
    """(tests, other checks) near the changed files."""
    files = [f for f in git("ls-files", "-z", "-co", "--exclude-standard") if (ROOT / f).is_file()]
    here = [f for f in changed if (ROOT / f).is_file()]
    near = near_tests(changed, files)
    tests: list[Job] = []
    checks: list[Job] = []

    python = [f for f in near if f.endswith(".py")]
    if any(part_of(f) == "repo" for f in changed):
        python = sorted({*python, *(f for f in files if f.startswith(REPO_TESTS) and is_test(f))})
    if python:
        tests.append(pytest_job(f"{len(python)} Python test files", python, OFFLINE))
    changed_python = [f for f in here if f.endswith(".py")]
    if changed_python:
        checks.append(Job("lint", [*tool("ruff"), "check", *changed_python]))
        checks.append(Job("format", [*tool("ruff"), "format", "--check", *changed_python]))
        checks.append(layers())
        typed = [f for f in changed_python if f.startswith(TYPED)]
        if typed:
            checks.append(Job("types", [*tool("pyright"), *typed]))
    for part in ("harness", "web"):
        folder = PARTS[part].node
        mine = [f for f in changed if f.startswith(folder + "/")]
        if not mine:
            continue
        wanted = [os.path.relpath(f, folder) for f in near if f.startswith(folder + "/")]
        if part == "harness":
            wanted = [f for f in wanted if f.startswith("tests/unit/")]
        if wanted:
            tests.append(
                node_job(f"{len(wanted)} {part} test files", folder, "vitest", "run", *wanted)
            )
        if any(f.endswith(CODE) for f in mine):
            checks += node_checks(part)
    if any(f.endswith(".md") or f.startswith("docs/") for f in changed):
        checks.append(docs())
    return tests, checks


def jobs_for_part(part: str, marks: str) -> tuple[list[Job], list[Job]]:
    its = PARTS[part]
    if part == "harness":
        return [node_job("harness tests", "harness", "vitest", "run", "--project", "unit")], (
            node_checks(part)
        )
    if part == "repo":
        lint = [
            Job("lint", [*tool("ruff"), "check", "."]),
            Job("format", [*tool("ruff"), "format", "--check", "."]),
        ]
        checks = [*lint, layers(), docs(), Job("types", [*tool("pyright"), "scripts", "tests"])]
        return [pytest_job("repo tests", list(REPO_TESTS), marks)], checks
    folders = [f for f in its.folders if (ROOT / f).is_dir()]
    tests = [pytest_job(f"{part} tests", folders, marks)]
    checks = [Job(f"{part} types", [*tool("pyright"), *folders])]
    if its.node:
        tests.append(node_job(f"{part} page tests", its.node, "vitest", "run"))
        checks += node_checks(part)
    return tests, checks


def node_checks(part: str) -> list[Job]:
    if part == "harness":
        return [
            node_job("harness types", "harness", "tsc", "--noEmit"),
            node_job("studio types", "harness", "tsc", "--noEmit", "-p", "studio"),
            Job("harness layers", ["node", "scripts/check-layers.ts"], "harness"),
        ]
    return [
        node_job("website lint", "apps/web/app", "biome", "check", "."),
        Job("website types", ["pnpm", "typecheck"], "apps/web/app"),
    ]


def layers() -> Job:
    program = str(Path(sys.executable).with_name("lint-imports"))
    return Job("layers", [program, "--cache-dir", ".cache/import-linter"])


def docs() -> Job:
    return Job("docs", [sys.executable, "scripts/docs_check.py"])


def run(job: Job) -> tuple[Job, int, str, float]:
    began = time.monotonic()
    try:
        done = subprocess.run(
            job.command,
            cwd=ROOT / job.folder,
            env={**os.environ, "MDE_HEAVY": "1"},
            capture_output=True,
            text=True,
            errors="replace",
            check=False,
        )
        code, text = done.returncode, done.stdout + done.stderr
    except FileNotFoundError:
        code, text = 127, f"not installed: {job.command[0]}"
    return job, code, text, time.monotonic() - began


def run_in_order(jobs: list[Job]) -> list[tuple[Job, int, str, float]]:
    results = []
    for job in jobs:
        result = run(job)
        last = [line for line in result[2].strip().splitlines() if line.strip()][-1:] or [""]
        good = result[1] == 0
        print(
            f"{'ok  ' if good else 'FAIL'} {job.name} ({result[3]:.0f} s)  {last[0].strip()[:110]}",
            flush=True,
        )
        results.append(result)
    return results


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="The checks that matter for a change")
    parser.add_argument("parts", nargs="*", metavar="PART", help=", ".join(PARTS))
    parser.add_argument("--base", default="origin/main", help="compare with this commit")
    parser.add_argument("--database", action="store_true", help="also the tests that need Postgres")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--list-parts", action="store_true", help="the changed parts, as JSON")
    args = parser.parse_args(argv)
    unknown = [p for p in args.parts if p not in PARTS]
    if unknown:
        parser.error(f"no such part: {', '.join(unknown)} (there are {', '.join(PARTS)})")

    if args.list_parts:
        known = bool(git("rev-parse", "--verify", "--quiet", f"{args.base}^{{commit}}"))
        print(json.dumps(parts_of(changed_files(args.base)) if known else list(PARTS)))
        return 0
    tests: list[Job] = []
    checks: list[Job] = []
    if args.parts:
        for part in args.parts:
            more_tests, more_checks = jobs_for_part(
                part, WITH_DATABASE if args.database else OFFLINE
            )
            tests += more_tests
            checks += more_checks
    else:
        changed = changed_files(args.base)
        if not changed:
            print(f"Nothing has changed since {args.base}.")
            return 0
        print(
            f"{len(changed)} changed files, in: {', '.join(sorted({part_of(f) for f in changed}))}"
        )
        tests, checks = jobs_for_changes(changed)
    if args.dry_run:
        for job in (*tests, *checks):
            print(f"  {job.name}: {' '.join(job.command)[:300]}")
        return 0
    with heavy_turn("just check"), ThreadPoolExecutor(2) as lanes:
        done = [r for lane in lanes.map(run_in_order, (tests, checks)) for r in lane]
    bad = [r for r in done if r[1] != 0]
    for job, _, text, _ in bad:
        print(f"\n===== {job.name}\n{text.strip()[-6000:]}")
    print(f"\n{len(done) - len(bad)} of {len(done)} checks are good.")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
