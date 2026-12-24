"""The known holes of a book in words a person without a technical background can read, one row per kind.

The exact finding stays beside it (``details``) for the consoles and for the engineer who closes it."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from mde_spec_core.book import Book

# kind of hole -> what it means for the person who reads the page ({n} times, on {where})
_SAID: dict[str, str] = {
    "B-01": "Something you said or approved is not worked into the plan yet: {where}.",
    "B-02": "It is not fully written down what some buttons do: {where}.",
    "B-03": "It is not written down where a value on the screen comes from: {where}.",
    "B-04": "A way through the app has a gap: {where}.",
    "B-05": "It is not clear how a state begins, ends or who changes it: {where}.",
    "B-06": "A rule is not used anywhere, or its example does not add up: {where}.",
    "B-07": "A name is used that is not explained: {where}.",
    "B-08": "Something you do not want is still mentioned: {where}.",
    "B-09": "How it works and how it looks are mixed up: {where}.",
    "B-10": "A suggested layout forgets a part of the screen: {where}.",
    "B-11": "The suggested layouts are too similar to be a real choice: {where}.",
    "B-12": "Some colours are hard to read next to each other, or a letter lacks characters: {where}.",
    "B-13": "The looks are too similar to be a real choice: {where}.",
    "B-14": "A text is missing in one of the languages: {where}.",
    "B-15": "A price, number or address is mentioned that nobody gave: {where}.",
    "B-16": "An example record for trying out the app does not fit: {where}.",
    "B-17": "These screens are described less thoroughly than the others: {where}.",
    "B-18": "Some sentences say too little: {where}.",
    "B-19": "The plan for building does not cover everything: {where}.",
    "names": "Two things have one name, or a name was missing: {where}.",
    "fallback": "This part could not be written and holds only what you approved: {where}.",
}
_OTHER = "Something is still open: {where}."
_MOST = 4  # places named in one sentence


def holes(book: Book, plain: Callable[[str], str]) -> list[dict[str, Any]]:
    """``[{where, text, count, code, details}]``, the kinds with something the person said first."""
    screens = {b.id: b.name for b in book.briefs}
    lines = {x.id: (f"{x.case}: {x.text}" if x.case else x.text) for x in book.lines}
    things = {t.id: t.label or t.name for t in book.things}

    def place(where: str) -> str:
        if where in lines:
            return f"“{lines[where].rstrip('.')}”"
        top = where.partition(".")[0]
        return screens.get(top) or things.get(top) or ""

    kinds: dict[str, list[Any]] = {}
    for f in book.flags:
        kinds.setdefault(f.code, []).append(f)
    out = []
    for code, flags in kinds.items():
        # a screen, a sentence or a thing has a name to a person; "the plan" stands for the rest
        places = list(dict.fromkeys(place(f.where) or "the plan as a whole" for f in flags))
        named = ", ".join(places[:_MOST])
        if len(places) > _MOST:
            named += f" and {len(places) - _MOST} more"
        out.append(
            {
                "where": flags[0].where,
                "text": _SAID.get(code, _OTHER).format(where=named),
                "count": len(flags),
                "code": code,
                "details": [{"where": f.where, "text": plain(f.text)} for f in flags],
            }
        )
    order = {code: n for n, code in enumerate(("B-08", "B-01", "fallback"))}
    return sorted(out, key=lambda h: (order.get(h["code"], 9), h["code"]))
