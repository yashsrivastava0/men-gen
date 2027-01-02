"""Run a whole Compass talk, up to the complete package, with answers that come from files instead of a model.

Why: with no model credits an offline run writes thin text, because the mock handlers know nothing. Here the engine, its
prompts, its checks and its printer are the real ones; each model request is written to ``<work>/requests/<name>.md`` and
its answer is read from ``<work>/answers/<name>.json``. Somebody (a coding assistant's subagent, or a person) plays the
model and writes the answer files. The person of the talk is played by a script. No network, no key, no cost.

    uv run python -m evals.compass.stand_in talk  --work data/stand-in/a1 --script <talk.json>
    uv run python -m evals.compass.stand_in check --work data/stand-in/a1
    uv run python -m evals.compass.stand_in write --work data/stand-in/a1 --brief <brief.json>

``talk``  one round of the whole talk: it goes as far as the answers allow and lists the requests that wait for one. Write
          these answers, run it again, until the status is ``done``. The calls of one step wait together, so a round asks
          for everything that can be written side by side. A changed answer changes the requests that quote it: these are
          asked again under a new name, old answers stay and do no harm.
``check`` reads the answer files before a round is spent on them: is it JSON, does it fit the call.
``write`` only the package, from a Brief that already holds the decisions and the words (``out/brief.json`` of a round).

Answered by files: the planning and the review of the questions, the feature card, the look, and the six calls of the
package. Every other call answers with its mock handler. ``--calls all`` or ``--calls id,id`` changes that.

The script of the talk is one JSON file. Only ``messages`` is needed::

    {"language": "en",
     "messages": ["what the person writes first", "what they write next, before the first form"],
     "answers": [
       {"about": "how often", "say": "twice a week, more in summer"},
       {"about": "type:features", "first": ["part of a name"], "later": ["..."], "no": ["..."], "say": "and one more"},
       {"about": "look:colours", "pick": ["part of a label"]},
       {"about": "sign in", "do": "you_decide"}],
     "otherwise": "you_decide",
     "decide_rest_after": 3,
     "changes": [{"action": "set_feature", "target": "F03", "value": "later"}]}

``documents`` is a list of files the person uploads before the first message.

``about`` is searched (as a regular expression, upper and lower case the same) in the question, its intent and its needs, or
is ``type:<card type>`` or ``look:<look question>``. The first answer that fits is taken; the list ``questions`` of the
result shows every question and what was answered, so one sees which question the script did not expect. After
``decide_rest_after`` answers the person presses "Decide the rest for me" (0, or left out: never). ``changes`` are
touches on the approval page (``domain/events.PackageAction``), applied one after the other when the package is written.

When the status is ``done``, ``<work>/out`` holds ``package.md`` (to read), ``package.json``, ``brief.json``, ``view.json``
(the approval page) and ``result.json`` (questions, findings, notices, how many calls).

An output made this way is neither a mock run nor a live run. Label it STAND-IN: it shows what the engine asks for and hands
over, not how well the product's own models write.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import json
import re
import sys
from collections.abc import Awaitable, Callable, Collection, Sequence
from pathlib import Path
from typing import Any, Literal, cast

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from evals.spec.stand_in import FileProvider
from mde_compass.calls.registry import all_specs
from mde_compass.catalog import load_catalog
from mde_compass.compose import build_service
from mde_compass.config import PRODUCT_INTERVIEW_POLICY, CompassConfig
from mde_compass.domain.brief import Brief
from mde_compass.domain.cards import Card
from mde_compass.domain.events import BatchAnswer, BatchAnswerItem, PackageAction
from mde_compass.engine.package_base import WriteInput, base_package, write_input
from mde_compass.engine.package_change import plan_change
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_project import project
from mde_compass.engine.package_text_change import plan_text
from mde_compass.engine.package_words import Talk
from mde_compass.engine.package_write import WriteResult, write_package
from mde_compass.engine.patch import apply_ops
from mde_compass.engine.ports import TurnContext
from mde_compass.testing import Conversation
from mde_compass.views.package_doc import print_package
from mde_compass.views.package_view import approval_view
from mde_core.clock import FakeClock
from mde_core.errors import CassetteMissing
from mde_core.logging import configure_logging
from mde_core.settings import Settings
from mde_llm_gateway import GatewayConfig, InProcessGatewayClient, StaticRegistry, create_gateway
from mde_llm_gateway.providers.base import ProviderRequest, ProviderResponse

FROM_FILES = (
    "cmp.plan_questions",
    "cmp.audit_questions",
    "cmp.propose_features",
    "cmp.propose_look",
    "cmp.package_outline",
    "cmp.package_slice",
    "cmp.package_shared",
    "cmp.package_read",
    "cmp.package_repair",
    "cmp.package_change",
    "cmp.package_text",
)
READS_A_DOCUMENT = ("cmp.read_chunk", "cmp.merge_claims")
"""Added when the script brings a document: what the mock reads out of one is too poor to judge the questions by."""
ROUTES: tuple[str, ...] = ("fast", "standard", "deep")
QUIET_CHECKS, CHECK_S = (
    5,
    0.2,
)  # nothing new was asked for so long: everything that can be written is written
MAX_FORMS = 12


# ------------------------------------------------------------------------------------------------- the script
class ScriptAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")

    about: str
    say: str = ""
    pick: list[str] = Field(default_factory=list)
    first: list[str] = Field(default_factory=list)
    later: list[str] = Field(default_factory=list)
    no: list[str] = Field(default_factory=list)
    do: Literal["answer", "you_decide", "skip", "none"] = "answer"

    def fits(self, card: Card) -> bool:
        if self.about.startswith("type:"):
            return card.type == self.about[5:]
        if self.about.startswith("look:"):
            return card.look_question == self.about[5:]
        text = " ".join([card.question, card.intent, *card.need_ids])
        return re.search(self.about, text, re.IGNORECASE) is not None


class Script(BaseModel):
    model_config = ConfigDict(extra="forbid")

    language: str = "en"
    messages: list[str] = Field(min_length=1)
    documents: list[str] = Field(default_factory=list)  # paths, uploaded before the first message
    answers: list[ScriptAnswer] = Field(default_factory=list)
    otherwise: Literal["you_decide", "recommended", "skip"] = "you_decide"
    decide_rest_after: int = Field(
        default=0, ge=0
    )  # so many answers, then "Decide the rest for me"
    changes: list[dict[str, Any]] = Field(default_factory=list)


def _has(label: str, parts: Sequence[str]) -> bool:
    return any(p.casefold() in label.casefold() for p in parts)


def reply(script: Script, card: Card) -> BatchAnswerItem:
    """What the person of the script does with one question."""
    said = next((a for a in script.answers if a.fits(card)), None)
    if said is None:
        if script.otherwise != "recommended" or not card.options:
            action = "skip" if script.otherwise == "skip" else "you_decide"
            return BatchAnswerItem(card_id=card.id, action=action)
        said = ScriptAnswer(about="")
    if said.do != "answer":
        return BatchAnswerItem(card_id=card.id, action=said.do)
    if card.type == "features":
        choice = {o.id: o.choice or "no" for o in card.options}
        for name in ("first", "later", "no"):
            parts = getattr(said, name)
            choice.update({o.id: name for o in card.options if _has(o.label, parts)})
        return BatchAnswerItem(card_id=card.id, value=dict(choice), custom_text=said.say or None)
    picked = [o.id for o in card.options if _has(o.label, said.pick)]
    if not picked and not said.say:
        best = card.recommended_option()
        picked = [best.id] if best else [o.id for o in card.options[:1]]
    if not picked:
        return BatchAnswerItem(card_id=card.id, value=said.say)
    value: Any = picked if card.type == "pick_many" else picked[0]
    return BatchAnswerItem(card_id=card.id, value=value, custom_text=said.say or None)


# --------------------------------------------------------------------------------------- answers out of files
class WaitingProvider(FileProvider):
    """A missing answer does not fail the call: it waits, so nothing is built on a guess and the calls next to it still
    write their requests. The round ends when nothing new is asked for."""

    def __init__(self, work: Path, *, mock_calls: Collection[str] = ()) -> None:
        super().__init__(work, mock_calls=mock_calls)
        self.seen = 0

    async def complete(self, request: ProviderRequest) -> ProviderResponse:
        self.seen += 1
        try:
            return await super().complete(request)
        except CassetteMissing:
            await asyncio.Event().wait()
            raise


async def go[T](provider: WaitingProvider, work: Awaitable[T]) -> T | None:
    """Run until it is done (its result) or until every call that is left waits for an answer (None)."""
    task = asyncio.ensure_future(work)
    quiet, seen = 0, -1
    while not task.done():
        await asyncio.wait([task], timeout=CHECK_S)
        quiet = quiet + 1 if provider.pending and provider.seen == seen else 0
        seen = provider.seen
        if quiet >= QUIET_CHECKS and not task.done():
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task
            return None
    return task.result()


def service_of(work: Path, calls: Collection[str] = FROM_FILES) -> tuple[Any, WaitingProvider]:
    """The real service in one process, with the file provider behind the real gateway."""
    ids = {s.id for s in all_specs()}
    if unknown := set(calls) - ids:
        raise SystemExit(f"no call is named {', '.join(sorted(unknown))}")
    provider = WaitingProvider(work, mock_calls=ids - set(calls))
    settings = Settings(llm_mode="mock")
    clock = FakeClock()  # a request must read the same in every round
    gateway = InProcessGatewayClient(
        create_gateway(
            settings,
            StaticRegistry([s.spec for s in all_specs()]),
            provider=cast(Any, provider),
            clock=clock,
            config=GatewayConfig(
                rpm=dict.fromkeys(ROUTES, 60_000), concurrency=dict.fromkeys(ROUTES, 64)
            ),
        )
    )
    service = build_service(
        memory=True,
        settings=settings,
        clock=clock,
        gateway=gateway,
        compass_config=CompassConfig(interview=PRODUCT_INTERVIEW_POLICY),
    )
    return service, provider


# ------------------------------------------------------------------------------------------------- the talk
def _forms(conv: Conversation) -> list[dict[str, Any]]:
    return [e.payload for e in conv.events if e.type == "question_batch"]


async def _brief(conv: Conversation) -> Brief:
    raw = await conv.brief()
    return Brief.model_validate({k: v for k, v in raw.items() if not k.startswith("_")})


async def talk(
    service: Any,
    script: Script,
    asked: list[dict[str, Any]],
    result: dict[str, Any],
    conv: Conversation | None = None,
) -> tuple[Brief, Talk]:
    """The person writes, answers every form, and stops when no form is left."""
    conv = conv or await Conversation.start(service, locale=script.language)
    typed: list[tuple[str, str]] = []
    for name in script.documents:
        file = Path(name)
        res = await service.ingest_upload(
            conv.caller,
            conv.session_id,
            file.name,
            await asyncio.to_thread(file.read_bytes),
        )
        conv.events.extend(res.events)
    for text in script.messages:
        await conv.say(text)
        typed.append((f"evt_c{len(typed) + 1:04d}", text))
    done: set[str] = set()
    for _ in range(MAX_FORMS):
        forms = _forms(conv)
        if await conv.state() != "INTERVIEWING" or not forms or forms[-1]["batch_id"] in done:
            break
        form = forms[-1]
        done.add(form["batch_id"])
        cards = [Card.model_validate(c) for g in form["groups"] for c in g["cards"]]
        left = script.decide_rest_after - len(asked)
        enough = script.decide_rest_after > 0 and left <= len(cards)
        cards = cards[:left] if enough else cards
        answers = [reply(script, c) for c in cards]
        for card, item in zip(cards, answers, strict=True):
            asked.append({"question": card.question, **item.model_dump(exclude_defaults=True)})
        await conv.send(
            BatchAnswer(
                event_id=f"evt_form{len(done):02d}",
                batch_id=form["batch_id"],
                answers=answers,
                decide_rest=enough,
            )
        )
    async with service.store.begin(conv.caller.tenant_id) as uow:
        qa = await uow.qa.list(conv.session_id)
        log = await uow.call_log.list(conv.session_id, limit=500)
    result["fallbacks"] = [e.spec_id for e in log if e.outcome in ("fallback", "error")]
    return await _brief(conv), Talk(messages=typed, qa=qa, language=script.language)


async def _write(service: Any, brief: Brief, inp: WriteInput) -> tuple[Brief, WriteResult]:
    result = await write_package(inp, service.ports, _ctx(inp.package.language))
    return project(brief.model_copy(update={"package": result.package})), result


def _ctx(language: str) -> TurnContext:
    return TurnContext(session_id="ses_stand_in", tenant_id="ten_stand_in", language=language)


async def _change(service: Any, brief: Brief, raw: dict[str, Any], n: int) -> tuple[Brief, Any]:
    event = f"evt_change{n:02d}"
    ctx = _ctx(brief.package.language if brief.package else "en")
    if "say" in raw:  # typed freely on the page: {"say": "...", "about": "R04"}
        plan = await plan_text(
            brief, raw["say"], service.ports, ctx, turn_id=event, about=raw.get("about", "")
        )
    else:
        action = PackageAction.model_validate({"event_id": event, **raw})
        plan = await plan_change(brief, action, service.ports, ctx, turn_id=event)
    if plan.error or not plan.ops:
        told = {"error": plan.error, "reply": plan.reply, "notices": plan.notices}
        return brief, {"change": raw, **told}
    done = apply_ops(brief, plan.ops, load_catalog(), now=service.clock.now(), turn_id=event)
    if done.errors:
        return brief, {"change": raw, "error": "; ".join(done.errors)}
    return project(done.brief), {"change": raw, "reply": plan.reply, "notices": plan.notices}


def save(work: Path, brief: Brief, result: dict[str, Any]) -> None:
    out = work / "out"
    out.mkdir(parents=True, exist_ok=True)
    assert brief.package is not None
    (out / "package.md").write_text(print_package(brief.package), encoding="utf-8")
    for name, value in (
        ("package", brief.package.model_dump(mode="json")),
        ("brief", brief.model_dump(mode="json")),
        ("view", approval_view(brief).model_dump(mode="json")),
        ("result", result),
    ):
        text = json.dumps(value, ensure_ascii=False, indent=2)
        (out / f"{name}.json").write_text(text + "\n", encoding="utf-8")


async def _round(
    work: Path,
    calls: Collection[str],
    begin: Callable[[Any, dict[str, Any]], Awaitable[tuple[Brief, WriteInput]]],
    changes: Sequence[dict[str, Any]] = (),
) -> dict[str, Any]:
    service, provider = service_of(work, calls)
    result: dict[str, Any] = {"status": "waiting", "step": "talk"}

    async def everything() -> Brief:
        brief, inp = await begin(service, result)
        if brief.package is None or not brief.package.written:  # the service has not written it
            result["step"] = "package"
            brief, wrote = await _write(service, brief, inp)
            result["notes"] = wrote.notes
            result["fallbacks"] = [*result.get("fallbacks", []), *wrote.fallbacks]
        result["changes"] = []
        for n, raw in enumerate(changes, 1):
            result["step"] = f"change {n}"
            brief, told = await _change(service, brief, raw, n)
            result["changes"].append(told)
        return brief

    brief = await go(provider, everything())
    if brief is not None and brief.package is not None:
        pack = brief.package
        result.update(status="done", step="")
        result["screens"], result["features"] = len(pack.screens), len(pack.features)
        result["size"] = pack.size
        result["findings"] = [f.model_dump(mode="json") for f in run_checks(pack)]
        save(work, brief, result)
    pending = sorted({r["stem"]: r for r in provider.pending}.values(), key=lambda r: r["stem"])
    return {**result, "answered": provider.answered, "mocked": provider.mocked, "pending": pending}


async def run_talk(
    work: Path, script: Script, calls: Collection[str] = FROM_FILES
) -> dict[str, Any]:
    """One round of a whole talk. ``pending`` lists the requests that need an answer."""

    async def begin(service: Any, result: dict[str, Any]) -> tuple[Brief, WriteInput]:
        asked: list[dict[str, Any]] = []
        result["questions"] = asked
        brief, spoken = await talk(service, script, asked, result)
        return brief, write_input(brief, spoken)

    if script.documents and calls == FROM_FILES:
        calls = (*FROM_FILES, *READS_A_DOCUMENT)
    return await _round(work, calls, begin, script.changes)


async def run_write(
    work: Path, brief: Brief, calls: Collection[str] = FROM_FILES
) -> dict[str, Any]:
    """One round of the writing alone. ``brief.package`` holds the decisions and the words; it is written again."""
    pack = brief.package
    if pack is None:
        raise SystemExit("this Brief holds no package: nothing is decided yet")
    base = base_package(brief, pack.words, language=pack.language)
    fresh = brief.model_copy(update={"package": base})

    async def begin(service: Any, result: dict[str, Any]) -> tuple[Brief, WriteInput]:
        return fresh, WriteInput(package=base, before=pack if pack.written else None)

    return await _round(work, calls, begin)


# ------------------------------------------------------------------------------------------------ the answers
def check_answers(work: Path) -> list[str]:
    """What is wrong with the answer files: not JSON, not the call's schema, or no call of that name."""
    models: dict[str, Any] = {s.id: s.spec.output_model for s in all_specs()}
    problems: list[str] = []
    for path in sorted((work / "answers").glob("*.json")):
        model = models.get(path.name.rsplit("-", 2)[0])
        if model is None:
            problems.append(f"{path.name}: no call is named like this")
            continue
        try:
            model.model_validate_json(path.read_text(encoding="utf-8-sig"))
        except ValidationError as exc:
            for e in exc.errors()[:6]:
                problems.append(f"{path.name}: {'.'.join(map(str, e['loc']))}: {e['msg']}")
    return problems


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Compass with answers from files (no model, no cost)")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name, about in (
        ("talk", "one round of a whole talk"),
        ("write", "one round of the package alone"),
        ("check", "read the answer files before a round"),
    ):
        p = sub.add_parser(name, help=about)
        p.add_argument("--work", type=Path, required=True)
        if name == "check":
            continue
        p.add_argument("--calls", default="", help="call ids answered by files, or 'all'")
        if name == "talk":
            p.add_argument("--script", type=Path, required=True)
        else:
            p.add_argument("--brief", type=Path, required=True)
    args = ap.parse_args(argv)
    configure_logging("ERROR", stream=sys.stderr)  # stdout is the result alone
    if args.cmd == "check":
        problems = check_answers(args.work)
        sys.stdout.write("\n".join(problems or ["all answers fit their calls"]) + "\n")
        return 1 if problems else 0
    calls: Collection[str] = FROM_FILES
    if args.calls:
        named = [c.strip() for c in args.calls.split(",") if c.strip()]
        calls = [s.id for s in all_specs()] if named == ["all"] else named
    if args.cmd == "talk":
        script = Script.model_validate_json(args.script.read_text(encoding="utf-8-sig"))
        result = asyncio.run(run_talk(args.work, script, calls))
    else:
        brief = Brief.model_validate_json(args.brief.read_text(encoding="utf-8-sig"))
        result = asyncio.run(run_write(args.work, brief, calls))
    sys.stdout.write(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    return 0


__all__ = [
    "FROM_FILES",
    "Script",
    "check_answers",
    "run_talk",
    "run_write",
    "save",
    "service_of",
    "talk",
]


if __name__ == "__main__":
    sys.exit(main())
