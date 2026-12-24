"""A whole Compass talk with answers that come from files instead of a model (the idea of ``evals/spec/stand_in``).

The service, its prompts, its checks and its printer are the real ones. Each model request is written to
``<work>/requests/`` and its answer read from ``<work>/answers/``; the person's answers work the same way
(``user-<hash>``). One ``run`` is one round from the first line: it goes as far as the answers allow and lists what is
missing. No network, no key, no cost. Label what comes out STAND-IN: it shows what the engine and the prompts can hand
over, not how well the product's own models write.

    uv run python -m evals.compass.stand_in --work data/stand-in/compass-tools --idea tools
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import logging
import os
import sys
from collections.abc import Collection, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, cast

from pydantic import TypeAdapter, ValidationError

from evals.compass.ideas import IDEAS, Idea
from evals.compass.play import Player, Talk, play, row, save
from evals.spec.stand_in import FileProvider
from mde_compass.calls.registry import all_specs
from mde_compass.domain.cards import Card
from mde_compass.domain.events import BatchAnswerItem
from mde_core.clock import FakeClock
from mde_core.errors import CassetteMissing
from mde_core.logging import configure_logging
from mde_core.settings import Settings
from mde_llm_gateway import (
    GatewayConfig,
    InProcessGatewayClient,
    StaticRegistry,
    create_gateway,
)

ANSWERS: TypeAdapter[list[BatchAnswerItem]] = TypeAdapter(list[BatchAnswerItem])
WHEN = datetime(2026, 12, 24, 9, 0, tzinfo=UTC)  # a fixed day, so a request keeps its name


class AnswerMissing(BaseException):
    """Not a model failure: it must stop the talk, never lead to a fallback. The engine answers every ``Exception`` of
    a call with its own floor, so this is none."""


class Client(InProcessGatewayClient):
    async def run(self, *args: Any, **kwargs: Any) -> Any:
        try:
            return await super().run(*args, **kwargs)
        except CassetteMissing as exc:
            raise AnswerMissing(str(exc)) from exc


class FilePlayer:
    """The person: the questions of a batch are written down, the answers are read."""

    def __init__(self, work: Path, idea: Idea) -> None:
        self.work, self.idea = work, idea
        self.pending: list[str] = []

    async def answer(self, cards: list[Card]) -> list[BatchAnswerItem] | None:
        shown = [
            c.model_dump(
                mode="json",
                include={"id", "type", "question", "why_we_ask", "look_part", "examples"},
            )
            | {
                "options": [
                    o.model_dump(
                        mode="json",
                        include={
                            "id",
                            "label",
                            "description",
                            "group",
                            "decision",
                            "recommended",
                            "reason",
                        },
                    )
                    for o in c.options
                ]
            }
            for c in cards
        ]
        text = json.dumps(shown, ensure_ascii=False, indent=1)
        stem = f"user-{hashlib.sha256(text.encode()).hexdigest()[:16]}"
        path = self.work / "answers" / f"{stem}.json"
        if path.is_file():
            return ANSWERS.validate_json(path.read_text(encoding="utf-8-sig"))
        (self.work / "requests" / f"{stem}.md").write_text(
            f"<!-- you are the person who said: {self.idea.text}\nwrite answers/{stem}.json: a list of "
            '{"card_id", "action": "answer"|"skip"|"you_decide", "value", "custom_text", "strength"}; '
            "value: an option id, a list of ids for pick_many, for type features a map option id to "
            f'"first"|"later"|"no" -->\n\n{text}\n',
            encoding="utf-8",
        )
        self.pending.append(stem)
        return None


async def round_of(
    work: Path, idea: Idea, *, mock_calls: Collection[str] = (), player: Player | None = None
) -> tuple[Talk | None, dict[str, Any]]:
    os.environ["COMPASS_TALK"] = "package"
    from mde_compass.compose import build_service

    provider = FileProvider(work, mock_calls=mock_calls)
    clock = FakeClock(WHEN)
    gateway = Client(
        create_gateway(
            Settings(llm_mode="mock"),
            StaticRegistry([c.spec for c in all_specs()]),
            provider=cast(Any, provider),
            clock=clock,
            config=GatewayConfig(rpm={"fast": 60_000, "standard": 60_000, "deep": 60_000}),
        )
    )
    service = build_service(memory=True, gateway=gateway, clock=clock)
    person = player or FilePlayer(work, idea)
    talk: Talk | None = None
    try:
        talk = await play(service, idea, person)
    except AnswerMissing as exc:
        logging.getLogger(__name__).debug("stopped at a missing answer: %s", exc)
    waiting = sorted({str(p["stem"]) for p in provider.pending})
    waiting += getattr(person, "pending", [])
    done = talk is not None and talk.state == "APPROVED" and not waiting
    out = {
        "done": done,
        "answered": provider.answered,
        "mocked": provider.mocked,
        "pending": waiting,
    }
    if talk is not None and not provider.pending:
        out |= row(talk)
        save(talk, work / "out")
    return talk, out


def check_answers(work: Path) -> list[str]:
    """Answer files that are not JSON or do not fit the schema of their call."""
    models = {c.spec.id: c.spec.output_model for c in all_specs() if c.spec.output_model}
    problems: list[str] = []
    for path in sorted((work / "answers").glob("*.json")):
        text = path.read_text(encoding="utf-8-sig")
        try:
            if path.name.startswith("user-"):
                ANSWERS.validate_json(text)
            else:
                models[path.name.rsplit("-", 2)[0]].model_validate_json(text)
        except KeyError:
            problems.append(f"{path.name}: no such call")
        except ValidationError as exc:
            problems += [
                f"{path.name}: {'.'.join(map(str, e['loc']))}: {e['msg']}" for e in exc.errors()[:8]
            ]
    return problems


def call_names(text: str) -> tuple[list[str], list[str]]:
    """``(call ids, unknown names)`` of a list with commas; "plan_package" is as good as "cmp.plan_package"."""
    known = {c.spec.id for c in all_specs()}
    names = [n.strip() for n in text.split(",") if n.strip()]
    full = [n if n in known else f"cmp.{n}" for n in names]
    unknown = [n for n, f in zip(names, full, strict=True) if f not in known]
    return [f for f in full if f in known], unknown


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Compass with answers from files (no model, no cost)")
    ap.add_argument("--work", type=Path, required=True)
    ap.add_argument("--idea", choices=[i.id for i in IDEAS])
    ap.add_argument("--text", type=Path, help="a file with the person's first message")
    ap.add_argument(
        "--mock-calls",
        default="",
        help="calls answered by their mock, with commas (plan_package or cmp.plan_package)",
    )
    args = ap.parse_args(argv)
    if args.text:
        idea = Idea(args.work.name, "line", args.text.read_text(encoding="utf-8").strip())
    else:
        idea = next((i for i in IDEAS if i.id == args.idea), IDEAS[0])
    configure_logging("ERROR")
    mocks, unknown = call_names(args.mock_calls)
    problems = [f"--mock-calls: there is no call named {n!r}" for n in unknown]
    problems += check_answers(args.work)
    if problems:
        sys.stdout.write("\n".join(problems) + "\n")
        return 1
    _, out = asyncio.run(round_of(args.work, idea, mock_calls=mocks))
    sys.stdout.write(json.dumps(out, indent=1) + "\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
