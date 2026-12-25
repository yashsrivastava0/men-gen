"""Whole runs of the research agent where somebody else plays the model: answers come from files.

    uv run python -m evals.research_book.stand_in run   --package <export.json> --out <folder> [--only F01,P01,S01] [--pages 80]
    uv run python -m evals.research_book.stand_in check --out <folder>
    uv run python -m evals.research_book.stand_in after --package <export.json> --out <folder> [--only ..]

Everything but the model is real: the web, the pages, the pictures, the checks, the printing. One ``run`` is one round: it
goes as far as the answers allow, writes each missing request to ``<folder>/requests/<name>.md`` and stops with exit code 10;
write ``<folder>/answers/<name>.json`` and give the same command again. ``check`` reads every answer against the schema and
the validators of its call; a run with a broken answer does not start, so no step is saved from a fallback. ``--only`` takes
a slice of the package (features, paths and screens by number) before the run; the cast and the look stay. ``--pages`` lowers
the page limit, because every page is an answer somebody has to write; give the same number every round.

``after`` is no part of the agent, it is a measurement: the builder reads the FINISHED sheets and asks again, without being
told what was asked before. ``measure`` compares both counts. Whoever answers must not be the one who asked the first time.

The book is labelled STAND-IN: it shows what the agent does, not how well a live model writes. No key, no cost, and the
environment's ``LLM_MODE`` is not used.
"""

from __future__ import annotations

import argparse
import asyncio
import copy
import json
import sys
from collections import Counter
from collections.abc import Awaitable, Callable, Collection, Mapping, Sequence
from dataclasses import fields
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ValidationError

from evals.research_book import judge
from evals.research_book.measure import AFTER
from evals.spec.stand_in import FileProvider
from mde_core.clock import Clock, SystemClock
from mde_core.errors import BudgetExceeded, CassetteMissing
from mde_core.settings import load_settings
from mde_llm_gateway import InProcessGatewayClient, StaticRegistry, create_gateway
from mde_llm_gateway.providers.base import ProviderRequest, ProviderResponse
from mde_research_agent.book.builder import builder_check
from mde_research_agent.book.compose import BOOK_MD, BookRun, make_book, open_run
from mde_research_agent.book.context import BookPorts, Evidence, Sheets
from mde_research_agent.book.ports import real_ports
from mde_research_agent.calls.base import CallRunner, ResearchCallSpec
from mde_research_agent.calls.registry import all_specs
from mde_research_agent.config import gateway_config, load_research_settings, research_budget_config
from mde_research_agent.domain.book import ResearchBook
from mde_research_agent.ids import UlidIds
from mde_spec_core.callkit import json_candidates

DRAIN_S = 180.0
RUN_ID = "rrn_standin"  # the same every round, so a request keeps its name
FINISHED = "12-the-book.json"
SLICED = ("features", "paths", "screens")
Maker = Callable[[BookRun], Awaitable[ResearchBook]]


def known_specs() -> dict[str, ResearchCallSpec[Any, Any]]:
    return {s.id: s for s in (*all_specs(), judge.SPEC)}


class BookProvider(FileProvider):
    """The file provider; it also keeps the input of a waiting request, so ``check`` can run the call's validators."""

    async def complete(self, request: ProviderRequest) -> ProviderResponse:
        try:
            return await super().complete(request)
        except CassetteMissing:
            folder = self.requests.parent / "inputs"
            folder.mkdir(parents=True, exist_ok=True)
            data = request.input.model_dump(mode="json")
            (folder / f"{self.stem(request)}.json").write_text(
                json.dumps(data, ensure_ascii=False), encoding="utf-8"
            )
            raise


# ----------------------------------------------------------------------------------------------- a slice


def _ids(rows: Any) -> set[str]:
    return {str(r.get("id")) for r in rows or () if isinstance(r, Mapping)}


def _points_at(record: Mapping[str, Any], fields: Sequence[str], numbers: Collection[str]) -> bool:
    return any(set(record.get(f) or ()) & set(numbers) for f in fields)


def _without(value: Any, gone: Collection[str]) -> Any:
    """Take removed numbers out of every list; a single pointer to one becomes empty."""
    if isinstance(value, Mapping):
        return {k: v if k == "id" else _without(v, gone) for k, v in value.items()}
    if isinstance(value, list):
        return [_without(v, gone) for v in value if not (isinstance(v, str) and v in gone)]
    return "" if isinstance(value, str) and value in gone else value


def slice_package(package: Mapping[str, Any], only: Collection[str]) -> dict[str, Any]:
    """The package with only these features, paths and screens, and with what belongs to them."""
    out = copy.deepcopy(dict(package))
    have = set().union(*(_ids(out.get(part)) for part in SLICED))
    unknown = sorted(set(only) - have)
    if unknown:
        raise ValueError(f"--only names no feature, path or screen: {', '.join(unknown)}")
    gone = have - set(only)
    for part in SLICED:
        out[part] = [r for r in out.get(part) or () if r.get("id") in only]
    kept = set(only)
    features = out.get("features") or []
    out["rules"] = [
        r
        for r in out.get("rules") or ()
        if _points_at(r, ("features", "screens"), kept)
        or not (r.get("features") or r.get("screens"))
    ]
    kept |= _ids(out["rules"])
    remembered = {t for f in features for t in f.get("remembers") or ()}
    out["things"] = [t for t in out.get("things") or () if t.get("id") in remembered]
    out["services"] = [s for s in out.get("services") or () if _points_at(s, ("features",), kept)]
    out["look_ups"] = [x for x in out.get("look_ups") or () if _points_at(x, ("helps",), kept)]
    out["assumed"] = [a for a in out.get("assumed") or () if _points_at(a, ("about",), kept)]
    return _without(out, gone)


def sliced_export(export: Mapping[str, Any], only: Collection[str]) -> dict[str, Any]:
    out = copy.deepcopy(dict(export))
    brief = out.get("brief", out)
    if not brief.get("package"):
        raise ValueError("this export has no package")
    brief["package"] = slice_package(brief["package"], only)
    return out


# ----------------------------------------------------------------------------------------------- answers


def check_answers(out: Path) -> list[str]:
    """What is wrong with the answer files: no such call, not JSON, not the schema, or refused by a validator."""
    specs = known_specs()
    problems: list[str] = []
    for path in sorted((out / "answers").glob("*.json")):
        spec = specs.get(path.name.rsplit("-", 2)[0])
        if spec is None or spec.spec.output_model is None:
            problems.append(f"{path.name}: no call is named like this")
            continue
        output, errors = _parse(spec.spec.output_model, path.read_text(encoding="utf-8-sig"))
        asked = out / "inputs" / path.name
        if output is not None and asked.is_file():
            inp = spec.spec.input_model.model_validate_json(asked.read_text(encoding="utf-8"))
            errors = [e for validator in spec.validators for e in validator(inp, output)]
        problems += [f"{path.name}: {e}" for e in errors]
    return problems


def _parse(model: type[BaseModel], text: str) -> tuple[BaseModel | None, list[str]]:
    errors = ["not a JSON object"]
    for candidate in json_candidates(text):
        try:
            return model.model_validate_json(candidate), []
        except ValidationError as exc:
            errors = [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()[:6]]
    return None, errors


# ----------------------------------------------------------------------------------------------- a round


def stand_in_gateway(provider: FileProvider, clock: Clock) -> InProcessGatewayClient:
    """The real gateway with the file provider. Always in the offline mode, whatever the environment says."""
    core, cfg = load_settings(llm_mode="mock"), load_research_settings()
    return InProcessGatewayClient(
        create_gateway(
            core,
            StaticRegistry([s.spec for s in known_specs().values()]),
            provider=provider,
            clock=clock,
            config=gateway_config(offline=True),
            budget_config=research_budget_config(core.llm_budget_usd, cfg.research_live_budget_usd),
        )
    )


def read_export_file(package: Path, only: Collection[str]) -> dict[str, Any]:
    export = json.loads(package.read_text(encoding="utf-8"))
    return sliced_export(export, only) if only else export


async def run_round(
    package: Path,
    out: Path,
    *,
    only: Collection[str] = (),
    ports: BookPorts | None = None,
    make: Maker = make_book,
    pages: int = 0,
) -> dict[str, Any]:
    """One round. ``pending`` lists the requests that wait; empty with ``status`` "done" means the book is written."""
    export = read_export_file(package, only)
    closers: list[Any] = []
    if ports is None:
        ports, closers = real_ports(load_research_settings())
    clock, ids = SystemClock(), UlidIds()
    provider = BookProvider(out)
    runner = CallRunner(stand_in_gateway(provider, clock), run_id=RUN_ID, ids=ids, clock=clock)
    status = "done"
    try:
        run = open_run(
            export,
            folder=out,
            run_id=RUN_ID,
            ports=ports,
            runner=runner,
            label="stand-in",
            clock=clock,
        )
        if only:  # what the slice leaves out is still part of our app: no table may call it missing
            whole = read_export_file(package, ())["brief"]["package"]
            names = {str(r["id"]): str(r.get("name") or "") for r in whole.get("features") or ()}
            run.ctx.work.package_numbers = names | run.ctx.work.package_numbers
        if pages:
            run.ctx.limits = run.ctx.limits.model_copy(update={"pages": pages})
        try:
            await make(run)
        except CassetteMissing:
            status = "waiting"
        # calls of one step run together: let the others finish writing their requests
        rest = [t for t in asyncio.all_tasks() if t is not asyncio.current_task()]
        if rest:
            await asyncio.wait(rest, timeout=DRAIN_S)
    finally:
        for close in closers:
            await close()
    pending = sorted({r["stem"]: r for r in provider.pending}.values(), key=lambda r: r["stem"])
    if pending:
        status = "waiting"
    return {"status": status, "answered": provider.answered, "pending": pending}


async def builder_again(run: BookRun) -> ResearchBook:
    """The builder's questions on the sheets as they stand in the finished book, after its last repair, kept beside it."""
    raw = run.ctx.folder.read_json("steps", FINISHED)
    if not isinstance(raw, dict) or not raw.get("book"):
        raise ValueError(f"{run.ctx.folder.root}: no finished book here (steps/{FINISHED})")
    book = ResearchBook.model_validate(raw["book"])
    sheets = Sheets(**{f.name: getattr(book, f.name) for f in fields(Sheets)})
    asked = await builder_check(run.ctx, Evidence(), sheets, round=1)
    run.ctx.folder.write_json([g.model_dump(mode="json") for g in asked], AFTER)
    return book


def report(result: Mapping[str, Any], out: Path) -> str:
    if result["status"] == "done":
        return f"done: {out / BOOK_MD}"
    calls = Counter(r["call"] for r in result["pending"])
    lines = [f"waiting for {len(result['pending'])} answers ({result['answered']} read)"]
    lines += [f"  {call}: {n}" for call, n in sorted(calls.items())]
    lines.append(f"requests: {out / 'requests'}  answers: {out / 'answers'}")
    return "\n".join(lines)


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="The research book with answers from files")
    sub = ap.add_subparsers(dest="command", required=True)
    r = sub.add_parser("run", help="one round")
    r.add_argument("--package", type=Path, required=True)
    r.add_argument("--out", type=Path, required=True)
    r.add_argument("--only", default="", help="numbers of features, paths, screens, with commas")
    r.add_argument("--pages", type=int, default=0, help="read at most so many pages")
    a = sub.add_parser("after", help="the builder's questions on the finished sheets")
    a.add_argument("--package", type=Path, required=True)
    a.add_argument("--out", type=Path, required=True)
    a.add_argument("--only", default="", help="the same as for the run")
    c = sub.add_parser("check", help="check the answer files")
    c.add_argument("--out", type=Path, required=True)
    args = ap.parse_args(argv)
    try:
        problems = check_answers(args.out)
        if problems or args.command == "check":
            sys.stdout.write("\n".join(problems or ["all answers fit their calls"]) + "\n")
            return 1 if problems else 0
        only = [x.strip() for x in args.only.split(",") if x.strip()]
        if args.command == "after":
            result = asyncio.run(run_round(args.package, args.out, only=only, make=builder_again))
        else:
            result = asyncio.run(run_round(args.package, args.out, only=only, pages=args.pages))
    except BudgetExceeded as exc:
        sys.stderr.write(f"stopped by the budget: {exc}\n")
        return 3
    except (OSError, ValueError) as exc:
        sys.stderr.write(f"{exc}\n")
        return 2
    sys.stdout.write(report(result, args.out) + "\n")
    return 0 if result["status"] == "done" else 10


if __name__ == "__main__":
    raise SystemExit(main())
