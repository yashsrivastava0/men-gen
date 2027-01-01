"""From the answer about a look to its record. Taste stays the writer's; code does what is arithmetic: the full set of
colours, weights a typeface really has, the smallest letters, who writes the scripts a typeface lacks. What code had to
change, and what is missing, comes back as questions for the second writing."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import get_args

from mde_spec_agent.lanes.book.look.schema import PART_NAMES, FontRow, LookOut, PartKey
from mde_spec_core.book.builder import MOTION_MAX, fit_motion, own_name
from mde_spec_core.book.look_colours import contrast, grow, is_dark, own_colour, tidy
from mde_spec_core.book.look_tables import empty_words_in
from mde_spec_core.book.looks import (
    TEXT_ROLES,
    ColourUse,
    FontPair,
    FontUse,
    Look,
    LookIdea,
    LookMotion,
    LookPart,
    Spoiler,
)
from mde_spec_core.book.typefaces import (
    SYSTEM,
    families_for,
    missing_scripts,
    nearest_weight,
    stand_in_note,
    stand_ins,
    typeface,
)

EXACT = ("ground", "card", "text", "main", "second")
STATUS = (
    "success",
    "warning",
    "error",
)  # agent 1 checks these for contrast against its own grounds
# a role nobody wrote: whose family it takes and how large it is beside the reading text
_LIKE: dict[str, tuple[tuple[str, ...], float]] = {
    "display": (("title", "heading", "body"), 2.2),
    "title": (("display", "heading", "body"), 1.7),
    "heading": (("title", "body"), 1.25),
    "body": (("label", "small", "title"), 1.0),
    "label": (("body",), 1.0),
    "small": (("body",), 0.82),
    "number": (("body",), 1.1),
}
BODY_POINTS = 17
OWN_MAX = 8  # more colours than this nobody keeps apart
EMPTY_WORDS_MAX = 2  # in a whole look; one in the idea is one too many


@dataclass(frozen=True)
class Wishes:
    """What the person fixed, in a form code can hold."""

    palette: Mapping[str, str] = field(default_factory=dict)
    named: Mapping[str, str] = field(default_factory=dict)  # role -> colour the person named
    rule: bool = False  # the style or the colours: all looks stay inside
    colours_rule: bool = False
    left_open: bool = False  # nothing was chosen
    tone: str = ""  # "light" or "dark" when a rule of the person holds the ground
    smallest: int = 0
    scripts: tuple[str, ...] = ("Latin",)
    spoken: str = ""  # the person's own sentences: their words are theirs


def look_record(
    number: int, relation: str, idea: LookIdea, out: LookOut, wishes: Wishes, *, exact: bool
) -> tuple[Look, list[str]]:  # fmt: skip
    """The look, and what its writer should settle in a second writing. ``exact``: the colours of the person's palette as
    they are, in every writing: one of the three looks shows what the person chose."""
    asks: list[str] = []
    fonts = _fonts(out, wishes, asks)
    colours = _colours(out, "first", wishes, exact, asks)
    own = [own_colour(own_name(c.name), c.hex, c.used_for, colours) for c in out.own_colours[:OWN_MAX]]  # fmt: skip
    if exact and (
        notice := wishes.palette.get("notice")
    ):  # the fourth status colour has no role of its own
        own = [c for c in own if c and c.name != "notice"][: OWN_MAX - 1]
        if added := own_colour("notice", notice, "a message that only informs", colours):
            own.append(added)
    look = Look(
        number=number,
        name=out.name.strip() or idea.name,
        idea=out.idea.strip() or idea.idea,
        relation=relation,  # type: ignore[arg-type]
        from_idea=idea.id,
        colours=colours,
        own_colours=[c for c in own if c],
        shares=out.shares,
        first_sight=out.first_sight.strip(),
        other_colours=_colours(out, "other", wishes, wishes.colours_rule, asks),
        other_name=out.other_name,
        fonts=fonts,
        shapes=out.shapes,
        corner_points=min(max(out.corner_points, 0), 32),
        spacing=out.spacing,
        spacing_points=min(max(out.spacing_points, 12), 32),
        depth=out.depth,
        icons=out.icons,
        pictures=out.pictures,
        touch_feedback=out.touch_feedback,
        sound=out.sound,
        motion=[fit_motion(LookMotion(**m.model_dump())) for m in out.motion[:MOTION_MAX]],
        parts=[
            LookPart(component=PART_NAMES[p.part], looks=p.looks, states=p.states)
            for p in out.parts
        ],
        spoilers=[Spoiler(**s.model_dump()) for s in out.spoilers[:3]],
    )
    asks += _missing(out)
    asks += _empty(look, wishes.spoken)
    return look, asks


# ------------------------------------------------------------------------------------------------------------- colours
def _kept(wishes: Wishes) -> dict[str, str]:
    chosen = {**wishes.palette, **wishes.named}
    return {r: tidy(chosen[r]) for r in EXACT if r in wishes.palette}


def kept_colours(wishes: Wishes) -> str:
    """The colours of the palette the person picked, as a look that keeps them has them."""
    return ", ".join(f"{r} {c}" for r, c in _kept(wishes).items())


def stays(wishes: Wishes) -> str:
    return (
        f"The person chose these colours and this look keeps them: {kept_colours(wishes)}. Write every sentence for them. "
        "What another colour should have done comes from where each of these lies and how much room it gets, or from a "
        "colour of the look's own for one single thing."
    )


def _colours(out: LookOut, which: str, wishes: Wishes, exact: bool, asks: list[str]) -> list[ColourUse]:  # fmt: skip
    rows = {r.role: r for r in out.colours if r.set == which}
    own = {role: tidy(r.hex) for role, r in rows.items() if tidy(r.hex)}
    for role in ("ground", "text", "main"):
        if role not in own and not (exact and wishes.palette.get(role)):
            asks.append(f"The {which} set of colours has no usable value for {role}.")
    if exact:
        other = [f"{r} {own[r]}" for r, c in _kept(wishes).items() if own.get(r, c) != c]
        if other:
            asks.append(f"You wrote {', '.join(other)}. {stays(wishes)}")
        given = {**own, **wishes.palette, **wishes.named}
        keep = [r for r in (*EXACT, *STATUS) if r in wishes.palette]
    else:
        given, keep = {**own, **wishes.named}, []
        ground = given.get("ground", "")
        if wishes.tone and ground and is_dark(ground) != (wishes.tone == "dark"):
            asks.append(f"The {which} ground {ground} is not {wishes.tone}, but the person made that a rule.")  # fmt: skip
            given |= {r: wishes.palette[r] for r in ("ground", "card", "text") if r in wishes.palette}  # fmt: skip
    used = {role: r.used_for.strip() for role, r in rows.items() if r.used_for.strip()}
    return grow(given, keep=keep, said=list(wishes.named), used_for=used)


# ------------------------------------------------------------------------------------------------------------ typefaces
def _fonts(out: LookOut, wishes: Wishes, asks: list[str]) -> list[FontPair]:
    pairs = []
    for which in ("first", "second"):
        rows = {r.role: r for r in out.fonts if r.pair == which}
        if not rows and which == "second":
            asks.append("There is no second pair of typefaces.")
            continue
        named = next((p for p in out.pairs if p.pair == which), None)
        body = rows["body"].points if "body" in rows else BODY_POINTS
        uses = [_use(role, rows, max(body, wishes.smallest), wishes, asks) for role in TEXT_ROLES]
        name = named.name if named and named.name else " with ".join(dict.fromkeys(u.family for u in uses))  # fmt: skip
        pairs.append(FontPair(name=name, why=named.why if named else "", uses=uses))
    return pairs


def _use(role: str, rows: Mapping[str, FontRow], body: int, wishes: Wishes, asks: list[str]) -> FontUse:  # fmt: skip
    like, factor = _LIKE[role]
    row = rows.get(role) or next((rows[r] for r in like if r in rows), None)
    wanted = row.family.strip() if row else SYSTEM
    family = _known(wanted, wishes.scripts, asks)
    others = stand_ins(family, wishes.scripts) if family != SYSTEM else {}
    own = role in rows and row is not None
    points = row.points if own and row else round(body * factor)
    weight = row.weight if own and row else (600 if role in ("label", "heading") else 400)
    note = "; ".join(x for x in (row.note.strip() if own and row else "", stand_in_note(others)) if x)  # fmt: skip
    return FontUse(
        role=role,
        family=family,
        points=max(min(points, 96), wishes.smallest, 11),
        weight=nearest_weight(family, weight),
        line_height=round(min(max(row.line_height if own and row else 1.3, 1.0), 2.0), 2),
        note=note,
    )


def _known(wanted: str, scripts: Sequence[str], asks: list[str]) -> str:
    """The name as the list writes it. One that is not there, or cannot write the first language, gives way to a family
    that can."""
    if wanted.casefold() in (SYSTEM, "system font", ""):
        return SYSTEM
    known = typeface(wanted)
    first = list(scripts[:1])
    if known and not missing_scripts(known.name, first):
        return known.name
    why = f"cannot write {first[0]}" if known else "is not in the list"
    ask = f"The typeface {wanted} {why}. Choose one of the list."
    if ask not in asks:
        asks.append(ask)
    fits = families_for(first)
    same = [x for x in fits if known and x.kind == known.kind] or fits
    return same[0].name if same else SYSTEM


# ------------------------------------------------------------------------------------------------- what is still missing
def _missing(out: LookOut) -> list[str]:
    asks = []
    have = {p.part for p in out.parts}
    if gone := [p for p in get_args(PartKey) if p not in have]:
        asks.append(f"These parts are not described: {', '.join(gone)}.")
    if len(out.spoilers) < 3:
        asks.append(f"Three things that would spoil this look are needed, there are {len(out.spoilers)}.")  # fmt: skip
    if not out.motion:
        asks.append("Nothing says what moves, and what happens instead when motion is switched off.")  # fmt: skip
    return asks


def _empty(look: Look, spoken: str) -> list[str]:
    """Words that say nothing about a look, with the sentence they stand in."""
    texts = [look.idea, look.shares, look.shapes, look.spacing, look.depth, look.icons, look.pictures, look.touch_feedback, look.sound]  # fmt: skip
    texts += [p.looks for p in look.parts] + [f.why for f in look.fonts]
    texts += [m.why for m in look.motion]
    found = [(w, t) for t in texts for w in empty_words_in(t, spoken)]
    if not empty_words_in(look.idea, spoken) and len(found) <= EMPTY_WORDS_MAX:
        return []
    return [f"“{w}” says nothing one could see, in: “{_short(t)}” Say what one sees." for w, t in found[:5]]  # fmt: skip


def _short(text: str) -> str:
    sentence = re.split(r"(?<=[.!?;]) ", text.strip())[0]
    return sentence if len(sentence) <= 160 else f"{sentence[:157]}..."


# ------------------------------------------------------------------------------------------- how a look is shown to others
def _contrasts(light: Mapping[str, str]) -> str:
    pairs = [(a, b) for a in ("text", "quiet_text", "main", "second", "button") for b in ("ground", "card")]  # fmt: skip
    pairs += [("card", "ground")]
    return ", ".join(f"{a} on {b} {contrast(light[a], light[b]):.1f}" for a, b in pairs if a in light and b in light)  # fmt: skip


def look_text(look: Look, first_sight: str = "", kept: str = "") -> str:
    """A look for the judge: what one would see, without the tables. ``kept``: the colours the person chose, which this
    look has to keep."""
    light = {c.role: c.light for c in look.colours}
    first = {u.role: u for u in look.fonts[0].uses} if look.fonts else {}

    def letters(role: str) -> str:
        use = first.get(role)
        if use is None:
            return ""
        known = typeface(use.family)
        kind = f" ({known.kind}: {known.character})" if known else ""
        return f"{use.family}{kind} {use.points} points, weight {use.weight}"

    rows = [
        ("Name", look.name),
        ("Idea", look.idea),
        (
            "The first sight"
            if look.first_sight
            else "The first sight as the idea had it (the look counts where it says otherwise)",
            look.first_sight or first_sight,
        ),
        ("Colours by day", ", ".join(f"{r} {light[r]}" for r in (*EXACT, "button") if r in light)),
        ("The person chose these and they stay", kept),
        ("Colours only this look has", ", ".join(f"{c.name} {c.light}" for c in look.own_colours)),
        ("Contrast by day", _contrasts(light)),
        ("How much of each", look.shares),
        *((f"Letters: {role}", letters(role)) for role in TEXT_ROLES),
        ("Shapes", f"{look.shapes} (corners {look.corner_points} points)"),
        ("Spacing", look.spacing),
        ("Depth", look.depth),
        ("Signs", look.icons),
        ("Pictures", look.pictures),
        ("Under the finger", look.touch_feedback),
        ("Sound", look.sound),
        ("Motion", "; ".join(f"{m.what}, {m.how_fast}" for m in look.motion)),
        *((f"The {p.component}", f"{p.looks}. {p.states}") for p in look.parts),
        ("Would spoil it", "; ".join(s.would_spoil for s in look.spoilers)),
    ]
    return "\n".join(f"{k}: {v}" for k, v in rows if v.strip())
