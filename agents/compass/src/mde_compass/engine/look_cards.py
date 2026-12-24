"""The look batch (prompt 14, 3.3): style, colours, main screen and a liked app, as question cards, and what the answers
mean for the package. Signatures first; the bodies follow in the next commit."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Literal

from pydantic import JsonValue

from mde_compass.config import InterviewPolicy
from mde_compass.domain.cards import Card, CardOption, LookPartName
from mde_compass.domain.package import LookPart
from mde_compass.engine.look_wire import LookInput
from mde_compass.engine.ports import LookProposer, TurnContext


@dataclass
class LookBatch:
    cards: list[Card]
    shown: list[str]  # the palettes on screen, for InterviewBlock.look_shown
    used_fallback: bool


@dataclass(frozen=True)
class LookAnswer:
    """One answered card of the look batch. ``words`` are the WRD ids of what the person wrote."""

    card: Card
    value: JsonValue = None  # the option id
    custom_text: str | None = None
    strength: Literal["wish", "rule"] | None = None
    words: list[str] = field(default_factory=list)
    status: Literal["answered", "skipped", "you_decide"] = "answered"


def parts_needed(said_about_look: list[str]) -> list[LookPartName]:
    """The look questions still to ask: what the person already decided in their own words is dropped."""
    raise NotImplementedError


async def build_look_cards(
    proposer: LookProposer,
    ctx: TurnContext,
    request: LookInput,
    *,
    new_id: Callable[[], str],
    policy: InterviewPolicy,
) -> LookBatch:
    raise NotImplementedError


async def more_colours(
    proposer: LookProposer,
    ctx: TurnContext,
    request: LookInput,
    *,
    shown: list[str],
    new_id_prefix: str,
) -> list[CardOption]:
    """Four palettes unlike those already shown, as options of the colours card."""
    raise NotImplementedError


def read_look(answers: list[LookAnswer]) -> LookPart:
    raise NotImplementedError
