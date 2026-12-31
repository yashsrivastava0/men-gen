"""The package with short numbers (``S03``, ``F01``; a field per line), brought into the shape with long ones (D-411).

Nothing is judged or left out here: each field goes to the place where ``book_package.py`` looks for it, and a number is
written the long way everywhere, also inside a sentence ("the plan (S02)" becomes "the plan (SCR-002)"). What the short
shape does not say as a field is worked out from what it does say:

* the button of an action is the name in quotes ("Touch “Book”"); the moment of a special case is what stands before ": ";
* the features of a thing are those that remember it, of a path those that happen wholly on its screens, of a message those
  of the rules it names.

``assumed`` is not copied: each of these guesses stands at its record already, with the mark "guess" and its reason.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping
from typing import Any

from mde_compass_intake.tolerant import m, rows, s, strs

LONG = {"W": "ROL", "F": "FTR", "N": "NIN", "P": "FLW", "R": "RUL", "M": "MSG", "T": "ENT"}
LONG |= {"S": "SCR", "C": "CHK", "L": "RR", "U": "WRD"}
OPEN_FROM = 100  # C01 is CHK-001 and O01 is CHK-101: both are open points of the book
LISTS = {
    "W": "people",
    "F": "features",
    "N": "not_included",
    "P": "paths",
    "R": "rules",
    "M": "messages",
}
LISTS |= {
    "T": "things",
    "S": "screens",
    "C": "please_check",
    "O": "open_points",
    "L": "look_ups",
    "U": "words",
}
AREAS = {"special": "niche", "settings": "settings_account"}  # the other names are the same
KINDS = {"not_picked": "offered"}
CASE_MAX = 90  # letters before ": " that may be the name of a moment; more is a sentence
_NUMBER = re.compile(r"\b([A-Z])(\d{2,})\b")
_BUTTON = re.compile(r"[“\"]([^”\"]{1,60})[”\"]")


def is_short(raw: Mapping[str, Any]) -> bool:
    """Does this package count its records the short way?"""
    ids = [s(r.get("id")) for part in ("screens", "features") for r in rows(raw.get(part), "id")]
    return bool(ids) and all(re.fullmatch(r"[SF]\d{2,}", i) for i in ids)


def long_number(short: str) -> str:
    found = _NUMBER.fullmatch(short)
    if found and found[1] == "O":
        return f"CHK-{OPEN_FROM + int(found[2]):03d}"
    return f"{LONG[found[1]]}-{int(found[2]):03d}" if found and found[1] in LONG else short


def lengthen(value: Any, long: Mapping[str, str], keep: Iterable[str] = ()) -> Any:
    """``value`` with each short number in it written the long way, in every text and list. ``long`` says which numbers there
    are: "A12" of a street stays. ``keep`` are fields that stay letter for letter (a quote, an address)."""

    def turn(x: Any) -> Any:
        if isinstance(x, str):
            return _NUMBER.sub(lambda found: long.get(found[0], found[0]), x)
        if isinstance(x, Mapping):
            return {k: v if k in keep else turn(v) for k, v in x.items()}
        return [turn(v) for v in x] if isinstance(x, (list, tuple)) else x

    return turn(value)


def short_numbers(numbers: Iterable[str]) -> dict[str, str]:
    """``{"S03": "SCR-003"}`` for the numbers of a package that is read already."""
    letters, out = {v: k for k, v in LONG.items()}, dict[str, str]()
    for number in numbers:
        prefix, _, n = number.partition("-")
        if prefix in letters and n.isdigit():
            opened = prefix == "CHK" and int(n) > OPEN_FROM
            out[f"O{int(n) - OPEN_FROM:02d}" if opened else f"{letters[prefix]}{int(n):02d}"] = (
                number
            )
    return out


def _known(raw: Mapping[str, Any]) -> dict[str, str]:
    """Every number of this package. A group and a service have none in the long shape: there their names stand."""
    out = {
        s(r.get("id")): f"“{s(r.get('name'))}”"
        for part in ("groups", "services")
        for r in rows(raw.get(part), "id", "name")
    }
    return out | {
        i: long_number(i)
        for part in LISTS.values()
        for r in rows(raw.get(part), "id")
        if (i := s(r.get("id")))
    }


# ---------------------------------------------------------------------------------------------------------- the lines
def _line(kind: str, value: Any, case: str = "", to: str = "") -> dict[str, Any]:
    r = m(value)
    out = {k: r.get(k) for k in ("mark", "words", "reason")}
    return {**out, "kind": kind, "text": s(r.get("text")), "case": case, "to": to}


def _named(record: Mapping[str, Any], kinds: Mapping[str, str]) -> list[dict[str, Any]]:
    """The single lines of a record; one that is said not to apply stays as a line that says so."""
    without = set(strs(record.get("not_applicable")))
    out: list[dict[str, Any]] = []
    for field, kind in kinds.items():
        many = record.get(field)
        for x in many if isinstance(many, list) else [many]:
            line = _cased(kind, x) if kind in ("what_if", "special") else _line(kind, x)
            if line["text"]:
                out.append(line)
        if field in without and not any(x["kind"] == kind for x in out):
            out.append({"kind": kind, "mark": "usual", "applies": False})
    return out


def _cased(kind: str, value: Any) -> dict[str, Any]:
    """ "The code is wrong: “We do not know this code.”" is a moment and what happens then."""
    line = _line(kind, value)
    head, colon, then = line["text"].partition(": ")
    if colon and then.strip() and len(head) <= CASE_MAX and not re.search(r"[.“”\"]", head):
        line["case"], line["text"] = head.strip(), then.strip()
    return line


def _action(value: Mapping[str, Any], mark: Any) -> dict[str, Any]:
    does, follows = s(value.get("text")), s(value.get("follows"))
    button = _BUTTON.search(does)
    text = " → ".join(t for t in (does, follows) if t) if button else follows
    line = {"mark": mark, "text": text or does, "to": value.get("to")}
    return {**line, "kind": "action", "case": button[1] if button else does}


PHONES = {"iphone": "iPhone only", "android": "Android only", "both": "iPhone and Android"}
PAYING = {
    "in_app": "pay in the app, for a service or product (the preview only pretends)",
    "at_place": "pay at the place",
    "pay_later": "pay later, by bill or transfer",
    "app_features": "pay in the app, for extra features of the app (the preview only pretends)",
    "none": "nothing is paid",
}
# what a screen shows while loading, while empty, after a failure and how one tries again
STATES = {"loading": "While it loads", "empty": "Nothing there yet", "error": "It did not work",
          "retry": "Trying again"}  # fmt: skip


def _chosen(words: Mapping[str, str], value: Any) -> tuple[str, ...]:
    said = words.get(s(value))
    return (said,) if said else ()


def _plain(kind: str, label: str, values: Iterable[str]) -> list[dict[str, Any]]:
    text = ", ".join(v for v in values if v)
    return [{"kind": kind, "mark": "usual", "text": f"{label}: {text}"}] if text else []


def _states(screen: Mapping[str, Any]) -> list[dict[str, Any]]:
    out = [
        {"kind": "special", "mark": "usual", "case": case, "text": s(screen.get(name))}
        for name, case in STATES.items()
        if s(screen.get(name))
    ]
    picture = m(screen.get("picture"))
    if s(picture.get("subject")):
        more = ", ".join(x for x in (s(picture.get(k)) for k in ("mood", "shape", "source")) if x)
        text = s(picture.get("subject")) + (f" ({more})" if more else "")
        out.append({"kind": "pictures", "mark": "usual", "text": f"Picture: {text}"})
    return out


# -------------------------------------------------------------------------------------------------------- the records
def _look(look: Mapping[str, Any]) -> dict[str, Any]:
    def pick(name: str) -> dict[str, Any]:
        r = m(look.get(name))
        return {**r, "name": r.get("label"), "description": r.get("own_words")}

    shape = m(look.get("style_look"))
    lines = _named(
        look,
        {"first_sight": "thought", "letters": "letters", "tone": "words", "pictures": "pictures"}
        | {"avoid": "must_not_look_like"},
    )
    return {
        **{k: pick(k) for k in ("style", "colours", "main_screen", "liked_app")},
        "palette": look.get("palette"),
        "layout": look.get("main_layout"),
        "lines": [
            *lines,
            *_sketch(m(look.get("sketch"))),
            *_plain("effects", "Effects it may use", strs(look.get("effects"))),
            *_plain("motion", "How things move", strs(look.get("motion"))),
        ],
        **{k: shape.get(k) for k in ("round", "density", "dark")},
    }


def _sketch(sketch: Mapping[str, Any]) -> list[dict[str, Any]]:
    """The small picture of the own main screen that the person saw when choosing the look, in one sentence."""
    items = [
        ", ".join(t for t in (s(x.get("title")), s(x.get("line")), s(x.get("badge"))) if t)
        for x in rows(sketch.get("items"), "title")
    ]
    parts = [
        s(sketch.get("title")) and f"titled “{s(sketch.get('title'))}”",
        items and f"with {'; '.join(items)}",
        s(sketch.get("main_action")) and f"the main button “{s(sketch.get('main_action'))}”",
        strs(sketch.get("places")) and f"below, {', '.join(strs(sketch.get('places')))}",
    ]
    text = ", ".join(p for p in parts if p)
    said = f"The main screen was drawn for the person like this, with made-up content: {text}."
    return [{"kind": "sketch", "mark": "guess", "text": said}] if text else []


def _points(raw: Mapping[str, Any]) -> list[dict[str, Any]]:
    """What is asked on the approval page (expensive, with ready answers), then what only the person can know."""
    out: list[dict[str, Any]] = []
    for r in rows(raw.get("please_check"), "question"):
        ready = {s(a.get("id")): s(a.get("text")) for a in rows(r.get("answers"), "text")}
        answer = s(r.get("own_words")) or ready.get(s(r.get("answer")), "")
        out.append(
            {
                **{k: r.get(k) for k in ("id", "question", "mark")},
                "reason": s(r.get("why")) or s(r.get("reason")),
                "options": [{"text": t} for t in ready.values()],
                "safe": ready.get(s(r.get("proposal")), ""),
                "answer": answer,
                "expensive": True,
                "targets": r.get("about"),
            }
        )
    for r in rows(raw.get("open_points"), "question"):
        keep = {k: r.get(k) for k in ("id", "question", "mark", "reason")}
        out.append({**keep, "safe": r.get("stand_in"), "targets": r.get("about")})
    return out


def _numbers_in(kind: str, *texts: Any) -> list[str]:
    return [f"{a}{n}" for t in texts for a, n in _NUMBER.findall(s(t)) if a == kind]


def _features_of_path(path: Mapping[str, Any], features: Iterable[Mapping[str, Any]]) -> list[str]:
    walked = {*strs(path.get("screens")), *(s(x.get("screen")) for x in rows(path.get("steps")))}
    on = {s(f.get("id")): set(strs(f.get("screens"))) for f in features}
    whole = [i for i, screens in on.items() if screens and screens <= walked]
    return whole or [i for i, screens in on.items() if screens & walked]


def as_long(raw: Mapping[str, Any]) -> dict[str, Any]:
    """The same package in the long shape. A field with a wrong value is empty there, as everywhere in this reader."""
    app, niche = m(raw.get("app")), m(raw.get("niche"))
    area = {s(g.get("id")): s(g.get("area")) for g in rows(raw.get("groups"), "id")}
    people = {s(r.get("id")): s(r.get("name")) for r in rows(raw.get("people"), "id")}
    features, screens = rows(raw.get("features"), "id"), rows(raw.get("screens"), "id")
    rules = {s(r.get("id")): r for r in rows(raw.get("rules"), "id")}

    def group(r: Mapping[str, Any]) -> str:
        name = area.get(s(r.get("group")), "")
        return AREAS.get(name, name)

    def message(r: Mapping[str, Any]) -> dict[str, Any]:
        to = [i for i in _numbers_in("W", r.get("to")) if i in people]
        named = {f for i in _numbers_in("R", r.get("when")) for f in strs(m(rules.get(i)).get("features"))}  # fmt: skip
        whom = ", ".join(people[i] for i in to) or s(r.get("to"))
        return {**r, "to": to, "to_whom": whom, "features": sorted(named)}

    def start(r: Mapping[str, Any]) -> str:
        before = strs(r.get("comes_from"))
        return "" if any(b[:1] == "S" for b in before) else "a message" if before else "first opening"  # fmt: skip

    out: dict[str, Any] = {
        "language": raw.get("language"),
        "size": {"band": raw.get("size")},
        "app": {
            "name": m(app.get("name")).get("text"),
            "name_mark": m(app.get("name")).get("mark"),
            "name_words": m(app.get("name")).get("words"),
            "name_reason": m(app.get("name")).get("reason"),
            "lines": [
                *_named(
                    app,
                    {k: k for k in ("sentence", "problem", "goal", "place", "languages")}
                    | {"money": "money", "devices": "devices", "apps": "how_many"},
                ),
                *_named(raw, {"pretend_world": "pretend_world"}),
                *_plain("devices", "Built for", _chosen(PHONES, app.get("platform"))),
                *_plain("money", "How paying works", _chosen(PAYING, app.get("payment"))),
            ],
        },
        "niche": {
            "lines": _named(niche, {"who": "who", "situation": "situation", "gap": "wrong_today"}),
            "follows": [
                {**r, "features": r.get("points")} for r in rows(niche.get("consequences"), "text")
            ],
        },
        "groups": [
            {
                "group": AREAS.get(s(r.get("area")), s(r.get("area"))),
                "answer": "open" if r.get("state") == "asked" else r.get("state"),
                "reason": r.get("reason"),
            }
            for r in rows(raw.get("areas"), "area")
        ],
        "people": [
            {
                **r,
                "lines": _named(
                    r,
                    {k: k for k in ("who", "wants", "signs_in")}
                    | {k: k for k in ("may_see", "may_change", "never_sees")},
                ),
            }
            for r in rows(raw.get("people"), "id")
        ],
        "features": [
            {
                **r,
                "group": group(r),
                "lines": _named(
                    r,
                    {k: k for k in ("sentence", "why", "starts", "does", "follows", "other_side")}
                    | {k: k for k in ("what_if", "not_part", "done_when")},
                ),
            }
            for r in features
        ],
        "not_included": [
            {
                **r,
                "kind": KINDS.get(s(r.get("kind")), r.get("kind")),
                "quote": r.get("why") if r.get("mark") == "said" else "",
                "reason": s(r.get("reason")) or s(r.get("why")),
            }
            for r in rows(raw.get("not_included"), "what")
        ],
        "paths": [
            {
                **r,
                "steps": [
                    {"screen": x.get("screen"), "action": x.get("text")}
                    for x in rows(r.get("steps"), "text")
                ],
                "features": _features_of_path(r, features),
                "lines": _named(r, {"what_if": "what_if", "done_when": "done_when"}),
            }
            for r in rows(raw.get("paths"), "id")
        ],
        "rules": [{**r, "people": r.get("applies_to")} for r in rules.values()],
        "messages": [message(r) for r in rows(raw.get("messages"), "id")],
        "things": [
            {
                **r,
                "how_many": m(r.get("how_many")).get("text"),
                "how_many_mark": m(r.get("how_many")).get("mark"),
                "features": [f.get("id") for f in features if r["id"] in strs(f.get("remembers"))],
            }
            for r in rows(raw.get("things"), "id")
        ],
        "services": [
            {**r, "preview": r.get("in_preview")} for r in rows(raw.get("services"), "name")
        ],
        "offline": [_line("offline", x) for x in rows(raw.get("offline"), "text")],
        "look": _look(m(raw.get("look"))),
        "screens": [
            {
                **r,
                "group": group(r),
                "start": start(r),
                "lines": [
                    *_named(r, {"purpose": "purpose", "shows": "shows"}),
                    *[_action(x, r.get("mark")) for x in rows(r.get("does"), "text")],
                    *_named(r, {"special": "special"}),
                    *_states(r),
                ],
            }
            for r in screens
        ],
        "open_points": _points(raw),
        "look_ups": raw.get("look_ups"),
    }
    out = lengthen(out, _known(raw))
    # what the person said stays letter for letter: only its own number changes
    out["user_words"] = [
        {"id": long_number(s(r.get("id"))), "asked": r.get("asked"), "answer": r.get("text"), "ref": r.get("source")}
        for r in rows(raw.get("words"), "id", "text")
    ]  # fmt: skip
    return out


__all__ = ["as_long", "is_short", "lengthen", "long_number", "short_numbers"]
