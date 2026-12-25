"""Run the real Market Research engine with answers that come from files instead of a model.

The searching and reading is real (the agent's own adapters); each model request is written to ``<work>/requests/`` (a
picture lies next to it) and its answer is read from ``<work>/answers/``. Somebody writes the answer files: a coding
assistant's subagent that answers only from the request, or a person. No model key, no model cost.

    uv run python -m evals.research_book.stand_in run --work data/stand-in/a --export <package export.json>
    uv run python -m evals.research_book.stand_in batches --work data/stand-in/a
    uv run python -m evals.research_book.stand_in check --work data/stand-in/a

One ``run`` is one round: it goes as far as the answers allow and lists how many requests still need one. The run folder is
``<work>/run``; a finished search, page or call is never repeated. A changed prompt gets a new request, so an old answer
never fits it. A book made this way is labelled STAND-IN: it shows what the engine asks for and hands over, not how well
the product's own models write.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections import defaultdict
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from evals.spec.stand_in import FileProvider
from mde_core.clock import SystemClock
from mde_core.logging import configure_logging
from mde_core.settings import Settings
from mde_llm_gateway import InProcessGatewayClient, StaticRegistry, create_gateway
from mde_research_agent.book.cli import pairs, report, write_book
from mde_research_agent.book.director import run_book
from mde_research_agent.book.setup import open_book_run, read_book_input
from mde_research_agent.book.steps import StepStore
from mde_research_agent.calls.registry import all_specs
from mde_research_agent.compose import build_book_ports
from mde_research_agent.config import (
    gateway_config,
    load_research_settings,
    research_budget_config,
)

LABEL = "STAND-IN"
# How many requests one helper answers in one go, by call: large sheets few at a time, small ones many.
BATCH = {
    "write_sheet": 3,
    "enhance_sheet": 3,
    "look": 1,
    "summary": 1,
    "read_page": 5,
    "see_screen": 8,
    "check_finds": 6,
    "builder_check": 6,
}
DEFAULT_BATCH = 4


async def run_round(work: Path, export: dict[str, Any], args: argparse.Namespace) -> dict[str, Any]:
    given = read_book_input(export)
    if given is None:
        raise SystemExit("this export has no package")
    settings, clock = load_research_settings(), SystemClock()
    core = Settings(llm_mode="mock")
    provider = FileProvider(work)
    gateway = InProcessGatewayClient(
        create_gateway(
            core,
            StaticRegistry([c.spec for c in all_specs()]),
            provider=provider,
            clock=clock,
            config=gateway_config(offline=True),
            budget_config=research_budget_config(
                core.llm_budget_usd, settings.research_live_budget_usd
            ),
        )
    )
    folder = work / "run"
    if args.redo_from:
        StepStore(folder).forget_from(args.redo_from)
    ports = build_book_ports(settings, clock=clock)
    try:
        ctx = open_book_run(
            given,
            run_id=args.run_id or work.name,
            folder=folder,
            ports=ports,
            gateway=gateway,
            label=LABEL,
            limits=pairs(args.set),
            only=[x.strip() for x in args.only.split(",") if x.strip()],
        )
        out = await run_book(ctx, until=args.until)
    finally:
        await ports.aclose()
    if out.book is not None:
        write_book(folder, out.book)
    pending = sorted({r["stem"]: r for r in provider.pending}.values(), key=lambda r: r["stem"])
    (work / "pending.json").write_text(json.dumps(pending, indent=1) + "\n", encoding="utf-8")
    by_call: dict[str, int] = defaultdict(int)
    for r in pending:
        by_call[r["call"]] += 1
    return {
        "report": report(folder, out),
        "answered_from_files": provider.answered,
        "open_requests": dict(by_call),
        "open_tokens": sum(r["tokens"] for r in pending),
    }


def batches(work: Path) -> list[dict[str, Any]]:
    """The open requests in portions for helpers: ``<work>/batches/<nn>-<call>.txt`` names the files of one portion."""
    pending = json.loads((work / "pending.json").read_text(encoding="utf-8"))
    pending = [r for r in pending if not (work / "answers" / f"{r['stem']}.json").is_file()]
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in pending:
        groups[r["call"]].append(r)
    out: list[dict[str, Any]] = []
    folder = work / "batches"
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.glob("*.txt"):
        old.unlink()
    for call, items in sorted(groups.items()):
        short = call.split(".")[2]
        size = BATCH.get(short, DEFAULT_BATCH)
        for i in range(0, len(items), size):
            part = items[i : i + size]
            path = folder / f"{len(out) + 1:02d}-{call}.txt"
            path.write_text(
                "\n".join(
                    f"{work}/requests/{r['stem']}.md -> {work}/answers/{r['stem']}.json"
                    for r in part
                )
                + "\n",
                encoding="utf-8",
            )
            out.append(
                {"file": str(path), "requests": len(part), "tokens": sum(r["tokens"] for r in part)}
            )
    return out


def check_answers(work: Path) -> list[str]:
    """What is wrong with the answer files before a round is spent on them: not JSON, or not the call's schema."""
    models = {c.spec.id: c.spec.output_model for c in all_specs()}
    problems: list[str] = []
    for path in sorted((work / "answers").glob("*.json")):
        model = models.get(path.name.rsplit("-", 2)[0])
        if model is None:
            problems.append(f"{path.name}: no such call")
            continue
        try:
            model.model_validate_json(path.read_text(encoding="utf-8-sig"))
        except ValidationError as exc:
            problems += [
                f"{path.name}: {'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()[:6]
            ]
    return problems


def without_answer(work: Path) -> list[str]:
    """The requests of the last round that no file answers yet: a helper that forgets one must see it."""
    path = work / "pending.json"
    pending = json.loads(path.read_text(encoding="utf-8")) if path.is_file() else []
    return [r["stem"] for r in pending if not (work / "answers" / f"{r['stem']}.json").is_file()]


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Market Research with answers from files")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="one round")
    r.add_argument("--export", type=Path, required=True)
    r.add_argument("--only", default="")
    r.add_argument("--set", action="append", default=[], metavar="LIMIT=NUMBER")
    r.add_argument("--until", default="")
    r.add_argument("--redo-from", default="")
    r.add_argument("--run-id", default="")
    for name, text in (
        ("batches", "portions of the open requests"),
        ("check", "check the answers"),
    ):
        sub.add_parser(name, help=text)
    for p in sub.choices.values():
        p.add_argument("--work", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "check":
        problems = check_answers(args.work)
        left = [f"no answer yet: {stem}" for stem in without_answer(args.work)]
        sys.stdout.write("\n".join([*(problems or ["ok"]), *left]) + "\n")
        return 1 if problems else 0
    if args.cmd == "batches":
        sys.stdout.write("\n".join(json.dumps(b) for b in batches(args.work)) + "\n")
        return 0
    configure_logging("ERROR")
    export = json.loads(args.export.read_text(encoding="utf-8"))
    out = asyncio.run(run_round(args.work, export, args))
    sys.stdout.write(out.pop("report") + "\n" + json.dumps(out, indent=1) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
