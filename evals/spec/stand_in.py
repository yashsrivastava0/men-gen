"""Run the real Spec engine with answers that come from files instead of a model.

Why: with no model credits an offline run writes placeholder text. Here the engine, its prompts, its checks and its packer
are the real ones; each model request is written to ``<work>/requests/`` and the answer is read from ``<work>/answers/``.
A request with pictures also writes them there (``<stem>-1.png`` ...) and names them; whoever answers opens those files.
:class:`FileProvider` knows nothing of Spec: any engine's gateway can use it.
Somebody (a coding assistant's subagent, or a person) writes the answer files. No network, no key, no cost.

    uv run python -m evals.spec.stand_in run --work data/stand-in/small --compass <export.json> --research <research.json>
    uv run python -m evals.spec.stand_in check --work data/stand-in/small
    uv run python -m evals.spec.stand_in reads --pack <pack folder> --task T-0001 --out <file>

One ``run`` is one round: it goes as far as the answers allow and lists the requests that still need one. Repeat until the
status is ``approved``. A changed answer changes every later prompt that quotes it, so later answers may be asked again.

An output made this way is neither a mock run nor a live run. Label it STAND-IN (``--mode stand-in`` of
``scripts/spec_export_outputs.py``): it shows what the engine hands over, not how well the product's own models write.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import sys
from collections.abc import Collection, Sequence
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from evals.spec.packs import card_reads, count, from_dir
from mde_contracts.gateway import CallMode
from mde_core.errors import CassetteMissing
from mde_core.logging import configure_logging
from mde_core.settings import Settings
from mde_llm_gateway import InProcessGatewayClient, StaticRegistry, create_gateway
from mde_llm_gateway.providers.base import ProviderRequest, ProviderResponse, synthetic_usage
from mde_llm_gateway.providers.mock import MockProvider
from mde_spec_agent.calls.registry import all_calls
from mde_spec_agent.compose import gateway_config
from mde_spec_agent.config import SpecSettings, guard_cap_usd, spec_budget_config
from mde_spec_agent.run.orchestrator import Orchestrator
from mde_spec_agent.service import SpecService, _run_to_end
from mde_spec_core.callkit import json_candidates
from mde_spec_core.config import SpecConfig, default_config
from mde_verify_agent.calls.canary.spec import SPEC as CANARY
from mde_verify_agent.calls.final_critic.spec import SPEC as CRITIC

DRAIN_S = 180.0


def request_text(r: ProviderRequest) -> str:
    """Everything the model would be given."""
    schema = json.dumps(r.schema, ensure_ascii=False, separators=(",", ":"))
    pictures = ""
    if (
        r.pictures
    ):  # the hashes are part of the name of the request: another picture, another answer
        lines = [
            f"picture {n}: {p.media_type}, {p.width}x{p.height}, sha256 {p.sha256}"
            for n, p in enumerate(r.pictures, 1)
        ]
        pictures = "# PICTURES\n\n" + "\n".join(lines) + "\n\n"
    return f"# SYSTEM\n\n{r.system}\n\n{pictures}# USER\n\n{r.user}\n\n# OUTPUT JSON SCHEMA\n\n{schema}\n"


class FileProvider:
    """A gateway provider whose answers are files. A missing answer is written down as a request and stops the run."""

    name = "stand-in"
    billable = False

    def __init__(
        self,
        work: Path,
        *,
        mock_calls: Collection[str] = (),
        answer_tasks: Collection[str] = (),
    ) -> None:
        self.mode: CallMode = "replay"
        self.requests, self.answers = work / "requests", work / "answers"
        self.mock_calls, self.answer_tasks = set(mock_calls), set(answer_tasks)
        self.pending: list[dict[str, Any]] = []
        self.answered = 0
        self.mocked = 0
        self._mock = MockProvider()
        for d in (self.requests, self.answers):
            d.mkdir(parents=True, exist_ok=True)

    async def complete(self, request: ProviderRequest) -> ProviderResponse:
        task = str(getattr(request.input, "task_id", ""))
        if request.spec.id in self.mock_calls and task not in self.answer_tasks:
            self.mocked += 1
            return await self._mock.complete(request)
        stem = self.stem(request)
        answer = self.answers / f"{stem}.json"
        if answer.is_file():
            self.answered += 1
            text = answer.read_text(encoding="utf-8-sig")
            return ProviderResponse(text=text, usage=synthetic_usage(request, text))
        self._write_request(stem, request)
        raise CassetteMissing(stem)

    def stem(self, r: ProviderRequest) -> str:
        """The name of a request's two files: a changed request gets a new name, so an old answer never fits it."""
        digest = hashlib.sha256(request_text(r).encode()).hexdigest()[:16]
        return f"{r.spec.id}-{r.kind}-{digest}"

    def _write_request(self, stem: str, r: ProviderRequest) -> None:
        names: list[str] = []
        for n, picture in enumerate(r.pictures, 1):
            name = f"{stem}-{n}.{picture.media_type.rsplit('/', 1)[-1].replace('jpeg', 'jpg')}"
            (self.requests / name).write_bytes(picture.load())
            names.append(name)
        shown = ""
        if names:
            shown = f"<!-- open and look at these files beside this one, in this order: {', '.join(names)} -->\n"
        body = (
            f"<!-- {r.spec.id} ({r.kind}); write the JSON answer to answers/{stem}.json -->\n{shown}\n"
            f"{request_text(r)}"
        )
        (self.requests / f"{stem}.md").write_text(body, encoding="utf-8")
        self.pending.append(
            {"stem": stem, "call": r.spec.id, "kind": r.kind, "tokens": len(body) // 4}
        )


class StandInService(SpecService):
    """The real service; only the gateway's provider is the file one, and G1.5 may be answered beforehand."""

    provider: FileProvider
    everything = False

    def _gateway(self, offline: bool) -> Any:
        if True not in self._gateways:
            cap = guard_cap_usd(self.core.llm_budget_usd, self.settings.spec_live_budget_usd)
            self._gateways[True] = InProcessGatewayClient(
                create_gateway(
                    self.core.model_copy(update={"llm_budget_usd": cap}),
                    StaticRegistry([c.spec for c in all_calls()]),
                    provider=self.provider,
                    clock=self.clock,
                    config=gateway_config(offline=True),
                    budget_config=spec_budget_config(cap, self.settings.spec_live_budget_usd),
                )
            )
        return self._gateways[True]

    async def _before_step(self, ctx: Any, name: str) -> None:
        """ "Everything in one release" is a choice of gate G1.5. Recording it before intake gives the same split as
        choosing it at the gate, without writing the product answers twice (once for each split)."""
        rec = self.store.get_run(ctx.run_id)
        if name == "intake" and self.everything and not rec["gates"].get("g15"):
            consents = [
                {"kind": c["kind"], "app": c["app"], "features": c["features"]}
                for c in (rec.get("preview") or {}).get("consents", [])
            ]
            Orchestrator(self.store, []).approve_gate(
                ctx.run_id,
                "g15",
                {
                    "moves": [],
                    "everything_in_one_release": True,
                    "consents": consents,
                    "at": self.clock.now().isoformat(),
                },
            )


def config_for(task_budget: int | None) -> SpecConfig:
    """The engine's own configuration, with a larger reading limit per task when asked. The whole difference goes to the
    files a task reads from the data model, the API and the journeys: that is what grows with the app."""
    cfg = default_config()
    if task_budget is None:
        return cfg
    raw = cfg.model_dump()
    raw["budgets"]["task_shards_cap"] += task_budget - raw["budgets"]["task_read_budget"]
    raw["budgets"]["task_read_budget"] = task_budget
    return SpecConfig.model_validate(raw)


async def run_round(
    work: Path,
    compass: Path | None,
    research: Path | None = None,
    *,
    synth: str | None = None,
    everything: bool = False,
    mock_calls: Collection[str] = (),
    answer_tasks: Collection[str] = (),
    task_budget: int | None = None,
) -> dict[str, Any]:
    """One fresh run as far as the answers go. ``pending`` lists the requests that need an answer."""
    service = StandInService(
        SpecSettings(spec_data_dir=work / "data"),
        Settings(llm_mode="mock"),
        research_runs_dir=work / "no-research",
        config=config_for(task_budget),
    )
    service.provider = FileProvider(work, mock_calls=mock_calls, answer_tasks=answer_tasks)
    service.everything = everything
    service.recover()
    try:
        out = await _run_to_end(
            service, compass_path=compass, synth=synth, research_path=research, offline=True
        )
        # the calls of a batch run together: when one has no answer the others are still on their way to being written
        rest = [t for t in asyncio.all_tasks() if t is not asyncio.current_task()]
        if rest:
            await asyncio.wait(rest, timeout=DRAIN_S)
    finally:
        await service.aclose()
    p = service.provider
    pending = sorted({r["stem"]: r for r in p.pending}.values(), key=lambda r: r["stem"])
    return {**out, "answered": p.answered, "mocked": p.mocked, "pending": pending}


def check_answers(work: Path) -> list[str]:
    """What is wrong with the answer files, before a round is spent on them: not JSON, or not the call's schema."""
    models = {c.spec.id: c.spec.output_model for c in (*all_calls(), CANARY, CRITIC)}
    problems: list[str] = []
    for path in sorted((work / "answers").glob("*.json")):
        call = path.name.rsplit("-", 2)[0]
        model = models.get(call)
        if model is None:
            problems.append(f"{path.name}: no call is named {call}")
            continue
        text = path.read_text(encoding="utf-8-sig")
        errors: list[str] = []
        for candidate in json_candidates(text):
            try:
                model.model_validate_json(candidate)
            except ValidationError as exc:
                errors = [f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()[:6]]
                continue
            errors = []
            break
        else:
            errors = errors or ["not a JSON object"]
        problems += [f"{path.name}: {e}" for e in errors]
    return problems


def task_text(pack_dir: Path, task_id: str) -> str:
    """The exact text one build task reads: the task card, then every file it lists, in the card's order."""
    pack = from_dir(pack_dir)
    task = next((t for t in pack.tasks if t["id"] == task_id), None)
    if task is None:
        raise SystemExit(f"{pack_dir} has no task {task_id}")
    reads = card_reads(pack, task)
    parts = [
        f"=== TASK CARD (build/build-plan.json) ===\n{json.dumps(task, indent=2, ensure_ascii=False)}"
    ]
    parts += [
        f"=== {path} ({count(text)} tokens) ===\n{text.rstrip()}" for path, text in reads.items()
    ]
    return "\n\n".join(parts) + "\n"


def _csv(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Spec with answers from files (no model, no cost)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="one round")
    r.add_argument("--work", type=Path, required=True)
    r.add_argument("--compass", type=Path)
    r.add_argument("--synth", help="a synthetic preset instead of a Compass export")
    r.add_argument("--research", type=Path)
    r.add_argument("--everything", action="store_true", help="G1.5: everything in one release")
    r.add_argument(
        "--mock-calls", type=_csv, default=[], help="call ids answered by their mock handler"
    )
    r.add_argument("--answer-tasks", type=_csv, default=[], help="task ids that are never mocked")
    r.add_argument(
        "--task-budget",
        type=int,
        help="reading limit of one build task in tokens (default: the engine's own, 28,000)",
    )
    c = sub.add_parser("check", help="check the answer files against their schemas")
    c.add_argument("--work", type=Path, required=True)
    t = sub.add_parser("reads", help="the exact text a build task reads")
    t.add_argument("--pack", type=Path, required=True)
    t.add_argument("--task", required=True)
    t.add_argument("--out", type=Path)
    args = ap.parse_args(argv)
    if args.cmd == "check":
        problems = check_answers(args.work)
        sys.stdout.write("\n".join(problems or ["ok"]) + "\n")
        return 1 if problems else 0
    if args.cmd == "reads":
        text = task_text(args.pack, args.task)
        if args.out:
            args.out.parent.mkdir(parents=True, exist_ok=True)
            args.out.write_text(text, encoding="utf-8", newline="\n")
        else:
            sys.stdout.write(text)
        return 0
    configure_logging(
        "ERROR"
    )  # a missing answer is a warning per call: the result already lists them
    out = asyncio.run(
        run_round(
            args.work,
            args.compass,
            args.research,
            synth=args.synth,
            everything=args.everything,
            mock_calls=args.mock_calls,
            answer_tasks=args.answer_tasks,
            task_budget=args.task_budget,
        )
    )
    sys.stdout.write(json.dumps(out, indent=1) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
