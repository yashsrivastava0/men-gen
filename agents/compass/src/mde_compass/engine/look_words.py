"""Colours said in words (prompt 14, 3.3 and 3.4): which colours the person named, and one readable palette built round
exactly those. A hex value is kept to the digit; only the colours we add round it are moved to make text readable. A colour
they refused never comes back in what we add. Works without a model."""

from __future__ import annotations

import colorsys
import re
from collections.abc import Sequence
from dataclasses import dataclass, replace

from mde_compass.catalog.look import look_data
from mde_compass.domain.package import Palette
from mde_compass.engine import look_colours as colours
from mde_compass.engine.look_wire import PaletteRow

_HEX = re.compile(r"#(?:[0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})(?![0-9A-Za-z])")
_CLAUSES = re.compile(r"[.;,!?।\n]+|\bbut\b|\bलेकिन\b", re.IGNORECASE)
_DEVANAGARI = "\u0900-\u097f"
_LIGHT_GROUNDS = ("#FAFAF8", "#FFFFFF", "#EFEDE8")
_DARK_GROUNDS = ("#121317", "#000000")
_NEAR = 30.0


@dataclass(frozen=True)
class SaidColours:
    main: str | None = None
    second: str | None = None
    ground: str | None = None
    refused: tuple[str, ...] = ()
    text: str | None = None  # asked for the writing
    extras: tuple[str, ...] = ()  # named beyond the main and the second colour
    button: str | None = None  # asked for the buttons: it is the main colour, whatever they tapped

    @property
    def named(self) -> bool:
        return bool(self.main or self.ground or self.text)


def _is_dark(colour: str) -> bool:
    return colours.luminance(colour) < 0.18


def _near(colour: str, refused: Sequence[str]) -> bool:
    return any(colours.distance(colour, r) < _NEAR for r in refused)


def _names_in(clause: str) -> list[tuple[int, int, str]]:
    """``(start, end, value)`` of every colour name, the longest word first ("navy blue" before "blue")."""
    words = look_data().colour_words
    shades = dict.fromkeys(words.darker, -0.12) | dict.fromkeys(words.lighter, 0.16)
    found: list[tuple[int, int, str]] = []
    for name in sorted(words.names, key=len, reverse=True):
        edge = rf"(?<![\w{_DEVANAGARI}]){re.escape(name)}(?![\w{_DEVANAGARI}])"
        for match in re.finditer(edge, clause, re.IGNORECASE):
            start, end = match.span()
            if any(start < e and s < end for s, e, _ in found):
                continue
            value = words.names[name]
            before = clause[:start].split()
            if before and before[-1].lower() in shades:
                value = colours.shift_lightness(value, shades[before[-1].lower()])
            found.append((start, end, value))
    return sorted(found)


def _background_of(clause: str, found: Sequence[tuple[int, int, str]]) -> int | None:
    """Where the colour starts that "background" is said of: the one standing closest to that word."""
    word = look_data().colour_words.background.search(clause)
    if word is None or not found:
        return None
    return min(found, key=lambda f: max(word.start() - f[1], f[0] - word.end()))[0]


def _beside(
    words: re.Pattern[str], clause: str, found: Sequence[tuple[int, int, str]]
) -> int | None:
    """Where the colour starts that stands right beside one of ``words`` ("black letters", "the button dark green")."""
    near: list[tuple[int, int]] = []
    for word in words.finditer(clause):
        for start, end, _ in found:
            gap = max(word.start() - end, start - word.end())
            if gap <= 12:
                near.append((gap, start))
    return min(near)[1] if near else None


def colour_label(value: str, language: str) -> str:
    """ "yellow (#FFFF00)": the closest name in the person's script, and the exact value."""
    names = look_data().colour_words.names
    hindi = language == "hi"
    fitting = [(n, v) for n, v in names.items() if (not n.isascii()) == hindi]
    name, _ = min(fitting, key=lambda x: colours.distance(value, x[1]))
    return f"{name} ({value})"


def find_colours(sentences: Sequence[str]) -> SaidColours:
    """What was named, what of it is the background, what was refused. A hex value wins over a name."""
    words = look_data().colour_words
    wanted: list[tuple[int, str]] = []  # rank (lower first), value
    ground: str | None = None
    refused: list[str] = []
    text: str | None = None
    button: str | None = None
    exact_text = False
    for sentence in sentences:
        for clause in _CLAUSES.split(sentence):
            hexes = [
                (m.start(), m.end(), colours.parse_hex(m.group())) for m in _HEX.finditer(clause)
            ]
            found = [(s, e, v) for s, e, v in hexes if v] or _names_in(clause)
            is_main = bool(words.main.search(clause))
            keeping = bool(words.refuse_unless.search(clause))
            behind = _background_of(clause, found)
            written = _beside(words.text, clause, found)
            pressed = _beside(words.button, clause, found)
            for start, end, value in found:
                if not keeping and (
                    words.refuse_before.search(clause[:start])
                    or words.refuse_after.search(clause[end:])
                ):
                    refused.append(value)
                elif start == written:
                    if text is None or (hexes and not exact_text):  # a hex value wins over a name
                        text, exact_text = value, bool(hexes)
                elif start == behind:
                    ground = ground or value
                else:
                    if start == pressed and button is None:
                        button = value
                    rank = (0 if hexes else 2) + (0 if is_main or start == pressed else 1)
                    wanted.append((rank, value))
    ordered = [v for _, v in sorted(wanted, key=lambda x: x[0])]
    # white or cream beside another colour is the background, not the main colour
    if len(ordered) > 1 and ground is None:
        pale = next((v for v in ordered if colours.luminance(v) > 0.75), None)
        if pale is not None and any(colours.luminance(v) <= 0.75 for v in ordered):
            ground = pale
            ordered.remove(pale)
    # a writing colour that is a real colour and cannot be read on their ground can still fill buttons
    unread = text is not None and colours.contrast(text, ground or "#FFFFFF") < colours.TEXT_MIN
    if (
        not ordered
        and text
        and unread
        and all(colours.distance(text, x) > 30 for x in ("#FFFFFF", "#000000"))
    ):
        ordered = [text]
    distinct: list[str] = []
    for value in ordered:
        if all(colours.distance(value, v) >= 20 for v in distinct):
            distinct.append(value)
    main = distinct[0] if distinct else None
    second = distinct[1] if len(distinct) > 1 else None
    return SaidColours(
        main, second, ground, tuple(dict.fromkeys(refused)), text, tuple(distinct[2:]), button
    )


def _second_for(main: str, row: PaletteRow, refused: Sequence[str]) -> str:
    offered = colours.parse_hex(row.second)
    r, g, b = (int(main[i : i + 2], 16) / 255 for i in (1, 3, 5))
    h, light, s = colorsys.rgb_to_hls(r, g, b)
    turned = [
        "#" + "".join(f"{round(v * 255):02X}" for v in colorsys.hls_to_rgb((h + t) % 1, light, s))
        for t in (0.45, 0.25, 0.65)
    ]
    for candidate in [*([offered] if offered else []), *turned, "#4A5560", "#8A6D3B"]:
        if colours.distance(candidate, main) >= 25 and not _near(candidate, refused):
            return candidate
    return "#4A5560"


def round_said(
    said: SaidColours, rows: Sequence[PaletteRow], *, name: str, dark: bool | None = None
) -> Palette | None:
    """One checked palette round what was said. ``rows`` lend the surroundings, the closest in main colour first;
    ``dark`` asks for a dark or a light ground when the person named none. None only when no row is usable."""
    usable = [r for r in rows if colours.parse_hex(r.main) and colours.parse_hex(r.ground)]
    if said.main is not None:
        usable.sort(key=lambda r: colours.distance(str(colours.parse_hex(r.main)), str(said.main)))
    # without a named main colour the rows themselves give it: never one that was refused
    loose: Palette | None = None
    for row in usable:
        main = said.main or str(colours.parse_hex(row.main))
        if said.main is None and _near(main, said.refused):
            continue
        second = said.second or _second_for(main, row, said.refused)
        own = str(colours.parse_hex(row.ground))
        if said.ground is not None:
            grounds = [said.ground]
        else:
            wants = _is_dark(own) if dark is None else dark
            spare = (*(_DARK_GROUNDS if wants else _LIGHT_GROUNDS), *_LIGHT_GROUNDS, *_DARK_GROUNDS)
            grounds = [own, *spare] if _is_dark(own) == wants else list(spare)
            grounds = [g for g in grounds if not _near(g, said.refused)] or grounds
        for ground in grounds:
            if not colours.visible_on(main, ground):
                continue
            lent = row.model_dump() if ground == own else {}
            if said.text and colours.contrast(said.text, ground) >= colours.TEXT_MIN:
                lent = {**lent, "text": said.text, "card": ground}
            roles = colours.repair({**lent, "ground": ground, "main": main, "second": second})
            if roles is None or roles["main"] != main:
                continue
            palette = Palette(name=name, **roles)
            if said.second is None or roles["second"] == said.second:
                return palette
            loose = loose or palette
    if (
        loose is None and said.ground is not None
    ):  # their background and main colour cannot go together
        return round_said(replace(said, ground=None), rows, name=name, dark=dark)
    return loose


def demanded_colour(sentences: Sequence[str]) -> str | None:
    """The colour they insist the app has: a hex value, or a name in a sentence about the look. A doubt demands nothing."""
    rules = look_data().said
    wanted: list[str] = []
    for sentence in sentences:
        if rules.hedge.search(sentence):
            continue
        if _HEX.search(sentence) or rules.demand_cues.search(sentence):
            wanted.append(sentence)
    return find_colours(wanted).main if wanted else None


def words_over_palette(text: str, tapped: Palette) -> Palette | None:
    """Their words under a palette they tapped. The palette stays: an added colour becomes the second one, the main one
    changes only when the words replace it, name the buttons or refuse it, the ground only when they name it. None when
    nothing has to change."""
    said = find_colours([text])
    rules = look_data().said
    main, second, ground = tapped.main, tapped.second, tapped.ground
    exact = bool(_HEX.search(text))  # a hex value means exactly that colour, not one like it
    for value in (said.main, said.second):
        if (
            value is None
            or value == said.button
            or any(
                colours.distance(value, c) < 6 if exact else colours.same_family(value, c)
                for c in (tapped.main, tapped.second)
            )
        ):
            continue  # already there
        replaces = value == said.main and (
            bool(rules.main_change.search(text))
            or (
                not rules.addition.search(text)
                and bool(rules.own_colour.search(text) or _HEX.search(text))
            )
        )
        if replaces:
            main = value
        else:
            second = value
    if said.ground and colours.distance(said.ground, ground) >= 3:
        ground = said.ground

    def unwanted(value: str) -> bool:
        return any(colours.same_family(value, r) or _near(value, [r]) for r in said.refused)

    if said.button and colours.distance(said.button, main) >= 6:
        main, second = said.button, main  # what was the main colour stays, beside the buttons
    if unwanted(main):
        main, second = (second, main) if not unwanted(second) else (main, second)
    if unwanted(second) or colours.distance(main, second) < 20:
        second = _second_for(main, PaletteRow(name=tapped.name, second=tapped.second), said.refused)
    wanted = said.text
    if wanted and (
        colours.contrast(wanted, ground) < colours.TEXT_MIN
        or colours.distance(wanted, tapped.text) < 6
    ):
        wanted = None  # unreadable is told to them (look_conflicts); already there needs nothing
    if (main, second, ground) == (tapped.main, tapped.second, tapped.ground) and not wanted:
        return None
    if not colours.visible_on(main, ground):
        ground = tapped.ground
    roles: dict[str, object] = tapped.model_dump()
    roles |= {"main": main, "second": second, "ground": ground}
    if ground != tapped.ground:
        roles.pop("card")
    if main != tapped.main:
        roles.pop("text_on_main")
    if second != tapped.second:
        roles.pop("text_on_second")
    if wanted:
        roles |= {"text": wanted, "card": ground}
    return colours.palette_from(tapped.name, roles)


__all__ = [
    "SaidColours",
    "colour_label",
    "demanded_colour",
    "find_colours",
    "round_said",
    "words_over_palette",
]
