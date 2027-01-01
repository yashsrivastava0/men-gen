"""A few colours of a writer grown into the full set of a look, light and dark, that can be read (prompt 16, section 6.2).

The writer decides what is a matter of taste: the ground, the text, the main and the second colour. Code decides what is
arithmetic: every other role, the dark side, and how light a colour must be until it can be read. So a look never fails
because a model cannot compute a contrast.

* A colour in ``keep`` is not moved in light: the person named it, or this look stays inside the chosen colours. In dark it
  may get lighter. When a kept fill cannot be seen well enough on the ground it stays **as a filled area** and is never used
  for letters or lines; its ``used_for`` begins with ``FILL_ONLY`` and gives the numbers.
* Every other colour keeps its hue and its strength and moves in lightness until the contrasts of ``book-limits.yaml`` hold.
"""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass
from functools import cache

from coloraide.everything import ColorAll as Color

from mde_spec_core.tokens import contrast_ratio, to_hex

from .limits import Contrast, limits
from .look_tables import MeaningTone, tables
from .looks import BUTTON_ROLES, COLOUR_ROLES, ColourUse, OwnColour

HEX = re.compile(r"^#[0-9A-Fa-f]{6}$")
WHITE, BLACK = "#FFFFFF", "#000000"
FILL_ONLY = "only as a filled area"
FILLS = ("main", "second")
MEANINGS = ("success", "warning", "error")
FLOORS = ("ground", "card")


# --------------------------------------------------------------------------------------------------------------- basics
def tidy(value: str) -> str:
    """``#RRGGBB`` in capitals, or "" for anything that is no colour."""
    text = value.strip()
    if not re.fullmatch(r"#?(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})", text):
        return ""
    return to_hex(text if text.startswith("#") else f"#{text}").upper()


@cache
def contrast(a: str, b: str) -> float:
    return contrast_ratio(a, b)


@cache
def _okhsl(colour: str) -> tuple[float, float, float]:
    h, s, light = Color(colour).convert("okhsl").coords(nans=False)
    return float(h) % 360, min(max(float(s), 0.0), 1.0), min(max(float(light), 0.0), 1.0)


@cache
def _hex(hue: float, strength: float, lightness: float) -> str:
    colour = Color("okhsl", [hue, min(max(strength, 0), 1), min(max(lightness, 0), 1)])
    return str(colour.convert("srgb").fit("srgb").to_string(hex=True)).upper()


def is_dark(colour: str) -> bool:
    return contrast(colour, WHITE) > contrast(colour, BLACK)


def holds(colour: str, on: Iterable[str], need: float) -> bool:
    return all(contrast(colour, x) >= need for x in on)


def moved(colour: str, on: Sequence[str], need: float) -> str:
    """The same hue and strength, moved away from the grounds until it can be read there; black or white when no lightness
    of this hue can."""
    if holds(colour, on, need):
        return colour
    hue, strength, light = _okhsl(colour)
    darker = not is_dark(on[0])
    for down in (darker, not darker):
        steps = range(int(light * 200), -1, -1) if down else range(int(light * 200) + 1, 201)
        for n in steps:
            found = _hex(hue, strength, n / 200)
            if holds(found, on, need):
                return found
    return max((WHITE, BLACK), key=lambda c: min(contrast(c, x) for x in on))


def letters_on(fill: str, wanted: str = "", need: float = 0.0) -> str:
    """The letters on a filled area: the wanted ones when they can be read, else white or a very dark tint of the fill."""
    need = need or tables().colours.aims.on_fill
    if wanted and contrast(wanted, fill) >= need:
        return wanted
    hue, strength, _ = _okhsl(fill)
    dark = _hex(hue, min(strength, 0.8), 0.13)
    for choice in (WHITE, dark, BLACK):
        if contrast(choice, fill) >= need:
            return choice
    return max((WHITE, BLACK), key=lambda c: contrast(c, fill))


def colour_distance(a: str, b: str) -> float:
    """How different two colours look (CIEDE2000)."""
    return float(Color(a).delta_e(Color(b), method="2000"))


# ----------------------------------------------------------------------------------------------------- one side of a look
def _stepped(colour: str, step: float) -> str:
    """A little lighter (or darker), the same hue."""
    hue, strength, light = _okhsl(colour)
    return _hex(hue, strength, light + step)


def _between(text: str, floors: Sequence[str], aim: float) -> str:
    """The text colour, as quiet as it may become on these floors."""
    hue, strength, light = _okhsl(text)
    if not is_dark(text):  # light letters that get darker look dirty with their full strength
        strength = min(strength, tables().colours.dark_quiet_strength)
    up = 1 if is_dark(text) else -1
    best = text
    for n in range(1, 200):
        next_one = _hex(hue, strength, light + up * n / 200)
        if not holds(next_one, floors, aim):
            break
        best = next_one
    return best


def _line(ground: str, text: str) -> str:
    want = tables().colours.line.contrast
    for n in range(1, 100):
        mixed = str(Color(ground).mix(Color(text), n / 100, space="oklab").convert("srgb").fit("srgb").to_string(hex=True)).upper()  # fmt: skip
        if contrast(mixed, ground) >= want:
            return mixed
    return text


def _meaning(name: str, main: str, floors: Sequence[str], tone: MeaningTone) -> tuple[str, str]:
    t = tables().colours
    base = t.meaning_hues[name]
    hue, strength, _ = _okhsl(main)
    gap = (hue - base + 180) % 360 - 180
    lean = max(-t.meaning_pull, min(t.meaning_pull, gap)) if strength > 0.1 else 0.0
    ground = _hex(base + lean, tone.strength, tone.ground)
    letters = moved(
        _hex(base + lean, tone.strength, tone.letters), [ground, *floors], t.aims.on_fill
    )
    return ground, letters


def one_side(given: Mapping[str, str], keep: Collection[str] = ()) -> dict[str, str]:
    """All roles for one side (light or dark) from ``ground``, ``text``, ``main``, ``second`` and what else is given."""
    t = tables().colours
    out = {k: tidy(v) for k, v in given.items() if tidy(v)}
    ground = out.setdefault("ground", WHITE)
    dark = is_dark(ground)
    out.setdefault("card", _stepped(ground, t.dark_card_step) if dark else _lighter(ground))
    floors = [ground, out["card"]]
    aim = t.aims_dark if dark else t.aims
    out["text"] = moved(out.get("text") or (WHITE if dark else BLACK), floors, aim.text)
    quiet = out.get("quiet_text", "")
    need = limits().contrast.text
    out["quiet_text"] = (
        quiet
        if quiet and holds(quiet, floors, need)
        else _between(out["text"], floors, aim.quiet_text)
    )
    out.setdefault("main", out["text"])
    out.setdefault("second", out["quiet_text"])
    for fill in FILLS:
        if fill not in keep:
            seen = holds(out[fill], floors, limits().contrast.controls)
            out[fill] = out[fill] if seen else moved(out[fill], floors, t.aims.controls)
        out[f"text_on_{fill}"] = letters_on(out[fill], out.get(f"text_on_{fill}", ""))
    out.setdefault("line", _line(ground, out["text"]))
    tone = t.meaning_dark if dark else t.meaning_light
    for name in MEANINGS:
        if name in keep and out.get(name):  # a colour that was chosen for this meaning stays
            out[f"text_on_{name}"] = letters_on(out[name])
        else:
            out[name], out[f"text_on_{name}"] = _meaning(name, out["main"], floors, tone)
    hue, strong, light = _okhsl(ground)
    # it takes the tone of the ground: a neutral grey on a warm or cold ground looks like a stain
    tint = min(max(strong * t.disabled_tint, 0.06), 0.3)
    grey = _hex(hue, tint, light + t.disabled_step if dark else light - t.disabled_step)
    out["disabled"] = grey
    out["text_on_disabled"] = moved(_between(out["text"], [grey], aim.on_fill), [grey], aim.on_fill)
    return {role: out[role] for role in COLOUR_ROLES}


def _lighter(ground: str) -> str:
    """A card on a light ground: white, or a shade darker where the ground is white already."""
    step = tables().colours.light_card_step
    return WHITE if contrast(ground, WHITE) >= 1.03 else _stepped(ground, -step)


def _tint(light: Mapping[str, str]) -> tuple[float, float]:
    """The hue of the night: that of the letters, which are dark already, else that of the ground. A yellow at night looks
    like mud, so it turns brown."""
    low, high, brown = tables().colours.muddy_hues
    for role in ("text", "ground"):
        hue, strength, _ = _okhsl(light[role])
        if strength >= 0.06:
            return (brown if low < hue < high else hue), strength
    return 0.0, 0.0


def dark_side(light: Mapping[str, str], dark_ground: str = "", said: Collection[str] = ()) -> dict[str, str]:  # fmt: skip
    """The dark side of a finished light one: a night in the hue of its letters, the same main and second colour, lighter
    until they can be read. A look whose own ground is dark stays as it is; only its kept fills get lighter. A colour the
    person named (``said``) gets only as much lighter as it must: "dark green, like my shop door" is no bright green at
    night."""
    t = tables().colours
    if is_dark(light["ground"]):
        floors = {k: light[k] for k in ("ground", "card", "text", "quiet_text", "line")}
    else:
        hue, strength = _tint(light)
        ground = tidy(dark_ground)
        if not ground or not is_dark(ground):
            ground = _hex(hue, min(strength, t.dark_ground.strength), t.dark_ground.lightness)
        text = _hex(hue, min(strength, t.dark_text.strength), t.dark_text.lightness)
        floors = {"ground": ground, "card": _stepped(ground, t.dark_card_step), "text": text}
    on = [floors["ground"], floors["card"]]
    fills = {fill: _at_night(light, fill, on, named=fill in said) for fill in FILLS}
    return one_side({**floors, **fills}, keep=FILLS)


def _at_night(light: Mapping[str, str], fill: str, on: Sequence[str], *, named: bool) -> str:
    t = tables().colours
    if named:
        return moved(light[fill], on, limits().contrast.controls)
    colour, own = light[fill], [light[f] for f in FLOORS]
    if holds(colour, on, t.aims_dark.controls) and (fill == "main" or holds(colour, own, t.aims.controls)):  # fmt: skip
        return colour
    return _fill_at_night(colour, light, on)


def _strong_at_night(colour: str, light: Mapping[str, str], on: Sequence[str]) -> str:
    """The same colour when it can be seen at night as it is."""
    seen = holds(colour, on, tables().colours.aims_dark.controls)
    return colour if seen else _fill_at_night(colour, light, on)


def _fill_at_night(colour: str, light: Mapping[str, str], on: Sequence[str]) -> str:
    t = tables().colours
    own = [light[f] for f in FLOORS]
    if is_dark(own[0]):  # the look is dark by itself: only as much lighter as it must be
        return moved(colour, on, limits().contrast.controls)
    hue, strength, lightness = _okhsl(colour)
    start = _hex(hue, min(strength, t.dark_fill.strength), min(lightness, t.dark_fill.lightness))
    return moved(start, on, t.aims_dark.controls)


# --------------------------------------------------------------------------------------------------------- the whole set
def grow(
    given: Mapping[str, str], *, keep: Collection[str] = (), said: Collection[str] = (), used_for: Mapping[str, str] | None = None
) -> list[ColourUse]:  # fmt: skip
    """All roles in light and dark. ``given``: role -> hex, also ``dark_ground``. ``said``: the roles whose colour the person
    named (they are kept as well, and at night get only as much lighter as they must). ``used_for``: the writer's own words for a role."""
    kept = {*keep, *said}
    light = one_side({k: v for k, v in given.items() if k in COLOUR_ROLES}, keep=kept)
    dark = dark_side(light, given.get("dark_ground", ""), said)
    told = {**tables().colours.used_for, **{k: v for k, v in (used_for or {}).items() if v}}
    out: list[ColourUse] = []
    for role in COLOUR_ROLES:
        use = told.get(role, "")
        if role in FILLS:
            low = min(contrast(light[role], light[f]) for f in FLOORS)
            if low < limits().contrast.controls:
                use = _fill_only(role, low, use)
        out.append(ColourUse(role=role, light=light[role], dark=dark[role], used_for=use, said=role in said))  # fmt: skip
    if button := tidy(given.get("button", "")):
        day = [light[f] for f in FLOORS]
        if not holds(button, day, limits().contrast.controls):
            button = moved(button, day, tables().colours.aims.controls)
        night = _strong_at_night(button, light, [dark[f] for f in FLOORS])
        fills = (button, night), (letters_on(button), letters_on(night))
        out += [ColourUse(role=role, light=a, dark=b, used_for=told.get(role, "")) for role, (a, b) in zip(BUTTON_ROLES, fills, strict=True)]  # fmt: skip
    return out


def own_colour(name: str, value: str, used_for: str, colours: Sequence[ColourUse]) -> OwnColour | None:  # fmt: skip
    """A colour only this look has, with its night and the letters that can be read on it."""
    day = tidy(value)
    by = {c.role: c for c in colours}
    if not day or not name.strip() or "ground" not in by:
        return None
    light = {role: c.light for role, c in by.items()}
    night = day
    if not is_dark(light["ground"]):
        if is_dark(day):
            night = _strong_at_night(day, light, [by[f].dark for f in FLOORS if f in by])
        else:  # a pale area turns into a dark one of its own hue, a little above the ground of the night
            t = tables().colours
            hue, strength, _ = _okhsl(day)
            most = max(t.dark_ground.strength, 0.35)
            night = _hex(hue, min(strength, most), t.dark_ground.lightness + 2 * t.dark_card_step)
    return OwnColour(name=name.strip(), light=day, dark=night, letters_light=letters_on(day, light.get("text", "")), letters_dark=letters_on(night, by["text"].dark if "text" in by else ""), used_for=used_for.strip())  # fmt: skip


def _fill_only(role: str, low: float, use: str) -> str:
    need = limits().contrast.controls
    return (
        f"{FILL_ONLY} with text_on_{role} on it and a thin line in text around it, never as letters or signs on ground or "
        f"card: in light it has {low:.1f} to 1 there and {need:g} are needed; letters that would be in it are written in "
        f"text" + (f". {use[0].upper()}{use[1:]}" if use else "")
    )


def fill_only(use: ColourUse | None) -> bool:
    """Is this colour kept although it cannot be seen well enough as letters or lines?"""
    return use is not None and use.used_for.startswith(FILL_ONLY)


# --------------------------------------------------------------------------------------------------------- what must hold
@dataclass(frozen=True)
class Weak:
    """A pair that cannot be read or seen well enough."""

    role: str
    on: str
    side: str  # light, dark
    ratio: float
    need: float


def _pairs(need: Contrast) -> list[tuple[str, str, float]]:
    out = [(role, on, need.text) for role in ("text", "quiet_text") for on in FLOORS]
    out += [(f"text_on_{x}", x, need.text) for x in (*FILLS, "button", *MEANINGS)]
    # nobody has to read a switched-off button to use the app, but it must be found: large text
    out.append(("text_on_disabled", "disabled", need.large_text))
    return out + [(role, on, need.controls) for role in (*FILLS, "button") for on in FLOORS]


def weak_pairs(colours: Sequence[ColourUse], need: Contrast | None = None) -> list[Weak]:
    """Every pair of the set that is too weak. A role that is not there is not judged here."""
    by = {c.role: c for c in colours}
    out: list[Weak] = []
    for role, on, wanted in _pairs(need or limits().contrast):
        a, b = by.get(role), by.get(on)
        if a is None or b is None:
            continue
        for side, fg, bg in (("light", a.light, b.light), ("dark", a.dark, b.dark)):
            if side == "light" and on in FLOORS and fill_only(a):
                continue
            if not tidy(fg) or not tidy(bg):
                out.append(Weak(role, on, side, 0.0, wanted))
            elif (ratio := contrast(fg, bg)) < wanted:
                out.append(Weak(role, on, side, round(ratio, 2), wanted))
    return out
