"""The small cases of the build book.

uv run python -m evals.spec_book.cases run                      # the agent writes every case (mock), then code checks
uv run python -m evals.spec_book.cases run --live               # the same with a real model; needs LLM_MODE=live
uv run python -m evals.spec_book.cases run --answers <dir>      # check answers that are already there
uv run python -m evals.spec_book.cases export --out <dir>       # the tiny packages, e.g. for stand_in rounds
uv run python -m evals.spec_book.cases compare <run 1> <run 2>  # result files of --out, or answer folders
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import tempfile
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from evals.spec_book.cases.build import export, load
from evals.spec_book.cases.grade import answer_of, compare, grade


def write_packages(cases: list[dict[str, Any]], folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for case in cases:
        text = json.dumps(export(case), ensure_ascii=False)
        (folder / f"{case['id']}.package.json").write_text(text, encoding="utf-8")


def run_agent(cases: list[dict[str, Any]], folder: Path, *, offline: bool) -> None:
    """Every case through the agent; ``<folder>/<id>.json`` is its records file."""
    from mde_spec_agent.service import run_to_end

    write_packages(cases, folder)
    for case in cases:
        out = run_to_end(folder / f"{case['id']}.package.json", offline=offline)
        records = Path(out["run_dir"]) / "book" / "records.json"
        if records.is_file():
            shutil.copy(records, folder / f"{case['id']}.json")


def results(cases: list[dict[str, Any]], folder: Path) -> dict[str, Any]:
    return {c["id"]: grade(c, answer_of(folder, c)) for c in cases}


def report(result: dict[str, Any]) -> str:
    rows = [f"{'case':<5} {'good':<5} {'words':<6} {'numbers':<8} {'answers':<8} forbidden"]
    for number, r in sorted(result.items()):
        counts = [f"{r[k][0]}/{r[k][1]}" for k in ("words", "numbers", "answers")]
        rows.append(f"{number:<5} {'yes' if r['good'] else 'no':<5} {counts[0]:<6} {counts[1]:<8} {counts[2]:<8} {', '.join(r['forbidden'])}")  # fmt: skip
    good = sum(1 for r in result.values() if r["good"])
    rows.append(f"good: {good} of {len(result)}, not answered: {sum(1 for r in result.values() if not r['answered'])}")  # fmt: skip
    return "\n".join(rows) + "\n"


def _result_of(path: Path, cases: list[dict[str, Any]]) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else results(cases, path)


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Small cases of the build book")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run")
    r.add_argument("--answers", type=Path)
    r.add_argument("--live", action="store_true")
    r.add_argument("--only", default="", help="case ids, comma separated")
    r.add_argument("--out", type=Path)
    e = sub.add_parser("export")
    e.add_argument("--out", type=Path, required=True)
    c = sub.add_parser("compare")
    c.add_argument("one", type=Path)
    c.add_argument("two", type=Path)
    args = ap.parse_args(argv)
    cases = load()
    if args.cmd == "export":
        write_packages(cases, args.out)
        return 0
    if args.cmd == "compare":
        lines = compare(_result_of(args.one, cases), _result_of(args.two, cases))
        sys.stdout.write("\n".join(lines) + "\n")
        return 1 if any(" worse " in x for x in lines) else 0
    if args.only:
        cases = [c for c in cases if c["id"] in args.only.split(",")]
    folder = args.answers or Path(tempfile.mkdtemp(prefix="spec-cases-"))
    if not args.answers:
        run_agent(cases, folder, offline=not args.live)
    result = results(cases, folder)
    if args.out:
        args.out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")  # fmt: skip
    sys.stdout.write(f"answers: {folder}\n{report(result)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
