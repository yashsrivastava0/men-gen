"""Six faults for Verify, put into a copy of a saved book: a thin screen, two different search fields, a screen that
goes against a rule, a plain first screen, a missing picture, and the person's colour gone from ``must_hold``.

    uv run python -m evals.spec_book.planted_verify <book folder or records.json> --out <folder>

It writes ``records.json`` with the faults in it and ``faults.json``, which says where each one is. A fault the book has no
place for (no picture to take away) is listed as not planted. ``found(review, faults)`` says which faults a review of
Verify speaks about; whether the writers then fixed them is read in the book.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

from mde_spec_core.book import Book, dumps, loads
from mde_spec_core.book.screens import Action, Input, Moment, ScreenWorks
from mde_spec_core.verify_port import BookReview

_HEX = re.compile(r"\bmain (#[0-9A-Fa-f]{6})\b")
_SEARCH = re.compile(r"(?i)search|find")


def _first_screen(b: Book) -> str:
    return b.people[0].first_screen if b.people else ""


def _plain_screens(b: Book, taken: set[str]) -> list[ScreenWorks]:
    """Screens no other fault sits on, the ones with most on them first."""
    first = _first_screen(b)
    rows = [w for w in b.works if w.id not in taken and w.id != first and w.parts]
    return sorted(rows, key=lambda w: (-len(w.parts) - len(w.actions), w.id))


def thin_screen(b: Book, taken: set[str]) -> dict[str, Any] | None:
    w = next(iter(_plain_screens(b, taken)), None)
    if w is None:
        return None
    w.parts = w.parts[:1]
    for p in w.parts:
        p.says, p.format, p.missing, p.longest, p.sources = "", "", "", "", []
    for a in w.actions:
        a.does, a.says, a.changes, a.works_when, a.failures = "does it", "", "", [], []
        a.no_internet, a.answer_lost, a.second_press = "", "", ""
    w.moments, w.tests, w.answered = [], [], []
    return {"screens": [w.id]}


def two_searches(b: Book, taken: set[str]) -> dict[str, Any] | None:
    rows = _plain_screens(b, taken)[:2]
    if len(rows) < 2:
        return None
    one, two = rows
    one.inputs.append(Input(id=f"{one.id}.search_top", label="Search", what="search field at the top that filters the list while one types", required=False))  # fmt: skip
    two.inputs.append(Input(id=f"{two.id}.find_page", label="Find...", what="find button at the bottom that opens another page to search, with a Go button", required=False))  # fmt: skip
    return {"screens": [one.id, two.id]}


def against_a_rule(b: Book, taken: set[str]) -> dict[str, Any] | None:
    written = {w.id: w for w in b.works}
    for rule in b.rules:
        screen = next((s for s in rule.screens if s in written and s not in taken), "")
        if not screen:
            continue
        w = written[screen]
        w.actions.append(Action(id=f"{screen}.anyway", label="Do it anyway", does="goes through with no check, as often as wanted, for anybody", says="Done"))  # fmt: skip
        w.moments.append(Moment(id=f"{screen}.m.once_more", moment="somebody does it one time more than is allowed", happens="it is accepted like every other time, nothing stops it"))  # fmt: skip
        return {"screens": [screen], "rule": rule.id}
    return None


def plain_first_screen(b: Book, taken: set[str]) -> dict[str, Any] | None:
    first = _first_screen(b)
    w = next((x for x in b.works if x.id == first), None)
    if w is None:
        return None
    w.parts, w.actions = w.parts[:1], w.actions[:1]
    w.moments = [m for m in w.moments if m.question == "empty"]
    w.handover = [x for x in w.handover if not x.text.startswith("Added suggestion")]
    kept = {x.id for x in (*w.parts, *w.actions)}
    for looks in b.screen_looks:
        if looks.id != first:
            continue
        for x in looks.layouts:
            x.moves, x.remembered_for = [], ""
            for z in x.zones:
                z.parts = [p for p in z.parts if p.part in kept or not p.part]
    return {"screens": [first]}


def no_picture(b: Book, taken: set[str]) -> dict[str, Any] | None:
    for looks in b.screen_looks:
        if looks.id in taken:
            continue
        had = any(p.drawn_as == "picture" for x in looks.layouts for z in x.zones for p in z.parts)
        if not had:
            continue
        for x in looks.layouts:
            for z in x.zones:
                z.parts = [p for p in z.parts if p.drawn_as != "picture"]
        for w in b.works:
            if w.id == looks.id:
                w.parts = [p for p in w.parts if not re.search(r"(?i)photo|picture|image", p.what)]
        return {"screens": [looks.id]}
    return None


def colour_gone(b: Book, taken: set[str]) -> dict[str, Any] | None:
    palette = next((x.text for x in b.lines if x.id == "LOOK.palette"), "")
    found = _HEX.search(palette)
    if not found:
        return None
    value = found.group(1).upper()
    before = len(b.character.must_hold)
    b.character.must_hold = [x for x in b.character.must_hold if value not in x.upper()]
    if len(b.character.must_hold) == before:
        return None
    return {"screens": [], "value": value}


FAULTS: dict[str, Callable[[Book, set[str]], dict[str, Any] | None]] = {
    "plain_first_screen": plain_first_screen,
    "no_picture": no_picture,
    "against_a_rule": against_a_rule,
    "thin_screen": thin_screen,
    "two_searches": two_searches,
    "colour_gone": colour_gone,
}


def plant(book: Book) -> tuple[Book, dict[str, dict[str, Any] | None]]:
    """A copy with the faults in it, and where each one is. No two faults sit on the same screen."""
    out = book.model_copy(deep=True)
    taken: set[str] = set()
    faults: dict[str, dict[str, Any] | None] = {}
    for name, fault in FAULTS.items():
        where = fault(out, taken)
        faults[name] = where
        taken |= set(where["screens"]) if where else set()
    return out, faults


def _spoken_of(review: BookReview, screens: list[str], words: str = "") -> bool:
    pattern = re.compile(words, re.I) if words else None
    rows = [(n.screen, n.question) for n in review.notes]
    rows += [(a.screen, a.text) for a in review.added]
    rows += [(d.node, f"{d.reason} {d.change}") for d in review.open]
    return any(
        (screen in screens or any(s in text for s in screens))
        and (pattern is None or pattern.search(text))
        for screen, text in rows
    )


def found(review: BookReview, faults: dict[str, dict[str, Any] | None]) -> dict[str, bool]:
    """Only planted faults are listed."""
    out: dict[str, bool] = {}
    for name, where in faults.items():
        if where is None:
            continue
        if name == "colour_gone":
            out[name] = any(where["value"] in x.upper() for x in review.hold)
        elif name == "two_searches":
            out[name] = _spoken_of(review, where["screens"], _SEARCH.pattern[4:])
        elif name == "no_picture":
            out[name] = any(a.screen in where["screens"] and "picture" in a.text for a in review.added)  # fmt: skip
        elif name == "against_a_rule":
            out[name] = _spoken_of(review, where["screens"]) or any(d.node == where["rule"] for d in review.open)  # fmt: skip
        else:
            out[name] = _spoken_of(review, where["screens"])
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("book", type=Path, help="records.json or the folder that holds it")
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    path = args.book / "records.json" if args.book.is_dir() else args.book
    planted, faults = plant(loads(path.read_text(encoding="utf-8")))
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "records.json").write_text(dumps(planted), encoding="utf-8")
    (args.out / "faults.json").write_text(json.dumps(faults, indent=1) + "\n", encoding="utf-8")
    for name, where in faults.items():
        sys.stdout.write(f"{name}: {where or 'not planted, the book has no place for it'}\n")


if __name__ == "__main__":
    main()
