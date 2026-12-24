"""The look batch (prompt 14, 3.3): style, colours, main screen and a liked app as question cards, and what the answers
mean for the package.

The model proposes the choices for this app; code decides what is shown: only readable palettes, very different from each
other and from those already shown, four styles, two or three ways to build the main screen, all drawn on the person's own
main screen. Whatever the model leaves out is filled from ``catalog/look.yaml``. The person decides: a part they already
answered is not asked, their words are kept verbatim, and a choice is a wish unless they say it has to be."""

from __future__ import annotations

import colorsys
import re
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, field
from typing import Literal

from pydantic import JsonValue

from mde_compass.calls.propose_look.fallback import (
    floor_main_screens,
    floor_sketch,
    floor_styles,
    palette_row,
    rotated_palettes,
)
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.look import PARTS, look_data
from mde_compass.config import InterviewPolicy
from mde_compass.domain.cards import (
    Card,
    CardOption,
    CustomInput,
    LookDrawing,
    LookPartName,
    ScreenSketch,
    YouDecide,
)
from mde_compass.domain.package import LookPart, LookPick, Palette
from mde_compass.engine import look_colours as colours
from mde_compass.engine.look_wire import LookInput, LookOutput, PaletteRow, StyleRow
from mde_compass.engine.look_words import SaidColours, find_colours, round_said
from mde_compass.engine.ports import LookProposer, TurnContext

FRAME = "brand_and_tone"
_HEX_IN_TEXT = re.compile(r"\s*\(?#[0-9A-Fa-f]{3,8}\)?")
_CLAUSES = re.compile(r"[.;,!।\n]+|\bbut\b|\bलेकिन\b", re.IGNORECASE)


@dataclass
class LookBatch:
    cards: list[Card]
    shown: list[str]  # the palettes on screen, for InterviewBlock.look_shown
    used_fallback: bool
    palette: Palette | None = None  # round the colours said before the batch; the drawings use it


@dataclass(frozen=True)
class LookAnswer:
    """One answered card of the look batch. ``words`` are the WRD ids of what the person wrote."""

    card: Card
    value: JsonValue = None  # the option id
    custom_text: str | None = None
    strength: Literal["wish", "rule"] | None = None
    words: list[str] = field(default_factory=list)
    status: Literal["answered", "skipped", "you_decide"] = "answered"


# --- what the person already said --------------------------------------------------------------------------------


def _parts_in(sentence: str) -> set[LookPartName]:
    data = look_data()
    found: set[LookPartName] = set()
    # a question mark belongs to the clause it ends, so clauses are cut without it
    for clause in _CLAUSES.split(sentence):
        if not clause.strip() or any(p.search(clause) for p in data.answer_unless):
            continue
        found |= {
            part
            for part, patterns in data.answered.items()
            if any(p.search(clause) for p in patterns)
        }
    return found


def parts_needed(said_about_look: list[str]) -> list[LookPartName]:
    """The look questions still to ask: what the person already decided in their own words is dropped. Conservative:
    a doubt, a "no ... yet" or a question decides nothing."""
    answered: set[LookPartName] = set()
    for sentence in said_about_look:
        answered |= _parts_in(sentence)
    return [part for part in PARTS if part not in answered]


def is_rule(text: str) -> bool:
    """ "It must be our green" is a rule; "it need not be green" is not."""
    data = look_data()
    return any(
        any(p.search(c) for p in data.rule_words) and not any(p.search(c) for p in data.rule_unless)
        for c in _CLAUSES.split(text)
    )


# --- what is offered ---------------------------------------------------------------------------------------------


def _clean(text: str, limit: int) -> str:
    return " ".join(_HEX_IN_TEXT.sub("", text).split())[:limit].strip()


def palette_key(palette: Palette) -> str:
    """How a palette on screen is remembered: its name and the three colours the difference is measured on."""
    return f"{palette.name} ({palette.main}, {palette.ground}, {palette.second})"


def shown_keys(options: Iterable[CardOption]) -> list[str]:
    return [palette_key(o.look.colours) for o in options if o.look and o.look.colours]


def _seen(shown: Sequence[str]) -> list[tuple[str, str]]:
    """``(main, ground)`` of every remembered palette."""
    out: list[tuple[str, str]] = []
    for entry in shown:
        found = re.findall(r"#[0-9A-Fa-f]{6}", entry)
        if len(found) >= 2:
            out.append((found[0], found[1]))
    return out


def _variants(idea: str, language: str) -> Iterable[PaletteRow]:
    """The floor palettes, then the same ones with other hues: there is always another set to show."""
    floor = [palette_row(p, language) for p in rotated_palettes(idea)]
    yield from floor
    for turn in range(1, 12):
        for row in floor:
            roles = {
                r: _turn(getattr(row, r), turn / 12) for r in ("main", "second", "ground", "card")
            }
            yield row.model_copy(
                update={**roles, "name": f"{row.name} {turn + 1}", "recommended": False}
            )


def _turn(colour: str, by: float) -> str:
    r, g, b = (int(colour[i : i + 2], 16) / 255 for i in (1, 3, 5))
    h, light, s = colorsys.rgb_to_hls(r, g, b)
    rgb = colorsys.hls_to_rgb((h + by) % 1.0, light, s)
    return "#" + "".join(f"{round(v * 255):02X}" for v in rgb)


def choose_palettes(
    rows: Sequence[PaletteRow], *, count: int, shown: Sequence[str], idea: str, language: str
) -> list[tuple[Palette, str, bool]]:
    """``(palette, sentence, recommended)``: the model's readable and very different ones first, filled up from the
    floor. When little room is left, "very different" is asked less strictly rather than showing fewer."""
    seen = _seen(shown)
    old_names = {entry.rsplit(" (", 1)[0].casefold() for entry in shown}
    chosen: list[tuple[Palette, str, bool]] = []

    def take(row: PaletteRow, relax: float) -> None:
        name = _clean(row.name, 40)
        if not name or len(chosen) >= count:
            return
        if name.casefold() in old_names | {p.name.casefold() for p, _, _ in chosen}:
            return
        palette = colours.palette_from(name, row.model_dump())
        if palette is None:
            return
        others = [*seen, *((p.main, p.ground) for p, _, _ in chosen)]
        if all(
            colours.very_different(palette.main, palette.ground, m, g, relax=relax)
            for m, g in others
        ):
            chosen.append((palette, _clean(row.sentence, 120), row.recommended))

    for relax in (1.0, 0.7, 0.45, 0.25, 0.0):
        for row in rows:
            take(row, relax)
        if len(chosen) < count:
            for row in _variants(idea, language):
                take(row, relax)
                if len(chosen) >= count:
                    break
        if len(chosen) >= count:
            break
    return chosen


def _recommended(flags: Sequence[bool]) -> int:
    return next((i for i, flag in enumerate(flags) if flag), 0)


def _option(
    option_id: str,
    label: str,
    sentence: str,
    recommended: bool,
    drawing: LookDrawing,
    why: str,
    lang: str,
) -> CardOption:
    reason = ""
    if recommended:
        reason = _clean(why, 160) or load_catalog().t("look.reason.recommended", lang)
    return CardOption(
        id=option_id,
        label=label,
        description=sentence,
        recommended=recommended,
        reason=reason,
        look=drawing,
    )


def _style_options(rows: Sequence[StyleRow], count: int, lang: str) -> list[CardOption]:
    chosen: list[StyleRow] = []
    names: set[str] = set()
    drawn: set[tuple[int, str, bool]] = set()
    for row in [*rows, *floor_styles(lang)]:
        name = _clean(row.name, 40)
        shape = (row.round, row.density, row.dark)
        # two options that are drawn the same are no choice
        if not name or name.casefold() in names or shape in drawn or len(chosen) >= count:
            continue
        names.add(name.casefold())
        drawn.add(shape)
        chosen.append(row.model_copy(update={"name": name}))
    best = _recommended([r.recommended for r in chosen])
    return [
        _option(
            f"st{i + 1}",
            row.name,
            _clean(row.sentence, 120),
            i == best,
            LookDrawing(round=row.round, density=row.density, dark=row.dark),
            row.why_it_fits,
            lang,
        )
        for i, row in enumerate(chosen)
    ]


def _colour_options(
    picked: Sequence[tuple[Palette, str, bool]], prefix: str, lang: str
) -> list[CardOption]:
    best = _recommended([flag for _, _, flag in picked])
    return [
        _option(
            f"{prefix}{i + 1}",
            palette.name,
            sentence,
            i == best,
            LookDrawing(colours=palette, dark=colours.luminance(palette.ground) < 0.18),
            "",
            lang,
        )
        for i, (palette, sentence, _) in enumerate(picked)
    ]


def _main_options(out: LookOutput, lang: str) -> list[CardOption]:
    keys = set(look_data().layout_keys)
    chosen: list[tuple[str, str, str, bool]] = []  # layout, name, sentence, recommended
    floor = floor_main_screens(lang)
    for row, fill in [*((r, False) for r in out.main_screens), *((r, True) for r in floor)]:
        name = _clean(row.name, 40)
        if fill and len(chosen) >= 2:
            break
        if row.layout not in keys or not name or len(chosen) >= 3:
            continue
        if row.layout in {c[0] for c in chosen} or name.casefold() in {
            c[1].casefold() for c in chosen
        }:
            continue
        chosen.append((row.layout, name, _clean(row.sentence, 120), row.recommended and not fill))
    best = _recommended([c[3] for c in chosen])
    return [
        _option(f"ms{i + 1}", name, sentence, i == best, LookDrawing(layout=layout), "", lang)
        for i, (layout, name, sentence, _) in enumerate(chosen)
    ]


def _floor_rows(idea: str, language: str) -> list[PaletteRow]:
    return [palette_row(p, language) for p in rotated_palettes(idea)]


def _their_colours(
    request: LookInput, rows: Sequence[PaletteRow]
) -> tuple[SaidColours, Palette | None]:
    """The palette round colours decided before the batch, or nothing when colours are still open or not named."""
    if "colours" in parts_needed(request.said_about_look):
        return SaidColours(), None
    said = find_colours(request.said_about_look)
    if not said.named:
        return said, None
    name = load_catalog().t("look.palette.yours", request.language)
    floor = _floor_rows(request.project_card, request.language)
    return said, round_said(said, [*rows, *floor], name=name)


def _drawn_in(
    options: list[CardOption], said: SaidColours, palette: Palette, request: LookInput
) -> list[CardOption]:
    """Every drawing in the person's colours; a dark style gets them on a dark ground unless they named the ground."""
    floor = _floor_rows(request.project_card, request.language)
    out: list[CardOption] = []
    for option in options:
        drawing = option.look or LookDrawing()
        mine = palette
        if drawing.dark is not None and drawing.dark != (colours.luminance(mine.ground) < 0.18):
            mine = round_said(said, floor, name=palette.name, dark=drawing.dark) or palette
        out.append(option.model_copy(update={"look": drawing.model_copy(update={"colours": mine})}))
    return out


def _sketch(out: LookOutput, request: LookInput, layout: str) -> ScreenSketch:
    floor = floor_sketch(request)
    got = out.sketch
    items = [_clean(x, 60) for x in got.items]
    pairs = [(x, got.details[i] if i < len(got.details) else "") for i, x in enumerate(items) if x]
    if len(pairs) < 2:
        pairs = [(x, "") for x in floor.items]
    pairs = pairs[:4]
    places = [p for p in (_clean(x, 20) for x in got.places) if p][:5]
    return ScreenSketch(
        title=_clean(got.title, 40) or floor.title,
        items=[item for item, _ in pairs],
        details=[_clean(detail, 80) for _, detail in pairs],
        action=_clean(got.action, 24) or floor.action,
        places=places if len(places) >= 2 else floor.places,
        layout=layout,
    )


def _prepared(request: LookInput, parts: list[LookPartName], count: int) -> LookInput:
    return request.model_copy(
        update={"parts": parts, "layouts": look_data().layout_lines(), "options": count}
    )


async def build_look_cards(
    proposer: LookProposer,
    ctx: TurnContext,
    request: LookInput,
    *,
    new_id: Callable[[], str],
    policy: InterviewPolicy,
) -> LookBatch:
    """The batch: one card per part still needed (``request.parts``, or what ``parts_needed`` leaves), in the order
    style, colours, main screen, liked app. Nothing needed means no call and no card."""
    wanted = request.parts or parts_needed(request.said_about_look)
    still = parts_needed(request.said_about_look)
    parts: list[LookPartName] = [p for p in PARTS if p in wanted and p in still]
    parts = parts[: policy.look_questions[1]]
    if not parts:
        return LookBatch(cards=[], shown=[], used_fallback=False)
    asked = _prepared(request, parts, policy.look_options)
    result = await proposer.propose(ctx, asked)
    out, lang, t = result.output, request.language, load_catalog().t

    mains = _main_options(out, lang)
    base_layout = next((o.look.layout for o in mains if o.recommended and o.look), "")
    sketch = _sketch(out, asked, base_layout)
    picked: list[tuple[Palette, str, bool]] = []
    if "colours" in parts:
        picked = choose_palettes(
            out.palettes,
            count=policy.look_options,
            shown=request.avoid,
            idea=request.project_card,
            language=lang,
        )
    options: dict[LookPartName, list[CardOption]] = {
        "style": _style_options(out.styles, policy.look_options, lang) if "style" in parts else [],
        "colours": _colour_options(picked, "pa", lang),
        "main_screen": mains if "main_screen" in parts else [],
        "liked_app": [],
    }
    said, theirs = _their_colours(request, out.palettes)
    if theirs is not None:
        for drawn in ("style", "main_screen"):
            options[drawn] = _drawn_in(options[drawn], said, theirs, request)
    texts = {q.part: (_clean(q.question, 200), _clean(q.why, 160)) for q in out.questions}
    cards: list[Card] = []
    for part in parts:
        question, why = texts.get(part, ("", ""))
        mine = options[part]
        best = next((o.id for o in mine if o.recommended), None)
        cards.append(
            Card(
                id=new_id(),
                frame=FRAME,
                slots=[],
                need_ids=[f"look.{part}"],
                type="choose_one" if mine else "open_prompt",
                question=question or t(f"look.q.{part}", lang),
                why_we_ask=why or t(f"look.why.{part}", lang),
                options=mine,
                custom_input=CustomInput(placeholder=t(f"look.words.{part}", lang)),
                you_decide=YouDecide(assumes=best),
                language=lang,
                origin="look",
                look_part=part,
                sketch=sketch if mine else None,
                more=part == "colours",
            )
        )
    return LookBatch(
        cards=cards,
        shown=shown_keys(options["colours"]),
        used_fallback=result.used_fallback,
        palette=theirs,
    )


async def more_colours(
    proposer: LookProposer,
    ctx: TurnContext,
    request: LookInput,
    *,
    shown: list[str],
    new_id_prefix: str,
) -> list[CardOption]:
    """Four palettes unlike those already shown, as options of the colours card (option ids ``<prefix>_1`` ...). The
    caller replaces the card's options and adds ``shown_keys(options)`` to ``InterviewBlock.look_shown``."""
    count = request.options or 4
    asked = _prepared(request, ["colours"], count).model_copy(update={"avoid": list(shown)})
    result = await proposer.propose(ctx, asked)
    picked = choose_palettes(
        result.output.palettes,
        count=count,
        shown=shown,
        idea=request.project_card,
        language=request.language,
    )
    return _colour_options(picked, f"{new_id_prefix}_", request.language)


async def palette_for_words(
    proposer: LookProposer, ctx: TurnContext, request: LookInput, *, words: list[str]
) -> Palette | None:
    """One checked palette when the colours were decided in words: round exactly the colours named (a hex value stays as
    ``main``), the rest from the model or the floor. When nothing can be read from the words, the model's answer to them,
    else a quiet floor palette without the refused colours. None only for no words at all."""
    words = [w for w in words if w.strip()]
    if not words:
        return None
    said_all = list(dict.fromkeys([*words, *request.said_about_look]))
    asked = _prepared(request, ["colours"], request.options or 4).model_copy(
        update={"said_about_look": said_all}
    )
    result = await proposer.propose(ctx, asked)
    # their own colour words first: they decide which colour is the main one
    said = find_colours(words)
    if not said.named:
        said = find_colours(said_all)
    t, lang = load_catalog().t, request.language
    rows = [] if result.used_fallback else list(result.output.palettes)
    floor = _floor_rows(request.project_card, lang)
    if said.named:
        return round_said(said, [*rows, *floor], name=t("look.palette.yours", lang))
    quiet = t("look.palette.paper.name", lang)
    floor.sort(key=lambda r: r.name != quiet)
    for row in [*sorted(rows, key=lambda r: not r.recommended), *floor]:
        palette = colours.palette_from(_clean(row.name, 40) or quiet, row.model_dump())
        if palette is not None and not any(
            colours.distance(c, r) < 30
            for c in (palette.main, palette.second)
            for r in said.refused
        ):
            return palette
    return None


def needs_palette(look: LookPart) -> bool:
    """The colours were decided in words and no palette stands for them yet: call ``palette_for_words``."""
    return look.colours.mark == "said" and bool(look.colours.name) and look.palette is None


def with_palette(look: LookPart, palette: Palette, language: str = "en") -> LookPart:
    """The palette built round their words. The choice stays theirs ("said", rule or wish); what we added is named a
    guess in its reason, and the whole palette is when their words name no colour we can read ("like our van")."""
    out = look.model_copy(deep=True)
    out.palette = palette
    out.dark = colours.luminance(palette.ground) < 0.18
    key = "round_words" if find_colours([look.colours.name]).named else "all_guess"
    out.colours.reason = load_catalog().t(f"look.reason.{key}", language)
    return out


# --- what the answers mean ---------------------------------------------------------------------------------------


def _strength(said: Literal["wish", "rule"] | None, text: str) -> Literal["wish", "rule"]:
    return "rule" if said == "rule" or is_rule(text) else "wish"


def _chosen(answer: LookAnswer) -> CardOption | None:
    value = answer.value[0] if isinstance(answer.value, list) and answer.value else answer.value
    options = answer.card.options
    found = next((o for o in options if o.id == value), None)
    if found is None and answer.status == "you_decide":
        found = answer.card.recommended_option()
    return found


def _pick(answer: LookAnswer, option: CardOption | None) -> LookPick:
    text = (answer.custom_text or "").strip()
    offered = [o.label for o in answer.card.options]
    t, lang = load_catalog().t, answer.card.language
    skipped, left = t("look.reason.skipped", lang), t("look.reason.left_to_us", lang)
    if answer.status == "skipped" and not text and option is None:
        return LookPick(mark="open", reason=skipped, not_chosen=offered)
    if answer.status == "you_decide" and not text:
        if option is None:
            return LookPick(mark="open", reason=left)
        return LookPick(
            mark="guess",
            reason=left,
            name=option.label,
            description=option.description,
            not_chosen=[x for x in offered if x != option.label],
        )
    if option is None and not text:
        return LookPick(mark="open", reason=skipped, not_chosen=offered)
    # the person's own words are kept as written: beside the tapped option, or as the choice itself
    return LookPick(
        mark="said",
        words=list(answer.words),
        name=option.label if option else text,
        description=(text or option.description) if option else "",
        strength=_strength(answer.strength, text),
        not_chosen=[o.label for o in answer.card.options if option is None or o.id != option.id],
    )


def _their_words_win(part: LookPart, answer: LookAnswer, tapped: Palette | None) -> None:
    """A tapped palette plus their own colour ("but our #12355B"): their colour is the main one."""
    said = find_colours([answer.custom_text or ""])
    if tapped is None or said.main is None or colours.distance(said.main, tapped.main) < 1:
        return
    built = round_said(said, [PaletteRow.model_validate(tapped.model_dump())], name=tapped.name)
    if built is not None:
        part.palette = built
        part.colours.reason = load_catalog().t("look.reason.round_words", answer.card.language)


def read_look(answers: list[LookAnswer]) -> LookPart:
    """Part 11 of the package from the answered look cards."""
    part = LookPart()
    for answer in answers:
        name = answer.card.look_part
        if name is None:
            continue
        option = _chosen(answer)
        pick = _pick(answer, option)
        setattr(part, name, pick)
        drawing = option.look if option else None
        if drawing is None:
            continue
        if name != "colours" and part.palette is None:
            part.palette = drawing.colours  # drawn in the colours they had said
        if name == "style":
            part.round = part.round if drawing.round is None else drawing.round
            part.density = drawing.density or part.density
            part.dark = part.dark if drawing.dark is None else drawing.dark
        elif name == "colours":
            part.palette = drawing.colours
            _their_words_win(part, answer, drawing.colours)
        elif name == "main_screen":
            part.layout = drawing.layout
    if part.palette is not None and part.colours.mark != "open":
        part.dark = colours.luminance(part.palette.ground) < 0.18
    return part


def read_said(said: list[tuple[str, str]], look: LookPart, *, language: str = "en") -> LookPart:
    """The parts that were not asked because the person had already decided them: ``said`` is ``(WRD id, sentence)``.
    A choice made on a card stays; the sentence is kept verbatim."""
    out = look.model_copy(deep=True)
    for word_id, sentence in said:
        for name in _parts_in(sentence):
            current: LookPick = getattr(out, name)
            if current.name:
                continue
            setattr(
                out,
                name,
                LookPick(
                    mark="said", words=[word_id], name=sentence, strength=_strength(None, sentence)
                ),
            )
            if name == "colours" and out.palette is not None:
                out = with_palette(out, out.palette, language)
    return out


def experience_values(look: LookPart) -> dict[str, JsonValue]:
    """The same choices as the Brief's older ``experience`` keys, which the later agents already read."""
    out: dict[str, JsonValue] = {}
    if look.style.name:
        out["tone_words"] = [look.style.name]
        out["density_mode"] = {"calm": "roomy", "balanced": "balanced", "full": "compact"}[
            look.density
        ]
    if look.liked_app.name:
        out["visual_references"] = [look.liked_app.name]
    return out


__all__ = [
    "LookAnswer",
    "LookBatch",
    "build_look_cards",
    "choose_palettes",
    "experience_values",
    "is_rule",
    "more_colours",
    "needs_palette",
    "palette_for_words",
    "palette_key",
    "parts_needed",
    "read_look",
    "read_said",
    "shown_keys",
    "with_palette",
]
