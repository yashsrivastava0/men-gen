"""One judge call over a finished book: true to the sources, right sources, complete, deep, useful to the developer.

``python -m evals.research_book.judge <run folder> --export <export.json> [--mock]``. A real judgement needs
``LLM_MODE=live``, like every model call; ``--mock`` shows the form only and says so.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from mde_contracts.gateway import CallSpec
from mde_core.clock import SystemClock
from mde_core.settings import load_settings
from mde_llm_gateway import InProcessGatewayClient, StaticRegistry, create_gateway
from mde_research_agent.book.printer import print_book
from mde_research_agent.book.setup import read_book_input
from mde_research_agent.calls.base import CallRunner, ResearchCallSpec
from mde_research_agent.config import gateway_config, load_research_settings, research_budget_config
from mde_research_agent.domain.book import BOOK_FILE, Book
from mde_research_agent.intake.pack_cards import app_card

CALL_ID = "eval.research_book.judge"
PASS_AT = 0.7
BOOK_CHARS = 180_000
OUT_FILE = "judge.json"
Criterion = Literal["true_to_sources", "right_sources", "complete", "deep", "useful_to_developer"]
CRITERIA: tuple[Criterion, ...] = (
    "true_to_sources",
    "right_sources",
    "complete",
    "deep",
    "useful_to_developer",
)


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class JudgeIn(W):
    app: str
    book: str
    cut: bool = False
    pass_at: float = PASS_AT


class Mark(W):
    name: Criterion
    score: float = Field(ge=0, le=1)
    passed: bool
    why: str


class JudgeOut(W):
    marks: list[Mark]


def handle(inp: JudgeIn) -> JudgeOut:
    """Mock: by the share of marked lines that have finds. It shows the form and judges nothing."""
    lines = [x for x in inp.book.split("\n") if x.startswith("- ")]
    share = sum(1 for x in lines if "[Found" in x) / len(lines) if lines else 0.0
    score = round(share, 2)
    return JudgeOut(
        marks=[
            Mark(name=c, score=score, passed=score >= inp.pass_at, why="mock: not judged")
            for c in CRITERIA
        ]
    )


def nothing(inp: JudgeIn) -> JudgeOut:
    """The fallback: no judgement. Nothing is scored and nothing passes."""
    return JudgeOut(marks=[])


def complete(inp: JudgeIn, out: JudgeOut) -> list[str]:
    missing = sorted(set(CRITERIA) - {m.name for m in out.marks})
    return [f"criteria missing: {', '.join(missing)}"] if missing else []


SPEC: ResearchCallSpec[JudgeIn, JudgeOut] = ResearchCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=1,
        input_model=JudgeIn,
        output_model=JudgeOut,
        system_template="judge.system.jinja",
        user_template="judge.user.jinja",
        template_root=Path(__file__).parent / "templates",
        route="deep",
        reasoning_effort="medium",
        max_output_tokens=4000,
        mock_handler="evals.research_book.judge:handle",
        untrusted_inputs=("app", "book"),
        cacheable=True,
        repair=True,
        fallback="research.book.judge",
    ),
    timeout_s=300.0,
    fallback=nothing,
    validators=(complete,),
)


def judge_input(folder: Path, export: dict[str, object]) -> JudgeIn:
    given = read_book_input(export)
    if given is None:
        raise SystemExit("this export has no package")
    book = Book.model_validate_json((folder / BOOK_FILE).read_text(encoding="utf-8"))
    text = print_book(book).text
    return JudgeIn(app=app_card(given.pack), book=text[:BOOK_CHARS], cut=len(text) > BOOK_CHARS)


async def judge(folder: Path, export: dict[str, object], *, mock: bool) -> dict[str, object]:
    core = load_settings(llm_mode="mock") if mock else load_settings()
    settings, clock = load_research_settings(), SystemClock()
    gateway = InProcessGatewayClient(
        create_gateway(
            core,
            StaticRegistry([SPEC.spec]),  # type: ignore[list-item]
            clock=clock,
            config=gateway_config(offline=mock),
            budget_config=research_budget_config(core.llm_budget_usd, settings.research_live_budget_usd),
        )
    )  # fmt: skip
    runner = CallRunner(gateway, run_id="eval_book_judge", clock=clock)
    result = await runner.run(SPEC, judge_input(folder, export))
    return {
        "call": f"{CALL_ID} v{SPEC.spec.version}",
        "mock": mock,
        "judged": bool(result.output.marks) and not mock,
        "reason": result.reason,
        "marks": [m.model_dump() for m in result.output.marks],
        "cost_micros": result.cost_micros,
    }


def main(argv: Sequence[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    p.add_argument("folder", type=Path)
    p.add_argument("--export", required=True, type=Path)
    p.add_argument("--mock", action="store_true")
    args = p.parse_args(argv)
    export = json.loads(args.export.read_text(encoding="utf-8"))
    if not args.mock and load_settings().llm_mode != "live":
        sys.stdout.write("No model answers: set LLM_MODE=live, or use --mock.\n")
        return 2
    out = asyncio.run(judge(args.folder, export, mock=args.mock))
    (args.folder / OUT_FILE).write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    sys.stdout.write(json.dumps(out, indent=1) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
