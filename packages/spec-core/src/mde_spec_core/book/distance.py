"""How far two looks are apart (0 = the same, 1 = nothing shared), and what the memory keeps of a look given out before
(prompt 16, section 6.4). The shares of the parts stand in ``data/look-tables.yaml``."""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Mapping
from typing import Any

from .book import Book
from .look_colours import colour_distance, tidy
from .look_tables import meaning, overlap, tables
from .looks import FontPair, Look, PatternOption
from .typefaces import SYSTEM, typeface

PARTS = ("colours", "typefaces", "shapes", "idea", "patterns", "structure")
NEAR = 0.35  # a part below this is named as shared


def _family(pair: FontPair | None, *roles: str) -> str:
    by = {u.role: u.family for u in pair.uses} if pair else {}
    return next((by[r] for r in roles if by.get(r)), "")


def fingerprint(look: Look, main_layout: str = "", patterns: Iterable[PatternOption] = ()) -> dict[str, Any]:  # fmt: skip
    """Colours, typefaces, shapes, the idea in one line, the patterns, the structure of the main layout. ``main_layout`` is
    one line in words; ``patterns`` are the options of the book, of which the look's own are taken."""
    pair = look.fonts[0] if look.fonts else None
    light = {c.role: c.light for c in look.colours}
    out: dict[str, Any] = {
        "idea": look.idea,
        "colours": {r: light[r] for r in tables().distance.colour_roles if tidy(light.get(r, ""))},
        "typefaces": {
            "title": _family(pair, "title", "display", "heading", "body"),
            "body": _family(pair, "body", "label", "title"),
        },
        "corners": look.corner_points,
        "patterns": {p.topic: p.name for p in patterns if p.id in look.patterns},
        "structure": main_layout,
    }
    return {k: v for k, v in out.items() if v not in ("", {}, None)}


def fingerprints(book: Book) -> dict[int, dict[str, Any]]:
    """The looks of a book by number. Layouts work in all three looks, so what a look does to the main screen is the line
    its idea says about it."""
    seen = {i.id: i.shows_in for i in book.ideas}
    return {x.number: fingerprint(x, seen.get(x.from_idea, ""), book.patterns) for x in book.looks}


# ------------------------------------------------------------------------------------------------------------ measuring
def _colours(a: Mapping[str, str], b: Mapping[str, str]) -> float | None:
    total = got = 0.0
    for role, x in tables().distance.colour_roles.items():
        if role in a and role in b:
            total += x.share
            got += x.share * min(colour_distance(a[role], b[role]) / x.far, 1.0)
    return got / total if total else None


def _typefaces(a: Mapping[str, str], b: Mapping[str, str]) -> float | None:
    t = tables().distance
    total = got = 0.0
    for role, share in t.typeface_roles.items():
        x, y = a.get(role, ""), b.get(role, "")
        if not x or not y:
            continue
        total += share
        if x == y:
            continue
        fx, fy = typeface(x), typeface(y)
        same = (fx.kind if fx else "sans") == (fy.kind if fy else "sans") or SYSTEM in (x, y)
        got += share * (t.same_kind if same else 1.0)
    return got / total if total else None


def _words(a: str, b: str) -> float | None:
    x, y = meaning(a), meaning(b)
    return 1 - overlap(x, y) if x and y else None


def _patterns(a: Mapping[str, str], b: Mapping[str, str]) -> float | None:
    both = [t for t in a if t in b]
    if not both:
        return None
    return sum(1.0 if (_words(a[t], b[t]) or 0) > 0.5 else 0.0 for t in both) / len(both)


def part_distances(a: Mapping[str, Any], b: Mapping[str, Any]) -> dict[str, float]:
    """How far each part is apart; a part one of the two does not have is left out."""
    corners = None
    if "corners" in a and "corners" in b:
        corners = min(abs(a["corners"] - b["corners"]) / tables().distance.corners_far, 1.0)
    found = {
        "colours": _colours(a.get("colours", {}), b.get("colours", {})),
        "typefaces": _typefaces(a.get("typefaces", {}), b.get("typefaces", {})),
        "shapes": corners,
        "idea": _words(a.get("idea", ""), b.get("idea", "")),
        "patterns": _patterns(a.get("patterns", {}), b.get("patterns", {})),
        "structure": _words(a.get("structure", ""), b.get("structure", "")),
    }
    return {k: round(v, 3) for k, v in found.items() if v is not None}


def distance(a: Mapping[str, Any], b: Mapping[str, Any]) -> float:
    parts = part_distances(a, b)
    share = {k: getattr(tables().distance, k) for k in parts}
    total = sum(share.values())
    return round(sum(share[k] * parts[k] for k in parts) / total, 3) if total else 1.0


def shared(a: Mapping[str, Any], b: Mapping[str, Any]) -> list[str]:
    """What two looks have in common, in words a writer can act on, the heaviest first."""
    names = {
        "colours": f"nearly the same colours (main {b.get('colours', {}).get('main', '')}, ground {b.get('colours', {}).get('ground', '')})",
        "typefaces": f"the same kind of letters ({', '.join(dict.fromkeys(b.get('typefaces', {}).values()))})",
        "shapes": f"nearly the same corners ({b.get('corners', '')} points)",
        "idea": "the same idea",
        "patterns": "mostly the same patterns",
        "structure": "the same first sight",
    }  # fmt: skip
    parts = part_distances(a, b)
    return [names[k] for k in PARTS if parts.get(k, 1.0) < NEAR]


# ----------------------------------------------------------------------------------------------------------- the memory
def nameless(text: str, names: Collection[str] = ()) -> str:
    """The line without the names in it: those given, and every word with a capital letter that begins no sentence.
    What stood in quotation marks were words of that app; a mark stays, so that the sentence can still be read."""
    text = re.sub(r"“[^”]*”|\"[^\"]*\"", "“…”", text)
    for name in sorted((n for n in names if n.strip()), key=len, reverse=True):
        text = re.sub(rf"(?<!\w){re.escape(name.strip())}(?!\w)", "", text, flags=re.IGNORECASE)
    out: list[str] = []
    begins = True
    for word in text.split():
        bare = word.strip("“”\"'(),.:;!?")
        if begins or not (bare[:1].isupper() and bare not in ("I",)):
            out.append(word)
        begins = word.endswith((".", "!", "?", ":"))
    return re.sub(r"\s+([,.:;!?])", r"\1", " ".join(out)).strip()


def remembered(look: Mapping[str, Any], names: Collection[str] = ()) -> dict[str, Any]:
    """What may be kept of a look for later runs: no names, nothing of the user."""
    out = dict(look)
    for key in ("idea", "structure"):
        if out.get(key):
            out[key] = nameless(str(out[key]), names)
    return out
