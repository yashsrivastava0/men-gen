"""Special parts of an app: which ones does the package really show? Each becomes a build hint.

The signs are data (``data/book/build_signs.yaml``). They are looked for only in what the app is to have; what was refused
or put off stands in another part of the package and is never read here.
"""

from __future__ import annotations

from collections.abc import Iterator
from dataclasses import dataclass, field
from typing import Any

from mde_research_agent.book.data_files import book_data, has_phrase, known_languages
from mde_research_agent.core.text import tokens
from mde_research_agent.intake.package import Package, every_text, said
from mde_research_agent.intake.tolerant import s, strs

_LOOKED_AT = ("services", "messages", "features", "screens", "paths")
_MOST_SHOWN = 6
_SAYS_MOST = "SFPVM"
"""Screens and features first: a message that names a day does not say much about choosing a day."""


@dataclass
class Sign:
    name: str
    search: str
    helps: list[str] = field(default_factory=list)  # the numbers it was seen in
    shown: list[str] = field(default_factory=list)


def _places(pack: Package) -> Iterator[tuple[str, str, list[str]]]:
    """``(number, name, words)`` of every record that can show a sign. What is "not part" of a feature does not count."""
    for part in _LOOKED_AT:
        for r in pack.list(part):
            shown = {k: v for k, v in r.items() if k not in ("not_part", "in_preview")}
            name = s(r.get("name")) or s(r.get("when"))
            yield str(r["id"]), name, tokens(" . ".join(every_text(shown)))


def _reads_from_right(pack: Package) -> bool:
    words = tokens(said(pack.part("app").get("languages")).text)
    return any(
        x.direction == "rtl" and x.name.casefold() in words for x in known_languages().values()
    )


def _wanted_by_part(pack: Package, sign: dict[str, Any]) -> list[str]:
    out = [f"part {p!r} of the package" for p in sign.get("parts", ()) if pack.raw.get(p)]
    if out and "messages" in sign["parts"]:
        whens = [f"{r['id']} {s(r.get('when'))[:90]}" for r in pack.list("messages")]
        out += whens[:_MOST_SHOWN]
    if s(pack.part("look").get("main_layout")) in sign.get("layouts", ()):
        out.append("the main screen the user chose")
    if "rtl" in sign.get("scripts", ()) and _reads_from_right(pack):
        out.append("a language of the app")
    return out


def _from_part(pack: Package, sign: dict[str, Any]) -> list[str]:
    """The features and screens behind a part of the package that shows the sign by being there."""
    if "messages" not in sign.get("parts", ()):
        return []
    opens = [s(r.get("opens")) for r in pack.list("messages")]
    return [x for x in opens if x]


def signs_of(pack: Package) -> list[Sign]:
    """The signs the package shows, in the order of the data file."""
    places = list(_places(pack))
    out = []
    for sign in book_data("build_signs")["signs"]:
        hits = [
            (number, name)
            for number, name, words in places
            if any(has_phrase(words, w) for w in sign.get("words", ()))
        ]
        hits.sort(key=lambda h: _SAYS_MOST.find(h[0][:1]))
        by_part = _wanted_by_part(pack, sign)
        if not hits and not by_part:
            continue
        numbers = [n for n, _ in hits] + _from_part(pack, sign)
        services = [
            x
            for r in pack.list("services")
            if str(r["id"]) in numbers
            for x in strs(r.get("features"))
        ]
        out.append(
            Sign(
                name=str(sign["name"]),
                search=str(sign["sign"]),
                helps=list(dict.fromkeys([*numbers, *services])),
                shown=[f"{n} {name}".strip() for n, name in hits[:_MOST_SHOWN]] + by_part,
            )
        )
    return out
