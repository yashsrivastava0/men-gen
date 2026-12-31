"""The look batch (D-285, prompt 14 section 3.3): style, colours, main screen and an app the person likes.

The model proposes; code decides. Every label, colour and count is checked here and repaired or replaced, so a
card can be shown whatever came back.

For the caller::

    proposal = await propose_look(brief, ports, ctx)
    cards = build_look_cards(proposal, brief, language=..., new_id=...)
    # "show me others": keep every palette shown so far (``shown_palettes``)
    proposal = await propose_look(brief, ports, ctx, shown=shown_so_far)
    card = others(card, proposal)
    apply_look_answer(brief.package, card, value=option_id, custom_text=words, word_id="U07")
    complete_look(brief.package, brief)
    look_slots(brief.package)
"""

from __future__ import annotations

import re
from collections.abc import Callable, Sequence
from typing import Any

from pydantic import JsonValue

from mde_compass.domain.brief import Brief
from mde_compass.domain.cards import (
    Card,
    CardOption,
    CustomInput,
    LookQuestion,
    SkipSpec,
    YouDecide,
)
from mde_compass.domain.common import Strict
from mde_compass.domain.package import (
    Line,
    LookChoice,
    LookPart,
    LookSketch,
    MainLayout,
    MainScreenSketch,
    Package,
    Palette,
    SketchItem,
    StyleLook,
)
from mde_compass.engine import look_contrast as lc
from mde_compass.engine import look_fallback as lf
from mde_compass.engine import look_words as lw
from mde_compass.engine.look_data import data, note, text
from mde_compass.engine.look_wire import LookInput, LookOutput
from mde_compass.engine.ports import Ports, TurnContext

QUESTIONS: tuple[LookQuestion, ...] = (
    "style",
    "colours",
    "main_screen",
    "pictures",
    "liked_app",
)
NAME_LIMIT, LINE_LIMIT, REASON_LIMIT = 32, 80, 120
MAX_FEATURES, MAX_SAID = 40, 12
# a price or an amount of money in the little picture would be an invented fact
_MONEY = re.compile(
    r"(?:[₹$€£¥]|\bRs\.?|\bINR\b|\bUSD\b|\bEUR\b)\s*\d|\d\s*(?:[₹€£¥]|/-)", re.IGNORECASE
)
_LAYOUTS: tuple[str, ...] = tuple(data()["layouts"])


class LookStyle(Strict):
    name: str
    line: str
    look: StyleLook


class LookLayout(Strict):
    layout: MainLayout
    label: str
    line: str


class LookProposal(Strict):
    sketch: MainScreenSketch
    styles: list[LookStyle]
    palettes: list[Palette]
    palette_lines: list[str]
    layouts: list[LookLayout]
    recommended_style: int = -1  # index, -1 = none
    style_reason: str = ""
    recommended_palette: int = -1
    palette_reason: str = ""
    recommended_layout: int = -1
    layout_reason: str = ""
    used_fallback: bool = False


# --------------------------------------------------------------------------- what the Brief already tells
def _value_text(value: JsonValue) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return ", ".join(_value_text(v) for v in value)
    if isinstance(value, dict):
        return ", ".join(_value_text(v) for v in value.values())
    return "" if value is None else str(value)


def user_texts(brief: Brief, extra: Sequence[str] = ()) -> list[tuple[str, str]]:
    """What the person said, with the U number where there is one."""
    out = [(w.text, w.id) for w in brief.package.words] if brief.package else []
    out += [(f.quote, "") for f in brief.domain_facts if f.quote]
    out += [(t, "") for t in extra]
    return [(t, i) for t, i in out if t and t.strip()]


def _project_text(brief: Brief, extra: Sequence[str] = ()) -> str:
    parts: list[str] = []
    pkg = brief.package
    if pkg:
        parts += [pkg.app.name.text, pkg.app.sentence.text, pkg.app.problem.text]
    parts += [_value_text(item.value) for item in brief.idea.values()]
    if pkg:  # an answer may have taken the place of the idea: how it began always stands first
        began = [w.text for w in pkg.words if w.origin in ("message", "document")]
        parts = [*extra[:1], *began[:4], *parts]
    seen = dict.fromkeys(" ".join(p.split()) for p in parts if p and p.strip())
    return "\n".join(seen)[:1500]


def _features(brief: Brief) -> list[str]:
    if brief.package and brief.package.features:
        return [f.name for f in brief.package.features]
    return [f.name for f in brief.scope if f.scope_status == "in"]


def _title(brief: Brief) -> str:
    if brief.package and brief.package.app.name.text:
        return brief.package.app.name.text
    return ""


def already_answered(brief: Brief, extra: Sequence[str] = ()) -> set[str]:
    """The look questions the person has answered in their own words. ``extra``: words the Brief does not hold."""
    found = set(lw.read(user_texts(brief, extra)).found)
    if brief.package:
        look = brief.package.look
        for name in QUESTIONS:
            if name == "pictures":
                if look.pictures.mark == "said":
                    found.add(name)
                continue
            choice: LookChoice = getattr(look, name)
            if choice.label or choice.own_words or choice.mark == "open":  # open: skipped
                found.add(name)
    if brief.references:
        found.add("liked_app")
    refs = brief.experience.get("visual_references")
    if refs and refs.has_value():
        found.add("liked_app")
    return found


def build_input(
    brief: Brief, language: str, shown: Sequence[Palette], extra: Sequence[str] = ()
) -> LookInput:
    features = _features(brief)
    listed = [f[:120] for f in features[:MAX_FEATURES]]
    if len(features) > MAX_FEATURES:
        listed.append(f"(and {len(features) - MAX_FEATURES} more)")
    texts = user_texts(brief, extra)
    said = lw.read(texts)
    mine = [sentence for sentence, _ in said.found.values()]
    # a line about the look counts whole: what stands beside the colours belongs to it ("no drawings of animals")
    mine += [t for t, _ in texts if len(t) <= 400 and lw.has_cue(t, data()["look_cues"])]
    mine += [c for t, _ in texts for c, _ in lw.refusals(t, about_look=False)]
    return LookInput(
        language=language,
        wanted="colours" if shown else "all",
        project=_project_text(brief, extra),
        features=listed,
        main_screen_idea=said.found.get("main_screen", ("", ""))[0][:200],
        said=[s[:400] for s in dict.fromkeys(mine)][:MAX_SAID],
        shown=[f"{p.name}: main {p.main}, ground {p.ground}" for p in shown][-24:],
    )


# ------------------------------------------------------------------------------------- checking the answer
def _clip(value: str, limit: int) -> str:
    return lf.short(value.strip(), limit)


def _own_label(words: str) -> str:
    """The own words as a name for the choice: their first sentence, and a sign where it had to be cut."""
    first = (lw.sentences(words) or [words])[0].strip()
    first = re.sub(
        r"^[^\s:]{2,20}:\s+(?=\S)", "", first
    )  # "Look: calm": the label of a line of a document
    cut = _clip(first, NAME_LIMIT * 2)
    return cut if len(cut) == len(" ".join(first.split())) else f"{cut} …"


def _no_money(value: str, limit: int) -> str:
    return "" if _MONEY.search(value) else _clip(value, limit)


def _unique(name: str, taken: set[str]) -> str:
    out, n = name, 2
    while out.casefold() in taken:
        out, n = f"{name} {n}", n + 1
    taken.add(out.casefold())
    return out


def _sketch(out: LookOutput | None, brief: Brief, language: str) -> MainScreenSketch:
    base = lf.sketch(_title(brief), _features(brief), language)
    if out is None:
        return base
    s = out.sketch
    items = [
        SketchItem(
            title=_no_money(i.title, 40), line=_no_money(i.line, 60), badge=_no_money(i.badge, 16)
        )
        for i in s.items
    ]
    items = [i for i in items if i.title][:5]
    items += base.items[: max(0, 3 - len(items))]
    places = list(dict.fromkeys(_clip(p, 14) for p in s.places if p.strip()))[:5]
    return MainScreenSketch(
        title=_no_money(s.title, 28) or base.title,
        layout="list",
        items=items,
        main_action=_no_money(s.main_action, 24) or base.main_action,
        places=places if len(places) >= 2 else base.places,
    )


def _styles(out: LookOutput | None, language: str) -> tuple[list[LookStyle], dict[int, int]]:
    """Four styles that differ in name and look. The map says where each of the model's styles went."""
    styles: list[LookStyle] = []
    where: dict[int, int] = {}
    names: set[str] = set()
    looks: list[StyleLook] = []
    for n, s in enumerate(out.styles if out else [], start=1):
        look = StyleLook(
            round=min(2, max(0, s.round)),  # type: ignore[arg-type]
            density=s.density if s.density in ("calm", "balanced", "full") else "balanced",  # type: ignore[arg-type]
            letters=s.letters
            if s.letters in ("plain", "friendly", "classic", "strong")
            else "plain",  # type: ignore[arg-type]
            dark=s.dark,
        )
        name = _clip(s.name, NAME_LIMIT)
        if len(styles) == 4 or not name or name.casefold() in names or look in looks:
            continue
        names.add(name.casefold())
        looks.append(look)
        where[n] = len(styles)
        styles.append(LookStyle(name=name, line=_clip(s.line, LINE_LIMIT), look=look))
    for name, line, look in lf.styles(language):
        if len(styles) == 4:
            break
        if look not in looks:
            looks.append(look)
            styles.append(LookStyle(name=_unique(name, names), line=line, look=look))
    return styles, where


def _palettes(
    out: LookOutput | None,
    words: str,
    language: str,
    shown: Sequence[Palette],
    refused: list[str],
) -> tuple[list[Palette], list[str], dict[int, int]]:
    kept: list[Palette] = []
    lines: list[str] = []
    where: dict[int, int] = {}
    names: set[str] = set()
    for n, p in enumerate(out.palettes if out else [], start=1):
        raw = p.model_dump()
        line = _clip(raw.pop("line"), LINE_LIMIT)
        fixed = lc.repair(Palette(**raw))
        if fixed is None or len(kept) == 4 or lw.is_refused(fixed, refused):
            continue
        if not all(lc.differ(fixed, other) for other in [*kept, *shown]):
            continue
        name = _clip(fixed.name, NAME_LIMIT) or lf.hue_name(fixed.main, fixed.ground, language)
        where[n] = len(kept)
        kept.append(fixed.model_copy(update={"name": _unique(name, names)}))
        lines.append(line or str(text(data()["palette_names"]["line"], language)))
    filled = lf.palettes(words, language, keep=kept, shown=shown, refused=refused)
    for p in filled[len(kept) :]:
        filled[filled.index(p)] = p.model_copy(update={"name": _unique(p.name, names)})
        lines.append(str(text(data()["palette_names"]["line"], language)))
    return filled, lines, where


def _layouts(out: LookOutput | None, language: str) -> tuple[list[LookLayout], dict[int, int]]:
    layouts: list[LookLayout] = []
    where: dict[int, int] = {}
    names: set[str] = set()
    for n, o in enumerate(out.layouts if out else [], start=1):
        layout = o.layout.strip().lower()
        if layout not in _LAYOUTS or any(x.layout == layout for x in layouts) or len(layouts) == 3:
            continue
        label, line = lf.layout_words(layout, language)
        label = _unique(_clip(o.label, NAME_LIMIT) or label, names)
        line = _clip(o.line, LINE_LIMIT) or line
        where[n] = len(layouts)
        layouts.append(LookLayout(layout=layout, label=label, line=line))  # type: ignore[arg-type]
    for layout, label, line in lf.layouts(language):
        if len(layouts) >= (3 if out is None else 2):
            break
        if all(x.layout != layout for x in layouts):
            name = _unique(label, names)
            layouts.append(LookLayout(layout=layout, label=name, line=line))  # type: ignore[arg-type]
    return layouts, where


def _recommended(index: int, reason: str, where: dict[int, int]) -> tuple[int, str]:
    """At most one, and only with a reason."""
    reason = _clip(reason, REASON_LIMIT)
    return (where[index], reason) if reason and index in where else (-1, "")


def check_proposal(
    out: LookOutput | None,
    brief: Brief,
    *,
    language: str,
    shown: Sequence[Palette] = (),
    extra: Sequence[str] = (),
    used_fallback: bool = False,
) -> LookProposal:
    words = _project_text(brief) + "\n" + "\n".join(_features(brief))
    refused = lw.refused_colours([t for t, _ in user_texts(brief, extra)])
    styles, style_at = _styles(out, language)
    palettes, lines, palette_at = _palettes(out, words, language, shown, refused)
    layouts, layout_at = _layouts(out, language)
    proposal = LookProposal(
        sketch=_sketch(out, brief, language),
        styles=styles,
        palettes=palettes,
        palette_lines=lines,
        layouts=layouts,
        used_fallback=used_fallback or out is None,
    )
    if out is not None:
        proposal.recommended_style, proposal.style_reason = _recommended(
            out.recommended_style, out.style_reason, style_at
        )
        proposal.recommended_palette, proposal.palette_reason = _recommended(
            out.recommended_palette, out.palette_reason, palette_at
        )
        proposal.recommended_layout, proposal.layout_reason = _recommended(
            out.recommended_layout, out.layout_reason, layout_at
        )
    proposal.sketch = proposal.sketch.model_copy(update={"layout": layouts[0].layout})
    return proposal


async def propose_look(
    brief: Brief,
    ports: Ports,
    ctx: TurnContext,
    *,
    shown: Sequence[Palette] = (),
    extra: Sequence[str] = (),
) -> LookProposal:
    out: LookOutput | None = None
    used_fallback = True
    if ports.look_proposer is not None:
        result = await ports.look_proposer.run(ctx, build_input(brief, ctx.language, shown, extra))
        # the fallback of the call is made again here, where palettes already shown are known exactly
        if not result.used_fallback:
            out, used_fallback = result.output, False
    return check_proposal(
        out,
        brief,
        language=ctx.language,
        shown=shown,
        extra=extra,
        used_fallback=used_fallback,
    )


# -------------------------------------------------------------------------------------------- the cards
def _letter(n: int) -> str:
    return "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[n % 26] + (str(n // 26) if n >= 26 else "")


def _option(
    n: int, label: str, line: str, look: LookSketch, *, recommended: bool, reason: str
) -> CardOption:
    return CardOption(
        id=_letter(n),
        label=label,
        description=line,
        recommended=recommended,
        reason=reason if recommended else "",
        look=look,
    )


def _options(question: LookQuestion, p: LookProposal, first: int = 0) -> list[CardOption]:
    """Each option is drawn with its own part and the recommended (or first) choice for the rest."""
    style = p.styles[max(0, p.recommended_style)].look
    palette = p.palettes[max(0, p.recommended_palette)]
    layout = p.layouts[max(0, p.recommended_layout)].layout
    if question == "style":
        return [
            _option(
                first + i,
                s.name,
                s.line,
                LookSketch(style=s.look, palette=palette, layout=layout),
                recommended=i == p.recommended_style,
                reason=p.style_reason,
            )
            for i, s in enumerate(p.styles)
        ]
    if question == "colours":
        return [
            _option(
                first + i,
                c.name,
                p.palette_lines[i],
                LookSketch(style=style, palette=c, layout=layout),
                recommended=i == p.recommended_palette,
                reason=p.palette_reason,
            )
            for i, c in enumerate(p.palettes)
        ]
    return [
        _option(
            first + i,
            x.label,
            x.line,
            LookSketch(style=style, palette=palette, layout=x.layout),
            recommended=i == p.recommended_layout,
            reason=p.layout_reason,
        )
        for i, x in enumerate(p.layouts)
    ]


def build_look_cards(
    proposal: LookProposal,
    brief: Brief,
    *,
    language: str,
    new_id: Callable[[], str],
    extra: Sequence[str] = (),
) -> list[Card]:
    """3 or 4 cards; a question the person has already answered is left out."""
    done = already_answered(brief, extra)
    cards: list[Card] = []
    for question in QUESTIONS:
        if question in done:
            continue
        words = data()["cards"][question]
        if question == "pictures":
            cards.append(_picture_card(words, language, new_id()))
            continue
        options = [] if question == "liked_app" else _options(question, proposal)
        ask = words["question"]
        if question == "liked_app" and "colours" not in done:
            ask = words["with_colours"]
        rec = next((o.id for o in options if o.recommended), None)
        cards.append(
            Card(
                id=new_id(),
                frame="look",
                slots=[],
                type="open_prompt" if question == "liked_app" else "look",
                question=str(text(ask, language)),
                why_we_ask=str(text(words["why"], language)),
                options=options,
                custom_input=CustomInput(
                    enabled=True, placeholder=str(text(words["placeholder"], language))
                ),
                you_decide=YouDecide(
                    enabled=True, assumes=rec or (options[0].id if options else None)
                ),
                skip=SkipSpec(enabled=question == "liked_app"),
                language=language,
                origin="look",
                look_question=question,
                sketch=None if question == "liked_app" else proposal.sketch,
                can_show_others=question == "colours",
            )
        )
    return cards


def _picture_card(words: dict[str, Any], language: str, card_id: str) -> Card:
    """What kind of pictures: a plain choice, the same for every app."""
    options = [
        CardOption(
            id=o["id"],
            label=str(text(o["label"], language)),
            description=str(text(o["line"], language)),
            recommended=bool(o.get("recommended")),
        )
        for o in words["options"]
    ]
    return Card(
        id=card_id,
        frame="look",
        slots=[],
        type="choose_one",
        question=str(text(words["question"], language)),
        why_we_ask=str(text(words["why"], language)),
        options=options,
        custom_input=CustomInput(
            enabled=True, placeholder=str(text(words["placeholder"], language))
        ),
        you_decide=YouDecide(enabled=True, assumes=next(o.id for o in options if o.recommended)),
        skip=SkipSpec(enabled=True),
        language=language,
        origin="look",
        look_question="pictures",
    )


def _apply_pictures(
    look: LookPart, card: Card, value: JsonValue, words: str, word_id: str, you_decide: bool
) -> None:
    chosen = card.you_decide.assumes if you_decide else value
    option = next((o for o in card.options if o.id == chosen), None)
    said = [x for x in (option.label if option else "", words) if x]
    if not said:
        return
    by_person = bool(words) or (option is not None and not you_decide)
    look.pictures = Line(
        text=": ".join(said),
        mark="said" if by_person and word_id else "guess",
        words=[word_id] if by_person and word_id else [],
        reason="" if by_person else note("nobody_said", card.language),
    )


def shown_palettes(card: Card) -> list[Palette]:
    return [o.look.palette for o in card.options if o.look and o.look.palette]


def others(card: Card, proposal: LookProposal) -> Card:
    """The same colours card with four new sets. The option ids are new, so an old tap cannot hit a new set."""
    used = [o.id for o in card.options]
    first = 0
    if used:
        last = used[-1]
        first = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".index(last[0]) + 26 * int(last[1:] or 0) + 1
    options = _options("colours", proposal, first)
    rec = next((o.id for o in options if o.recommended), None)
    return card.model_copy(
        update={
            "options": options,
            "you_decide": card.you_decide.model_copy(update={"assumes": rec or options[0].id}),
        }
    )


# ------------------------------------------------------------------------------------------ the answers
def _merge_style(base: StyleLook | None, words: str) -> StyleLook | None:
    part = lw.style_from_words(words)
    if not part:
        return base
    return StyleLook(**{**(base or StyleLook()).model_dump(), **part})


def _avoid(look: LookPart, words: str, word_id: str, *, about_look: bool = True) -> None:
    """A refused colour is kept as the person said it."""
    for clause, _ in lw.refusals(words, about_look=about_look):
        if all(a.text != clause for a in look.avoid):
            said = [word_id] if word_id else []
            look.avoid.append(Line(text=clause, mark="said" if said else "usual", words=said))


def _only_refuses(words: str) -> bool:
    refused = {clause for clause, _ in lw.refusals(words)}
    return bool(refused) and all(clause in refused for clause in lw.clauses(words))


def _own(choice: LookChoice, words: str, word_id: str) -> None:
    choice.own_words = words
    choice.strength = lw.strength_of(words)
    choice.mark = "said"
    choice.words = [word_id] if word_id else []


def _own_colours(look: LookPart, words: str, word_id: str, base: Palette, language: str) -> bool:
    name = str(text(data()["palette_names"]["own"], language))
    mine = lw.palette_from_own(words, base, name=name)
    if mine is None:
        return False
    _own(look.colours, words, word_id)
    look.palette = mine
    look.colours.label = name
    exact = any(n.exact for n in lw.colours_in(words) if not n.refused)
    look.colours.reason = "" if exact else note("our_shade", language)
    return True


def _first_fitting(palettes: Sequence[Palette], wanted: str) -> Palette | None:
    """A set of that temperature, on a light ground when there is one: easier on the eyes."""
    fitting = [p for p in palettes if lw.fits_temperature(p, wanted)]
    light = [p for p in fitting if lc.luminance(p.ground) > 0.5]
    return (light or fitting or [None])[0]


def _by_temperature(
    look: LookPart, words: str, word_id: str, refused: list[str], language: str
) -> None:
    """ "Something warm" said in passing: a set that is warm, under their own words."""
    wanted = lw.temperature(words)
    if not wanted:
        return
    offered = lf.palettes(words, language, refused=refused, count=24)
    if fits := _first_fitting(offered, wanted):
        _own(look.colours, words, word_id)
        look.palette, look.colours.label = fits, fits.name


def _refused_of(package: Package) -> list[str]:
    kept = [v for a in package.look.avoid for _, v in lw.refusals(a.text)]
    return kept + lw.refused_colours([w.text for w in package.words])


def apply_look_answer(
    package: Package,
    card: Card,
    *,
    value: JsonValue,
    custom_text: str | None,
    word_id: str,
    you_decide: bool = False,
    skipped: bool = False,
) -> None:
    """Store the answer of one look card in ``package.look``."""
    question = card.look_question
    if question is None:
        return
    look = package.look
    if question == "pictures":
        if not skipped:
            typed = (custom_text or "").strip()
            _apply_pictures(look, card, value, typed, word_id, you_decide)
        return
    choice: LookChoice = getattr(look, question)
    language = card.language
    if isinstance(value, list):
        value = value[0] if value else None
    ids = {o.id: o for o in card.options}
    option = ids.get(value) if isinstance(value, str) else None
    words = (custom_text or "").strip()
    if not words and option is None and isinstance(value, str) and not you_decide:
        words = value.strip()  # typed text that arrived as the value
        if card.options and re.fullmatch(r"[A-Z]\d*", words):
            words = ""  # an id of an option that is no longer shown

    if question == "liked_app":
        if skipped or you_decide or not words or words.casefold() in data()["skip_words"]:
            choice.mark = "open"
            return
        _avoid(look, words, word_id)
        # "our logo is #1F6F43" answers the second half of the question: it is about the colours, not about an app
        ours = [x for x in lw.sentences(words) if "colours" in lw.read([(x, word_id)]).found]
        if ours and not look.colours.own_words:
            base = look.palette or lf.palettes(words, language, count=1)[0]
            _own_colours(look, " ".join(ours), word_id, base, language)
        rest = " ".join(x for x in lw.sentences(words) if x not in ours)
        if not rest:
            choice.mark = "open"
            return
        _own(choice, rest, word_id)
        choice.label = _own_label(
            re.split(r"[,:;–-]|\s(?:because|for|क्योंकि)\s", lw.sentences(rest)[0])[0]
        )
        return

    if card.sketch is not None:
        look.sketch = card.sketch.model_copy(
            update={"layout": look.main_layout or card.sketch.layout}
        )
    if words:
        _avoid(look, words, word_id)
    taken = option
    if taken is None:
        refused = _refused_of(package)
        usable = [
            o
            for o in card.options
            if not (
                question == "colours"
                and o.look
                and o.look.palette
                and lw.is_refused(o.look.palette, refused)
            )
        ] or card.options
        taken = next((o for o in usable if o.id == card.you_decide.assumes), None) or (
            usable[0] if usable else None
        )
    if taken is None or taken.look is None:
        return
    drawn = taken.look
    wanted = lw.temperature(words) if question == "colours" and option is None else ""
    if wanted:
        offered = [o.look.palette for o in card.options if o.look and o.look.palette]
        offered = [p for p in offered if not lw.is_refused(p, _refused_of(package))]
        more = lf.palettes(words, language, refused=_refused_of(package), count=24)
        fits = _first_fitting([*offered, *more], wanted)
        if fits is not None:
            drawn = drawn.model_copy(update={"palette": fits})

    if option is not None:  # a tap is a wish
        choice.label, choice.mark, choice.strength = option.label, "said", "wish"
        choice.words = [word_id] if word_id else []
        choice.own_words, choice.reason = "", ""
    elif not words:  # "you decide", or skipped: our guess, with the reason
        choice.label, choice.mark, choice.strength = taken.label, "guess", "wish"
        choice.words, choice.own_words = [], ""
        choice.reason = taken.reason or taken.description
    only_no = bool(words) and option is None and _only_refuses(words)
    if words:
        _own(choice, words, word_id)
        choice.label = option.label if option else _own_label(words)
        choice.reason = ""
    if only_no:  # they said what not: what is drawn instead is our guess
        choice.label, choice.mark, choice.reason = taken.label, "guess", taken.description

    if question == "style":
        look.style_look = _merge_style(drawn.style, words)
    elif question == "colours":
        base = drawn.palette
        if base is None:
            return
        if words and _own_colours(look, words, word_id, base, language):
            if option is not None:
                choice.strength = lw.strength_of(words)
        else:
            look.palette = base
            if words and option is None and not only_no:
                choice.reason = note("stand_in", language)
        if look.sketch is None:
            look.sketch = card.sketch
    else:
        layout = lw.layout_from_words(words) if words else None
        look.main_layout = layout or drawn.layout  # type: ignore[assignment]
        if look.sketch is not None and look.main_layout:
            look.sketch = look.sketch.model_copy(update={"layout": look.main_layout})


def _record_said(package: Package, brief: Brief) -> None:
    """A question that was not asked because the person had answered it: their words go into the look."""
    look = package.look
    words = user_texts(brief.model_copy(update={"package": package}))
    for question, (sentence, source) in lw.read(words).found.items():
        choice: LookChoice = getattr(look, question)
        if choice.own_words or (choice.label and choice.mark == "said"):
            continue
        if question == "colours":
            base = look.palette or lf.palettes(_project_text(brief), package.language, count=1)[0]
            if not _own_colours(look, sentence, source, base, package.language):
                _by_temperature(look, sentence, source, _refused_of(package), package.language)
        else:
            _own(choice, sentence, source)
            choice.label = _own_label(sentence)
            if question == "style":
                look.style_look = _merge_style(look.style_look, sentence)
            elif question == "main_screen":
                look.main_layout = lw.layout_from_words(sentence)  # type: ignore[assignment]
        if not source:  # "said" needs a U number
            getattr(look, question).mark = "usual"
    for t, source in words:
        _avoid(look, t, source, about_look=False)


def complete_look(package: Package, brief: Brief) -> None:
    """Fill what nobody said with marked guesses, so that the look is whole."""
    _record_said(package, brief)
    look = package.look
    language = package.language
    words = _project_text(brief) + "\n" + "\n".join(_features(brief))
    why = note("nobody_said", language)

    if look.style_look is None:
        name, _, default = lf.styles(language)[0]
        look.style_look = default
        if not look.style.label:
            look.style = LookChoice(label=name, mark="guess", reason=why)
    if look.palette is None:
        look.palette = lf.palettes(words, language, refused=_refused_of(package), count=1)[0]
        if not look.colours.label:
            look.colours = LookChoice(label=look.palette.name, mark="guess", reason=why)
    if look.main_layout is None:
        look.main_layout = "list"
        if not look.main_screen.label:
            look.main_screen = LookChoice(
                label=lf.layout_words("list", language)[0], mark="guess", reason=why
            )
    if look.sketch is None:
        look.sketch = lf.sketch(_title(brief), _features(brief), language)
    look.sketch = look.sketch.model_copy(update={"layout": look.main_layout})
    if not look.liked_app.label and look.liked_app.mark != "said":
        look.liked_app.mark = "open"

    style = look.style_look
    c = data()["complete"]
    fill = {
        "first_sight": c["first_sight"],
        "letters": c["letters"][style.letters],
        "tone": c["tone"][style.letters],
        "pictures": c["pictures"]["dark" if style.dark else "light"],
    }
    for name, entry in fill.items():
        if not getattr(look, name).filled():
            setattr(look, name, Line(text=str(text(entry, language)), mark="guess", reason=why))
    if not look.avoid:
        look.avoid = [Line(text=str(text(c["avoid"], language)), mark="guess", reason=why)]


# ------------------------------------------------------------------------------- the older Brief fields
_MOOD = {
    "plain": "calm_simple",
    "friendly": "friendly_playful",
    "classic": "professional",
    "strong": "professional",
}


def look_slots(package: Package) -> dict[str, JsonValue]:
    """The choice as values of the older slots, for the slot store. Only what there is."""
    look = package.look
    out: dict[str, JsonValue] = {}
    if look.style_look is not None:
        mood = (
            "calm_simple" if look.style_look.density == "calm" else _MOOD[look.style_look.letters]
        )
        out["look.tone_words"] = [mood]
        out["look.density_mode"] = {"calm": "roomy", "balanced": "balanced", "full": "compact"}[
            look.style_look.density
        ]
    liked = look.liked_app
    if liked.label:
        out["look.visual_references"] = [liked.own_words or liked.label]
        out["scope.references"] = [
            {
                "label": liked.label,
                "borrow": [liked.own_words] if liked.own_words else [],
                "avoid": [],
            }
        ]
    return out


__all__ = [
    "QUESTIONS",
    "LookLayout",
    "LookProposal",
    "LookStyle",
    "already_answered",
    "apply_look_answer",
    "build_input",
    "build_look_cards",
    "check_proposal",
    "complete_look",
    "look_slots",
    "others",
    "propose_look",
    "shown_palettes",
]
