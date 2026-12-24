"""Plays one whole talk against the real Compass service, from the first line to the approved package.

    uv run python -m evals.compass.play --idea tools            # mock: no model, no key, no cost
    uv run python -m evals.compass.play --all                   # the ten ideas, one table
    LLM_MODE=live uv run python -m evals.compass.play --idea tools --out data/live/tools   # costs money

The person who answers is a ``Player``. The default one behaves like somebody in a hurry: takes the preselected features,
the recommended answer (else the first), the first look, and writes nothing. ``evals/compass/stand_in`` has one whose
answers come from files.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import tempfile
from collections.abc import Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol

from evals.compass.ideas import IDEAS, Idea
from mde_compass.domain.cards import Card
from mde_compass.domain.events import BatchAnswer, BatchAnswerItem
from mde_compass.engine.question_package import is_plain
from mde_compass.testing import Conversation

MAX_BATCHES = 12


class Player(Protocol):
    async def answer(self, cards: list[Card]) -> list[BatchAnswerItem] | None:
        """The answers to one batch; None = no answer yet (a stand-in talk stops here)."""
        ...


class QuickPlayer:
    """Takes what is offered."""

    async def answer(self, cards: list[Card]) -> list[BatchAnswerItem] | None:
        return [self.one(card) for card in cards]

    def one(self, card: Card) -> BatchAnswerItem:
        if card.type == "features":
            value: Any = {o.id: o.decision or "first" for o in card.options}
            return BatchAnswerItem(card_id=card.id, value=value)
        picked = card.recommended_option() or (card.options[0] if card.options else None)
        if picked is None:
            return BatchAnswerItem(card_id=card.id, action="you_decide")
        if card.type == "pick_many":
            many: Any = [o.id for o in card.options if o.ticked] or [picked.id]
            return BatchAnswerItem(card_id=card.id, value=many)
        return BatchAnswerItem(card_id=card.id, value=picked.id)


@dataclass
class Talk:
    """What happened in one talk."""

    idea: Idea
    batches: list[list[Card]] = field(default_factory=list)
    answers: list[list[BatchAnswerItem]] = field(default_factory=list)
    state: str = ""
    session_id: str = ""
    export: dict[str, Any] = field(default_factory=dict)
    page: dict[str, Any] | None = None
    document: str = ""
    said: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    fallbacks: list[str] = field(default_factory=list)

    @property
    def counted(self) -> list[Card]:
        return [c for batch in self.batches for c in batch if c.origin != "look"]

    @property
    def look(self) -> list[Card]:
        return [c for batch in self.batches for c in batch if c.origin == "look"]

    @property
    def package(self) -> dict[str, Any] | None:
        return (self.export.get("brief") or {}).get("package")


def cards_of(payload: dict[str, Any]) -> list[Card]:
    return [Card.model_validate(c) for g in payload["groups"] for c in g["cards"]]


async def play(
    service: Any, idea: Idea, player: Player | None = None, *, approve: bool = True
) -> Talk:
    """One talk. It stops at the review of the package, or when the player has no answer."""
    player = player or QuickPlayer()
    talk = Talk(idea)
    conv = await Conversation.start(service, user=f"eval-{idea.id}")
    talk.session_id = conv.session_id
    await conv.say(idea.text)
    done: set[str] = set()
    while len(talk.batches) < MAX_BATCHES and await conv.state() not in (
        "BRIEF_REVIEW",
        "APPROVED",
    ):
        batch = next((e.payload for e in reversed(conv.events) if e.type == "question_batch"), None)
        batch_id = str(batch["batch_id"]) if batch else ""
        if batch is None or batch_id in done:
            break
        cards = cards_of(batch)
        answers = await player.answer(cards)
        talk.batches.append(cards)
        if answers is None:
            break
        done.add(batch_id)
        talk.answers.append(answers)
        await conv.send(
            BatchAnswer(
                event_id=f"evt_b{len(talk.batches):03d}",
                batch_id=batch_id,
                answers=answers,
            )
        )
    talk.state = await conv.state()
    talk.said = conv.texts()
    talk.errors = [str(e.payload) for e in conv.events if e.type == "error"]
    if talk.state == "BRIEF_REVIEW":
        talk.page = await service.package_page(conv.caller, conv.session_id)
        if approve:
            await conv.approve()
            talk.state = await conv.state()
        talk.document = (await service.package_document(conv.caller, conv.session_id))["markdown"]
    talk.export = await service.export_full(conv.caller, conv.session_id)
    calls = await service.calls(conv.caller, conv.session_id, limit=200)
    talk.fallbacks = [str(c["spec_id"]) for c in calls if c.get("outcome") == "fallback"]
    return talk


def is_stock(card: Card) -> bool:
    """A plain question of the checklist, shown because the model had none that was good enough."""
    return card.fallback or is_plain(card.question)


def row(talk: Talk) -> dict[str, Any]:
    package = talk.package or {}
    size = package.get("size") or {}
    return {
        "idea": talk.idea.id,
        "kind": talk.idea.kind,
        "batches": [len(b) for b in talk.batches],
        "questions": len(talk.counted),
        "allowed": talk.idea.most,
        "stock": sum(is_stock(c) for c in talk.counted),
        "look": len(talk.look),
        "state": talk.state,
        "features": len(package.get("features") or []),
        "screens": len(package.get("screens") or []),
        "size": size.get("band", ""),
        "characters": len(talk.document),  # the example with 28 screens has about 47,000
        "findings": len(package.get("findings") or []),
        "please_check": len((talk.page or {}).get("please_check") or []),
        "fallbacks": len(talk.fallbacks),
        "errors": len(talk.errors),
    }


def save(talk: Talk, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    files: dict[str, str] = {
        "export.json": json.dumps(talk.export, ensure_ascii=False, indent=1),
        "package.md": talk.document,
        "page.json": json.dumps(talk.page, ensure_ascii=False, indent=1),
        "talk.md": transcript(talk),
    }
    for name, text in files.items():
        (out / name).write_text(text + "\n", encoding="utf-8")


def transcript(talk: Talk) -> str:
    lines = [f"# {talk.idea.id}", "", f"> {talk.idea.text}", ""]
    for i, cards in enumerate(talk.batches):
        given = {a.card_id: a for a in (talk.answers[i] if i < len(talk.answers) else [])}
        lines += [f"## Batch {i + 1}", ""]
        for card in cards:
            lines += [f"**{card.question}**  ", f"_{card.why_we_ask}_", ""]
            for o in card.options:
                mark = " (we suggest this" + (f": {o.reason}" if o.reason else "") + ")"
                state = f" [{o.group}: {o.decision}]" if o.decision else ""
                lines.append(f"- {o.label}{state}{mark if o.recommended else ''}")
            a = given.get(card.id)
            if a is not None:
                labels = {o.id: o.label for o in card.options}
                value = (
                    labels.get(a.value, a.value) if isinstance(a.value, str) else (a.value or "")
                )
                if card.type == "features" and isinstance(a.value, dict):
                    value = "; ".join(f"{labels.get(k, k)}: {v}" for k, v in a.value.items())
                how = "" if a.action == "answer" else f" ({a.action})"
                said = " / ".join(str(x) for x in (value, a.custom_text) if x)
                lines += ["", f"Answer{how}: {said}".rstrip()]
            lines.append("")
    return "\n".join(lines)


async def run(ideas: Sequence[Idea], out: Path | None) -> list[Talk]:
    os.environ.setdefault("COMPASS_TALK", "package")
    from mde_compass.compose import build_service

    talks = []
    for idea in ideas:
        service = build_service(memory=True)
        talk = await play(service, idea)
        if out is not None:
            save(talk, out / idea.id if len(ideas) > 1 else out)
        talks.append(talk)
    return talks


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Play whole Compass talks")
    ap.add_argument("--idea", choices=[i.id for i in IDEAS])
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--out", type=Path)
    args = ap.parse_args(argv)
    if not args.all and not args.idea:
        ap.error("--idea or --all")
    ideas = IDEAS if args.all else tuple(i for i in IDEAS if i.id == args.idea)
    out = args.out or Path(tempfile.mkdtemp(prefix="compass-talks-"))
    talks = asyncio.run(run(ideas, out))
    for talk in talks:
        sys.stdout.write(json.dumps(row(talk)) + "\n")
    sys.stdout.write(f"written to {out}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
