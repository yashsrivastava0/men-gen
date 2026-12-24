"""The question card (prompt 5.5). One shape for all eight card types; content is generated, the
shape and guardrails are fixed (validators live in ``mde_compass.engine``)."""

from __future__ import annotations

from typing import Literal

from pydantic import Field, JsonValue

from mde_compass.domain.common import Basis, Strict
from mde_compass.domain.package import Decision, Palette

CardType = Literal[
    "choose_one",
    "pick_many",
    "priority",
    "confirm",
    "look_signals",
    "quick_form",
    "upload_or_link",
    "open_prompt",
    "features",
]
# ``closing`` is the one reserved last question of an interview (ADR 0016); it is stored with mode ``replan``
QuestionOrigin = Literal["planner", "followup", "fallback", "frame", "closing", "features", "look"]
"""Where a question came from: the planner, a follow-up, a flagged fallback, or the legacy frame path.
``features`` is the feature card and ``look`` a question of the look batch, which does not count (D-282)."""
LookPartName = Literal["style", "colours", "main_screen", "liked_app"]
CARD_TYPES: tuple[str, ...] = (
    "choose_one",
    "pick_many",
    "priority",
    "confirm",
    "look_signals",
    "quick_form",
    "upload_or_link",
    "open_prompt",
    "features",
)


class LookDrawing(Strict):
    """How an option of the look batch is drawn: always the user's own main screen (``Card.sketch``), so a style, a
    palette and a layout can be compared. Unset fields mean "as it is so far"."""

    colours: Palette | None = None
    round: Literal[0, 1, 2] | None = None  # 0 square, 2 very round
    density: Literal["calm", "balanced", "full"] | None = None
    dark: bool | None = None
    layout: str = ""  # a key of catalog/look.yaml ("" = the layout of the sketch)


class ScreenSketch(Strict):
    """The user's own main screen in a few words, so the page can draw it: what it is called, what stands on it in the
    order of importance (invented but fitting content, in the user's language) and its main button."""

    title: str
    items: list[str] = Field(default_factory=list)
    details: list[str] = Field(default_factory=list)  # one short second line per item
    action: str = ""
    places: list[str] = Field(default_factory=list)  # the names in the bottom row
    layout: str = ""


class CardOption(Strict):
    id: str
    label: str
    basis: Basis = "suggestion"
    recommended: bool = False
    reason: str = ""
    sets: dict[str, JsonValue] = Field(default_factory=dict)
    ticked: bool = False  # pick_many: conservatively pre-ticked only when strongly typical
    description: str = ""  # planner questions: a short line under the label
    # the feature card: which group it stands in, what it is set to, and whether the user named it (D-282)
    group: str = ""
    decision: Decision | None = None
    from_user: bool = False
    look: LookDrawing | None = None  # the look batch: how this option is drawn


class CustomInput(Strict):
    enabled: bool = True
    placeholder: str = ""
    voice: bool = True


class YouDecide(Strict):
    enabled: bool = True
    assumes: str | None = None  # the option id that "You decide" takes


class SkipSpec(Strict):
    enabled: bool = True


class CardProgress(Strict):
    n: int = Field(ge=0)
    of_about: int = Field(ge=0)


class Card(Strict):
    id: str  # Q-###
    frame: str
    slots: list[str]
    type: CardType
    question: str
    why_we_ask: str = ""
    options: list[CardOption] = Field(default_factory=list)
    custom_input: CustomInput = Field(default_factory=CustomInput)
    you_decide: YouDecide = Field(default_factory=YouDecide)
    skip: SkipSpec = Field(default_factory=SkipSpec)
    progress: CardProgress | None = None
    language: str = "en"
    must_confirm: bool = False  # risky slots: "You decide" and Skip are refused
    fallback: bool = False  # the deterministic fallback card was used
    # --- planned questions (build prompt 02): all optional, so every older card still validates ---------
    batch_id: str | None = None
    group_id: str | None = None
    need_ids: list[str] = Field(
        default_factory=list
    )  # the needs it serves: a slot id or "domain:<topic>"
    intent: str = ""  # what we want to learn, in plain words
    unlocks: list[str] = Field(
        default_factory=list
    )  # downstream decisions it feeds (Research query, roles...)
    answer_spec: str = ""  # what a good answer contains
    followup_hint: str = ""  # what to ask if the answer is vague
    examples: list[str] = Field(default_factory=list)  # placeholder hints for text questions
    parent_card_id: str | None = None  # a follow-up points at the question it refines
    depth: int = Field(default=0, ge=0)  # follow-up depth (0 = a base question)
    origin: QuestionOrigin = "frame"
    priority: int = Field(
        default=3, ge=1, le=5
    )  # the planner's own rank, 1 (most important) to 5: batch truncation keeps the lowest numbers
    look_part: LookPartName | None = None  # a question of the look batch
    sketch: ScreenSketch | None = None  # the user's own main screen, on every drawn look card
    more: bool = False  # "show me others" is possible (colours)
    strength: Literal["wish", "rule"] | None = (
        None  # the look batch: how firm the person's answer is
    )
    rephrased: int = Field(default=0, ge=0)  # times it was rewritten after "I do not understand"

    def recommended_option(self) -> CardOption | None:
        for option in self.options:
            if option.recommended:
                return option
        return None
