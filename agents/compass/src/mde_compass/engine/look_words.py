"""Read what somebody said about the look: named colours, refused colours, rule or wish, style and layout words.

All cue words are data (``catalog/look.yaml``). Code only matches them.
"""

from __future__ import annotations

import colorsys
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from mde_compass.domain.package import Palette, Strength
from mde_compass.engine import look_contrast as lc
from mde_compass.engine.look_data import data

_HEX_IN_TEXT = re.compile(r"(?<![\w&])#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})(?![\w])")
_DEVANAGARI = re.compile(r"[ऀ-ॿ]")
# a refusal reaches this many words before the colour, or after it where the language puts "not" behind
BEFORE, AFTER = 3, 2
NEAR = 5  # words: "the orange is much too loud"
SHORT_REFUSAL = 4  # words: "no pink please"
REFUSED_NEAR = 0.12  # a main colour this close to a refused one is not offered


def _find(cue: str, text: str) -> list[re.Match[str]]:
    """Whole words for Latin cues; Devanagari cues as a part, because its marks break word borders."""
    part = re.escape(cue)
    if not _DEVANAGARI.search(cue):
        part = rf"(?<![\w]){part}(?![\w])"
    return list(re.finditer(part, text, re.IGNORECASE))


def has_cue(text: str, cues: list[str]) -> bool:
    return any(_find(c, text) for c in cues)


def clauses(text: str) -> list[str]:
    breaks = "|".join(re.escape(w) for w in data()["clause_breaks"])
    parts = re.split(rf"[.,;!?।\n]|(?<!\S)(?:{breaks})(?!\S)", text, flags=re.IGNORECASE)
    return [p.strip() for p in parts if p.strip()]


@dataclass(frozen=True)
class Named:
    value: str  # #RRGGBB
    exact: bool  # the person gave the code
    refused: bool
    background: bool
    start: int = 0
    text: bool = False  # the colour of what is written ("black text")
    button: bool = False  # the colour of the buttons ("make the buttons green")


def colours_in(text: str) -> list[Named]:
    """Every colour named in the text, by code or by name, with whether it was refused."""
    out: list[Named] = []
    for clause in clauses(text):
        hits: list[tuple[int, int, str, bool]] = []
        for m in _HEX_IN_TEXT.finditer(clause):
            value = lc.clean_hex(m.group())
            if value:
                hits.append((m.start(), m.end(), value, True))
        names = [(n, v) for v, group in data()["colour_names"].items() for n in group]
        for name, value in sorted(names, key=lambda x: -len(x[0])):
            for m in _find(name, clause):
                if _DEVANAGARI.match(clause[max(0, m.start() - 1) : m.start()]):
                    continue  # "गहरा" (deep) is not "हरा" (green)
                if not any(m.start() < e and s < m.end() for s, e, _, _ in hits):
                    hits.append((m.start(), m.end(), value, False))
        beside = [_beside(clause, start, end) for start, end, _, _ in sorted(hits)]
        # "white, as the background": no colour stands right beside the word, so it is about all of them
        whole = has_cue(clause, data()["background_cues"]) and "background" not in beside
        last = 0
        for start, end, value, exact in sorted(hits):
            if _says_too(clause, start, end, "other_shade_cues"):
                continue
            before = " ".join(clause[:start].split()[-BEFORE:])
            after = " ".join(clause[end:].split()[:AFTER])
            refused = has_cue(before, data()["negation_before"]) or has_cue(
                after, data()["negation_after"]
            )
            refused = refused or _says_too(clause, start, end, "too_strong_cues")
            near = _beside(clause, start, end)
            ground = near == "background" or (whole and near != "text")
            button = not near and _of_buttons(clause[last:start], clause[end:])
            out.append(Named(value, exact, refused, ground, start, near == "text", button))
            last = end
    # a code beside a name ("our green is #1F6F43") says the shade: the name adds nothing
    if any(n.exact and not n.refused for n in out):
        out = [n for n in out if n.exact or n.refused or n.background or n.text]
    return out


def _says_too(clause: str, start: int, end: int, cues: str) -> bool:
    """ "The orange is too loud", "too much orange": the cue belongs to the colour it stands closest to."""
    after, before = clause[end:].split()[:NEAR], clause[:start].split()[-BEFORE:]
    return has_cue(" ".join(after), data()[cues]) or has_cue(" ".join(before), data()[cues])


def _of_buttons(before: str, after: str) -> bool:
    """ "Green buttons", "make the buttons a dark green". ``before`` starts behind the colour named before this one."""
    cues = data()["button_cues"]
    return has_cue(" ".join(after.split()[:1]), cues) or has_cue(
        " ".join(before.split()[-BEFORE:]), cues
    )


def _beside(clause: str, start: int, end: int) -> str:
    """What the colour is of: "white background", "a background in white", "on white"; "black text"."""
    before, after = clause[:start].split(), clause[end:].split()
    for what, cues in (("background", "background_cues"), ("text", "text_cues")):
        if has_cue(" ".join(after[:1]), data()[cues]):
            return what
    if before and before[-1] in data()["on_words"]:
        return "background"
    for what, cues in (("background", "background_cues"), ("text", "text_cues")):
        if has_cue(" ".join(before[-2:]), data()[cues]):
            return what
    return ""


def strength_of(text: str) -> Strength:
    return "rule" if has_cue(text, data()["rule_cues"]) else "wish"


def refusals(text: str, *, about_look: bool = True) -> list[tuple[str, str]]:
    """(the clause as said, the colour) for every refused colour. Outside the look cards a clause counts only when it
    is plainly about the look ("no pink", "no red in the design"), not about the business ("no black money")."""
    d = data()
    out: list[tuple[str, str]] = []
    for clause in clauses(text):
        plain = (
            about_look
            or len(clause.split()) <= SHORT_REFUSAL
            or has_cue(clause, d["colour_cues"] + d["look_cues"] + d["too_strong_cues"])
        )
        if plain:
            out += [(clause, n.value) for n in colours_in(clause) if n.refused]
    return out


def refused_colours(texts: list[str]) -> list[str]:
    return [value for t in texts for _, value in refusals(t, about_look=False)]


def temperature(words: str) -> str:
    """ "warm", "cool" or "": what is asked for when no colour is named."""
    return next(
        (kind for kind, cues in data()["temperature_words"].items() if has_cue(words, cues)), ""
    )


def fits_temperature(palette: Palette, kind: str) -> bool:
    red, green, blue = (int(palette.main[i : i + 2], 16) / 255 for i in (1, 3, 5))
    hue, _, saturation = colorsys.rgb_to_hls(red, green, blue)
    degrees = hue * 360
    if saturation < 0.15:  # a grey is neither
        return False
    if kind == "warm":
        ground_red, ground_blue = int(palette.ground[1:3], 16), int(palette.ground[5:7], 16)
        return (degrees <= 65 or degrees >= 320) and ground_red >= ground_blue
    return 150 <= degrees <= 270


def is_refused(palette: Palette, refused: list[str]) -> bool:
    return any(lc.distance(palette.main, r) < REFUSED_NEAR for r in refused)


def _other_ground(main: str) -> tuple[str, str, str]:
    """A ground, card and text that the user's main colour stands out from."""
    if lc.luminance(main) > 0.4:
        return "#17191E", "#22252C", "#F4F5F7"
    return "#FAF9F7", "#FFFFFF", "#1F2328"


NEARLY_WHITE = 0.85


def _without_refused(base: Palette, refused: list[str]) -> tuple[Palette, bool]:
    """The palette without the strong colours they refuse, and whether one had to go. When the main colour goes, the
    second one takes its place."""

    def bad(value: str) -> bool:
        return any(lc.distance(value, r) < REFUSED_NEAR for r in refused)

    if not (bad(base.main) or bad(base.second)):
        return base, False
    main = base.second if bad(base.main) else base.main
    if bad(main):
        main = _another(main, base.ground, [*refused], bad)
    return base.model_copy(
        update={"main": main, "second": _another(main, base.ground, [main], bad)}
    ), True


def _another(like: str, ground: str, apart: list[str], bad: Callable[[str], bool]) -> str:
    """A colour that stands out from the ground and from ``apart`` and is none they refuse."""
    light = 0.55 if lc.luminance(ground) > 0.2 else 0.75
    for turn in range(0, 360, 30):
        value = lc.from_oklch(light, 0.13, turn)
        if not bad(value) and all(lc.distance(value, x) >= lc.APART for x in [*apart, ground]):
            return value
    return like


def palette_from_own(text: str, base: Palette, *, name: str = "") -> Palette | None:
    """``base`` with the person's own colours. Their colour is never changed; only what stands around it."""
    named = colours_in(text)
    no = [n.value for n in named if n.refused]
    second_stays = not any(lc.distance(base.second, r) < REFUSED_NEAR for r in no)
    old_second = base.second
    base, left = _without_refused(base, no)
    wanted = [n for n in named if not n.refused]
    if not wanted:
        return lc.fix_text(base.model_copy(update={"name": name or base.name})) if left else None
    grounds = [n for n in wanted if n.background]
    fronts = sorted(
        (n for n in wanted if not n.background and not n.text), key=lambda n: not n.button
    )
    if not grounds and len(fronts) > 1 and lc.luminance(fronts[0].value) < NEARLY_WHITE:
        # "blue and white": the white is what the blue stands on, as a second colour nobody would see it
        grounds = [n for n in fronts if lc.luminance(n.value) >= NEARLY_WHITE][:1]
        fronts = [n for n in fronts if n not in grounds]
    written = next((n.value for n in wanted if n.text), None)
    changes: dict[str, str] = {}
    mine_ground = grounds[0].value if grounds else None
    if mine_ground:
        lift = "#22252C" if lc.luminance(mine_ground) < 0.2 else "#FFFFFF"
        changes.update(ground=mine_ground, card=lift)
        if lc.luminance(mine_ground) < 0.2:
            h = lc.oklab(mine_ground)
            changes["card"] = lc.from_oklch(min(1.0, h[0] + 0.05), 0.0, 0.0)
    if written:
        changes["text"] = written
    if fronts:
        main = fronts[0].value
        changes["main"] = main
        ground = changes.get("ground", base.ground)
        if lc.distance(main, ground) < lc.APART and not mine_ground:
            g, card, text_colour = _other_ground(main)
            changes.update(ground=g, card=card, text=text_colour, quiet_text=text_colour)
        mine = old_second if second_stays else base.second
        second = fronts[1].value if len(fronts) > 1 else mine
        if len(fronts) == 1:
            ground = changes.get("ground", base.ground)
            for turn in range(0, 360, 30):
                if (
                    lc.distance(second, main) >= lc.APART
                    and lc.distance(second, ground) >= lc.APART
                ):
                    break
                second = lc.from_oklch(0.55 if lc.luminance(ground) > 0.2 else 0.75, 0.13, turn)
        changes["second"] = second
    palette = base.model_copy(update={**changes, "name": name or base.name})
    fixed = lc.fix_text(palette)
    if fixed is None:  # ground and card disagree: let the card be the ground
        fixed = lc.fix_text(palette.model_copy(update={"card": palette.ground}))
    return fixed


def with_ground(palette: Palette, *, dark: bool) -> Palette:
    """The same colours on a dark or a light ground, when the palette stands on the other one."""
    if (lc.luminance(palette.ground) < 0.2) == dark:
        return palette
    ground, card, text = (
        ("#17191E", "#22252C", "#F4F5F7") if dark else ("#FAF9F7", "#FFFFFF", "#1F2328")
    )
    update = {"ground": ground, "card": card, "text": text, "quiet_text": text}
    return lc.fix_text(palette.model_copy(update=update)) or palette


def _without_colours(text: str) -> str:
    """ "dark green" names a colour, not a dark style."""
    for name in sorted(
        (n for g in data()["colour_names"].values() for n in g), key=len, reverse=True
    ):
        for m in reversed(_find(name, text)):
            text = text[: m.start()] + " " * (m.end() - m.start()) + text[m.end() :]
    return text


def style_from_words(text: str) -> dict[str, Any]:
    """The parts of a style that the words name."""
    out: dict[str, Any] = {}
    text = _without_colours(text)
    for word, part in data()["style_words"].items():
        for m in _find(word, text):
            before = " ".join(text[: m.start()].split()[-BEFORE:])
            if not has_cue(before, data()["negation_before"]):
                out.update(part)
    return out


def layout_from_words(text: str) -> str | None:
    for word, layout in data()["layout_words"].items():
        for m in _find(word, text):
            before = " ".join(text[: m.start()].split()[-BEFORE:])
            if not has_cue(before, data()["negation_before"]):
                return str(layout)
    return None


def sentences(text: str) -> list[str]:
    return [s.strip() for s in re.split(r"(?<=[.!?।])\s+|\n+", text) if s.strip()]


@dataclass
class Said:
    """What was already said about each look question: the sentence and where it came from."""

    found: dict[str, tuple[str, str]] = field(default_factory=dict)  # question -> (sentence, U id)

    def add(self, question: str, sentence: str, source: str) -> None:
        if question not in self.found:
            self.found[question] = (sentence, source)


def _possessed(line: str) -> bool:
    """ "our green": the colour is theirs, not something the app shows."""
    names = [n for g in data()["colour_names"].values() for n in g]
    return any(has_cue(line, [f"{own} {name}"]) for own in data()["own_words"] for name in names)


def read(texts: list[tuple[str, str]]) -> Said:
    """``texts`` are (what the person said, its U number or "")."""
    said = Said()
    d = data()
    for body, source in texts:
        for line in sentences(body):
            wanted = [n for n in colours_in(line) if not n.refused]
            if any(n.exact for n in wanted) or (
                wanted and (has_cue(line, d["colour_cues"]) or _possessed(line))
            ):
                said.add("colours", line, source)
            if has_cue(line, d["style_phrases"]) or (
                has_cue(line, d["look_cues"]) and style_from_words(line)
            ):
                said.add("style", line, source)
            if has_cue(line, d["screen_cues"]) and layout_from_words(line):
                said.add("main_screen", line, source)
            if any(re.search(p, line) for p in d["liked_patterns"]):
                said.add("liked_app", line, source)
    return said


__all__ = [
    "Named",
    "Said",
    "colours_in",
    "has_cue",
    "is_refused",
    "layout_from_words",
    "palette_from_own",
    "read",
    "refusals",
    "refused_colours",
    "sentences",
    "strength_of",
    "style_from_words",
    "with_ground",
]
