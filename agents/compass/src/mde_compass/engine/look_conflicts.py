"""What their words ask for and the palette cannot give (prompt 14, 3.4: nothing is changed in silence): letters that
could not be read, more colours than there are places, a colour they also refused. Plain sentences for "Please check
these", with what was taken already and the other ways. The third colour that does have a place is found here too."""

from __future__ import annotations

import re
from collections.abc import Sequence
from dataclasses import dataclass

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.package import LookPart, Palette
from mde_compass.engine import look_colours as colours
from mde_compass.engine.look_words import (
    SaidColours,
    colour_label,
    find_colours,
    words_over_palette,
)

_DARK = "#121317"
_LIGHT = "#FAFAF8"
# the ready answers of each kind of question; a kept word that reads like one of them settles that question
_ANSWERS = {
    "text": ("text_keep", "text_plain", "text_dark", "text_shade"),
    "room": ("room_out", "room_in"),
    "refused": ("refused_out", "refused_in", "refused_other"),
}
_LABEL = r"[^;()]+? \(#[0-9A-F]{6}\)"
_SPARE = ("#4A5560", "#1D4ED8", "#1F7A3D", "#8A4B12", "#6D28A8")


@dataclass(frozen=True)
class LookConflict:
    question: str
    options: list[str]  # two or three ready answers
    proposal: str  # the option that holds now; it is one of ``options``
    kind: str = ""  # "text", "room" or "refused"
    value: str = ""  # the colour in question
    keys: tuple[str, ...] = ()  # the string of each option, in order


def _in(value: str, palette: Palette) -> bool:
    roles = (palette.main, palette.second, palette.ground, palette.text)
    return any(colours.distance(value, r) < 12 for r in roles)


def accent_of(said: SaidColours, palette: Palette) -> str | None:
    """A further colour of theirs that can still be seen on the ground: for lines, badges and marks."""
    return next(
        (v for v in said.extras if not _in(v, palette) and colours.visible_on(v, palette.ground)),
        None,
    )


def _matches(key: str, words: Sequence[str], language: str, **fixed: str) -> bool:
    """One of ``words`` is the ready answer ``key``; a colour in it stands as "name (#RRGGBB)"."""
    pattern = re.escape(load_catalog().t(f"look.conflict.{key}", language))
    for slot in ("colour", "used", "other"):
        wanted = re.escape(fixed[slot]) if slot in fixed else _LABEL
        pattern = pattern.replace(re.escape("{" + slot + "}"), wanted)
    return any(re.search(pattern, w, re.IGNORECASE) for w in words)


def _is_answer(word: str, language: str) -> bool:
    return any(_matches(k, [word], language) for keys in _ANSWERS.values() for k in keys)


def _settled(conflict: LookConflict, words: Sequence[str], language: str) -> bool:
    label = colour_label(conflict.value, language)
    if any(_matches(k, words, language, colour=label) for k in _ANSWERS[conflict.kind]):
        return True
    # "use X instead of Y" has decided about Y too
    return conflict.kind == "room" and _matches("room_in", words, language, other=label)


def _wishes(look: LookPart) -> list[str]:
    """The words kept with the colours that are theirs: a palette they tapped, or left to us, is named and described
    in our words ("fresh white with a sea green"), and names no colour they asked for."""
    ours = look.palette is not None and look.colours.name == look.palette.name
    parts = _parts(look)
    return parts if look.colours.mark == "said" and not ours else []


def _parts(look: LookPart) -> list[str]:
    return [
        p for text in (look.colours.name, look.colours.description) for p in text.split("; ") if p
    ]


def look_conflicts(look: LookPart, said: list[str], *, language: str = "en") -> list[LookConflict]:
    """Call after ``read_look`` / ``read_said`` / ``with_palette``. ``said`` is what the person wrote about colours
    (their first message and the words in the colours box); the words kept in ``look.colours`` are read as well."""
    palette = look.palette
    if palette is None:
        return []
    kept = list(dict.fromkeys(w for w in (*said, *_parts(look)) if w))
    wishes = list(dict.fromkeys(w for w in (*said, *_wishes(look)) if w))
    # their answers to an earlier question are decisions, not new colour wishes
    asked = find_colours([w for w in wishes if not _is_answer(w, language)])
    t = load_catalog().t

    def say(key: str, **values: object) -> str:
        text = t(f"look.conflict.{key}", language, **values)
        return text[:1].upper() + text[1:]

    def name(value: str) -> str:
        return colour_label(value, language)

    out: list[LookConflict] = []

    def add(
        kind: str, value: str, question: str, keys: Sequence[str], now: str, **values: str
    ) -> None:
        options = [say(k, **values) for k in keys]
        out.append(LookConflict(question, options, say(now, **values), kind, value, tuple(keys)))

    if asked.text and colours.distance(asked.text, palette.text) >= 12:
        ground = asked.ground or palette.ground
        if colours.contrast(asked.text, ground) < colours.TEXT_MIN:
            c, g, u = name(asked.text), name(ground), name(palette.text)
            keep = "text_keep" if _in(asked.text, palette) else "text_plain"
            dark = colours.contrast(asked.text, _DARK) >= colours.TEXT_MIN
            question = say("text_q", colour=c, ground=g, used=u)
            other = "text_dark" if dark else "text_shade"
            add("text", asked.text, question, [keep, other], keep, colour=c, used=u)
    accent = accent_of(asked, palette)
    refused = list(asked.refused)
    for value in (asked.main, asked.second, *asked.extras):
        if value is None:
            continue
        c = name(value)
        if any(colours.same_family(value, r) for r in refused):
            now = "refused_in" if _in(value, palette) else "refused_out"
            keys = ["refused_out", "refused_in"]
            add("refused", value, say("refused_q", colour=c), keys, now, colour=c)
        elif value != accent and not _in(value, palette):
            values = {"colour": c, "other": name(palette.second)}
            question = say("room_q", colour=c)
            add("room", value, question, ["room_out", "room_in"], "room_out", **values)
    wanted = [v for v in (asked.main, asked.second, *asked.extras) if v]
    for value in refused:
        if any(colours.same_family(value, w) for w in wanted):
            continue  # said above
        if any(colours.distance(value, x) < 25 for x in (palette.main, palette.second)):
            c = name(value)
            keys = ["refused_other", "refused_in"]
            add("refused", value, say("refused_q", colour=c), keys, "refused_in", colour=c)
    return [x for x in out if not _settled(x, kept, language)]


def _rebuilt(palette: Palette, **changes: str) -> Palette:
    """The palette with these roles, readable again; a fill that could not be seen gets another ground."""
    roles: dict[str, object] = {**palette.model_dump(), **changes}
    for fill in ("main", "second"):
        if fill in changes:
            roles.pop(f"text_on_{fill}")
    ground = str(roles["ground"])
    if any(not colours.visible_on(changes[f], ground) for f in ("main", "second") if f in changes):
        fills = [str(roles["main"]), str(roles["second"])]
        ground = next(
            (g for g in (_LIGHT, _DARK) if all(colours.visible_on(f, g) for f in fills)), ground
        )
        roles["ground"] = ground
    if ground != palette.ground:
        roles.pop("card")
    return colours.palette_from(palette.name, roles) or palette


def _without(palette: Palette, value: str, refused: Sequence[str]) -> Palette:
    """The refused colour leaves the main and the second place; another takes it."""
    changes: dict[str, str] = {}
    for role, other in (("main", palette.second), ("second", palette.main)):
        if colours.distance(value, getattr(palette, role)) >= 25:
            continue
        changes[role] = next(
            c
            for c in _SPARE
            if colours.distance(c, other) >= 25
            and not any(colours.same_family(c, r) for r in (value, *refused))
        )
    return _rebuilt(palette, **changes) if changes else palette


def _apply(key: str, value: str, palette: Palette, refused: Sequence[str]) -> Palette:
    if key == "text_dark":
        return _rebuilt(palette, ground=_DARK, text=value, quiet_text=value)
    if key == "text_shade":
        return _rebuilt(palette, text=value)  # the repair moves only its lightness
    if key in ("room_in", "refused_in") and not _in(value, palette):
        return _rebuilt(palette, second=value)
    if key in ("refused_out", "refused_other"):
        return _without(palette, value, refused)
    return palette  # keeping what holds


def settle_conflict(
    look: LookPart,
    said: list[str],
    question: str,
    answer: str,
    *,
    word: str = "",
    language: str = "en",
) -> LookPart | None:
    """Their answer to one of ``look_conflicts``: the palette follows and the colour line says what holds now. An answer
    in their own words counts when it names a colour. None when there is no such question or nothing to read."""
    conflict = next(
        (c for c in look_conflicts(look, said, language=language) if c.question == question), None
    )
    palette = look.palette
    if conflict is None or palette is None:
        return None
    text = " ".join(answer.split()).rstrip(".")
    if text in conflict.options:
        key = conflict.keys[conflict.options.index(text)]
        built = _apply(key, conflict.value, palette, find_colours(said).refused)
        decided = text
    elif find_colours([answer]).named:
        built = words_over_palette(answer, palette) or palette
        decided = load_catalog().t(
            "look.conflict.decided", language, option=conflict.options[0], answer=text
        )
    else:
        return None
    out = look.model_copy(deep=True)
    out.palette = built
    out.dark = colours.luminance(built.ground) < 0.18
    earlier = [p for p in _parts(look) if _is_answer(p, language)]
    out.colours.name = "; ".join(dict.fromkeys([*earlier, decided]))
    out.colours.description = ""
    out.colours.mark = "said"
    if word and word not in out.colours.words:
        out.colours.words.append(word)
    accent = accent_of(find_colours([w for w in said if not _is_answer(w, language)]), built)
    if accent is not None:
        out.colours.description = load_catalog().t(
            "look.accent", language, colour=colour_label(accent, language)
        )
    return out


__all__ = ["LookConflict", "accent_of", "look_conflicts", "settle_conflict"]
