"""All 14 parts of the complete package (``brief.package``), as Research's own small, tolerant records.

``intake/package.py`` takes the few notes the older engine needs; the book needs everything. Research imports no other
agent, so this is its own reading of the same JSON: a broken record is left out, a wrong type is an empty value, never an
exception. Numbers (``F07``, ``S03``) are taken as they are; no code may assume their form.

``Pack.card(number)`` prints one record with everything it points to resolved into words. That is what a model call gets
to know about a feature, a path or a screen; the user's own sentences (the words list) are never printed there.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field, fields
from typing import Any

from mde_research_agent.intake.tolerant import m, rows, s, strs, to_int

MARKS = ("said", "usual", "guess", "open")
SOFT = ("guess", "open")  # never a fact, never "the user wants"


@dataclass(frozen=True)
class PLine:
    text: str = ""
    mark: str = "guess"
    reason: str = ""

    def __bool__(self) -> bool:
        return bool(self.text)


@dataclass(frozen=True)
class PRecord:
    """What every numbered record has. ``ref`` is the id of the older Brief record written from it."""

    id: str
    ref: str = ""
    mark: str = "guess"
    reason: str = ""


@dataclass(frozen=True)
class PPerson(PRecord):
    name: str = ""
    who: PLine = PLine()
    wants: PLine = PLine()
    signs_in: PLine = PLine()
    first_screen: str = ""
    may_see: PLine = PLine()
    may_change: PLine = PLine()
    never_sees: PLine = PLine()


@dataclass(frozen=True)
class PGroup:
    id: str
    name: str = ""
    area: str = ""


@dataclass(frozen=True)
class PArea:
    """One of the areas every app has: ``in``, ``not_needed`` or ``asked``, and why."""

    area: str
    state: str = "in"
    reason: str = ""


@dataclass(frozen=True)
class PFeature(PRecord):
    name: str = ""
    group: str = ""
    must: bool = True
    people: tuple[str, ...] = ()
    sentence: PLine = PLine()
    why: PLine = PLine()
    starts: PLine = PLine()
    does: PLine = PLine()
    follows: PLine = PLine()
    other_side: PLine = PLine()
    what_if: tuple[PLine, ...] = ()
    not_part: tuple[PLine, ...] = ()
    done_when: PLine = PLine()
    rules: tuple[str, ...] = ()
    screens: tuple[str, ...] = ()
    remembers: tuple[str, ...] = ()
    needs: tuple[str, ...] = ()
    leads_to: tuple[str, ...] = ()
    not_applicable: tuple[str, ...] = ()  # the lines that honestly do not exist here
    added: bool = False  # nobody asked for it: Compass added it


@dataclass(frozen=True)
class PNot(PRecord):
    what: str = ""
    kind: str = "refused"  # refused | later | not_picked | not_possible
    why: str = ""
    instead: str = ""
    falls_away: tuple[str, ...] = ()
    also_called: tuple[str, ...] = ()


@dataclass(frozen=True)
class PStep:
    text: str
    screen: str = ""


@dataclass(frozen=True)
class PPath(PRecord):
    name: str = ""
    people: tuple[str, ...] = ()
    screens: tuple[str, ...] = ()
    steps: tuple[PStep, ...] = ()
    what_if: tuple[PLine, ...] = ()
    done_when: PLine = PLine()


@dataclass(frozen=True)
class PRule(PRecord):
    text: str = ""
    applies_to: tuple[str, ...] = ()
    figures: tuple[tuple[str, str, str], ...] = ()  # (value, unit, of)
    features: tuple[str, ...] = ()
    screens: tuple[str, ...] = ()


@dataclass(frozen=True)
class PMessage(PRecord):
    when: str = ""
    to: str = ""
    text: str = ""
    opens: str = ""
    switch: str = ""  # the switch in the settings that turns it off; "" = it always comes
    channel: str = ""  # push, text message, sms, email, in the app, inbox
    if_refused: str = ""  # what happens when the person does not allow it


@dataclass(frozen=True)
class PState:
    name: str
    how: str = ""
    others: str = ""
    message: str = ""  # the number of the message that goes out then
    mark: str = "guess"


@dataclass(frozen=True)
class PThing(PRecord):
    name: str = ""
    details: tuple[str, ...] = ()
    how_many: PLine = PLine()
    states: tuple[PState, ...] = ()


@dataclass(frozen=True)
class PService(PRecord):
    name: str = ""
    used_for: str = ""
    features: tuple[str, ...] = ()
    in_preview: str = ""  # how the preview pretends the service


@dataclass(frozen=True)
class PChoice:
    """An answer about the look. ``strength`` is ``rule`` or ``wish``."""

    label: str = ""
    own_words: str = ""
    strength: str = "wish"
    mark: str = "guess"
    reason: str = ""

    def __bool__(self) -> bool:
        return bool(self.label or self.own_words)


@dataclass(frozen=True)
class PLook:
    style: PChoice = PChoice()
    corners: int = 1  # 0 square, 1 normal, 2 very round
    density: str = ""
    letter_kind: str = ""
    dark: bool = False
    colours: PChoice = PChoice()
    palette: Mapping[str, str] = field(default_factory=dict)  # role -> #RRGGBB
    status_colours: tuple[tuple[str, str], ...] = ()  # Compass's "error" and "notice"
    main_screen: PChoice = PChoice()
    main_layout: str = ""
    liked_app: PChoice = PChoice()
    first_sight: PLine = PLine()
    letters: PLine = PLine()
    tone: PLine = PLine()
    pictures: PLine = PLine()
    avoid: tuple[PLine, ...] = ()
    palette_name: str = ""
    # the small drawing of the user's own main screen
    sketch_title: str = ""
    sketch_layout: str = ""
    sketch_items: tuple[tuple[str, str, str], ...] = ()  # (title, line, badge)
    sketch_action: str = ""
    places: tuple[str, ...] = ()  # the row at the bottom
    effects: tuple[str, ...] = ()  # which effects the app may use
    motion: tuple[str, ...] = ()  # how things move


@dataclass(frozen=True)
class PAction:
    text: str
    follows: str = ""
    to: str = ""


@dataclass(frozen=True)
class PScreen(PRecord):
    name: str = ""
    group: str = ""
    main_place: int = 0  # 1 to 5: a place in the bottom row
    people: tuple[str, ...] = ()
    purpose: PLine = PLine()
    comes_from: tuple[str, ...] = ()
    features: tuple[str, ...] = ()
    rules: tuple[str, ...] = ()
    shows: tuple[PLine, ...] = ()
    does: tuple[PAction, ...] = ()
    special: tuple[PLine, ...] = ()
    loading: str = ""
    empty: str = ""
    error: str = ""
    retry: str = ""
    picture: tuple[str, ...] = ()  # (subject, mood, shape, source), or empty


@dataclass(frozen=True)
class PAssumed(PRecord):
    text: str = ""
    about: tuple[str, ...] = ()
    figure: bool = False
    state: str = "shown"  # shown | accepted | changed: what the user did with it


@dataclass(frozen=True)
class PCheck(PRecord):
    question: str = ""
    why: str = ""
    about: tuple[str, ...] = ()
    answers: tuple[str, ...] = ()
    proposal: str = ""  # the words of the answer that counts until the user answers
    answer: str = ""  # the words of the answer the user took
    own_words: str = ""

    def chosen(self) -> str:
        """What the user answered, "" when nobody did."""
        return " ".join(x for x in (self.answer, self.own_words) if x)


@dataclass(frozen=True)
class POpen(PRecord):
    question: str = ""
    stand_in: str = ""
    about: tuple[str, ...] = ()


@dataclass(frozen=True)
class PLookUp(PRecord):
    question: str = ""
    helps: tuple[str, ...] = ()
    here: str = ""


@dataclass(frozen=True)
class PLeftover:
    """A note Compass could not clear (``reading.left``). ``id`` is our own: the notes have no number."""

    id: str
    code: str = ""
    text: str = ""
    ids: tuple[str, ...] = ()
    serious: bool = True


@dataclass(frozen=True)
class PApp:
    name: PLine = PLine()
    sentence: PLine = PLine()
    problem: PLine = PLine()
    goal: PLine = PLine()
    place: PLine = PLine()
    languages: PLine = PLine()
    money: PLine = PLine()
    devices: PLine = PLine()
    apps: PLine = PLine()
    platform: str = ""  # iphone, android, both
    payment: str = ""  # in_app, at_place, pay_later, app_features, none


@dataclass(frozen=True)
class PNiche:
    who: PLine = PLine()
    situation: PLine = PLine()
    gap: PLine = PLine()
    consequences: tuple[tuple[PLine, tuple[str, ...]], ...] = ()  # (what follows, where it shows)


@dataclass(frozen=True)
class Pack:
    """The package. ``language`` is what it is written in; the languages of the app stand in ``app.languages``."""

    size: str = "small"
    language: str = ""
    app: PApp = PApp()
    niche: PNiche = PNiche()
    people: tuple[PPerson, ...] = ()
    groups: tuple[PGroup, ...] = ()
    features: tuple[PFeature, ...] = ()
    not_included: tuple[PNot, ...] = ()
    paths: tuple[PPath, ...] = ()
    rules: tuple[PRule, ...] = ()
    messages: tuple[PMessage, ...] = ()
    things: tuple[PThing, ...] = ()
    pretend_world: PLine = PLine()
    services: tuple[PService, ...] = ()
    offline: tuple[PLine, ...] = ()
    look: PLook = PLook()
    screens: tuple[PScreen, ...] = ()
    assumed: tuple[PAssumed, ...] = ()
    please_check: tuple[PCheck, ...] = ()
    open_points: tuple[POpen, ...] = ()
    look_ups: tuple[PLookUp, ...] = ()
    areas: tuple[PArea, ...] = ()
    leftovers: tuple[PLeftover, ...] = ()
    words: tuple[
        str, ...
    ] = ()  # the user's own sentences: for the privacy guard only, never printed
    digest: str = ""  # sha256 of the package as it came

    def index(self) -> dict[str, Any]:
        """Every numbered record by its number (the first one wins)."""
        out: dict[str, Any] = {}
        for name in NUMBERED:
            for rec in getattr(self, name):
                out.setdefault(rec.id, rec)
        return out

    def find(self, number: str) -> Any | None:
        rec = self.index().get(number)
        return rec or next((x for x in self.leftovers if x.id == number), None)

    def asked(self) -> list[PLookUp]:
        """What the web is asked about on its own: the look-ups, then the open points and the notes nobody could clear,
        which it may or may not be able to answer."""
        return [
            *self.look_ups,
            *(PLookUp(id=x.id, question=x.question, helps=x.about) for x in self.open_points),
            *(PLookUp(id=x.id, question=x.text, helps=x.ids) for x in self.leftovers),
        ]

    def name_of(self, number: str) -> str:
        """The short words of a record: its name, or its text cut."""
        rec = self.find(number)
        if rec is None:
            return ""
        for key in ("name", "what", "text", "question", "when"):
            value = getattr(rec, key, "")
            if value:
                return str(value)
        return ""

    def refused(self) -> tuple[str, ...]:
        """What must never be searched, suggested or offered, with the other names it goes by. "Later" is not refused."""
        out = [
            x for n in self.not_included if n.kind != "later" for x in (n.what, *n.also_called) if x
        ]
        return tuple(dict.fromkeys(out))

    def card(self, number: str) -> str:
        from mde_research_agent.intake.pack_cards import card

        return card(self, number)


NUMBERED = (
    "people",
    "groups",
    "features",
    "not_included",
    "paths",
    "rules",
    "messages",
    "things",
    "services",
    "screens",
    "assumed",
    "please_check",
    "open_points",
    "look_ups",
)


# ------------------------------------------------------------------------------------------------------------- reading
def _line(value: Any) -> PLine:
    if isinstance(value, str):
        return PLine(text=value.strip())
    v = m(value)
    mark = s(v.get("mark"))
    return PLine(s(v.get("text")), mark if mark in MARKS else "guess", s(v.get("reason")))


def _lines(value: Any) -> tuple[PLine, ...]:
    if not isinstance(value, (list, tuple)):
        return ()
    return tuple(x for x in (_line(v) for v in value) if x)


def _choice(value: Any) -> PChoice:
    v = m(value)
    mark = s(v.get("mark"))
    return PChoice(
        label=s(v.get("label")),
        own_words=s(v.get("own_words")),
        strength="rule" if s(v.get("strength")) == "rule" else "wish",
        mark=mark if mark in MARKS else "guess",
        reason=s(v.get("reason")),
    )


def _base(r: Mapping[str, Any]) -> dict[str, Any]:
    mark = s(r.get("mark"))
    return {
        "id": str(r["id"]).strip(),
        "ref": s(r.get("ref")),
        "mark": mark if mark in MARKS else "guess",
        "reason": s(r.get("reason")),
    }


def _named_lines(cls: type, value: Any) -> dict[str, Any]:
    v = m(value)
    return {f.name: _line(v.get(f.name)) for f in fields(cls) if f.type == "PLine"}


def _figure(f: Mapping[str, Any]) -> tuple[str, str, str]:
    return (str(f.get("value", "")).strip(), s(f.get("unit")), s(f.get("of")))


def _picture(value: Any) -> tuple[str, ...]:
    v = m(value)
    if not s(v.get("subject")):
        return ()
    return (s(v.get("subject")), s(v.get("mood")), s(v.get("shape")), s(v.get("source")))


def _look(value: Any) -> PLook:
    v = m(value)
    if not v:
        return PLook()
    style = m(v.get("style_look"))
    colours = {
        str(k): s(c)
        for k, c in m(v.get("palette")).items()
        if isinstance(c, str) and s(c).startswith("#")
    }
    # Research's look has the eight roles, "good" and "warning"; the other status colours go beside them
    status = tuple((k, colours.pop(k)) for k in ("error", "notice") if k in colours)
    palette = {("good" if k == "success" else k): c for k, c in colours.items()}
    sketch = m(v.get("sketch"))
    return PLook(
        style=_choice(v.get("style")),
        corners=to_int(style.get("round"), 1),
        density=s(style.get("density")),
        letter_kind=s(style.get("letters")),
        dark=style.get("dark") is True,
        colours=_choice(v.get("colours")),
        palette=palette,
        status_colours=status,
        main_screen=_choice(v.get("main_screen")),
        main_layout=s(v.get("main_layout")),
        liked_app=_choice(v.get("liked_app")),
        first_sight=_line(v.get("first_sight")),
        letters=_line(v.get("letters")),
        tone=_line(v.get("tone")),
        pictures=_line(v.get("pictures")),
        avoid=_lines(v.get("avoid")),
        palette_name=s(m(v.get("palette")).get("name")),
        sketch_title=s(sketch.get("title")),
        sketch_layout=s(sketch.get("layout")),
        sketch_items=tuple(
            (s(i.get("title")), s(i.get("line")), s(i.get("badge")))
            for i in rows(sketch.get("items"), "title")
        ),
        sketch_action=s(sketch.get("main_action")),
        places=strs(sketch.get("places")),
        effects=strs(v.get("effects")),
        motion=strs(v.get("motion")),
    )


def _leftovers(value: Any) -> tuple[PLeftover, ...]:
    """The notes of the second reading that were still there after its repair, each once."""
    out: dict[str, PLeftover] = {}
    for row in rows(m(value).get("left"), "text"):
        text = s(row.get("text"))
        if text and text not in out:
            out[text] = PLeftover(
                id=f"note{len(out) + 1:02d}",
                code=s(row.get("code")),
                text=text,
                ids=strs(row.get("ids")),
                serious=row.get("serious") is not False,
            )
    return tuple(out.values())


def _answer_words(check: Mapping[str, Any], key: str) -> str:
    """The words of the ready answer that ``proposal`` or ``answer`` points to."""
    wanted = s(check.get(key))
    answers = rows(check.get("answers"), "text")
    return next((s(a.get("text")) for a in answers if s(a.get("id")) == wanted and wanted), "")


def _digest(pack: Mapping[str, Any]) -> str:
    raw = json.dumps(pack, sort_keys=True, ensure_ascii=False, default=str, separators=(",", ":"))
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _tuple(items: Iterable[Any]) -> tuple[Any, ...]:
    """The records with a number, each number once (the first record wins)."""
    seen: dict[str, Any] = {}
    for it in items:
        if it.id and it.id not in seen:
            seen[it.id] = it
    return tuple(seen.values())


def read_pack(brief: Mapping[str, Any]) -> Pack | None:
    """The package of a Brief, or ``None`` when there is none that has at least one feature, path or screen."""
    p = m(brief.get("package"))
    if not p:
        return None

    def r(name: str, *need: str) -> list[Mapping[str, Any]]:
        return rows(p.get(name), "id", *need)

    size = s(p.get("size")).lower()
    niche = m(p.get("niche"))
    pack = Pack(
        size=size if size in ("small", "medium", "large") else "small",
        language=s(p.get("language")),
        app=PApp(
            **_named_lines(PApp, p.get("app")),
            platform=s(m(p.get("app")).get("platform")),
            payment=s(m(p.get("app")).get("payment")),
        ),
        niche=PNiche(
            who=_line(niche.get("who")),
            situation=_line(niche.get("situation")),
            gap=_line(niche.get("gap")),
            consequences=tuple(
                (_line(c), strs(c.get("points"))) for c in rows(niche.get("consequences"), "text")
            ),
        ),
        people=_tuple(
            PPerson(
                **_base(x),
                **_named_lines(PPerson, x),
                name=s(x.get("name")),
                first_screen=s(x.get("first_screen")),
            )
            for x in r("people", "name")
        ),
        groups=_tuple(
            PGroup(str(x["id"]).strip(), s(x.get("name")), s(x.get("area"))) for x in r("groups")
        ),
        features=_tuple(
            PFeature(
                **_base(x),
                **_named_lines(PFeature, x),
                name=s(x.get("name")),
                group=s(x.get("group")),
                must=x.get("must") is not False,
                people=strs(x.get("people")),
                what_if=_lines(x.get("what_if")),
                not_part=_lines(x.get("not_part")),
                rules=strs(x.get("rules")),
                screens=strs(x.get("screens")),
                remembers=strs(x.get("remembers")),
                needs=strs(x.get("needs")),
                leads_to=strs(x.get("leads_to")),
                not_applicable=strs(x.get("not_applicable")),
                added=x.get("added") is True,
            )
            for x in r("features", "name")
        ),
        not_included=_tuple(
            PNot(
                **_base(x),
                what=s(x.get("what")),
                kind=s(x.get("kind")) or "refused",
                why=s(x.get("why")),
                instead=s(x.get("instead")),
                falls_away=strs(x.get("falls_away")),
                also_called=strs(x.get("also_called")),
            )
            for x in r("not_included", "what")
        ),
        paths=_tuple(
            PPath(
                **_base(x),
                name=s(x.get("name")),
                people=strs(x.get("people")),
                screens=strs(x.get("screens")),
                steps=tuple(
                    PStep(s(t.get("text")), s(t.get("screen")))
                    for t in rows(x.get("steps"), "text")
                ),
                what_if=_lines(x.get("what_if")),
                done_when=_line(x.get("done_when")),
            )
            for x in r("paths", "name")
        ),
        rules=_tuple(
            PRule(
                **_base(x),
                text=s(x.get("text")),
                applies_to=strs(x.get("applies_to")),
                figures=tuple(_figure(f) for f in rows(x.get("figures"), "value")),
                features=strs(x.get("features")),
                screens=strs(x.get("screens")),
            )
            for x in r("rules", "text")
        ),
        messages=_tuple(
            PMessage(
                **_base(x),
                when=s(x.get("when")),
                to=s(x.get("to")),
                text=s(x.get("text")),
                opens=s(x.get("opens")),
                switch=s(x.get("switch")),
                channel=s(x.get("channel")),
                if_refused=s(x.get("if_refused")),
            )
            for x in r("messages")
        ),
        things=_tuple(
            PThing(
                **_base(x),
                name=s(x.get("name")),
                details=strs(x.get("details")),
                how_many=_line(x.get("how_many")),
                states=tuple(
                    PState(
                        s(t.get("name")),
                        s(t.get("how")),
                        s(t.get("others")),
                        s(t.get("message")),
                        s(t.get("mark")) if s(t.get("mark")) in MARKS else "guess",
                    )
                    for t in rows(x.get("states"), "name")
                ),
            )
            for x in r("things", "name")
        ),
        pretend_world=_line(p.get("pretend_world")),
        services=_tuple(
            PService(
                **_base(x),
                name=s(x.get("name")),
                used_for=s(x.get("used_for")),
                features=strs(x.get("features")),
                in_preview=s(x.get("in_preview")),
            )
            for x in r("services", "name")
        ),
        offline=_lines(p.get("offline")),
        look=_look(p.get("look")),
        screens=_tuple(
            PScreen(
                **_base(x),
                name=s(x.get("name")),
                group=s(x.get("group")),
                main_place=to_int(x.get("main_place")),
                people=strs(x.get("people")),
                purpose=_line(x.get("purpose")),
                comes_from=strs(x.get("comes_from")),
                features=strs(x.get("features")),
                rules=strs(x.get("rules")),
                shows=_lines(x.get("shows")),
                does=tuple(
                    PAction(s(t.get("text")), s(t.get("follows")), s(t.get("to")))
                    for t in rows(x.get("does"), "text")
                ),
                special=_lines(x.get("special")),
                loading=s(x.get("loading")),
                empty=s(x.get("empty")),
                error=s(x.get("error")),
                retry=s(x.get("retry")),
                picture=_picture(x.get("picture")),
            )
            for x in r("screens", "name")
        ),
        assumed=_tuple(
            PAssumed(
                **_base(x),
                text=s(x.get("text")),
                about=strs(x.get("about")),
                figure=x.get("figure") is True,
                state=s(x.get("state")) or "shown",
            )
            for x in r("assumed", "text")
        ),
        please_check=_tuple(
            PCheck(
                **_base(x),
                question=s(x.get("question")),
                why=s(x.get("why")),
                about=strs(x.get("about")),
                answers=tuple(s(a.get("text")) for a in rows(x.get("answers"), "text")),
                proposal=_answer_words(x, "proposal"),
                answer=_answer_words(x, "answer"),
                own_words=s(x.get("own_words")),
            )
            for x in r("please_check", "question")
        ),
        open_points=_tuple(
            POpen(
                **_base(x),
                question=s(x.get("question")),
                stand_in=s(x.get("stand_in")),
                about=strs(x.get("about")),
            )
            for x in r("open_points", "question")
        ),
        look_ups=_tuple(
            PLookUp(
                **_base(x),
                question=s(x.get("question")),
                helps=strs(x.get("helps")),
                here=s(x.get("here")),
            )
            for x in r("look_ups", "question")
        ),
        areas=tuple(
            PArea(s(a.get("area")), s(a.get("state")) or "in", s(a.get("reason")))
            for a in rows(p.get("areas"), "area")
        ),
        leftovers=_leftovers(p.get("reading")),
        words=tuple(s(x.get("text")) for x in rows(p.get("words"), "text")),
        digest=_digest(p),
    )
    return pack if (pack.features or pack.paths or pack.screens) else None
