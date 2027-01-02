"""Write the book so the builder reads it. The builder reads ``records.json``, ignores keys it does not know and only takes
some values in one form; :func:`fit_for_builder` puts every fact where it looks, in that form. It can run any number of
times: what it added before is taken out first. ``checks_builder`` holds the checks of the same rules."""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable, Mapping
from functools import cache
from pathlib import Path
from typing import Any

import yaml

from .base import Line, Rec
from .book import Book
from .builder_calls import fill_known
from .builder_refs import plain_names
from .checks_screens import source_problem
from .looks import BUTTON_ROLES, COLOUR_ROLES, Look, LookMotion, OwnColour
from .screens import Motion, ScreenWorks
from .texts import snake
from .works import Decision, Message, Operation, PhonePart, Rule

PATH = Path(__file__).parents[1] / "data" / "platform" / "builder_runtime.yaml"


class Runtime(Rec):
    version: int
    phone: list[str]
    missing: list[str]
    channels: list[str]
    libraries: list[str]
    places_max: int
    same_as: dict[str, str]
    library_of: dict[str, str]
    ui_only: list[str]
    left_out: list[str]


@cache
def runtime() -> Runtime:
    return Runtime.model_validate(yaml.safe_load(PATH.read_text(encoding="utf-8")))


# ------------------------------------------------------------------------------------------------------- names and words
ROLE_NAMES: frozenset[str] = frozenset(
    {*COLOUR_ROLES, *BUTTON_ROLES, "info", "text_on_info", "dark_ground"}
)
CHANNEL_WORDS = {"inside the app": "in the app", "text_message": "text message", "inside_app": "in the app"}  # fmt: skip
_PLATFORM = re.compile(
    r"(?i)\b(iphone|ipad|ios|android|web browser|smartphones?|phones? and tablets?)\b"
)
PLATFORM_LINE = "APP.platform"
PLATFORM_TEXT = "The app runs on iPhone and Android phones."
_REFUSAL = re.compile(r"(?i)refus|not allow|denied|did not allow|without (the )?permission|switched off|turned off")  # fmt: skip
_ABILITY_WORDS = {
    "camera": r"camera|photo|picture",
    "photos": r"photo|picture|gallery",
    "photo_library": r"photo|picture|gallery",
    "photo_picker": r"photo|picture|gallery",
    "location": r"location|where you are|position|near",
    "place": r"location|map|where",
    "push_remote": r"message|notif|remind",
    "push_local": r"message|notif|remind",
    "notifications": r"message|notif|remind",
    "calendar": r"calendar",
}


def ability_name(wanted: str) -> str:
    """The name the runtime knows an ability by; "" when it is no ability of the phone at all (looks and movement)."""
    name = snake(wanted)
    name = runtime().same_as.get(name, name)
    return "" if name in runtime().ui_only else name


def library_for(ability: str, wanted: str) -> str:
    """The library the writer named when the template has it, else the usual one, else none."""
    known = runtime().libraries
    if wanted.strip() in known:
        return wanted.strip()
    return runtime().library_of.get(ability, "")


def refusal_id(screen: str, part: PhonePart) -> str:
    """The moment code writes when no writer said what stands there."""
    return f"{screen}.m.{snake(part.ability)}_not_allowed"


def says_refusal(works: ScreenWorks, part: PhonePart) -> bool:
    """Does this screen already say what stands there when the phone was not allowed?"""
    if any(m.id == refusal_id(works.id, part) and m.says.strip() for m in works.moments):
        return True
    about = re.compile(_ABILITY_WORDS.get(part.ability, re.escape(part.ability.replace("_", " "))), re.I)  # fmt: skip
    rows = [(f"{m.moment} {m.happens} {m.can_do}", m.says) for m in works.moments]
    rows += [(f"{f.code} {f.next}", f.says) for a in works.actions for f in a.failures]
    return any(
        says.strip() and _REFUSAL.search(f"{what} {says}") and about.search(f"{what} {says}")
        for what, says in rows
    )


# -------------------------------------------------------------------------------------------------------------- motion
_TIME = re.compile(r"(\d+(?:\.\d+)?)\s*(ms\b|milliseconds?\b|seconds?\b|s\b)")
MOTION_MAX = 3
MS_MIN, MS_MAX = 40, 600


def times_ms(text: str) -> list[int]:
    return [round(float(n) * (1 if u.startswith("m") else 1000)) for n, u in _TIME.findall(text)]


def has_time(text: str) -> bool:
    """The builder reads ``N ms`` between 40 and 600; seconds it does not read."""
    return any(
        MS_MIN <= int(n) <= MS_MAX for n in re.findall(r"(\d+)(?= ?(?:ms|milliseconds))", text)
    )


def has_curve(text: str) -> bool:
    """ "spring" or "linear" picks the curve; "no spring" alone picks nothing."""
    if re.search(r"(?i)\blinear\b", text):
        return True
    return bool(re.search(r"(?i)\bspring\b", text)) and not re.search(r"(?i)\bno spring\b", text)


def fit_motion(m: LookMotion) -> LookMotion:
    text = m.how_fast.strip().rstrip(".")
    if not has_time(text):
        found = times_ms(text)
        ms = min(max(found[0], MS_MIN), MS_MAX) if found else 220
        text = f"{ms} ms, {text}" if text else f"{ms} ms"
    if not has_curve(text):
        fades = re.search(r"(?i)fade|dim|colou?r|opacity|no spring|no bounce", f"{m.what} {text}")
        text = f"{text}, {'linear' if fades else 'spring'}"
    return m.model_copy(update={"how_fast": text})


# ------------------------------------------------------------------------------------------------------------- colours
def own_name(name: str) -> str:
    """A colour of a look's own never has the name of a role: the builder would overwrite the role with it."""
    return f"{name.strip()} tone" if snake(name) in ROLE_NAMES else name.strip()


def chosen_look(book: Book) -> Look | None:
    looks = book.looks
    return (
        next((x for x in looks if x.number == book.meta.chosen_look), None)
        or next((x for x in looks if x.recommended), None)
        or (looks[0] if looks else None)
    )


# ------------------------------------------------------------------------------------------------------------ messages
_ADDED_MESSAGE = "added: the builder reads a message's time and receiver here"
_ADDED_STATES = "added: the builder reads what each state means here"
_ADDED_TIME = "added: the package names no time"
_SENDS = re.compile(r"\s*\[MSG-\d+: sends [^\]]*\]")
_WORRY = re.compile(r"\s*\[Worry: [^\]]*\]")


def senders(book: Book, message: Message) -> list[Operation]:
    """The server calls that carry out a change which sends this message."""
    actions = {a.id: a.operation for w in book.works for a in w.actions}
    calls = {o.name: o for o in book.operations}
    found: dict[str, Operation] = {}
    for thing in book.things:
        for move in thing.moves:
            if move.message == message.id and (name := actions.get(move.by) or move.by) in calls:
                found[name] = calls[name]
    return list(found.values())


def receiver(book: Book, message: Message) -> str:
    if message.to_whom.strip():
        return message.to_whom.strip().rstrip(".")
    names = [p.name for p in book.people if p.id in message.to]
    return " and ".join(names) if names else "the person it concerns"


def send_time(message: Message) -> tuple[str, bool]:
    """``(when, assumed)``: a reminder nobody gave a time gets the usual one."""
    when = message.when.strip().rstrip(".")
    reminder = re.search(r"(?i)remind", f"{when} {message.text}")
    if not when:
        return ("the day before at 18:00" if reminder else "as soon as it happens"), True
    if reminder and not re.search(r"\d|hour|minute", when, re.I):
        if re.search(r"(?i)day before|evening", when):
            return f"{when} at 18:00", True
        if re.search(r"(?i)morning|same day|that day", when):
            return f"{when} at 09:00", True
    return when, False


def _sentence(book: Book, m: Message) -> str:
    when, _ = send_time(m)
    text = m.text.replace("]", ")").replace("[", "(")
    return f"[{m.id}: sends a {m.channel} message to {receiver(book, m)}, {when}: “{text}”]"


def added_rule(rule: Rule) -> bool:
    """A rule :func:`fit_for_builder` wrote itself. No step that writes rules may take it for its own."""
    return rule.reason in (_ADDED_MESSAGE, _ADDED_STATES)


def _subject(rule: Rule) -> str:
    """What an added rule is about, whatever it says by now: "MSG-001", "What each state of Order means"."""
    return rule.text.partition(":")[0]


def _add_rule(book: Book, text: str, screens: Iterable[str], reason: str, before: Mapping[str, str]) -> None:  # fmt: skip
    here = [s for s in dict.fromkeys(screens) if s]
    rule = Rule(id="", text=text, screens=here, origin="decided", reason=reason)
    used = [int(n[4:]) for n in (*(r.id for r in book.rules), *before.values()) if re.fullmatch(r"RUL-\d+", n)]  # fmt: skip
    rule.id = before.get(_subject(rule)) or f"RUL-{max(used, default=0) + 1:03d}"
    book.rules.append(rule)
    for works in book.works:
        if works.id in here:
            works.rules.append(rule.id)


def _take_back_added_rules(book: Book) -> dict[str, str]:
    """Takes them out, and says which number each had: written again it keeps it, because sheets written in between may
    name it."""
    mine = {_subject(r): r.id for r in book.rules if added_rule(r)}
    gone = set(mine.values())
    book.rules = [r for r in book.rules if r.id not in gone]
    for works in book.works:
        works.rules = [r for r in works.rules if r not in gone]
    return mine


def _screens_of_message(book: Book, m: Message) -> list[str]:
    if m.opens:
        return [m.opens]
    of_thing = [s for t in book.things for mv in t.moves if mv.message == m.id for s in t.screens]
    if of_thing:
        return of_thing[:3]
    first = [p.first_screen for p in book.people if p.id in m.to and p.first_screen]
    return first or [p.first_screen for p in book.people[:1] if p.first_screen]


def _messages(book: Book, before: Mapping[str, str]) -> None:
    for o in book.operations:
        o.does = _SENDS.sub("", o.does)
    book.decisions = [d for d in book.decisions if d.reason != _ADDED_TIME]
    for i, m in enumerate(book.messages):
        channel = CHANNEL_WORDS.get(m.channel, m.channel)
        if channel != m.channel:
            book.messages[i] = m = m.model_copy(update={"channel": channel})
        when, assumed = send_time(m)
        if assumed:
            used = [int(d.id[4:]) for d in book.decisions if re.fullmatch(r"DEC-\d+", d.id)]
            book.decisions.append(Decision(id=f"DEC-{max(used, default=0) + 1:03d}", kind="guess", question=f"When is {m.id} sent?", decision=when, about=[m.id], decided_in="paths", origin="usual", reason=_ADDED_TIME))  # fmt: skip
        sentence, calls = _sentence(book, m), senders(book, m)
        for o in calls:
            o.does = f"{o.does.rstrip()} {sentence}"
        if not calls:
            _add_rule(
                book, sentence.strip("[]"), _screens_of_message(book, m), _ADDED_MESSAGE, before
            )


# ------------------------------------------------------------------------------------- what the builder would not read
def _states_and_worries(book: Book, before: Mapping[str, str]) -> None:
    for thing in book.things:
        meanings = "; ".join(f"{s.name} = {s.means.rstrip('.')}" for s in thing.states if s.means.strip())  # fmt: skip
        if meanings:
            _add_rule(book, f"What each state of {thing.name} means: {meanings}.", thing.screens, _ADDED_STATES, before)  # fmt: skip
    for path in book.paths:
        for step in path.steps:
            step.does = _WORRY.sub("", step.does)
            if step.worries.strip():
                worry = step.worries.strip().replace("]", ")").replace("[", "(")
                step.does = f"{step.does.rstrip()} [Worry: {worry}]"


_SPOILS, _SOUND = "In the chosen look, not: ", "Sound in the chosen look: "


def _look(book: Book) -> None:
    for i, look in enumerate(book.looks):
        own = [OwnColour(**{**c.model_dump(), "name": own_name(c.name)}) for c in look.own_colours]
        motion = [fit_motion(m) for m in look.motion[:MOTION_MAX]]
        book.looks[i] = look.model_copy(update={"own_colours": own, "motion": motion})
    c = book.character
    c.must_not = [x for x in c.must_not if not x.startswith(_SPOILS)]
    c.must_hold = [x for x in c.must_hold if not x.startswith(_SOUND)]
    look = chosen_look(book)
    if look is None:
        return
    c.must_not += [f"{_SPOILS}{s.would_spoil.rstrip('.')} (better: {s.better.rstrip('.')})" for s in look.spoilers]  # fmt: skip
    if look.sound.strip():
        c.must_hold.append(f"{_SOUND}{look.sound.strip()}")


def choices_of(book: Book, ref: str) -> list[str]:
    """The values of a choice field, named ``Thing.field``; empty for anything else."""
    thing, _, name = ref.partition(".")
    return next(
        (
            list(f.choices)
            for t in book.things
            if t.name == thing
            for f in t.fields
            if f.name == name
        ),
        [],
    )


def _choices(book: Book) -> None:
    """The builder takes the values of a choice from the field it stands for: a call value names that field, and an
    input on a screen says its values."""
    fields = [(t, f) for t in book.things for f in t.fields if f.choices]
    for op in book.operations:
        for v in (*op.ins, *op.outs):
            if v.type == "choice" and not v.ref:
                same = [f"{t.name}.{f.name}" for t, f in fields if f.name == v.name]
                v.ref = same[0] if len(same) == 1 else ""
    calls = {op.name: op for op in book.operations}
    for works in book.works:
        for box in works.inputs:
            if box.type != "choice":
                continue
            typed = f"typed.{box.id.rsplit('.', 1)[-1]}"
            refs = [box.writes] + [
                v.ref
                for a in works.actions
                if a.operation in calls
                for sent in a.sends
                if sent.comes_from == typed
                for v in calls[a.operation].ins
                if v.name == sent.name
            ]
            values = next((c for r in refs if (c := choices_of(book, r))), [])
            said = f"{box.limits} {box.what}".casefold()
            if values and not all(c.casefold() in said for c in values):
                box.limits = "; ".join(x for x in (box.limits, "one of: " + ", ".join(values)) if x)


_ADDED_MOTION = "added: every screen answers with one short movement"


def _motion(book: Book) -> None:
    """Movement is not optional: a layout nothing moves in gets the chosen look's own, and a main screen with nothing to
    remember it by gets the look's one moment."""
    look = chosen_look(book)
    if look is None or not look.motion:
        return
    usual, moment = look.motion[0], look.motion[-1]
    main = {b.id for b in book.briefs if b.main}
    for screen in book.screen_looks:
        for layout in screen.layouts:
            if not layout.moves:
                layout.moves = [
                    Motion(what=usual.what, why=_ADDED_MOTION, without_motion=usual.without_motion)
                ]
            if screen.id in main and not layout.remembered_for.strip():
                layout.remembered_for = moment.what


# ------------------------------------------------------------------------- one name, one call, one ID: what code can mend
# The builder reads a source as one name, a button as one server call, an element's ID as one element and a {value} as a
# name the app can fill (its fill() takes letters, digits, _ and dots). Writers sometimes write a little more than that.
_BRACES = re.compile(r"\{([^{}\n]{1,80})\}")
_FILLABLE = re.compile(r"[A-Za-z_][A-Za-z0-9_.]*")
_BRACKETED = re.compile(r"\([^()]*\)")
_AND = re.compile(r"\s*(?:,|;|\band then\b|\bthen\b|\band\b)\s*")


def value_name(said: str) -> str:
    """``flat name`` as ``flat_name``, so that the app can put the value in."""
    plain = unicodedata.normalize("NFKD", said).encode("ascii", "ignore").decode()
    name = re.sub(r"[^A-Za-z0-9_.]+", "_", plain).strip("_.")
    if not name:
        return "value"
    return name if name[0].isalpha() or name[0] == "_" else f"v_{name}"


def _braces(text: str) -> str:
    return _BRACES.sub(lambda m: m[0] if _FILLABLE.fullmatch(m[1]) else f"{{{value_name(m[1])}}}", text)  # fmt: skip


def _filled(value: Any) -> Any:
    if isinstance(value, str):
        return _braces(value) if "{" in value else value
    if isinstance(value, list):
        return [_filled(x) for x in value]
    return {k: _filled(v) for k, v in value.items()} if isinstance(value, dict) else value


def _value_names(book: Book) -> None:
    """``{flat name}`` is filled by nothing and the person reads it as it stands: every text of the app names its values."""
    for part in ("words", "works", "paths", "everywhere", "messages", "screen_looks", "patterns"):
        rows: list[Rec] = getattr(book, part)
        for n, row in enumerate(rows):
            before = row.model_dump(mode="json", by_alias=True)
            if (after := _filled(before)) != before:
                rows[n] = type(row).model_validate(after)


def _name_only(book: Book, works: ScreenWorks, source: str) -> tuple[str, str] | None:
    """``(name, the words after it)`` when a source that holds (check 3) says more than its name."""
    said = source.strip()
    first = (said.split() or [""])[0]
    name = first.rstrip(".,;:")
    if name == said or source_problem(book, works, said):
        return None
    return name, said[len(first) :].strip()


def _noted(text: str, about: str, note: str) -> str:
    return f"{text.rstrip()} [{about}: {note}]".lstrip() if note else text


def _plain_sources(book: Book) -> None:
    """``booking_draft.slot, sent as Booking.slot`` is the source ``booking_draft.slot``; the rest is said beside it."""
    for works in book.works:
        for p in works.parts:
            for n, source in enumerate(p.sources):
                if found := _name_only(book, works, source):
                    p.sources[n] = found[0]
                    p.what = _noted(p.what, *found)
        for a in works.actions:
            for x in a.sends:
                if found := _name_only(book, works, x.comes_from):
                    x.comes_from = found[0]
                    a.does = _noted(a.does, x.name, found[1])
            for rows in (a.hands_over, *(o.hands_over for o in a.other_ways)):
                for n, line in enumerate(rows):
                    name, eq, source = line.partition("=")
                    if eq and (found := _name_only(book, works, source)):
                        rows[n] = f"{name}={found[0]}"
                        a.does = _noted(a.does, name.strip(), found[1])


def _one_call_each(book: Book) -> None:
    """A button that "calls" two reads and sends nothing only loads them again: it names no call and reloads both."""
    for works in book.works:
        for a in works.actions:
            if not a.operation or book.operation(a.operation) is not None or a.sends:
                continue
            names = [x for x in _AND.split(_BRACKETED.sub("", a.operation).strip()) if x]
            calls = [book.operation(x) for x in names]
            if len(names) < 2 or any(c is None or c.method != "GET" for c in calls):
                continue  # a write, or words that are no call: a writer has to say what is meant
            a.reloads = list(dict.fromkeys([*a.reloads, *names]))
            a.operation = ""


def _one_id_each(book: Book) -> None:
    """A part and a button (or input) with one key are two elements: the part gets a key of its own, with its words and
    its place. Paths, failures and ``typed.<key>`` keep pointing at the button or input."""
    for works in book.works:
        taken = {x.id for x in (*works.actions, *works.inputs)}
        for part in [p for p in works.parts if p.id in taken]:
            old, n = part.id, 2
            new = f"{old}_shown"
            while new in taken or any(p.id == new for p in works.parts):
                new, n = f"{old}_shown_{n}", n + 1
            part.id = new
            for p in works.parts:
                p.in_place_of = new if p.in_place_of == old else p.in_place_of
            works.reader_order = [y for x in works.reader_order for y in ((new, x) if x == old else (x,))]  # fmt: skip
            for row in works.answered:
                row.where = [y for x in row.where for y in ((new, x) if x == old else (x,))]
            for looks in book.screen_looks:
                if looks.id != works.id:
                    continue
                for zone in (z for layout in looks.layouts for z in layout.zones):
                    zone.parts = [
                        y
                        for x in zone.parts
                        for y in ((x, x.model_copy(update={"part": new, "component": ""})) if x.part == old else (x,))
                    ]  # fmt: skip
            _move_words(book, old, new, said=bool(part.says.strip()))


def _move_words(book: Book, old: str, new: str, *, said: bool) -> None:
    """The keys are ``<route>.<key>``: what the part said goes with it, and the button gets the plain key back."""
    was, now = old.rsplit(".", 1)[-1], new.rsplit(".", 1)[-1]
    for i, word in enumerate(book.words):
        if word.where != old:
            continue
        route, _, rest = word.key.partition(".")
        head, dot, tail = rest.partition(".")
        of_part = (said and head == was and tail in ("", "one", "other")) or (
            head == was and re.fullmatch(r"(missing|reads)(_\d+)?", tail) is not None
        )
        if of_part:
            book.words[i] = word.model_copy(update={"key": f"{route}.{now}{dot}{tail}", "where": new})  # fmt: skip
        elif said and head == f"{was}_2":
            book.words[i] = word.model_copy(update={"key": f"{route}.{was}{dot}{tail}"})


def fit_for_builder(book: Book) -> None:
    """Every rule of the builder that code can keep without a writer."""
    if not any(_PLATFORM.search(x.text) for x in book.app if x.id != PLATFORM_LINE):
        book.app = [x for x in book.app if x.id != PLATFORM_LINE]
        book.app.append(Line(id=PLATFORM_LINE, topic="platform", text=PLATFORM_TEXT, origin="usual", reason="added: the package says nothing about the platform"))  # fmt: skip
    _plain_sources(book)
    plain_names(book)
    _one_call_each(book)
    fill_known(book)
    _one_id_each(book)
    _value_names(book)
    before = _take_back_added_rules(book)
    _messages(book, before)
    _states_and_worries(book, before)
    _look(book)
    _motion(book)
    _choices(book)
