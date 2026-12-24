"""The complete package of Compass (the Brief's optional section ``package``, D-282), read tolerantly.

Compass is never imported: this module knows the section's field names only, and a wrong or missing value is empty, never
an error. Every line keeps its mark (said / usual / guess / open) and the renderers print it, so a guess never looks like
a fact to the next agent.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from mde_compass_intake.models import Frozen
from mde_compass_intake.tolerant import m, rows, s, strs

MARKS = ("said", "usual", "guess", "open")
NOT_BUILT_KINDS = ("refused", "offered", "not_possible", "later")


def _mark(value: Any) -> str:
    text = s(value).lower()
    return text if text in MARKS else "guess"  # an unknown mark is never read as the person's word


class Line(Frozen):
    mark: str = "guess"
    kind: str = ""
    text: str = ""
    case: str = ""
    to: str = ""
    or_to: tuple[str, ...] = ()  # where it leads at another moment
    applies: bool = True
    words: tuple[str, ...] = ()
    reason: str = ""


class Person(Frozen):
    id: str
    name: str
    mark: str = "guess"
    lines: tuple[Line, ...] = ()
    first_screen: str = ""  # SCR-###
    words: tuple[str, ...] = ()
    reason: str = ""


class FeatureSheet(Frozen):
    id: str
    name: str
    group: str = ""
    mark: str = "guess"
    people: tuple[str, ...] = ()
    lines: tuple[Line, ...] = ()
    needs: tuple[str, ...] = ()
    leads_to: tuple[str, ...] = ()
    words: tuple[str, ...] = ()
    remembers: tuple[str, ...] = ()  # ENT-###
    reason: str = ""


class ScreenSheet(Frozen):
    id: str
    name: str
    mark: str = "guess"
    start: str = ""
    people: tuple[str, ...] = ()
    features: tuple[str, ...] = ()
    lines: tuple[Line, ...] = ()
    words: tuple[str, ...] = ()
    group: str = ""
    main_place: int = 0  # 1..5: its place in the bottom row; 0 = none
    main_for: tuple[str, ...] = ()  # the people in whose row it stands; () = all of ``people``
    reason: str = ""


class Rule(Frozen):
    id: str
    text: str
    mark: str = "guess"
    exceptions: str = ""
    figures: tuple[str, ...] = ()
    people: tuple[str, ...] = ()
    features: tuple[str, ...] = ()
    screens: tuple[str, ...] = ()
    words: tuple[str, ...] = ()
    reason: str = ""


class Message(Frozen):
    id: str
    when: str = ""
    text: str = ""
    mark: str = "guess"
    to_whom: str = ""
    opens: str = ""
    switch: str = ""
    features: tuple[str, ...] = ()
    to: tuple[str, ...] = ()  # ROL-###
    words: tuple[str, ...] = ()
    reason: str = ""


class State(Frozen):
    name: str
    how: str = ""
    others: str = ""
    message: str = ""
    mark: str = "guess"
    then: str = ""  # what stops, what goes on, what comes next and who does it
    words: tuple[str, ...] = ()
    reason: str = ""


class Thing(Frozen):
    id: str
    name: str
    mark: str = "guess"
    details: tuple[str, ...] = ()
    how_many: str = ""
    features: tuple[str, ...] = ()
    states: tuple[State, ...] = ()
    how_many_mark: str = "guess"
    words: tuple[str, ...] = ()
    reason: str = ""


class NotIncluded(Frozen):
    id: str
    what: str
    kind: str = "later"
    mark: str = "guess"
    quote: str = ""
    instead: str = ""
    falls_away: tuple[str, ...] = ()
    also_called: tuple[str, ...] = ()
    words: tuple[str, ...] = ()
    reason: str = ""
    feature: str = ""
    group: str = ""


class Pick(Frozen):
    name: str = ""
    description: str = ""
    strength: str = "wish"
    mark: str = "guess"
    not_chosen: tuple[str, ...] = ()
    words: tuple[str, ...] = ()
    reason: str = ""


class Look(Frozen):
    style: Pick = Pick()
    colours: Pick = Pick()
    main_screen: Pick = Pick()
    liked_app: Pick = Pick()
    palette: tuple[
        tuple[str, str], ...
    ] = ()  # (role, #rrggbb), in the order the package gives them
    density: str = ""
    dark: bool = False
    lines: tuple[Line, ...] = ()
    layout: str = ""
    round: int = 0
    palette_name: str = ""


class NicheFollow(Frozen):
    text: str
    mark: str = "guess"
    features: tuple[str, ...] = ()
    words: tuple[str, ...] = ()
    reason: str = ""


class LookUp(Frozen):
    id: str
    question: str
    helps: tuple[str, ...] = ()


class PointOption(Frozen):
    text: str
    changes: str = ""


class OpenPoint(Frozen):
    id: str
    question: str
    safe: str = ""
    answer: str = ""
    expensive: bool = False
    targets: tuple[str, ...] = ()
    options: tuple[PointOption, ...] = ()
    mark: str = "open"
    reason: str = ""


class UserWords(Frozen):
    id: str
    answer: str
    asked: str = ""
    ref: str = ""


class PathSheet(Frozen):
    id: str
    name: str
    features: tuple[str, ...] = ()
    steps: tuple[tuple[str, str], ...] = ()  # (screen id, what is done)
    lines: tuple[Line, ...] = ()
    people: tuple[str, ...] = ()
    mark: str = "guess"
    words: tuple[str, ...] = ()
    reason: str = ""


class ServiceSheet(Frozen):
    """An outside service, what it is for and what the preview does instead."""

    name: str
    used_for: str = ""
    preview: str = ""
    features: tuple[str, ...] = ()
    mark: str = "guess"
    reason: str = ""


class GroupAnswer(Frozen):
    """What one of the ten groups every app has came to: in, not_needed (with the reason) or open."""

    group: str
    answer: str = "in"
    mark: str = "guess"
    reason: str = ""


class Package(Frozen):
    size_band: str = ""  # small | medium | large; "" when the package does not say
    app_lines: tuple[Line, ...] = ()
    niche: tuple[Line, ...] = ()
    follows: tuple[NicheFollow, ...] = ()
    people: tuple[Person, ...] = ()
    features: tuple[FeatureSheet, ...] = ()
    screens: tuple[ScreenSheet, ...] = ()
    paths: tuple[PathSheet, ...] = ()
    rules: tuple[Rule, ...] = ()
    messages: tuple[Message, ...] = ()
    things: tuple[Thing, ...] = ()
    services: tuple[str, ...] = ()
    offline: tuple[Line, ...] = ()
    not_included: tuple[NotIncluded, ...] = ()
    look: Look = Look()
    open_points: tuple[OpenPoint, ...] = ()
    look_ups: tuple[LookUp, ...] = ()
    user_words: tuple[UserWords, ...] = ()
    language: str = ""
    name: str = ""  # of the app
    name_mark: str = "guess"
    groups: tuple[GroupAnswer, ...] = ()
    service_sheets: tuple[ServiceSheet, ...] = ()  # ``services`` with every field

    def said(self, word_ids: tuple[str, ...]) -> tuple[UserWords, ...]:
        wanted = set(word_ids)
        return tuple(w for w in self.user_words if w.id in wanted)


# ---------------------------------------------------------------- reading


def _lines(value: Any) -> tuple[Line, ...]:
    return tuple(
        Line(
            mark=_mark(r.get("mark")),
            kind=s(r.get("kind")),
            text=s(r.get("text")),
            case=s(r.get("case")),
            to=s(r.get("to")),
            or_to=strs(r.get("or_to")),
            applies=r.get("applies") is not False,
            words=strs(r.get("words")),
            reason=s(r.get("reason")),
        )
        for r in rows(value)
        if s(r.get("text")) or r.get("applies") is False
    )


def _pick(value: Any) -> Pick:
    r = m(value)
    return Pick(
        name=s(r.get("name")),
        description=s(r.get("description")),
        strength="rule" if s(r.get("strength")) == "rule" else "wish",
        mark=_mark(r.get("mark")),
        not_chosen=strs(r.get("not_chosen")),
        words=strs(r.get("words")),
        reason=s(r.get("reason")),
    )


def _whole(value: Any) -> int:
    return value if isinstance(value, int) and not isinstance(value, bool) and value > 0 else 0


def _figures(value: Any) -> tuple[str, ...]:
    return tuple(f"{s(r.get('value'))} {s(r.get('unit'))}".strip() for r in rows(value, "value"))


def read_package(brief: Mapping[str, Any]) -> Package | None:
    """The package of a Brief, or None when it has none (every Brief before D-282)."""
    raw = brief.get("package") if isinstance(brief, Mapping) else None
    if not isinstance(raw, Mapping) or not raw:
        return None
    band = s(m(raw.get("size")).get("band")).lower()
    look = m(raw.get("look"))
    return Package(
        size_band=band if band in ("small", "medium", "large") else "",
        app_lines=_lines(m(raw.get("app")).get("lines")),
        niche=_lines(m(raw.get("niche")).get("lines")),
        follows=tuple(
            NicheFollow(
                text=s(r.get("text")),
                mark=_mark(r.get("mark")),
                features=strs(r.get("features")),
                words=strs(r.get("words")),
                reason=s(r.get("reason")),
            )
            for r in rows(m(raw.get("niche")).get("follows"), "text")
        ),
        people=tuple(
            Person(
                id=s(r.get("id")),
                name=s(r.get("name")),
                mark=_mark(r.get("mark")),
                lines=_lines(r.get("lines")),
                first_screen=s(r.get("first_screen")),
                words=strs(r.get("words")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("people"), "id")
        ),
        features=tuple(
            FeatureSheet(
                id=s(r.get("id")),
                name=s(r.get("name")),
                group=s(r.get("group")),
                mark=_mark(r.get("mark")),
                people=strs(r.get("people")),
                lines=_lines(r.get("lines")),
                needs=strs(r.get("needs")),
                leads_to=strs(r.get("leads_to")),
                words=strs(r.get("words")),
                remembers=strs(r.get("remembers")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("features"), "id")
        ),
        screens=tuple(
            ScreenSheet(
                id=s(r.get("id")),
                name=s(r.get("name")),
                mark=_mark(r.get("mark")),
                start=s(r.get("start")),
                people=strs(r.get("people")),
                features=strs(r.get("features")),
                lines=_lines(r.get("lines")),
                words=strs(r.get("words")),
                group=s(r.get("group")),
                main_place=_whole(r.get("main_place")),
                main_for=strs(r.get("main_for")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("screens"), "id")
        ),
        paths=tuple(
            PathSheet(
                id=s(r.get("id")),
                name=s(r.get("name")),
                features=strs(r.get("features")),
                steps=tuple(
                    (s(x.get("screen")), s(x.get("action"))) for x in rows(r.get("steps"), "screen")
                ),
                lines=_lines(r.get("lines")),
                people=strs(r.get("people")),
                mark=_mark(r.get("mark")),
                words=strs(r.get("words")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("paths"), "id")
        ),
        rules=tuple(
            Rule(
                id=s(r.get("id")),
                text=s(r.get("text")),
                mark=_mark(r.get("mark")),
                exceptions=s(r.get("exceptions")),
                figures=_figures(r.get("figures")),
                people=strs(r.get("people")),
                features=strs(r.get("features")),
                screens=strs(r.get("screens")),
                words=strs(r.get("words")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("rules"), "id", "text")
        ),
        messages=tuple(
            Message(
                id=s(r.get("id")),
                when=s(r.get("when")),
                text=s(r.get("text")),
                mark=_mark(r.get("mark")),
                to_whom=s(r.get("to_whom")),
                opens=s(r.get("opens")),
                switch=s(r.get("switch")),
                features=strs(r.get("features")),
                to=strs(r.get("to")),
                words=strs(r.get("words")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("messages"), "id")
        ),
        things=tuple(
            Thing(
                id=s(r.get("id")),
                name=s(r.get("name")),
                mark=_mark(r.get("mark")),
                details=strs(r.get("details")),
                how_many=s(r.get("how_many")),
                features=strs(r.get("features")),
                states=tuple(
                    State(
                        name=s(x.get("name")),
                        how=s(x.get("how")),
                        others=s(x.get("others")),
                        message=s(x.get("message")),
                        mark=_mark(x.get("mark")),
                        then=s(x.get("then")),
                        words=strs(x.get("words")),
                        reason=s(x.get("reason")),
                    )
                    for x in rows(r.get("states"), "name")
                ),
                how_many_mark=_mark(r.get("how_many_mark")),
                words=strs(r.get("words")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("things"), "id")
        ),
        services=tuple(
            f"[{_mark(r.get('mark'))}] {s(r.get('name'))}: {s(r.get('used_for'))}"
            for r in rows(raw.get("services"), "name")
        ),
        offline=_lines(raw.get("offline")),
        not_included=tuple(
            NotIncluded(
                id=s(r.get("id")),
                what=s(r.get("what")),
                kind=s(r.get("kind")) if s(r.get("kind")) in NOT_BUILT_KINDS else "later",
                mark=_mark(r.get("mark")),
                quote=s(r.get("quote")),
                instead=s(r.get("instead")),
                falls_away=strs(r.get("falls_away")),
                also_called=strs(r.get("also_called")),
                words=strs(r.get("words")),
                reason=s(r.get("reason")),
                feature=s(r.get("feature")),
                group=s(r.get("group")),
            )
            for r in rows(raw.get("not_included"), "what")
        ),
        look=Look(
            style=_pick(look.get("style")),
            colours=_pick(look.get("colours")),
            main_screen=_pick(look.get("main_screen")),
            liked_app=_pick(look.get("liked_app")),
            palette=tuple(
                (str(k), v.strip())
                for k, v in m(look.get("palette")).items()
                if k != "name" and isinstance(v, str) and v.strip().startswith("#")
            ),
            density=s(look.get("density")),
            dark=look.get("dark") is True,
            lines=_lines(look.get("lines")),
            layout=s(look.get("layout")),
            round=_whole(look.get("round")),
            palette_name=s(m(look.get("palette")).get("name")),
        ),
        open_points=tuple(
            OpenPoint(
                id=s(r.get("id")),
                question=s(r.get("question")),
                safe=s(r.get("safe")),
                answer=s(r.get("answer")),
                expensive=r.get("expensive") is True,
                targets=strs(r.get("targets")),
                options=tuple(
                    PointOption(text=s(x.get("text")), changes=s(x.get("changes")))
                    for x in rows(r.get("options"), "text")
                ),
                mark=_mark(r.get("mark")) if r.get("mark") else "open",
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("open_points"), "question")
        ),
        look_ups=tuple(
            LookUp(id=s(r.get("id")), question=s(r.get("question")), helps=strs(r.get("helps")))
            for r in rows(raw.get("look_ups"), "question")
        ),
        user_words=tuple(
            UserWords(
                id=s(r.get("id")),
                answer=s(r.get("answer")),
                asked=s(r.get("asked")),
                ref=s(r.get("ref")),
            )
            for r in rows(raw.get("user_words"), "id", "answer")
        ),
        language=s(raw.get("language")),
        name=s(m(raw.get("app")).get("name")),
        name_mark=_mark(m(raw.get("app")).get("name_mark")),
        groups=tuple(
            GroupAnswer(
                group=s(r.get("group")),
                answer=s(r.get("answer")) or "in",
                mark=_mark(r.get("mark")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("groups"), "group")
        ),
        service_sheets=tuple(
            ServiceSheet(
                name=s(r.get("name")),
                used_for=s(r.get("used_for")),
                preview=s(r.get("preview")),
                features=strs(r.get("features")),
                mark=_mark(r.get("mark")),
                reason=s(r.get("reason")),
            )
            for r in rows(raw.get("services"), "name")
        ),
    )


# ---------------------------------------------------------------- printing (every line carries its mark)


def line_text(line: Line) -> str:
    if not line.applies:
        return f"[{line.mark}] {line.kind}: does not apply"
    head = f"{line.kind} ({line.case})" if line.case else line.kind
    to = f" -> {' or '.join([line.to, *line.or_to])}" if line.to else ""
    return f"[{line.mark}] {head}: {line.text}{to}" if head else f"[{line.mark}] {line.text}{to}"


def rule_text(rule: Rule) -> str:
    extra = f"; except: {rule.exceptions}" if rule.exceptions else ""
    figs = f"; figures: {', '.join(rule.figures)}" if rule.figures else ""
    return f"{rule.id} [{rule.mark}] {rule.text}{extra}{figs}"


def not_included_text(item: NotIncluded) -> str:
    also = f" (also called: {', '.join(item.also_called)})" if item.also_called else ""
    quote = f' - the person said: "{item.quote}"' if item.quote else ""
    instead = f"; instead: {item.instead}" if item.instead else ""
    return f"[{item.mark}] {item.kind}: {item.what}{also}{instead}{quote}"


def message_text(msg: Message) -> str:
    opens = f"; opens {msg.opens}" if msg.opens else ""
    switch = f"; switch: {msg.switch}" if msg.switch else ""
    return f'{msg.id} [{msg.mark}] when {msg.when}: to {msg.to_whom} "{msg.text}"{opens}{switch}'


def thing_text(thing: Thing) -> list[str]:
    out = [f"{thing.id} [{thing.mark}] {thing.name}: {', '.join(thing.details)}"]
    out += [
        f"  {x.name} [{x.mark}]: {x.how}; others see: {x.others}; message: {x.message or '-'}"
        for x in thing.states
    ]
    return out


def look_text(look: Look) -> list[str]:
    out: list[str] = []
    for label, pick in (
        ("Style", look.style),
        ("Colours", look.colours),
        ("Main screen", look.main_screen),
        ("Liked app", look.liked_app),
    ):
        if pick.name:
            what = f" - {pick.description}" if pick.description else ""
            out.append(f"{label} [{pick.mark}, {pick.strength}]: {pick.name}{what}")
    if look.palette:
        out.append("Palette: " + ", ".join(f"{role} {value}" for role, value in look.palette))
    out += [line_text(x) for x in look.lines]
    return out


__all__ = [
    "MARKS",
    "NOT_BUILT_KINDS",
    "FeatureSheet",
    "Line",
    "Look",
    "LookUp",
    "Message",
    "NicheFollow",
    "NotIncluded",
    "OpenPoint",
    "Package",
    "PathSheet",
    "Person",
    "Pick",
    "Rule",
    "ScreenSheet",
    "State",
    "Thing",
    "UserWords",
    "line_text",
    "look_text",
    "message_text",
    "not_included_text",
    "read_package",
    "rule_text",
    "thing_text",
]
