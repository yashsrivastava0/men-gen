"""What the agents asked the models, call by call (``just trace``).

    uv run python scripts/llm_trace.py              totals for each agent and each kind of call, then what went wrong
    uv run python scripts/llm_trace.py spec         one agent only (compass, research, spec, verify)
    uv run python scripts/llm_trace.py --follow     each call as it happens, while you click through the pages
    uv run python scripts/llm_trace.py --clear      start the list again

The gateway writes the lines (``LLM_TRACE_FILE``; ``just flow`` sets it). A line has names and numbers only, never a
prompt or an answer. Agents 2 and 3 also keep a trace of each run in the run's folder (``trace.jsonl``).
"""

from __future__ import annotations

import argparse
import contextlib
import json
import os
import time
from collections.abc import Sequence
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
TRACE = ROOT / "data" / "trace" / "calls.jsonl"
# by the first part of the call's id
AGENTS = {"cmp": "compass", "rsch": "research", "spec": "spec", "ver": "verify"}
HEAD = f"{'':<34}{'calls':>7}{'failed':>8}{'fixed':>7}{'tokens in':>11}{'tokens out':>12}{'USD':>9}{'seconds':>9}"

Line = dict[str, Any]


def agent_of(line: Line) -> str:
    return AGENTS.get(str(line.get("spec_id", "")).split(".")[0], "other")


def read(path: Path) -> list[Line]:
    """Every readable line; a torn last one (a stop in the middle) is left out."""
    if not path.is_file():
        return []
    lines: list[Line] = []
    for text in path.read_text("utf-8", errors="replace").splitlines():
        try:
            line = json.loads(text)
        except json.JSONDecodeError:
            continue
        if isinstance(line, dict):
            lines.append(line)
    return lines


def row(name: str, lines: Sequence[Line]) -> str:
    def total(key: str) -> int:
        return sum(int(x.get(key) or 0) for x in lines)

    failed = sum(x.get("status") == "failed" for x in lines)
    fixed = sum(bool(x.get("repaired")) for x in lines)
    return (
        f"{name[:33]:<34}{len(lines):>7}{failed:>8}{fixed:>7}{total('input_tokens'):>11}{total('output_tokens'):>12}"
        f"{total('cost_micros') / 1_000_000:>9.4f}{total('latency_ms') / 1000:>9.1f}"
    )


def summary(lines: Sequence[Line]) -> str:
    if not lines:
        return "No model call yet. Start the agents with `just flow`, then use a page."
    agents = sorted({agent_of(x) for x in lines})
    modes = ", ".join(sorted({str(x.get("mode", "?")) for x in lines}))
    out = [
        f"{len(lines)} model calls ({modes}), {lines[0].get('at', '')[:19]} to {lines[-1].get('at', '')[:19]} UTC",
        "",
    ]
    out += [
        HEAD,
        *(row(a, [x for x in lines if agent_of(x) == a]) for a in agents),
        row("all", lines),
        "",
        HEAD,
    ]
    for agent in agents:
        mine = [x for x in lines if agent_of(x) == agent]
        out += [
            row(name, [x for x in mine if x.get("spec_id") == name])
            for name in sorted({str(x.get("spec_id")) for x in mine})
        ]
    wrong = [x for x in lines if x.get("status") == "failed" or x.get("repaired")]
    out += ["", f"Failed or had to be fixed: {len(wrong)}"]
    out += [one(x) for x in wrong[-20:]]
    return "\n".join(out)


def one(line: Line) -> str:
    error = f"  {line['error']}" if line.get("error") else ""
    fixed = " (fixed)" if line.get("repaired") else ""
    return (
        f"{str(line.get('at', ''))[11:19]}  {agent_of(line):<9}{line.get('spec_id')!s:<34}{line.get('status')}{fixed}  "
        f"{line.get('input_tokens', 0)}+{line.get('output_tokens', 0)} tokens  {line.get('latency_ms', 0)} ms{error}"
    )


def follow(path: Path, agent: str) -> None:
    seen = len(read(path))
    print(f"Waiting for calls in {path} (Ctrl+C ends).", flush=True)
    while True:
        lines = read(path)
        if len(lines) < seen:  # cleared
            seen = 0
        for line in lines[seen:]:
            if not agent or agent_of(line) == agent:
                print(one(line), flush=True)
        seen = len(lines)
        time.sleep(0.5)


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="What the agents asked the models.")
    parser.add_argument(
        "agent", nargs="?", default="", choices=["", "compass", "research", "spec", "verify"]
    )
    parser.add_argument("--follow", action="store_true", help="show each call as it happens")
    parser.add_argument("--clear", action="store_true", help="empty the list")
    parser.add_argument(
        "--file", type=Path, default=Path(os.environ.get("LLM_TRACE_FILE") or TRACE)
    )
    args = parser.parse_args(argv)
    if args.clear:
        args.file.unlink(missing_ok=True)
        print("Cleared.")
    elif args.follow:
        with contextlib.suppress(KeyboardInterrupt):
            follow(args.file, args.agent)
    else:
        print(summary([x for x in read(args.file) if not args.agent or agent_of(x) == args.agent]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
