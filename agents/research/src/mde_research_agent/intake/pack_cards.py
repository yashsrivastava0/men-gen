"""One record of the package in words: what a model call gets to know about a feature, a path or a screen.

Numbers are resolved once ("R04: at most two at a time"), marks are kept where a line is only a guess, and the user's own
sentences are not printed. Pure code; the same package always gives the same text.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable
from typing import Any

from mde_research_agent.intake.pack import (
    SOFT,
    Pack,
    PFeature,
    PLine,
    PLookUp,
    PPath,
    PScreen,
    PThing,
)

_RULE = re.compile(r"\b(R\d{2,})(:?)")
_MESSAGE = re.compile(r"\bM\d{2,}\b")
_QUOTED = re.compile(r"[\"“„«]([^\"“”„«»\n]{2,160})[\"”“»]")


def _soft(line: PLine) -> str:
    return (
        f"{line.text} ({'our guess' if line.mark == 'guess' else 'open'})"
        if line.mark in SOFT
        else line.text
    )


def _add(out: list[str], label: str, value: PLine | str) -> None:
    text = _soft(value) if isinstance(value, PLine) else value
    if text:
        out.append(f"{label}: {text}")


def _list(out: list[str], label: str, items: Iterable[PLine | str]) -> None:
    texts = [_soft(i) if isinstance(i, PLine) else i for i in items]
    texts = [t for t in texts if t]
    if texts:
        out.append(f"{label}:")
        out += [f"- {t}" for t in texts]


def _refs(pack: Pack, numbers: Iterable[str], *, full: bool = False) -> list[str]:
    """``R04: text`` for each number that exists."""
    out: list[str] = []
    for n in numbers:
        rec = pack.find(n)
        if rec is None:
            continue
        text = pack.name_of(n)
        soft = " (our guess)" if full and getattr(rec, "mark", "") in SOFT else ""
        out.append(f"{n}: {text}{soft}")
    return out


def people_line(pack: Pack, numbers: Iterable[str]) -> str:
    return ", ".join(pack.name_of(n) for n in numbers if pack.name_of(n))


def _feature(pack: Pack, f: PFeature) -> list[str]:
    out = [f"{f.id} {f.name} ({'must-have' if f.must else 'useful'} feature)"]
    _add(out, "In short", f.sentence)
    _add(out, "Who", people_line(pack, f.people))
    _add(out, "Why", f.why)
    _add(out, "Starts", f.starts)
    _add(out, "What one does", f.does)
    _add(out, "What follows", f.follows)
    _add(out, "What the others see", f.other_side)
    _list(out, "What if", f.what_if)
    _list(out, "Not part of it", f.not_part)
    _add(out, "Done when", f.done_when)
    _list(out, "Rules", _refs(pack, f.rules, full=True))
    _list(out, "Screens", _refs(pack, f.screens))
    _list(out, "Keeps", _refs(pack, f.remembers))
    _list(out, "Belongs together with", _refs(pack, (*f.needs, *f.leads_to)))
    return out


def _path(pack: Pack, p: PPath) -> list[str]:
    out = [f"{p.id} {p.name} (path)"]
    _add(out, "Who", people_line(pack, p.people))
    if p.steps:
        out.append("Steps:")
        out += [
            f"{i}. {st.text}" + (f" [{st.screen} {pack.name_of(st.screen)}]" if st.screen else "")
            for i, st in enumerate(p.steps, 1)
        ]
    _list(out, "What if", p.what_if)
    _add(out, "Done when", p.done_when)
    on_the_way = [pack.find(s) for s in p.screens]
    rules = dict.fromkeys(r for s in on_the_way if isinstance(s, PScreen) for r in s.rules)
    _list(out, "Rules that hold on its screens", _refs(pack, rules, full=True))
    return out


def _screen(pack: Pack, sc: PScreen) -> list[str]:
    place = f"place {sc.main_place} in the bottom row" if sc.main_place else "not in the bottom row"
    out = [f"{sc.id} {sc.name} (screen, {place})"]
    _add(out, "What it is for", sc.purpose)
    _add(out, "Who", people_line(pack, sc.people))
    _list(out, "One comes from", _refs(pack, sc.comes_from))
    _list(out, "Shows, most important first", sc.shows)
    if sc.does:
        out.append("What one can do:")
        for a in sc.does:
            to = f" -> {a.to} {pack.name_of(a.to)}" if a.to else ""
            out.append(f"- {a.text}: {a.follows}{to}" if a.follows else f"- {a.text}{to}")
    _list(out, "Special cases", sc.special)
    _list(out, "Features on it", _refs(pack, sc.features))
    _list(out, "Rules", _refs(pack, sc.rules, full=True))
    return out


def screens_card(pack: Pack, numbers: Iterable[str]) -> str:
    """What stands on these screens and what one can do there, with the rules behind it, each rule once. For somebody who
    decides how the app looks and must not make up its things, figures and words."""
    out: list[str] = []
    rules: list[str] = []
    for sc in (s for s in pack.screens if s.id in set(numbers)):
        if out:
            out.append("")
        whole = _screen(pack, sc)
        ends = [i for i, x in enumerate(whole) if x in ("Features on it:", "Rules:")]
        skip = whole.index("One comes from:") if "One comes from:" in whole else -1
        for i, x in enumerate(whole[: min(ends, default=len(whole))]):
            if skip < 0 or i < skip or i > skip + len(sc.comes_from):
                out.append(x)
        rules += [r for r in sc.rules if r not in rules]
    if rules:
        out.append("")
        _list(out, "Rules of these screens", _refs(pack, rules, full=True))
    return "\n".join(out)


def _thing(pack: Pack, t: PThing) -> list[str]:
    out = [f"{t.id} {t.name} (something the app keeps)"]
    _list(out, "Details", t.details)
    _add(out, "How many", t.how_many)
    _list(out, "Its life", [f"{x.name}: {x.how}" if x.how else x.name for x in t.states])
    return out


def _look_up(pack: Pack, lu: PLookUp) -> list[str]:
    out = [f"{lu.id} please look up: {lu.question}"]
    _add(out, "About which place", lu.here)
    _list(out, "Helps", _refs(pack, lu.helps))
    return out


def _other(pack: Pack, rec: Any) -> list[str]:
    return [f"{rec.id}: {pack.name_of(rec.id)}"]


_PRINT: dict[type, Callable[[Pack, Any], list[str]]] = {
    PFeature: _feature,
    PPath: _path,
    PScreen: _screen,
    PThing: _thing,
    PLookUp: _look_up,
}


def card(pack: Pack, number: str) -> str:
    """The record in words, or "" for a number the package does not have."""
    rec = pack.find(number)
    if rec is None:
        return ""
    lines = _PRINT.get(type(rec), _other)(pack, rec)
    _list(lines, "Messages that belong to it", _messages(pack, number, "\n".join(lines)))
    _list(lines, "Rules named above", rules_named(pack, "\n".join(lines)))
    return "\n".join(lines)


def _messages(pack: Pack, number: str, text: str) -> list[str]:
    """The messages a card names only by their number, and those that open this screen: when, to whom, word for word."""
    named = set(_MESSAGE.findall(text))
    out: list[str] = []
    for m in pack.messages:
        if m.id in named or (m.opens and m.opens == number):
            to = f" to {pack.name_of(m.to)}" if pack.name_of(m.to) else ""
            opens = f" It opens {m.opens} {pack.name_of(m.opens)}." if m.opens else ""
            out.append(f"{m.id}{to}: “{m.text}” {m.when}{opens}".strip())
    return out


def rules_named(pack: Pack, text: str, known: str = "") -> list[str]:
    """The rules a text names only by their number, in words. ``known``: a text that was already shown."""
    told = {n for n, colon in _RULE.findall(f"{known}\n{text}") if colon}
    return _refs(
        pack,
        (n for n in dict.fromkeys(n for n, _ in _RULE.findall(text)) if n not in told),
        full=True,
    )


def fixed_words(pack: Pack, number: str, others: Iterable[str]) -> list[str]:
    """The texts of buttons and messages that the records around this one fix in quotation marks, so that two sheets do not
    word the same message in two ways. ``S03: “Booked”, “My bookings”``."""
    said = set(_QUOTED.findall(card(pack, number)))
    out: list[str] = []
    for n in others:
        new = [w for w in dict.fromkeys(_QUOTED.findall(card(pack, n))) if w not in said]
        said.update(new)
        if new:
            out.append(f"{n} {pack.name_of(n)}: " + ", ".join(f'"{w}"' for w in new))
    return out


ASSUMED = 25  # so many assumptions go into the card of the app


def app_card(pack: Pack, *, offline: bool = False) -> str:
    """The app as a whole: for every call that needs to know what kind of app this is. Without its name. ``offline``: also what
    holds on every screen without a connection, for those who write or judge a sheet."""
    out: list[str] = []
    a, n = pack.app, pack.niche
    _add(out, "The app", a.sentence)
    _add(out, "The problem", a.problem)
    _add(out, "It works when", a.goal)
    _add(out, "Place", a.place)
    _add(out, "Languages of the app", a.languages)
    _add(out, "Money", a.money)
    _add(out, "Phones", a.devices)
    _add(out, "How many apps", a.apps)
    _add(out, "How the app speaks", pack.look.tone)
    _add(out, "For whom", n.who)
    _add(out, "Their situation", n.situation)
    _add(out, "What usual apps do wrong for them", n.gap)
    _list(out, "What follows from that", [t for t, _ in n.consequences])
    _list(
        out,
        "Kinds of people",
        [f"{p.id} {p.name}" + (f": {p.wants.text}" if p.wants else "") for p in pack.people],
    )
    _list(
        out,
        "The user said no to",
        [x.what for x in pack.not_included if x.kind != "later"],
    )
    if offline:
        _list(out, "Without a connection, everywhere in the app", pack.offline)
        _list(
            out,
            "We assume, for the whole app",
            [f"{x.id} {x.text}" for x in pack.assumed[:ASSUMED]],
        )
    return "\n".join(out)


def look_card(pack: Pack) -> str:
    """The user's look: the frame of every direction and of every layout we propose."""
    lk = pack.look
    out: list[str] = []
    for label, choice in (
        ("Style", lk.style),
        ("Colours", lk.colours),
        ("Main screen", lk.main_screen),
    ):
        if choice:
            words = f' ("{choice.own_words}")' if choice.own_words else ""
            who = "the user chose it" if choice.mark == "said" else "our guess"
            must = ", must be kept" if choice.strength == "rule" else ""
            out.append(f"{label}: {choice.label}{words} [{who}{must}]")
    if lk.liked_app:
        out.append(f"An app the user likes: {lk.liked_app.label} {lk.liked_app.own_words}".strip())
    if lk.style:
        corners = {0: "square", 1: "slightly rounded", 2: "very round"}.get(lk.corners, "")
        _add(out, "Corners", corners)
        _add(out, "Density", lk.density)
    if lk.palette:
        out.append("Palette: " + ", ".join(f"{k} {v}" for k, v in lk.palette.items()))
    _add(out, "What catches the eye first", lk.first_sight)
    _add(out, "Letters", lk.letters)
    _add(out, "Tone", lk.tone)
    _add(out, "Pictures", lk.pictures)
    _list(out, "Stay away from", lk.avoid)
    if lk.places:
        out.append("Bottom row: " + ", ".join(lk.places))
    return "\n".join(out)
