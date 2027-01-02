"""Whole package talks with the real engine, played from script files: the live proof of prompt 14 (D-285).

    uv run python -m evals.compass.live_talk                       # offline: the mock answers, free
    LLM_MODE=live uv run python -m evals.compass.live_talk         # the three talks with the model, under 1.00 dollar
    LLM_MODE=live uv run python -m evals.compass.live_talk short   # three answers, then "Decide the rest for me"

``LLM_MODE`` is the only switch. ``--limit`` (dollars, default 1.00) is for all talks of this run together: the next talk
starts only while something is left, and one session is never allowed more than what is left. The other caps (Compass,
gateway) stay as they are. Each talk writes ``package.md``, ``package.json``, ``brief.json``, ``view.json``,
``result.json`` and ``export.json`` to ``<work>/<name>/out``, and a summary is printed: questions, size, open findings,
fallbacks (a fallback is a failure in a live run), cost and time.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sys
import time
from collections.abc import Sequence
from dataclasses import replace
from decimal import Decimal
from pathlib import Path
from typing import Any

from evals.compass.stand_in import Script, save, talk
from mde_compass.compose import build_service, product_config
from mde_compass.engine.package_checks import run_checks
from mde_compass.testing import Conversation
from mde_core.logging import configure_logging

TALKS = Path(__file__).parent / "talks"
NAMES = ("small", "medium", "document")
ON_REQUEST = ("short",)  # played only when it is named
MICROS = 1_000_000


async def play(script: Script, work: Path, left_micros: int) -> dict[str, Any]:
    """One talk from the first line to the yes. Never more than ``left_micros`` for this session."""
    service = build_service(memory=True, compass_config=product_config())
    guard = service.budget_guard
    cap = min(guard.policy.per_session_cap_usd, Decimal(left_micros) / MICROS)
    guard.policy = replace(guard.policy, per_session_cap_usd=cap)
    asked: list[dict[str, Any]] = []
    result: dict[str, Any] = {"mode": service.mode_label, "questions": asked}
    began = time.monotonic()
    conv = await Conversation.start(service, locale=script.language)
    brief, _ = await talk(service, script, asked, result, conv)
    result["state"] = await conv.state()
    pack = brief.package
    if pack is not None and pack.written:
        result["size"], result["features"] = pack.size, len(pack.features)
        result["screens"] = len(pack.screens)
        result["findings"] = [f.model_dump(mode="json") for f in run_checks(pack)]
        result["read_by_model"] = bool(pack.reading and pack.reading.by_model)
        result["not_settled"] = [f.text for f in pack.reading.left] if pack.reading else []
        await conv.approve()
        result["state"] = await conv.state()
        save(work, brief, result)
        export = await service.export_full(conv.caller, conv.session_id)
        text = json.dumps(export, ensure_ascii=False, indent=2, default=str)
        (work / "out" / "export.json").write_text(text + "\n", encoding="utf-8")
    async with service.store.begin(conv.caller.tenant_id) as uow:
        log = await uow.call_log.list(conv.session_id, limit=1000)
    result["calls"] = len(log)
    result["cost_micros"] = sum(e.cost_micros for e in log)
    failed = [e for e in log if e.outcome in ("fallback", "error")]
    result["fallbacks"] = [e.spec_id for e in failed]
    result["fallback_reasons"] = [f"{e.spec_id}: {e.reason}" for e in failed]
    result["seconds"] = round(time.monotonic() - began, 1)
    return result


async def run(names: Sequence[str], work: Path, limit: Decimal) -> list[dict[str, Any]]:
    left = int(limit * MICROS)
    out: list[dict[str, Any]] = []
    for name in names:
        if left <= 0:
            out.append({"talk": name, "skipped": "the limit of this run is used up"})
            continue
        script = Script.model_validate_json((TALKS / f"{name}.json").read_text(encoding="utf-8"))
        result = await play(script, work / name, left)
        left -= result["cost_micros"]
        out.append({"talk": name, **result})
    return out


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "talks",
        nargs="*",
        help=f"which of {', '.join((*NAMES, *ON_REQUEST))} (default: the first three)",
    )
    ap.add_argument("--work", type=Path, default=Path("data/package-talks"))
    ap.add_argument("--limit", type=Decimal, default=Decimal("1.00"), help="dollars, all together")
    args = ap.parse_args(argv)
    if unknown := set(args.talks) - {*NAMES, *ON_REQUEST}:
        ap.error(f"no such talk: {', '.join(sorted(unknown))}")
    configure_logging("ERROR", stream=sys.stderr)
    results = asyncio.run(run(args.talks or NAMES, args.work, args.limit))
    for r in results:
        r["questions"] = [q["question"] for q in r.get("questions", [])]
        r["findings"] = len(r.get("findings", []))
    sys.stdout.write(json.dumps(results, ensure_ascii=False, indent=2) + "\n")
    spent = Decimal(sum(r.get("cost_micros", 0) for r in results)) / MICROS
    sys.stdout.write(f"spent: USD {spent:.4f} of {args.limit}\n")
    ok = all(r.get("state") == "APPROVED" for r in results)
    live = any(r.get("mode") == "live" for r in results)
    return 0 if ok and not (live and any(r.get("fallbacks") for r in results)) else 1


if __name__ == "__main__":
    raise SystemExit(main())
