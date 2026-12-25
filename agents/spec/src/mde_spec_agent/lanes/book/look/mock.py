"""The answer without a model: the person's colours, typefaces of the list, plain shapes. Three numbers give three looks
that are far apart, and far from the looks it is told to stay away from."""

from __future__ import annotations

import json
import re
from typing import Any, get_args

from mde_spec_agent.lanes.book.look.schema import (
    ColourRow,
    FontRow,
    LookIn,
    LookOut,
    MotionRow,
    PairRow,
    PartKey,
    PartRow,
    SpoilerRow,
)
from mde_spec_core.book.distance import distance
from mde_spec_core.book.look_colours import is_dark, tidy
from mde_spec_core.book.typefaces import SYSTEM, WESTERN, nearest_weight, typeface

SIZES = {"display": 38, "title": 28, "heading": 21, "body": 17, "label": 17, "small": 14, "number": 19}  # fmt: skip
WEIGHTS = {"display": 700, "title": 700, "heading": 600, "body": 400, "label": 600, "small": 400, "number": 600}  # fmt: skip
CORNERS = (14, 28, 0, 7, 21, 32, 4)  # the first three are as far apart as counts
KINDS = ("serif", "display", "sans", "slab", "handwriting", "mono")
QUIET_KINDS = ("sans", "serif", "slab")  # for running text


def mixed(a: str, b: str, share: float) -> str:
    """``share`` of a in b."""
    parts = (
        round(int(a[i : i + 2], 16) * share + int(b[i : i + 2], 16) * (1 - share))
        for i in (1, 3, 5)
    )
    return "#" + "".join(f"{v:02X}" for v in parts)


def _families(given: LookIn) -> list[str]:
    """The names of the list. Families with a single weight, and those made above all for a script this app may not need,
    stand last."""
    names = [line.partition(" (")[0].strip() for line in given.letters.splitlines()]
    known = [x for n in names if (x := typeface(n))]
    return [x.name for x in sorted(known, key=lambda x: (sum(s not in WESTERN for s in x.scripts), len(x.weights) < 3))]  # fmt: skip


def _pairs(families: list[str], turn: int) -> list[tuple[str, str]]:
    """Title and body for each kind of letters, beginning with another kind each time."""
    by: dict[str, list[str]] = {}
    for f in families:
        known = typeface(f)
        by.setdefault(known.kind if known else "sans", []).append(f)
    quiet = [f for k in QUIET_KINDS for f in by.get(k, [])] or families or [SYSTEM]
    kinds = [k for k in KINDS if k in by]
    out = []
    for n in range(max(len(kinds), 1) * 3):
        kind = kinds[(turn + n) % len(kinds)] if kinds else ""
        titles = by.get(kind) or [SYSTEM]
        out.append((titles[(n // max(len(kinds), 1)) % len(titles)], quiet[(turn * 3 + n) % len(quiet)]))  # fmt: skip
    return out


def _palette(given: LookIn) -> dict[str, str]:
    return {r: tidy(c) for r, c in re.findall(r"(\w+) (#[0-9A-Fa-f]{6})\b", given.palette)}


def _grounds(given: LookIn, own: dict[str, str]) -> dict[str, str]:
    """Look 1 keeps the ground of the person's colours, 2 tints it, 3 turns it over unless a rule holds it."""
    ground, main = own.get("ground", "#FFFFFF"), own.get("main", "#2E4A62")
    second, text = own.get("second", "#7A5230"), own.get("text", "#1B1B1B")
    if given.number == 1:
        return {**own, "ground": ground, "main": main, "second": second, "text": text}
    dark = given.tone == "dark" or (not given.tone and is_dark(ground))
    if given.number == 3 and not given.tone:
        dark = not dark
    tint = second if given.number == 2 else main
    floor = (
        mixed(tint, "#0A0A0A", 0.4 if given.tone else 0.22)
        if dark
        else mixed(tint, "#FFFFFF", 0.16)
    )
    letters = mixed(tint, "#FFFFFF", 0.08) if dark else mixed(tint, "#101010", 0.18)
    return {"ground": floor, "text": letters, "main": main, "second": mixed(second, text, 0.6) if given.number == 2 else second}  # fmt: skip


def _away(given: LookIn) -> list[dict[str, Any]]:
    out = []
    for line in given.stay_away.splitlines():
        try:
            out.append(json.loads(line))
        except ValueError:
            continue
    return out


def handle(given: LookIn) -> LookOut:
    own = _palette(given)
    colours = _grounds(given, own)
    other = _grounds(given.model_copy(update={"number": 2 if given.number != 2 else 3, "tone": given.tone or ("dark" if is_dark(colours["ground"]) else "light")}), own)  # fmt: skip
    away, turn = _away(given), given.number - 1
    # number 1 to 3 begin at another kind of letters and other corners; the memory moves them on until they are far enough
    choices = [
        (title, body, CORNERS[(turn + n) % len(CORNERS)])
        for n in range(len(CORNERS))
        for title, body in _pairs(_families(given), turn)
    ]

    def far(c: tuple[str, str, int]) -> float:
        mine = {"colours": colours, "typefaces": {"title": c[0], "body": c[1]}, "corners": c[2]}
        return min((distance(mine, x) for x in away), default=1.0)

    title, body, corners = max(choices, key=far) if away else choices[0]
    name = given.idea.partition(":")[0].strip().strip("“”") or f"Look {given.number}"
    sentence = given.idea.partition(":")[2].strip().splitlines()[0:1]
    idea = sentence[0] if sentence and sentence[0] else name
    fonts = []
    for pair, (big, small) in (("first", (title, body)), ("second", (title, SYSTEM))):
        for role, points in SIZES.items():
            family = big if role in ("display", "title") else small
            fonts.append(FontRow(pair=pair, role=role, family=family, points=max(points, given.smallest), weight=nearest_weight(family, WEIGHTS[role]), line_height=1.15 if points > 24 else 1.35, note="numbers of one width" if role == "number" else ""))  # type: ignore[arg-type]  # fmt: skip
    rows = [ColourRow(set=s, role=r, hex=c[r], used_for="") for s, c in (("first", colours), ("other", other)) for r in ("ground", "card", "text", "main", "second") if r in c]  # type: ignore[arg-type]  # fmt: skip
    form = "square corners" if corners < 2 else f"corners of {corners} points"
    return LookOut(
        idea=idea,
        name=name,
        first_sight="",
        colours=rows,
        shares="ground about 85%, main at most 10%, second at most 5%",
        other_name="The other ground",
        pairs=[
            PairRow(pair="first", name=f"{title} with {body}", why="titles and reading text look different at once"),
            PairRow(pair="second", name=f"{title} with the letters of the phone", why="reading text as the person knows it from the phone"),
        ],
        fonts=fonts,
        shapes=f"{form[0].upper()}{form[1:]} everywhere, the same on buttons, pictures and fields",
        corner_points=corners,
        spacing="8 points inside a row, 20 between groups, 36 between sections",
        spacing_points=(20, 24, 16)[given.number - 1] if 1 <= given.number <= 3 else 20,
        depth="thin lines and the card colour; no shadows",
        icons="the signs of the phone, one line weight, always with a word beside them",
        pictures="the app's own pictures; without one the first letter on the second colour",
        touch_feedback="a short tick when something was chosen or done",
        sound="none: the phone may be anywhere",
        motion=[
            MotionRow(what="a sheet comes up from below", why="one sees where it came from", how_fast="240 milliseconds, slower at the end", without_motion="it stands there at once"),
            MotionRow(what="a changed number is replaced", why="one notices the change", how_fast="180 milliseconds", without_motion="the new number stands there"),
        ],
        parts=[_part(p, form) for p in get_args(PartKey)],
        spoilers=[
            SpoilerRow(would_spoil="the main colour on titles and signs too", better="keep it for what can be touched now"),
            SpoilerRow(would_spoil="a card around every row", better="rows with a thin line between them"),
            SpoilerRow(would_spoil="a second typeface for titles beside this one", better="size and weight of the same family"),
        ],
    )  # fmt: skip


_PARTS = {
    "main_button": ("filled with main, words in label letters, 54 points high", "touched: a little darker; cannot be used now: disabled colours and a word why; waiting: its words stay, a small ring beside them"),
    "second_button": ("no ground, words in main, 48 points high", "touched: the ground gets the card colour; cannot be used now: quiet text"),
    "row": ("name left in body, number right, a line below, at least 56 points high", "touched: card colour; chosen: a mark in second at its left edge"),
    "card": ("card colour with a thin line around it, 16 points inside", "touched: only when it leads somewhere, then the line gets darker"),
    "picture": ("square in rows, full width on its own page", "loading: a quiet ground of the same size"),
    "field": ("what is asked stands above it, card colour, 50 points high", "typing: the line in main; wrong: the line in error and a sentence below"),
    "choice": ("all options beside each other, the chosen one filled with second", "cannot be used now: quiet text"),
    "bar": ("the main places at the foot, sign and word", "here: main; the others: quiet text"),
    "message": ("a ground in the colour of its meaning, one sentence, directly above what it is about", "it stays until the next touch"),
    "empty_state": ("one sentence and the one button that helps, in the upper half", "none"),
    "number": ("number letters, right-aligned so that they stand below each other", "changed: the new one replaces the old one"),
}  # fmt: skip


def _part(part: str, form: str) -> PartRow:
    looks, states = _PARTS[part]
    return PartRow(part=part, looks=f"{looks}; {form}", states=states)  # type: ignore[arg-type]
