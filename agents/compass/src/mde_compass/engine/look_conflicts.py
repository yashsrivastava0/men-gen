"""What their words ask for and the palette cannot give (prompt 14, 3.4: nothing is changed in silence): letters that
could not be read, more colours than there are places, a colour they also refused. Plain sentences for "Please check
these", with what was taken already and the other ways. The third colour that does have a place is found here too."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.package import LookPart, Palette
from mde_compass.engine import look_colours as colours
from mde_compass.engine.look_words import SaidColours, colour_label, find_colours

_DARK = "#121317"


@dataclass(frozen=True)
class LookConflict:
    question: str
    options: list[str]  # two or three ready answers
    proposal: str  # the option that holds now; it is one of ``options``


def _in(value: str, palette: Palette) -> bool:
    roles = (palette.main, palette.second, palette.ground, palette.text)
    return any(colours.distance(value, r) < 12 for r in roles)


def accent_of(said: SaidColours, palette: Palette) -> str | None:
    """A further colour of theirs that can still be seen on the ground: for lines, badges and marks."""
    return next(
        (v for v in said.extras if not _in(v, palette) and colours.visible_on(v, palette.ground)),
        None,
    )


def look_conflicts(look: LookPart, said: list[str], *, language: str = "en") -> list[LookConflict]:
    """Call after ``read_look`` / ``read_said`` / ``with_palette``. ``said`` is what the person wrote about colours
    (their first message and the words in the colours box); the words kept in ``look.colours`` are read as well."""
    palette = look.palette
    if palette is None:
        return []
    words: Sequence[str] = list(
        dict.fromkeys(w for w in (*said, look.colours.name, look.colours.description) if w)
    )
    asked = find_colours(words)
    t = load_catalog().t

    def say(key: str, **values: object) -> str:
        text = t(f"look.conflict.{key}", language, **values)
        return text[:1].upper() + text[1:]

    def name(value: str) -> str:
        return colour_label(value, language)

    out: list[LookConflict] = []
    if asked.text and colours.distance(asked.text, palette.text) >= 12:
        ground = asked.ground or palette.ground
        if colours.contrast(asked.text, ground) < colours.TEXT_MIN:
            c, g, u = name(asked.text), name(ground), name(palette.text)
            keep = say("text_keep" if _in(asked.text, palette) else "text_plain", colour=c, used=u)
            options = [keep]
            if colours.contrast(asked.text, _DARK) >= colours.TEXT_MIN:
                options.append(say("text_dark", colour=c))
            else:
                options.append(say("text_shade", colour=c))
            out.append(LookConflict(say("text_q", colour=c, ground=g, used=u), options, keep))
    accent = accent_of(asked, palette)
    refused = list(asked.refused)
    for value in (asked.main, asked.second, *asked.extras):
        if value is None:
            continue
        c = name(value)
        if any(colours.same_family(value, r) for r in refused):
            use, leave = say("refused_in", colour=c), say("refused_out", colour=c)
            now = use if _in(value, palette) else leave
            out.append(LookConflict(say("refused_q", colour=c), [leave, use], now))
        elif value != accent and not _in(value, palette):
            leave = say("room_out", colour=c)
            swap = say("room_in", colour=c, other=name(palette.second))
            out.append(LookConflict(say("room_q", colour=c), [leave, swap], leave))
    wanted = [v for v in (asked.main, asked.second, *asked.extras) if v]
    for value in refused:
        if any(colours.same_family(value, w) for w in wanted):
            continue  # said above
        if any(colours.distance(value, x) < 25 for x in (palette.main, palette.second)):
            c = name(value)
            keep, other = say("refused_in", colour=c), say("refused_other", colour=c)
            out.append(LookConflict(say("refused_q", colour=c), [other, keep], keep))
    return out


__all__ = ["LookConflict", "accent_of", "look_conflicts"]
