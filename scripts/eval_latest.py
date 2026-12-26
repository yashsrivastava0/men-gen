"""Grades the newest saved results with the graders in ``evals/`` (``just eval``). Offline, no model, no money.

    uv run python scripts/eval_latest.py             the research book and the build book made last
    uv run python scripts/eval_latest.py spec        one of them (research, spec)

A practice run is graded like any other, but its words are stand-ins: its numbers show that the steps work, not how
good a live result would be.
"""

from __future__ import annotations

import argparse
import subprocess
import sys
from collections.abc import Sequence
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRACTICE = ROOT / "data" / "practice"
OUT = ROOT / ".cache" / "eval"
PARTS = ("research", "spec")
# what a run folder of each agent holds when it made its book
MARK = {"research": "research_book.json", "spec": "book"}


def newest(part: str, data_dirs: Sequence[Path]) -> Path | None:
    """The run folder with the latest book, among the practice runs and the real ones."""
    found = [mark for data in data_dirs for mark in data.glob(f"runs/*/{MARK[part]}")]
    return max(found, key=lambda p: p.stat().st_mtime).parent if found else None


def grader(part: str, run: Path) -> list[str]:
    if part == "research":
        return [
            sys.executable,
            "-m",
            "evals.research_book.report",
            str(run),
            "--json",
            str(OUT / "research.json"),
        ]
    return [
        sys.executable,
        "-m",
        "evals.spec_book.measure",
        str(run),
        "--json",
        str(OUT / "spec.json"),
    ]


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Grade the newest saved results.")
    parser.add_argument("part", nargs="?", default="", choices=["", *PARTS])
    args = parser.parse_args(argv)

    from mde_research_agent.config import data_dir as research_dir
    from mde_research_agent.config import load_research_settings
    from mde_spec_agent.config import data_dir as spec_dir

    data = {
        "research": [PRACTICE / "research" / "data", research_dir(load_research_settings())],
        "spec": [PRACTICE / "spec", spec_dir()],
    }
    OUT.mkdir(parents=True, exist_ok=True)
    failed = 0
    for part in [args.part] if args.part else PARTS:
        run = newest(part, data[part])
        if run is None:
            print(f"== {part}: no saved result yet. Go through the flow once (`just flow`).\n")
            continue
        print(f"== {part}: {run}", flush=True)
        failed += subprocess.run(grader(part, run), cwd=ROOT, check=False).returncode != 0
        print(flush=True)
    print(f"The same numbers as JSON: {OUT}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
