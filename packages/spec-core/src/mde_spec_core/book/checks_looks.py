"""Checks 11, 12 and 13: the layouts of a screen differ in structure; colours can be read and typefaces exist; the looks are
far apart, also from those given out before."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from itertools import combinations

from .book import Book
from .checking import Check, CheckInput, Finding
from .distance import distance, fingerprints, in_words, shared
from .look_colours import tidy, weak_pairs
from .look_tables import folds, meaning, overlap
from .looks import COLOUR_ROLES, TEXT_ROLES, ColourUse, Look
from .screens import Layout, Placed
from .typefaces import SYSTEM, missing_scripts, named_stand_ins, scripts_of, typeface

WAYS = {
    "leads": "what leads",
    "grouping": "how it is grouped",
    "action_place": "where the main action stands",
    "open_or_folded": "what is open or folded",
}
SAME_WORDS = 0.6  # two phrases that share this much of their meaning say the same
SAME_ZONES = 0.85  # two layouts with this many parts in the same place are one layout
FAR_IN_HEIGHT = 15  # percent of the screen: an action that moved less stands in the same place


# ------------------------------------------------------------------------------------------- 11 layouts differ in structure
def _spot(p: Placed) -> tuple[int, str]:
    """Width class and side of a part, roughly."""
    words = meaning(p.place)
    side = next(
        (s for s in ("left", "right", "centre", "column", "grid", "folded") if s in words), ""
    )
    return (p.width_percent + 12) // 25, side


def _spots(layout: Layout, *, heights: bool = True) -> set[tuple[object, ...]]:
    return {
        (p.part or p.component, *_spot(p), (z.from_percent + z.to_percent) // 25 if heights else 0)
        for z in layout.zones
        for p in z.parts
    }


def _action(layout: Layout, actions: set[str]) -> tuple[int, bool] | None:
    """Middle of the zone of the main action, and whether it stays. The main action is the widest touched thing in the main
    colour."""
    best: tuple[int, int, bool] | None = None
    for z in layout.zones:
        for p in z.parts:
            if p.colour_role != "main" or not (p.part in actions or p.height_points >= 44):
                continue
            found = (p.width_percent, (z.from_percent + z.to_percent) // 2, z.stays)
            if best is None or found[0] > best[0]:
                best = found
    return (best[1], best[2]) if best else None


def _same_words(a: str, b: str) -> bool:
    x, y = meaning(a), meaning(b)
    return x == y if not x or not y else overlap(x, y) >= SAME_WORDS


def differs_in(a: Layout, b: Layout, actions: Iterable[str] = ()) -> list[str]:
    """In which of the four ways two layouts differ, by the meaning of their words and by their zones."""
    if a.zones and b.zones:
        one, two = _spots(a), _spots(b)
        if one and two and len(one & two) / max(len(one), len(two)) >= SAME_ZONES:
            return []  # other words for the same picture
    out = [k for k in WAYS if not _same_words(getattr(a, k), getattr(b, k))]
    if folds(a.open_or_folded) != folds(b.open_or_folded) and "open_or_folded" not in out:
        out.append("open_or_folded")  # the words of the one may all stand in the longer other one
    mine = set(actions)
    x, y = _action(a, mine), _action(b, mine)
    if x and y:
        moved = abs(x[0] - y[0]) >= FAR_IN_HEIGHT or x[1] != y[1]
        if moved and "action_place" not in out:
            out.append("action_place")
        elif not moved and "action_place" in out:
            out.remove("action_place")
    return out


def layouts_differ(ci: CheckInput) -> list[Finding]:
    need = ci.limits.layouts_differ_in
    out: list[Finding] = []
    actions = {w.id: {a.id for a in w.actions} for w in ci.book.works}
    for s in ci.book.screen_looks:
        for a, b in combinations(s.layouts, 2):
            ways = differs_in(a, b, actions.get(s.id, set()))
            if len(ways) >= need:
                continue
            same = " and ".join(WAYS[k] for k in WAYS if k not in ways)
            only = (
                f"differ only in {WAYS[ways[0]]}" if ways else "are the same picture in other words"
            )
            out.append(
                Finding(
                    check=11,
                    where=b.id,
                    what=f"“{a.name}” and “{b.name}” {only}.",
                    fix=f"Change the structure of “{b.name}” in at least {need} of: {same}.",
                    order=f"screen_layouts:{s.id}",
                )
            )
    return out


# ------------------------------------------------------------------------------------------- 12 contrast and typefaces
def _roles_used(book: Book) -> tuple[set[str], set[str]]:
    placed = [p for s in book.screen_looks for x in s.layouts for z in x.zones for p in z.parts]
    return {p.colour_role for p in placed}, {p.text_role for p in placed}


def _colour_faults(
    look: Look, colours: Sequence[ColourUse], name: str, spoken: str
) -> Iterable[str]:
    for w in weak_pairs(colours):
        yield (
            f"{name}: {w.role} on {w.on} has {w.ratio:g} to 1 in {w.side}, at least {w.need:g} is needed"
            if w.ratio
            else f"{name}: {w.role} or {w.on} is no colour in {w.side}"
        )
    for c in colours:
        if c.said and spoken and tidy(c.light) not in spoken:
            yield f"{name}: {c.role} is {c.light} in light, but that is not the colour the person named"


def contrast_and_typefaces(ci: CheckInput) -> list[Finding]:
    book = ci.book
    scripts = scripts_of(book.meta.languages)
    spoken = " ".join(x.text for x in book.lines).upper()
    colours_used, letters_used = _roles_used(book)
    out: list[Finding] = []

    def add(look: Look, what: str, fix: str, severity: str = "hole") -> None:
        out.append(Finding(check=12, where=f"LOOK-{look.number}", what=what, fix=fix, severity=severity, order=f"look:LOOK-{look.number}"))  # type: ignore[arg-type]  # fmt: skip

    for look in book.looks:
        sets = [
            (look.colours, "colours"),
            (look.other_colours, look.other_name or "the other colours"),
        ]
        for colours, name in sets:
            if not colours:
                continue
            for what in _colour_faults(look, colours, name, spoken):
                add(look, what + ".", "Take another lightness of the same hue; a colour the person named stays and is used only as a filled area.")  # fmt: skip
        have = {c.role for c in look.colours}
        for role in COLOUR_ROLES:
            if role not in have:
                need = role in colours_used
                add(look, f"The colour role {role} is missing.", "Add it, light and dark.", "hole" if need else "note")  # fmt: skip
        if not look.other_colours:
            add(look, "There is no second set of colours.", "Add one tested alternative.", "note")
        for pair in look.fonts:
            for u in pair.uses:
                for what in _font_faults(u.family, u.weight, u.note, scripts):
                    add(look, f"“{pair.name}”, {u.role}: {what}.", "Choose a typeface of the list that has it.")  # fmt: skip
        first = {u.role for u in look.fonts[0].uses} if look.fonts else set()
        for role in TEXT_ROLES:
            if role not in first:
                need = role in letters_used and not look.fonts
                add(look, f"The text role {role} has no typeface.", "Add its family, size and weight.", "hole" if need else "note")  # fmt: skip
    return out


def _font_faults(family: str, weight: int, note: str, scripts: Sequence[str]) -> Iterable[str]:
    if family == SYSTEM:
        return
    known = typeface(family)
    if known is None:
        yield f"{family} is not in the list of free typefaces"
        return
    if weight not in known.weights:
        yield f"{known.name} has no weight {weight}, only {', '.join(map(str, known.weights))}"
    others = named_stand_ins(note)
    for script in missing_scripts(family, scripts):
        if script not in others or missing_scripts(others[script], [script]):
            yield f"{known.name} cannot write {script}, and no other typeface is named for it"


# ----------------------------------------------------------------------------------------------- 13 the looks are far apart
_CHOSEN = ("ground", "card", "text", "main", "second")


def _chosen_colours(book: Book) -> list[Finding]:
    """The first look shows the palette the person picked as it is; the other two may move away from it."""
    line = next((x.text for x in book.lines if x.id == "LOOK.palette"), "")
    picked = {r: c.upper() for r, c in re.findall(r"\b(\w+) (#[0-9A-Fa-f]{6})\b", line)}
    look = next((x for x in book.looks if x.number == 1 and x.relation == "inside"), None)
    if look is None or not picked:
        return []
    has = {c.role: c for c in look.colours}
    other = [
        f"{r} is {has[r].light} and not {picked[r]}"
        for r in _CHOSEN
        if r in picked and r in has and not has[r].said and has[r].light.upper() != picked[r]
    ]
    if not other:
        return []
    return [
        Finding(
            check=13,
            where="LOOK-1",
            what=f"LOOK-1 does not show the colours the person chose: {', '.join(other)}.",
            fix="Take the person's values as they are, and write every sentence of the look for them.",
            order="look:LOOK-1",
        )
    ]


def looks_far_apart(ci: CheckInput) -> list[Finding]:
    need = ci.limits.look_distance_min
    prints = fingerprints(ci.book)
    out: list[Finding] = []

    def near(number: int, other: str, a: dict[str, object], b: object) -> None:
        assert isinstance(b, dict)
        far = distance(a, b)
        if far >= need:
            return
        both = ", ".join(shared(a, b)) or "a little of everything"
        out.append(
            Finding(
                check=13,
                where=f"LOOK-{number}",
                what=f"LOOK-{number} is too near to {other} ({far:.2f}, at least {need:.2f} is needed): {both}. {other} has {in_words(b)}.",
                fix="What the person said or chose stays, also when both have it. Change what is left of these: typefaces, corners, ground, second colour, idea.",
                order=f"look:LOOK-{number}",
            )
        )

    out += _chosen_colours(ci.book)
    for (n, a), (m, b) in combinations(sorted(prints.items()), 2):
        near(m, f"LOOK-{n}", b, a)
    for n, a in sorted(prints.items()):
        close = min(ci.memory, key=lambda b: distance(a, b), default=None)
        if close is not None:
            near(n, "a look that was given out before", a, dict(close))
    return out


CHECKS: dict[int, Check] = {11: layouts_differ, 12: contrast_and_typefaces, 13: looks_far_apart}
