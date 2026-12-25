"""All numbers of a finished run that code can count (prompt 16, section 10.2), as JSON and as a readable table.

    uv run python -m evals.spec_book.measure <run folder> [--json out.json]

A run folder holds ``book/records.json``, the printed files under ``book/``, ``book-checks.json`` and ``trace.jsonl``.
Everything here is counted by code; no model and no network.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from collections.abc import Sequence
from itertools import combinations
from pathlib import Path
from typing import Any

from mde_spec_core.book import Book, Sourced, limits, loads, walk
from mde_spec_core.book.depth import depth_of, written_order
from mde_spec_core.book.distance import distance, fingerprint
from mde_spec_core.book.trace import TraceLine, read_trace


def load_book(folder: Path) -> Book:
    return loads((folder / "book" / "records.json").read_text(encoding="utf-8"))


def _round(x: float) -> float:
    return round(x, 3)


def _pages(folder: Path) -> float:
    """What the book says once: the portions of the workers are the same text again."""
    printed = [
        p
        for p in sorted((folder / "book").rglob("*"))
        if p.is_file()
        and p.suffix in (".md", ".json", ".yaml")
        and p.name != "records.json"
        and p.parent.name != "portions"
    ]
    return sum(len(p.read_text(encoding="utf-8")) for p in printed) / limits().chars_per_page


def _critic(book: Book, lines: list[TraceLine]) -> dict[str, int]:
    """Open builder questions before the deepening (what the critic's first round asked) and after it (still open)."""
    asked = 0
    for x in lines:
        if x.kind == "call" and x.name.endswith("builder_check") and x.round == 1:
            for bit in x.came_out.split(", "):
                name, _, number = bit.partition(" ")
                if name == "questions" and number.isdigit():
                    asked += int(number)
    return {
        "asked": asked,
        "still_open": sum(len(w.still_open) for w in book.works),
        "rewritten_screens": sum(1 for w in book.works if w.written > 1),
    }


def _calls(folder: Path) -> dict[str, Any]:
    lines = [x for x in read_trace(folder) if x.kind == "call"]
    paid = [x for x in lines if not x.cached]
    return {
        "calls": len(lines),
        "saved": len(lines) - len(paid),
        "asked_again": sum(1 for x in paid if x.reask),
        "flagged": sum(1 for x in paid if x.flagged),
        "tokens_in": sum(x.tokens_in for x in paid),
        "tokens_out": sum(x.tokens_out for x in paid),
        "cost_micros": sum(x.cost_micros for x in paid),
    }


def measure(folder: Path) -> dict[str, Any]:
    folder = Path(folder)
    book = load_book(folder)
    screens = [b.id for b in book.briefs if book.in_scope(b.id)]
    per = max(1, len(screens))
    checks: dict[str, Any] = {}
    file = folder / "book-checks.json"
    if file.is_file():
        checks = json.loads(file.read_text(encoding="utf-8")).get("numbers", {})
    origins = Counter(r.origin for _, r in walk(book) if isinstance(r, Sourced))
    total = max(1, sum(origins.values()))
    depth = {w.id: depth_of(book, w) for w in book.works}
    order = written_order(book)

    def mean(ids: Sequence[str]) -> float:
        return _round(sum(depth[i].answered for i in ids) / len(ids)) if ids else 0.0

    calls = _calls(folder)
    return {
        "app": book.meta.name,
        "label": book.meta.label,
        "screens": len(screens),
        "screens_written": len(book.works),
        "checks": checks,
        "origin_share": {k: _round(origins[k] / total) for k in sorted(origins)},
        "decisions_per_screen": _round(len(book.decisions) / per),
        "open_points_per_screen": _round(len(book.open_points) / per),
        "answered_per_screen": mean(list(depth)),
        "answered_first_five": mean(order[:5]),
        "answered_last_five": mean(order[-5:]),
        "critic": _critic(book, read_trace(folder)),
        "flags": dict(sorted(Counter(f.code for f in book.flags).items())),
        "pages": _round(_pages(folder)),
        "calls": calls,
        "calls_per_screen": _round(calls["calls"] / per),
        "tokens_per_screen": _round((calls["tokens_in"] + calls["tokens_out"]) / per),
        "cost_micros_per_screen": calls["cost_micros"] // per,
        "look_distances": {
            f"{a.number}-{b.number}": _round(distance(fingerprint(a), fingerprint(b)))
            for a, b in combinations(book.looks, 2)
        },
    }


def flat(value: Any, prefix: str = "") -> dict[str, Any]:
    if isinstance(value, dict):
        out: dict[str, Any] = {}
        for k, v in value.items():
            out.update(flat(v, f"{prefix}.{k}" if prefix else str(k)))
        return out
    return {prefix: value}


def table(numbers: dict[str, Any]) -> str:
    """One number per line; checks only where they found something."""
    rows = {k: v for k, v in flat(numbers).items() if not (k.startswith("checks.") and v == 0)}
    width = max((len(k) for k in rows), default=0)
    return "\n".join(f"{k:<{width}}  {v}" for k, v in rows.items()) + "\n"


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Numbers of a finished book run")
    ap.add_argument("run", type=Path)
    ap.add_argument("--json", type=Path, help="also write the numbers as JSON")
    args = ap.parse_args(argv)
    numbers = measure(args.run)
    if args.json:
        args.json.write_text(json.dumps(numbers, indent=1) + "\n", encoding="utf-8")
    sys.stdout.write(table(numbers))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
