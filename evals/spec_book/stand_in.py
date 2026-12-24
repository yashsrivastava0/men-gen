"""STAND-IN runs of the build book: the real agent, its prompts, checks and printer, with answers from files.

    uv run python -m evals.spec_book.stand_in round --work <dir> --compass <export.json> [--research <book.json>]
        [--only SCR-001,SCR-002] [--mock-calls spec.book.things,...]
    uv run python -m evals.spec_book.stand_in check --work <dir>

One ``round`` goes as far as the answers allow and lists the requests that still need one (``requests/<name>.md``, the
answer goes to ``answers/<name>.json``). It is built on ``evals.spec.stand_in`` without a change there. The difference: each
round starts from the round before (``--from-run`` of the agent), so nothing that was answered is asked again, not even when
an example sheet changed. The book says STAND-IN.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
from collections.abc import Collection, Sequence
from pathlib import Path
from typing import Any

from evals.spec.stand_in import DRAIN_S, FileProvider, StandInService, check_answers
from mde_core.logging import configure_logging
from mde_core.settings import Settings
from mde_spec_agent.config import SpecSettings
from mde_spec_agent.service import _run_to_end
from mde_spec_core.config import default_config

LAST = "last-run.txt"


class BookStandIn(StandInService):
    """Says STAND-IN in the book, so nobody takes it for a live or a mock one."""

    async def _before_step(self, ctx: Any, name: str) -> None:
        ctx.label = "STAND-IN"


async def round_of(
    work: Path,
    compass: Path,
    research: Path | None = None,
    *,
    only: Sequence[str] = (),
    mock_calls: Collection[str] = (),
) -> dict[str, Any]:
    service = BookStandIn(
        SpecSettings(spec_data_dir=work / "data"),
        Settings(llm_mode="mock"),
        research_runs_dir=work / "no-research",
        config=default_config(),
    )
    service.provider = FileProvider(work, mock_calls=mock_calls)
    service.recover()
    last = work / LAST
    before = last.read_text(encoding="utf-8").strip() if last.is_file() else None
    try:
        out = await _run_to_end(
            service,
            compass_path=compass,
            synth=None,
            research_path=research,
            offline=True,
            from_run=before,
            only=only,
        )
        rest = [t for t in asyncio.all_tasks() if t is not asyncio.current_task()]
        if rest:
            await asyncio.wait(rest, timeout=DRAIN_S)
    finally:
        await service.aclose()
    last.write_text(out["run_id"], encoding="utf-8")
    p = service.provider
    pending = sorted({r["stem"]: r for r in p.pending}.values(), key=lambda r: r["stem"])
    return {**out, "answered": p.answered, "mocked": p.mocked, "pending": pending}


def _csv(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="The build book with answers from files")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("round", help="one round")
    r.add_argument("--work", type=Path, required=True)
    r.add_argument("--compass", type=Path, required=True)
    r.add_argument("--research", type=Path)
    r.add_argument("--only", type=_csv, default=[])
    r.add_argument("--mock-calls", type=_csv, default=[])
    c = sub.add_parser("check", help="check the answer files against their schemas")
    c.add_argument("--work", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "check":
        problems = check_answers(args.work)
        sys.stdout.write("\n".join(problems or ["ok"]) + "\n")
        return 1 if problems else 0
    configure_logging("ERROR")
    out = asyncio.run(
        round_of(
            args.work,
            args.compass,
            args.research,
            only=args.only,
            mock_calls=args.mock_calls,
        )
    )
    sys.stdout.write(json.dumps(out, indent=1) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
