"""Run the query cases against the real search service and print what comes, for a person to judge.

    uv run python -m evals.research_book.queries [--case cancel-rule] [--poor] [--top 8]

Every case is one search (two with ``--poor``), so it spends searches of the service: only the lead runs it. No model is
asked and nothing is written but the output.
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from collections.abc import Sequence
from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict

from mde_research_agent.book.ports import real_ports
from mde_research_agent.config import load_research_settings
from mde_research_agent.ports.search import SearchError, SearchPort, SearchRequest

CASES = Path(__file__).resolve().parent / "query_cases.yaml"


class Case(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    need: str
    country: str = ""
    language: str = ""
    poor: str = ""
    query: str
    good_hit: str


def load_cases(path: Path = CASES) -> list[Case]:
    return [
        Case.model_validate(c) for c in yaml.safe_load(path.read_text(encoding="utf-8"))["cases"]
    ]


async def show(search: SearchPort, case: Case, query: str, top: int) -> list[str]:
    request = SearchRequest(
        query=query,
        country=case.country.lower() or None,
        language=case.language or None,
        max_results=top,
        objective=case.need,
    )
    try:
        result = await search.search(request)
    except SearchError as exc:
        return [f"  {query}", f"    failed: {exc.kind}"]
    return [f"  {query}", *(f"    {h.rank}. {h.title} | {h.url}" for h in result.hits)]


async def run(search: SearchPort, cases: Sequence[Case], *, poor: bool, top: int) -> str:
    out: list[str] = []
    for case in cases:
        out += [f"{case.id}: {case.need}", f"  a good hit: {case.good_hit}"]
        out += await show(search, case, case.query, top)
        if poor and case.poor:
            out += ["  the poor wording:", *await show(search, case, case.poor, top)]
        out.append("")
    return "\n".join(out)


async def _real(cases: Sequence[Case], *, poor: bool, top: int) -> str:
    ports, closers = real_ports(load_research_settings())
    try:
        if ports.search is None:
            return "no search service can be used"
        return await run(ports.search, cases, poor=poor, top=top)
    finally:
        for close in closers:
            await close()


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Run the query cases against the real search service")
    ap.add_argument("--case", action="append", default=[], help="only these ids")
    ap.add_argument("--poor", action="store_true", help="also run the poor wording")
    ap.add_argument("--top", type=int, default=8)
    args = ap.parse_args(argv)
    cases = [c for c in load_cases() if not args.case or c.id in args.case]
    sys.stdout.write(asyncio.run(_real(cases, poor=args.poor, top=args.top)) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
