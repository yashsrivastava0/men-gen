"""One judge call over a finished book: five scores from 0 to 1, each with pass or fail and a reason.

    uv run python -m evals.research_book.judge <run folder> --stand-in data/stand-in/judge
    uv run python -m evals.research_book.judge <run folder>

Without ``--stand-in`` the model mode of the environment decides (mock or live, ``LLM_MODE``). With it the request is written
to a file and the answer read from a file, so it works without any key. The judge sees the printed book only.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Sequence
from dataclasses import replace
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from evals.spec.stand_in import FileProvider
from mde_contracts.gateway import CallSpec
from mde_core.clock import SystemClock
from mde_core.errors import CassetteMissing
from mde_core.settings import load_settings
from mde_llm_gateway import InProcessGatewayClient, StaticRegistry, create_gateway
from mde_research_agent.book.compose import load_book
from mde_research_agent.book.printer import print_book
from mde_research_agent.calls.base import CallRunner, ResearchCallSpec, RunResult
from mde_research_agent.config import gateway_config, load_research_settings, research_budget_config
from mde_research_agent.ids import UlidIds

CALL_ID = "rsch.eval.book_judge"
CRITERIA = ("true_to_sources", "right_sources", "complete", "deep", "useful_to_developer")
TEXT_LIMIT = 400_000  # about 130 pages of the book
Criterion = Literal["true_to_sources", "right_sources", "complete", "deep", "useful_to_developer"]


class W(BaseModel):
    model_config = ConfigDict(extra="forbid")


class JudgeIn(W):
    app: str
    text: str


class Score(W):
    criterion: Criterion
    score: float = Field(description="From 0 (not at all) to 1 (fully).")
    passed: bool
    reason: str


class JudgeOut(W):
    scores: list[Score]


def not_judged(_: JudgeIn) -> JudgeOut:
    """No model, no score: a score is never made up."""
    return JudgeOut(scores=[])


def handle(inp: JudgeIn) -> JudgeOut:
    return JudgeOut(
        scores=[
            Score(criterion=c, score=0.0, passed=False, reason="mock: not judged")  # type: ignore[arg-type]
            for c in CRITERIA
        ]
    )


def validate(_: JudgeIn, out: JudgeOut) -> list[str]:
    errors = []
    if sorted(s.criterion for s in out.scores) != sorted(CRITERIA):
        errors.append(f"exactly one score for each of: {', '.join(CRITERIA)}")
    errors += [f"{s.criterion}: score not from 0 to 1" for s in out.scores if not 0 <= s.score <= 1]
    return errors


SPEC: ResearchCallSpec[JudgeIn, JudgeOut] = ResearchCallSpec(
    spec=CallSpec(
        id=CALL_ID,
        version=1,
        input_model=JudgeIn,
        output_model=JudgeOut,
        system_template="book_judge.system.jinja",
        user_template="book_judge.user.jinja",
        template_root=Path(__file__).parent / "templates",
        route="standard",
        reasoning_effort="medium",
        max_output_tokens=4000,
        mock_handler="evals.research_book.judge:handle",
        untrusted_inputs=("text",),
        cacheable=False,
        repair=True,
        fallback="research.book_judge",
    ),
    timeout_s=300.0,
    fallback=not_judged,
    validators=(validate,),
)


def judge_input(run: Path) -> JudgeIn:
    book = load_book(run)
    text = print_book(book)
    if len(text) > TEXT_LIMIT:
        text = text[:TEXT_LIMIT] + "\n[The rest of the book was left out for length.]"
    return JudgeIn(app=book.about.app, text=text)


async def judge(run: Path, *, stand_in: Path | None = None) -> RunResult[JudgeOut]:
    """Raises ``CassetteMissing`` when the stand-in answer is not written yet."""
    cfg, clock, ids = load_research_settings(), SystemClock(), UlidIds()
    core = load_settings(llm_mode="mock") if stand_in else load_settings()
    config = gateway_config(offline=core.llm_mode != "live")
    specs: list[ResearchCallSpec[Any, Any]] = [SPEC]
    gateway = InProcessGatewayClient(
        create_gateway(
            core,
            StaticRegistry([x.spec for x in specs]),
            provider=FileProvider(stand_in) if stand_in else None,
            clock=clock,
            config=replace(config, max_untrusted_chars=TEXT_LIMIT + 1_000),
            budget_config=research_budget_config(core.llm_budget_usd, cfg.research_live_budget_usd),
        )
    )
    runner = CallRunner(gateway, run_id=ids.new("rrn"), ids=ids, clock=clock)
    return await runner.run(SPEC, judge_input(run))


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Judge a finished research book")
    ap.add_argument("run", type=Path, help="the run folder")
    ap.add_argument("--stand-in", type=Path, default=None, help="answer by files in this folder")
    ap.add_argument("--out", type=Path, default=None, help="default: <run folder>/judge.json")
    args = ap.parse_args(argv)
    try:
        result = asyncio.run(judge(args.run, stand_in=args.stand_in))
    except CassetteMissing as exc:
        sys.stdout.write(f"waiting for {args.stand_in}/answers/{exc.args[0]}.json\n")
        return 10
    if result.used_fallback:
        sys.stderr.write(f"not judged: {result.reason}\n")
        return 1
    out = args.out or args.run / "judge.json"
    out.write_text(json.dumps(result.output.model_dump(), indent=1) + "\n", encoding="utf-8")
    for s in result.output.scores:
        sys.stdout.write(
            f"{s.criterion}: {s.score:.2f} {'pass' if s.passed else 'fail'} {s.reason}\n"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
