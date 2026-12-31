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
    PAssumed,
    PCheck,
    PFeature,
    PLeftover,
    PLine,
    PLookUp,
    PMessage,
    PNot,
    POpen,
    PPath,
    PPerson,
    PRule,
    PScreen,
    PService,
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
        more = _rule_detail(pack, rec) if full and isinstance(rec, PRule) else ""
        out.append(f"{n}: {text}{more}{soft}")
    return out


def _rule_detail(pack: Pack, rule: PRule) -> str:
    """For whom a rule holds and its figures, when its words alone do not say them."""
    parts = [f"holds for {who}"] if (who := people_line(pack, rule.applies_to)) else []
    figures = ", ".join(" ".join(x for x in f if x) for f in rule.figures)
    if figures and not all(f[0] in rule.text for f in rule.figures):
        parts.append(f"figures: {figures}")
    return f" [{'; '.join(parts)}]" if parts else ""


def _group_line(pack: Pack, group: str) -> str:
    found = next((g for g in pack.groups if g.id == group), None)
    if found is None:
        return ""
    return f"{found.name} ({found.area.replace('_', ' ')})" if found.area else found.name


def _person_lines(p: PPerson) -> list[str]:
    out: list[str] = []
    _add(out, "Who they are", p.who)
    _add(out, "What they want", p.wants)
    _add(out, "How they sign in", p.signs_in)
    _add(out, "They may see", p.may_see)
    _add(out, "They may change", p.may_change)
    _add(out, "They never see", p.never_sees)
    return out


def _person(pack: Pack, p: PPerson) -> list[str]:
    first = f"{p.first_screen} {pack.name_of(p.first_screen)}" if p.first_screen else ""
    out = [f"{p.id} {p.name} (kind of people)", *_person_lines(p)]
    _add(out, "Their first screen", first.strip())
    return out


def _rule(pack: Pack, r: PRule) -> list[str]:
    out = [f"{r.id} {r.text}{_rule_detail(pack, r)} (rule)"]
    _list(out, "Features it holds for", _refs(pack, r.features))
    _list(out, "Screens it holds on", _refs(pack, r.screens))
    return out


def _not_included_line(x: PNot) -> str:
    more = [x.why] if x.why else []
    more += [f"instead: {x.instead}"] if x.instead else []
    more += [f"also called: {', '.join(x.also_called)}"] if x.also_called else []
    more += [f"with it falls away: {', '.join(x.falls_away)}"] if x.falls_away else []
    return f"{x.what} ({'; '.join(more)})" if more else x.what


def people_line(pack: Pack, numbers: Iterable[str]) -> str:
    return ", ".join(pack.name_of(n) for n in numbers if pack.name_of(n))


def _feature(pack: Pack, f: PFeature) -> list[str]:
    kind = "must-have" if f.must else "useful"
    out = [f"{f.id} {f.name} ({kind} feature{', added by us' if f.added else ''})"]
    _add(out, "Group", _group_line(pack, f.group))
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
    if f.not_applicable:
        out.append("Does not exist for this feature: " + ", ".join(_words(f.not_applicable)))
    _list(out, "Outside services", _services(pack, (f.id,)))
    return out


def _words(names: Iterable[str]) -> list[str]:
    return [n.replace("_", " ") for n in names]


def _service_line(x: PService) -> str:
    preview = f" In the preview: {x.in_preview}" if x.in_preview else ""
    return f"{x.id} {x.name}: {x.used_for}{preview}".rstrip(" :")


def _services(pack: Pack, features: Iterable[str]) -> list[str]:
    """The outside services these features use, with how the preview pretends each."""
    wanted = set(features)
    return [_service_line(x) for x in pack.services if wanted & set(x.features)]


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
    _add(out, "Group", _group_line(pack, sc.group))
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
    _add(out, "While it loads", sc.loading)
    _add(out, "While there is nothing", sc.empty)
    _add(out, "When it did not work", sc.error)
    _add(out, "To try again", sc.retry)
    if sc.picture:
        subject, mood, shape, source = sc.picture
        more = ", ".join(x for x in (mood, shape, f"source: {source}" if source else "") if x)
        _add(out, "Picture", f"{subject} ({more})" if more else subject)
    _list(out, "Features on it", _refs(pack, sc.features))
    _list(out, "Outside services", _services(pack, sc.features))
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
    life = []
    for x in t.states:
        line = f"{x.name}: {x.how}" if x.how else x.name
        line += f". For the others: {x.others}" if x.others else ""
        line += f". Message {x.message} goes out" if x.message else ""
        life.append(line + (" (our guess)" if x.mark in SOFT else ""))
    _list(out, "Its life", life)
    return out


def _service(pack: Pack, x: PService) -> list[str]:
    out = [f"{x.id} {x.name} (outside service)"]
    _add(out, "Used for", x.used_for)
    _add(out, "In the preview", x.in_preview)
    _list(out, "Features that use it", _refs(pack, x.features))
    return out


def _look_up(pack: Pack, lu: PLookUp) -> list[str]:
    out = [f"{lu.id} please look up: {lu.question}"]
    _add(out, "About which place", lu.here)
    _list(out, "Helps", _refs(pack, lu.helps))
    return out


def _open(pack: Pack, x: POpen) -> list[str]:
    out = [_open_point(x.id, x.question, x.stand_in)]
    _list(out, "About", _refs(pack, x.about))
    return out


def _leftover(pack: Pack, x: PLeftover) -> list[str]:
    out = [f"{x.id} a note about the package nobody could clear yet: {x.text}"]
    _list(out, "About", _refs(pack, x.ids))
    return out


def _other(pack: Pack, rec: Any) -> list[str]:
    return [f"{rec.id}: {pack.name_of(rec.id)}"]


_PRINT: dict[type, Callable[[Pack, Any], list[str]]] = {
    PCheck: lambda pack, x: [_check_line(x)],
    PFeature: _feature,
    PPath: _path,
    PScreen: _screen,
    PThing: _thing,
    PLookUp: _look_up,
    POpen: _open,
    PLeftover: _leftover,
    PService: _service,
    PPerson: _person,
    PRule: _rule,
}


def card(pack: Pack, number: str) -> str:
    """The record in words, or "" for a number the package does not have."""
    rec = pack.find(number)
    if rec is None:
        return ""
    lines = _PRINT.get(type(rec), _other)(pack, rec)
    _list(lines, "Still open or assumed here", _open_here(pack, number))
    _list(lines, "Messages that belong to it", _messages(pack, number, "\n".join(lines)))
    _list(lines, "Rules named above", rules_named(pack, "\n".join(lines)))
    return "\n".join(lines)


def _messages(pack: Pack, number: str, text: str) -> list[str]:
    """The messages a card names only by their number, and those that open this screen: when, to whom, word for word."""
    named = set(_MESSAGE.findall(text))
    out: list[str] = []
    for m in pack.messages:
        if m.id in named or (m.opens and m.opens == number):
            out.append(_message_line(pack, m))
    return out


def _message_line(pack: Pack, m: PMessage) -> str:
    to = f" to {pack.name_of(m.to)}" if pack.name_of(m.to) else ""
    opens = f" It opens {m.opens} {pack.name_of(m.opens)}." if m.opens else ""
    off = f" Can be turned off with the switch “{m.switch}”." if m.switch else ""
    how = f" Arrives as: {m.channel}." if m.channel else ""
    refused = f" If not allowed: {m.if_refused}" if m.if_refused else ""
    return f"{m.id}{to}: “{m.text}” {m.when}{opens}{off}{how}{refused}".strip()


def _open_here(pack: Pack, number: str) -> list[str]:
    """What the package leaves open about this record, what was assumed about it and what nobody could clear yet. An answer
    of the user is a decision; anything else holds only until somebody answers."""
    out = [_open_point(x.id, x.question, x.stand_in) for x in pack.open_points if number in x.about]
    out += [_check_line(x) for x in pack.please_check if number in x.about]
    out += [_assumed_line(x) for x in pack.assumed if number in x.about]
    out += [f"Note to clear: {x.text}" for x in pack.leftovers if number in x.ids]
    return out


def _open_point(id_: str, question: str, stand_in: str) -> str:
    until = f" Until the user answers it stands as: {stand_in}" if stand_in else ""
    return f"{id_} only the user can know: {question}{until}"


def _check_line(x: PCheck) -> str:
    why = f" It matters because: {x.why}" if x.why else ""
    if chosen := x.chosen():
        return f"{x.id} the user answered “{x.question}”: {chosen}{why}"
    until = f" Until the user answers: {x.proposal}" if x.proposal else ""
    choices = f" (answers offered: {'; '.join(x.answers)})" if x.answers else ""
    return f"{x.id} not answered: {x.question}{choices}{until}{why}"


def _assumed_line(x: PAssumed) -> str:
    said = {"accepted": " (the user accepted it)", "changed": " (the user's own words)"}
    return f"{x.id} assumed: {x.text}{said.get(x.state, '')}"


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


def _open_of_the_app(pack: Pack, numbers: set[str]) -> list[str]:
    """Open points and questions that belong to no record."""
    out = [
        _open_point(x.id, x.question, x.stand_in)
        for x in pack.open_points
        if not numbers & set(x.about)
    ]
    return out + [_check_line(x) for x in pack.please_check if not numbers & set(x.about)]


def _areas(pack: Pack, state: str) -> list[str]:
    return [
        f"{a.area.replace('_', ' ')}" + (f": {a.reason}" if a.reason else "")
        for a in pack.areas
        if a.state == state
    ]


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
    _add(out, "Built for", a.platform)
    _add(out, "How paying works", a.payment.replace("_", " "))
    _add(out, "How many apps", a.apps)
    _add(out, "How the app speaks", pack.look.tone)
    _add(out, "For whom", n.who)
    _add(out, "Their situation", n.situation)
    _add(out, "What usual apps do wrong for them", n.gap)
    _list(
        out,
        "What follows from that",
        [f"{_soft(c)} (why: {c.reason})" if c.reason else c for c, _ in n.consequences],
    )
    _list(
        out,
        "Kinds of people",
        [f"{p.id} {p.name}" + (f": {p.wants.text}" if p.wants else "") for p in pack.people],
    )
    if offline:
        for p in pack.people:
            lines = _person(pack, p)[1:]
            _list(out, f"More about {p.id} {p.name}", lines)
    _list(
        out,
        "The user said no to",
        [
            _not_included_line(x) if offline else x.what
            for x in pack.not_included
            if x.kind != "later"
        ],
    )
    if offline:
        _list(
            out,
            "Wanted later, not now",
            [_not_included_line(x) for x in pack.not_included if x.kind == "later"],
        )
    _list(
        out, "Areas of an app that ours has, and why", [t for t in _areas(pack, "in") if ":" in t]
    )
    _list(out, "Areas of an app that ours does without", _areas(pack, "not_needed"))
    _list(out, "Areas still asked about", _areas(pack, "asked"))
    numbers = set(pack.index())
    _list(
        out,
        "Notes about the package nobody could clear yet",
        [x.text for x in pack.leftovers if not numbers & set(x.ids)],
    )
    _list(out, "Still open for the whole app", _open_of_the_app(pack, numbers))
    if offline:
        _list(out, "Messages the app sends", [_message_line(pack, x) for x in pack.messages])
        _list(out, "Outside services", [_service_line(x) for x in pack.services])
        _add(out, "What the preview is filled with", pack.pretend_world)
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
        name = f" ({lk.palette_name})" if lk.palette_name else ""
        roles = [*lk.palette.items(), *lk.status_colours]
        out.append(f"Palette{name}: " + ", ".join(f"{k} {v}" for k, v in roles))
    if lk.sketch_title or lk.sketch_items or lk.sketch_action:
        layout = f", drawn as {lk.sketch_layout.replace('_', ' ')}" if lk.sketch_layout else ""
        out.append(f"The user's main screen as sketched: {lk.sketch_title}{layout}".rstrip())
        for title, line, badge in lk.sketch_items:
            extra = ", ".join(x for x in (line, badge) if x)
            out.append(f"- item: {title}" + (f" ({extra})" if extra else ""))
        _add(out, "Its main button", lk.sketch_action)
    _add(out, "What catches the eye first", lk.first_sight)
    _add(out, "Letters", lk.letters)
    _add(out, "Tone", lk.tone)
    _add(out, "Pictures", lk.pictures)
    _list(out, "Stay away from", lk.avoid)
    if lk.effects:
        out.append("Effects it may use: " + ", ".join(lk.effects))
    if lk.motion:
        out.append("How things move: " + ", ".join(lk.motion))
    if lk.places:
        out.append("Bottom row: " + ", ".join(lk.places))
    return "\n".join(out)
