"""The part of ``spec_export_outputs.py`` for a run that wrote a build book: the whole ``book/`` folder, the checks, a
summary of the trail, and a README that says what the two halves are."""

from __future__ import annotations

import json
from decimal import Decimal
from pathlib import Path
from typing import Any

WRITTEN_BY = {
    "mock": "**MOCK.** Code wrote placeholder text. No model was called and nothing was spent. Read it for the shape "
    "of the book, not for the quality of the writing.",
    "stand-in": "**STAND-IN.** The engine, its prompts, its checks and its printing are the real ones, but the answers "
    "were written by a coding assistant instead of the product's own models. No model API was called and nothing was "
    "spent. It shows that the engine works, not how well the product's models write. (The book itself may say MOCK: "
    "the run was offline.)",
    "live": "**LIVE.** A real model wrote the texts of this book.",
}  # fmt: skip


def files_of(run_dir: Path) -> list[str]:
    """What is saved of a book run, as paths under the run folder."""
    out = [p.relative_to(run_dir).as_posix() for p in (run_dir / "book").rglob("*") if p.is_file()]
    out += [p.relative_to(run_dir).as_posix() for p in (run_dir / "evidence").glob("*.json")]
    out += [n for n in ("book-checks.json", "run.json") if (run_dir / n).is_file()]
    return sorted(out)


def _lines(path: Path) -> list[dict[str, Any]]:
    out = []
    if path.is_file():
        for raw in path.read_text(encoding="utf-8").splitlines():
            try:
                out.append(json.loads(raw))
            except ValueError:
                continue  # a torn last line
    return out


def trace_summary(run_dir: Path) -> dict[str, Any]:
    """Counts per call: how often asked, saved, asked again, flagged, tokens and cost. No text of the user."""
    calls: dict[str, dict[str, int]] = {}
    repairs = 0
    for line in _lines(run_dir / "trace.jsonl"):
        repairs += line.get("kind") == "repair"
        if line.get("kind") != "call":
            continue
        row = calls.setdefault(
            str(line.get("name")),
            {"calls": 0, "saved": 0, "asked_again": 0, "flagged": 0, "tokens_in": 0,
             "tokens_out": 0, "cost_micros": 0},
        )  # fmt: skip
        row["calls"] += 1
        row["saved"] += bool(line.get("cached"))
        row["asked_again"] += bool(line.get("reask"))
        row["flagged"] += bool(line.get("flagged"))
        for key in ("tokens_in", "tokens_out", "cost_micros"):
            row[key] += int(line.get(key) or 0)
    return {"calls": dict(sorted(calls.items())), "repairs": repairs}


def _json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def summary_of(
    run_dir: Path, rec: dict[str, Any], *, schema: str, mode: str, label: str
) -> dict[str, Any]:
    trace = trace_summary(run_dir)
    checks = _json(run_dir / "book-checks.json")
    plan = _json(run_dir / "book" / "build" / "plan.json")
    records = _json(run_dir / "book" / "records.json")
    cost = sum(r["cost_micros"] for r in trace["calls"].values())
    book = [p for p in (run_dir / "book").rglob("*") if p.is_file()]
    # the portions say the same once more, in the parts each worker reads
    text = sum(len(p.read_text(encoding="utf-8")) for p in book
               if p.suffix not in (".svg", ".json") and p.parent.name != "portions")  # fmt: skip
    return {
        "schema": schema,
        "kind": "book",
        "run_id": rec.get("id"),
        "input": label,
        "compass_id": rec.get("compass_id"),
        "created_at": rec.get("created_at"),
        "updated_at": rec.get("updated_at"),
        "profile": rec.get("profile"),
        "status": rec.get("status"),
        "mode": mode,
        "offline": rec.get("offline"),
        "content_hash": rec.get("content_hash"),
        "chosen_look": rec.get("chosen_look", 0),
        "calls": sum(r["calls"] for r in trace["calls"].values()),
        "cost_micros": cost,
        "cost_usd": str((Decimal(cost) / Decimal(1_000_000)).quantize(Decimal("0.0001"))),
        "screens": len(records.get("works", [])),
        "files": len(book),
        "pages_of_text": text // 3000,
        "workers": [w.get("tokens") for w in plan.get("workers", [])],
        "plan_findings": plan.get("findings", []),
        "checks": checks.get("numbers", {}),
        "flags": len(records.get("flags", [])),
        "trace": trace,
    }


def readme_of(summary: dict[str, Any]) -> str:
    holes = {k: v["holes"] for k, v in summary["checks"].items() if v.get("holes")}
    largest = max((t for t in summary["workers"] if t), default=0)
    rows = [
        ("Input", summary["input"]),
        ("Run id", f"`{summary['run_id']}`"),
        ("Mode", str(summary["mode"]).upper()),
        ("Status", summary["status"]),
        ("Chosen look", summary["chosen_look"] or "none yet"),
        ("Screens written", summary["screens"]),
        ("Files and pages", f"{summary['files']} files, about {summary['pages_of_text']} pages of text without the portions"),
        ("Workers", f"{len(summary['workers'])}, the largest reads {largest:,} tokens"),
        ("Model calls", summary["calls"]),
        ("Cost", f"USD {summary['cost_usd']}"),
        ("Holes by check", ", ".join(f"{k}: {v}" for k, v in holes.items()) or "none"),
        ("Flags", summary["flags"]),
    ]  # fmt: skip
    return "\n".join(
        [
            f"# Spec build book: {summary['input']} ({str(summary['mode']).upper()})",
            "",
            "One saved run of Spec for an export with a package. It wrote a build book with two halves: `works/` "
            "fixes exactly how the app works, `looks/` offers how it can look (looks, patterns, layouts, touches). "
            "The front-end engine is bound by the first and free in the second.",
            "",
            WRITTEN_BY[str(summary["mode"])],
            "",
            "| | |",
            "| --- | --- |",
            *[f"| {k} | {v} |" for k, v in rows],
            "",
            "## Open these first",
            "",
            "1. `book/START.md`: how to read the book, what is fixed and what is free.",
            "2. `book/works/screens/`: one complete sheet per screen.",
            "3. `book/looks/`: the looks, the patterns and the layouts with their drawings.",
            "4. `book/build/plan.json`: who builds what and exactly which files and parts each worker reads. The text of "
            "each worker lies ready in `book/build/portions/`.",
            "5. `book-checks.json`: every finding of the checks.",
            "",
            "Left out on purpose: the run's saved answers, its event log, its trail and its input file.",
            "",
        ]
    )
