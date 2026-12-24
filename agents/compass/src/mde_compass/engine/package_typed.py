"""What somebody typed on the approval page, read without a model (hard rule 4, D-285).

Only what code can be sure of: "take X out", "X later", and one figure that belongs to exactly one rule. Everything else is
named as unclear, so the person hears honestly that nothing was done with it. The words are in
``catalog/package_facts.yaml`` under ``typed``.
"""

from __future__ import annotations

import re
from collections.abc import Iterable

from mde_compass.catalog.fact_kinds import words_of
from mde_compass.engine.package_text import content_words, fact_words, has_phrase, stem
from mde_compass.engine.package_wire import TextInput, TextOutput, TouchOut

_PIECE = re.compile(r"[,;.!?।\n]+|\s(?:and|but|और|लेकिन|aur|lekin)\s", re.IGNORECASE)
_FIGURE = re.compile(r"(\d+(?:[.,:]\d+)*)\s*([^\W\d_]+)")


def floor_text(inp: TextInput) -> TextOutput:
    """What somebody typed, read without a model: "take X out", "X later", and one figure that belongs to one rule.
    Everything else is named as unclear. A question is never read as a wish here."""
    text = "\n".join(inp.text).strip()
    out = TextOutput()
    if not text:
        return out
    if "?" in text or "？" in text:
        out.unclear = [text]
        return out
    whole = _typed(inp, text, text)
    if whole is not None:
        out.touches = [whole]
        return out
    for raw in _PIECE.split(text):
        piece = raw.strip()
        if not piece or _old_figure(piece):
            continue
        touch = _typed(inp, piece, text)
        if touch is not None:
            out.touches.append(touch)
        else:
            out.unclear.append(piece)
    if not out.touches:
        out.unclear = [text]
    return out


def _rows(blocks_: list[str]) -> list[list[str]]:
    return [[c.strip() for c in row.split(" | ")] for row in "\n".join(blocks_).splitlines()]


def _typed(inp: TextInput, piece: str, text: str) -> TouchOut | None:
    return _typed_feature(inp, piece) or _typed_figure(inp, piece, text)


def _bare(phrases: Iterable[str]) -> set[str]:
    return {w for p in phrases for w in words_of(p.replace("\u2019", "'"))}


def _typed_feature(inp: TextInput, piece: str) -> TouchOut | None:
    facts = fact_words()
    later = has_phrase(piece, facts.typed_later)
    left = words_of(piece.replace("\u2019", "'"))
    if later:
        there = _bare(p for p in facts.typed_later if has_phrase(piece, (p,)))
        left = [w for w in left if w not in there]
    no = any(w in _bare(facts.typed_no) - _bare(facts.typed_filler) for w in left)
    if later == no:  # neither, or both: "not later" is for a model
        return None
    small = _bare(facts.typed_filler) | (_bare(facts.typed_no) if no else set())
    want = {stem(w) for w in left if w not in small}
    value = "later" if later else "no"
    if not want:
        about = inp.about.split(" | ")[0].strip()
        if about[:1] not in ("F", "N") or not about[1:].isdigit():
            return None
        return TouchOut(said=piece, action="set_feature", target=about, value=value)
    names = [(r[0], r[2]) for r in _rows(inp.plan) if len(r) > 2 and r[1] == "feature"]
    names += [(r[0], r[2]) for r in _rows(inp.left_out) if len(r) > 2]
    filler = {stem(w) for w in _bare(facts.typed_filler)}
    stems = {i: {stem(w) for w in words_of(name)} for i, name in names}
    hits = [i for i, have in stems.items() if want <= have]
    exact = [i for i in hits if want == stems[i] - filler]
    hits = exact or hits
    if len(hits) != 1:
        return None
    return TouchOut(said=piece, action="set_feature", target=hits[0], value=value)


def _old_figure(piece: str) -> str:
    """ "not 2": the figure that no longer counts."""
    facts = fact_words()
    words = words_of(piece)
    figures = [w for w in words if w.isdigit()]
    rest = {w for w in words if not w.isdigit()}
    if len(figures) != 1 or not rest & _bare(facts.typed_no):
        return ""
    return figures[0] if len(rest - _bare(facts.typed_no) - _bare(facts.typed_filler)) <= 1 else ""


def _typed_figure(inp: TextInput, piece: str, text: str) -> TouchOut | None:
    mine = _FIGURE.findall(piece)
    if len(mine) != 1 or _old_figure(piece):
        return None
    value, unit = mine[0][0], stem(mine[0][1].casefold())
    old = next((o for p in _PIECE.split(text) if (o := _old_figure(p))), "")
    about = inp.about.split(" | ")[0].strip()
    mean = content_words(_FIGURE.sub(" ", piece))
    hits: list[tuple[str, str]] = []
    for row in _rows(inp.plan):
        if len(row) < 3 or not row[1].startswith("rule"):
            continue
        there = [m for m in _FIGURE.finditer(row[2]) if stem(m[2].casefold()) == unit]
        if len(there) != 1 or there[0][1] == value or (old and there[0][1] != old):
            continue
        if old or row[0] == about or mean & content_words(row[2]):
            at = there[0]
            hits.append((row[0], row[2][: at.start(1)] + value + row[2][at.end(1) :]))
    mine_too = [h for h in hits if h[0] == about]
    hits = mine_too or hits
    if len(hits) != 1:
        return None
    return TouchOut(said=piece, action="change_line", target=f"{hits[0][0]}.text", text=hits[0][1])


__all__ = ["floor_text"]
