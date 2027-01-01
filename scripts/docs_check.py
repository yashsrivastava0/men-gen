"""Docs hygiene (brief 5.4, rule 11): markdown only where allowed, index links resolve, what every session reads is short.

* ``.md`` files may live only in README.md, CLAUDE.md, AGENTS.md (any depth) and ``docs/**``.
* Every relative link in docs/README.md must exist (lines containing "planned" are exempt).
* Required docs exist.
* The files in ``LIMITS`` stay under their size: every session reads them, so each KB is paid for again and again. The
  decision log is one line per decision. ``docs/implementation/archive/`` has no limit: it is searched, not read.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

from mde_core.paths import git_executable

ROOT = Path(__file__).resolve().parent.parent
ALLOWED_NAMES = {"README.md", "CLAUDE.md", "AGENTS.md"}
REQUIRED = [
    "docs/README.md",
    "docs/implementation/CURRENT_STATE.md",
    "docs/implementation/PROGRESS.md",
    "docs/implementation/DECISIONS.md",
    "docs/implementation/BRIEF.md",
    "docs/product/context-engine-spec.md",
    "docs/adr/TEMPLATE.md",
]
LINK_RE = re.compile(r"\]\(([^)#\s]+)(?:#[^)]*)?\)")

ARCHIVE = "docs/implementation/archive/"
DECISIONS = "docs/implementation/DECISIONS.md"
# file -> (the most it may have, in KB; what to do when it has more)
LIMITS: dict[str, tuple[int, str]] = {
    "CLAUDE.md": (14, "move what only some tasks need into a page under docs/ and link it"),
    "harness/CLAUDE.md": (2, "move what only some tasks need into harness/README.md or a page under docs/"),
    "docs/implementation/CURRENT_STATE.md": (
        8,
        "rewrite the page for today instead of adding to it; the old text stays in git",
    ),
    "docs/implementation/PROGRESS.md": (8, "delete finished items; the detail goes into the page an item names"),
    DECISIONS: (80, f"move the oldest sections into a new file in {ARCHIVE} and name it at the top of the log"),
    "docs/implementation/GLOBAL_RULES.md": (6, f"keep the rules in force; the history goes to {ARCHIVE}"),
    "docs/implementation/AGENT_PROTOCOL.md": (6, f"keep the rules in force; the history goes to {ARCHIVE}"),
    "docs/ai/sessions/REFERENCE.md": (
        3,
        "it is generated: lower NEWEST or TITLE_LENGTH in docs/ai/sessions/export_sessions.py",
    ),
}  # fmt: skip
DECISION_LENGTH = 200
DECISION_RE = re.compile(r"- D-(\d{3,}) \S.*, \d{4}-\d{2}-\d{2}$")


def files() -> list[Path]:
    # ``git`` is looked up on PATH only: on Windows a bare "git" is resolved in the current
    # directory first, so a planted git.exe in a checkout would run.
    git = git_executable()
    if git is None:
        raise SystemExit(
            "docs-check: git was not found on PATH (relative PATH entries are ignored)"
        )
    out = subprocess.run(
        [git, "ls-files", "--cached", "--others", "--exclude-standard"],
        cwd=ROOT, capture_output=True, text=True, check=True,
    ).stdout.splitlines()  # fmt: skip
    return [ROOT / p for p in out if (ROOT / p).exists()]


def size_problems(root: Path) -> list[str]:
    """The files of ``LIMITS`` that are over their size."""
    found: list[str] = []
    for name, (limit, advice) in LIMITS.items():
        path = root / name
        size = path.stat().st_size if path.exists() else 0
        if size > limit * 1024:
            found.append(
                f"{name} has {size / 1024:.1f} KB, at most {limit} are allowed because every session reads it: {advice}"
            )
    return found


def decision_problems(text: str) -> list[str]:
    """Below ``## Decisions`` stand headings and one line for each decision, nothing else."""
    found: list[str] = []
    seen: set[str] = set()
    _, _, log = text.partition("\n## Decisions\n")
    first = text.count("\n") - log.count("\n") + 1
    for lineno, line in enumerate(log.splitlines(), first):
        if not line.strip() or line.startswith("#"):
            continue
        where = f"{DECISIONS}:{lineno}"
        entry = DECISION_RE.fullmatch(line)
        if entry is None:
            found.append(
                f"{where}: not of the form `- D-nnn <what was decided>, <yyyy-mm-dd>` on one line; the reasons go into "
                "the commit message and the page the decision changes, a long one into an ADR"
            )
            continue
        if len(line) > DECISION_LENGTH:
            found.append(
                f"{where}: {len(line)} characters, at most {DECISION_LENGTH}: keep what was decided, the reasons go "
                "into the commit message"
            )
        if entry[1] in seen:
            found.append(f"{where}: D-{entry[1]} is used twice; take the next free number")
        seen.add(entry[1])
    return found


def main() -> int:
    problems: list[str] = []
    for path in files():
        rel = path.relative_to(ROOT).as_posix()
        if path.suffix.lower() == ".md":
            ok = path.name in ALLOWED_NAMES or rel.startswith("docs/")
            if not ok:
                problems.append(f"markdown outside allowed locations: {rel}")
    for req in REQUIRED:
        if not (ROOT / req).exists():
            problems.append(f"missing required doc: {req}")
    problems += size_problems(ROOT)
    log = ROOT / DECISIONS
    if log.exists():
        problems += decision_problems(log.read_text(encoding="utf-8"))
    index = ROOT / "docs" / "README.md"
    if index.exists():
        for lineno, line in enumerate(index.read_text(encoding="utf-8").splitlines(), 1):
            if "planned" in line.lower():
                continue
            for target in LINK_RE.findall(line):
                if target.startswith(("http://", "https://", "mailto:")):
                    continue
                if not (index.parent / target).resolve().exists():
                    problems.append(f"docs/README.md:{lineno}: broken link {target}")
    for p in problems:
        print("docs-check:", p)
    print(f"docs-check: {len(problems)} problem(s)")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
