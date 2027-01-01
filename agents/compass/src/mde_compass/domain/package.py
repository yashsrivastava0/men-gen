"""The complete package (D-282, D-285): what Compass hands over, as numbered records in 14 parts.

The package is one optional section of the Brief (``Brief.package``). It is the source of truth for the app; the older
sections (scope, modules, screens, flows, entities, assumptions, declined ...) are written from it by code, so a reader
that does not know the package still works. ``views/package_doc.py`` prints the readable document from these records.

Three rules shape the models:

* **Each fact stands in one place.** Everything else points to its number: ``F01`` feature, ``S01`` screen, ``R01`` rule,
  ``M01`` message, ``T01`` thing the app keeps, ``P01`` path, ``W01`` kind of person, ``G01`` group of features, ``V01``
  outside service, ``N01`` not included, ``A01`` assumed, ``C01`` please check, ``O01`` open, ``L01`` please look up,
  ``U01`` the user's own words. Numbers are never reused (``Package.last``).
* **Every line carries a mark**: said, usual, guess or open. ``said`` needs at least one ``U`` number in ``words``; the
  model may propose a mark, code decides (``engine/package_marks.py``).
* **What the person wrote or changed is never rewritten**: ``edited`` records and the ``said`` lines are kept word for
  word by every later call.
"""

from __future__ import annotations

import re
from collections.abc import Iterator
from typing import Any, Literal

from pydantic import Field, SerializerFunctionWrapHandler, model_serializer

from mde_compass.domain.common import Strict

PACKAGE_FORMAT_VERSION = 1
Mark = Literal["said", "usual", "guess", "open"]
Strength = Literal["rule", "wish"]
SizeName = Literal["small", "medium", "large"]
FeatureChoice = Literal["first", "later", "no"]
NotIncludedKind = Literal["refused", "later", "not_picked", "not_possible"]

# the choices code offers or checks (D-476); "" is "not decided", so a package written before them still loads
PLATFORMS: tuple[str, ...] = ("iphone", "android", "both")
PAYMENTS: tuple[str, ...] = ("app_features", "in_app", "at_place", "pay_later", "none")
# how a message reaches a person, spelled as the builder reads it
CHANNELS: tuple[str, ...] = ("push", "text message", "sms", "email", "in the app", "inbox")
PICTURE_SOURCES: tuple[str, ...] = ("stock", "upload", "placeholder")
MAX_MOTION = 3


def _leave_out_empty(data: dict[str, Any], names: tuple[str, ...]) -> dict[str, Any]:
    """Fields added later are not written while empty: a package saved before them keeps its hash, and the code of that
    time still reads it."""
    for name in names:
        if name in data and not data[name]:
            del data[name]
    return data


PACKAGE_ID_RE = re.compile(r"^(?P<kind>[FSRMTPWGVNACOLU])(?P<n>\d{2,})$")


def package_id(kind: str, n: int) -> str:
    return f"{kind}{n:02d}"


class Line(Strict):
    """One sentence of the package with where it comes from."""

    text: str = ""
    mark: Mark = "guess"
    words: list[str] = Field(default_factory=list)  # U numbers, required when the mark is "said"
    reason: str = ""  # guess: why this and not something else, in half a line

    def filled(self) -> bool:
        return bool(self.text.strip())


class PackageRecord(Strict):
    """What every numbered record carries. ``ref`` is the id of the record of an older Brief section written from it."""

    id: str
    ref: str = ""
    mark: Mark = "guess"
    words: list[str] = Field(default_factory=list)
    reason: str = ""
    edited: bool = False  # the person changed it by hand: no model call may rewrite it


# ---------------------------------------------------------------------------------------- 1 to 3: app, niche, people
class AppPart(Strict):
    name: Line = Field(default_factory=Line)
    sentence: Line = Field(default_factory=Line)
    problem: Line = Field(default_factory=Line)
    goal: Line = Field(default_factory=Line)  # what it must achieve, and how one sees that it works
    place: Line = Field(default_factory=Line)  # where it starts: city, country, time zone, units
    languages: Line = Field(default_factory=Line)
    money: Line = Field(default_factory=Line)
    devices: Line = Field(default_factory=Line)
    apps: Line = Field(default_factory=Line)  # how many apps, and who uses which
    platform: str = ""  # one of PLATFORMS
    payment: str = (
        ""  # one of PAYMENTS; how the money moves, where ``money`` says who pays whom for what
    )

    @model_serializer(mode="wrap")
    def _omit(self, handler: SerializerFunctionWrapHandler):
        return _leave_out_empty(handler(self), ("platform", "payment"))


APP_LINES: tuple[str, ...] = tuple(
    n for n in AppPart.model_fields if n not in ("platform", "payment")
)


class Consequence(Line):
    points: list[str] = Field(default_factory=list)  # the F, S and R numbers it shows up in


class NichePart(Strict):
    who: Line = Field(default_factory=Line)
    situation: Line = Field(default_factory=Line)
    gap: Line = Field(default_factory=Line)  # what the usual apps do wrong for them
    consequences: list[Consequence] = Field(default_factory=list)


class PersonRecord(PackageRecord):
    """``W01``: one kind of person."""

    name: str
    who: Line = Field(default_factory=Line)
    wants: Line = Field(default_factory=Line)
    signs_in: Line = Field(default_factory=Line)
    first_screen: str = ""  # an S number
    may_see: Line = Field(default_factory=Line)
    may_change: Line = Field(default_factory=Line)
    never_sees: Line = Field(default_factory=Line)


# ---------------------------------------------------------------------------------------------- 4 and 5: the features
class FeatureGroupRecord(Strict):
    """``G01``: a group of features. ``area`` is one of the ten areas of ``catalog/package_areas.yaml``."""

    id: str
    name: str
    area: str = ""


class AreaAnswer(Strict):
    """What happens with one of the ten areas every app has: in, not needed, or asked."""

    area: str
    state: Literal["in", "not_needed", "asked"] = "in"
    reason: str = ""


# The lines of a feature card that may honestly be empty: then the name of the line stands in ``not_applicable``.
FEATURE_LINES: tuple[str, ...] = (
    "sentence",
    "why",
    "starts",
    "does",
    "follows",
    "other_side",
    "what_if",
    "not_part",
    "done_when",
    "people",
    "screens",
    "rules",
    "remembers",
    "needs",
    "leads_to",
)


class FeatureCard(PackageRecord):
    """``F01``: a feature of the first version. Its rules, screens and things are numbers, never repeated text."""

    name: str
    group: str = ""  # a G number
    must: bool = True  # the app makes no sense without it
    people: list[str] = Field(default_factory=list)  # W numbers
    sentence: Line = Field(default_factory=Line)
    why: Line = Field(default_factory=Line)
    starts: Line = Field(default_factory=Line)
    does: Line = Field(default_factory=Line)  # what one sees and does, step by step
    follows: Line = Field(default_factory=Line)
    other_side: Line = Field(default_factory=Line)
    what_if: list[Line] = Field(default_factory=list)
    not_part: list[Line] = Field(default_factory=list)
    done_when: Line = Field(default_factory=Line)
    rules: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)
    remembers: list[str] = Field(default_factory=list)
    needs: list[str] = Field(default_factory=list)
    leads_to: list[str] = Field(default_factory=list)
    not_applicable: list[str] = Field(default_factory=list)  # names out of FEATURE_LINES
    added: bool = False  # nobody asked for it: we added it, and the page says so

    @model_serializer(mode="wrap")
    def _omit(self, handler: SerializerFunctionWrapHandler):
        return _leave_out_empty(handler(self), ("added",))


class NotIncluded(PackageRecord):
    """``N01``: a "no", kept as carefully as a "yes"."""

    what: str
    kind: NotIncludedKind
    why: str = ""  # in the user's words where there are any
    instead: str = ""
    falls_away: list[str] = Field(default_factory=list)
    also_called: list[str] = Field(default_factory=list)  # other names it must not come back under


# --------------------------------------------------------------------------------------- 6 to 8: paths, rules, messages
class PathStep(Strict):
    text: str
    screen: str = ""


class PathRecord(PackageRecord):
    """``P01``: a main path, step by step."""

    name: str
    people: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)  # in the order they are met
    steps: list[PathStep] = Field(default_factory=list)
    what_if: list[Line] = Field(default_factory=list)
    done_when: Line = Field(default_factory=Line)


class Figure(Strict):
    value: str
    unit: str
    of: str = ""  # what it counts: "likes a day"


class RuleRecord(PackageRecord):
    """``R01``: a decided rule with its figures. ``screens`` and the screens' ``rules`` always name each other."""

    text: str
    applies_to: list[str] = Field(default_factory=list)  # W numbers; empty = everybody
    figures: list[Figure] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)


class MessageRecord(PackageRecord):
    """``M01``: a message to the phone."""

    when: str
    to: str
    text: str
    opens: str = ""  # an S number
    switch: str = ""  # the name of the switch in the settings; "" = always comes
    channel: str = ""  # one of CHANNELS
    if_refused: str = (
        ""  # what happens, and what stands on the screen, when the person does not allow it
    )

    @model_serializer(mode="wrap")
    def _omit(self, handler: SerializerFunctionWrapHandler):
        return _leave_out_empty(handler(self), ("channel", "if_refused"))


# -------------------------------------------------------------------------------- 9 and 10: remember, outside, offline
class LifeState(Strict):
    name: str
    how: str  # how it gets there, and who does it
    others: str = ""  # what it means for the others
    message: str = ""  # an M number
    mark: Mark = "guess"


class ThingRecord(PackageRecord):
    """``T01``: something the app keeps. ``states`` is its life when it changes; empty when it does not."""

    name: str
    details: list[str] = Field(default_factory=list)  # in plain words, "phone (nobody sees it)"
    how_many: Line = Field(default_factory=Line)
    states: list[LifeState] = Field(default_factory=list)


class ServiceRecord(PackageRecord):
    """``V01``: an outside service."""

    name: str
    used_for: str = ""
    features: list[str] = Field(default_factory=list)
    in_preview: str = ""


# ----------------------------------------------------------------------------------------------------- 11: the look
PALETTE_ROLES: tuple[str, ...] = (
    "ground",
    "card",
    "text",
    "quiet_text",
    "main",
    "text_on_main",
    "second",
    "text_on_second",
)


STATUS_ROLES: tuple[str, ...] = ("success", "warning", "error", "notice")


class Palette(Strict):
    """Eight named roles, each ``#RRGGBB``. Contrast is checked by code (``engine/look_contrast.py``)."""

    name: str = ""
    ground: str
    card: str
    text: str
    quiet_text: str
    main: str
    text_on_main: str
    second: str
    text_on_second: str
    # filled by code, checked against ground and card ("notice" is what others call info)
    success: str = ""
    warning: str = ""
    error: str = ""
    notice: str = ""

    @model_serializer(mode="wrap")
    def _omit(self, handler: SerializerFunctionWrapHandler):
        return _leave_out_empty(handler(self), STATUS_ROLES)


class StyleLook(Strict):
    """How a style is drawn on the small picture of the user's own main screen."""

    round: Literal[0, 1, 2] = 1  # corners: square, normal, very round
    density: Literal["calm", "balanced", "full"] = "balanced"
    letters: Literal["plain", "friendly", "classic", "strong"] = "plain"
    dark: bool = False


MainLayout = Literal[
    "one_large", "list", "cards", "grid", "map", "calendar", "timeline", "board", "chart", "form"
]


class SketchItem(Strict):
    title: str
    line: str = ""
    badge: str = ""


class MainScreenSketch(Strict):
    """The user's own main screen with believable content: enough to draw it small, in any look."""

    title: str = ""
    layout: MainLayout = "list"
    items: list[SketchItem] = Field(default_factory=list)
    main_action: str = ""  # the words on the main button
    places: list[str] = Field(default_factory=list)  # the row at the bottom


class LookSketch(Strict):
    """What one option of a look question is drawn with; absent parts are taken from the card's defaults."""

    style: StyleLook | None = None
    palette: Palette | None = None
    layout: MainLayout | None = None


class LookChoice(Strict):
    """An answer about the look. A tap is a wish; "it must be our green" is a rule."""

    label: str = ""
    own_words: str = ""  # word for word
    strength: Strength = "wish"
    mark: Mark = "guess"
    words: list[str] = Field(default_factory=list)
    reason: str = ""


class LookPart(Strict):
    style: LookChoice = Field(default_factory=LookChoice)
    style_look: StyleLook | None = None
    colours: LookChoice = Field(default_factory=LookChoice)
    palette: Palette | None = None
    main_screen: LookChoice = Field(default_factory=LookChoice)
    main_layout: MainLayout | None = None
    liked_app: LookChoice = Field(
        default_factory=LookChoice
    )  # label = the app, own_words = what about it
    first_sight: Line = Field(default_factory=Line)  # what catches the eye first
    letters: Line = Field(default_factory=Line)
    tone: Line = Field(default_factory=Line)
    pictures: Line = Field(default_factory=Line)
    avoid: list[Line] = Field(default_factory=list)
    sketch: MainScreenSketch | None = None
    effects: list[str] = Field(default_factory=list)  # which effects the app may use; never none
    motion: list[str] = Field(default_factory=list)  # how things move: at most MAX_MOTION styles

    @model_serializer(mode="wrap")
    def _omit(self, handler: SerializerFunctionWrapHandler):
        return _leave_out_empty(handler(self), ("effects", "motion"))


# --------------------------------------------------------------------------------------------------- 12: the screens
class ScreenAction(Strict):
    text: str  # what one can do
    follows: str = ""  # what happens then
    to: str = ""  # an S number, "" when one stays


class Picture(Strict):
    """A picture a screen needs."""

    subject: str
    mood: str = ""
    shape: str = ""  # wide, square, round, tall ...
    source: str = "placeholder"  # one of PICTURE_SOURCES


class ScreenSheet(PackageRecord):
    """``S01``: one screen. How it is arranged is for the front-end engine to decide."""

    name: str
    group: str = ""  # the G number it is printed under
    main_place: int = 0  # 1 to 5 = a main place at the bottom, 0 = not
    people: list[str] = Field(default_factory=list)
    purpose: Line = Field(default_factory=Line)
    comes_from: list[str] = Field(default_factory=list)  # S or M numbers; empty = the start
    features: list[str] = Field(default_factory=list)
    rules: list[str] = Field(default_factory=list)
    shows: list[Line] = Field(default_factory=list)  # in the order of importance
    does: list[ScreenAction] = Field(default_factory=list)
    special: list[Line] = Field(default_factory=list)  # empty, limit reached, not allowed, gone ...
    loading: str = ""  # what stands there while it loads
    empty: str = ""  # what stands there while there is nothing
    error: str = ""  # what stands there when it did not work
    retry: str = ""  # how one tries again
    picture: Picture | None = None

    @model_serializer(mode="wrap")
    def _omit(self, handler: SerializerFunctionWrapHandler):
        return _leave_out_empty(handler(self), ("loading", "empty", "error", "retry", "picture"))


# ------------------------------------------------------------------------------ 13: guesses, open points, look-ups
class Assumed(PackageRecord):
    """``A01``: a small guess the person sees under "We assumed this" and can change with one touch."""

    text: str
    about: list[str] = Field(default_factory=list)  # the numbers where it stands
    figure: bool = False  # figures are shown first
    state: Literal["shown", "accepted", "changed"] = "shown"


class CheckAnswer(Strict):
    id: str
    text: str


class PleaseCheck(PackageRecord):
    """``C01``: an expensive open point, on top of the approval page (at most 5)."""

    question: str
    why: str = ""
    about: list[str] = Field(default_factory=list)
    answers: list[CheckAnswer] = Field(default_factory=list)  # 2 or 3 ready answers
    proposal: str = ""  # the id of the safe one: it counts until the person answers
    answer: str = ""  # the id the person took
    own_words: str = ""


class OpenPoint(PackageRecord):
    """``O01``: only the user can know it (a price, a name, an address). ``stand_in`` is marked as such everywhere."""

    question: str
    stand_in: str = ""
    about: list[str] = Field(default_factory=list)


class LookUp(PackageRecord):
    """``L01``: "please look this up", for Research."""

    question: str
    helps: list[str] = Field(default_factory=list)
    here: str = ""  # which place or language it is about


# ------------------------------------------------------------------------------------------------- 14: the user's words
class UserWords(Strict):
    """``U01``: what the person said, word for word, and what was asked. Written by code, never by a model."""

    id: str
    asked: str = ""
    text: str
    origin: Literal["message", "answer", "document", "change"] = "message"
    source: str = ""  # turn id, card id or document id
    no_place: str = (
        ""  # said by code or the second reading when it changes nothing, with the reason
    )


class Finding(Strict):
    """Something a check or the second reading found. ``ids`` are the records it is about."""

    code: str
    text: str
    ids: list[str] = Field(default_factory=list)
    serious: bool = True


class ReadingResult(Strict):
    """What the second reading found, and what was still there after the one repair."""

    found: int = 0
    repaired: int = 0
    left: list[Finding] = Field(default_factory=list)
    by_model: bool = False  # False: only the code checks ran (no model, or it failed)


class Package(Strict):
    """The 14 parts. Before it is written it holds only what the talk decided (features by name, the noes, the look,
    the user's words); ``written`` turns true when every slice is in."""

    format_version: int = PACKAGE_FORMAT_VERSION
    written: bool = False
    language: str = "en"
    size: SizeName = "small"
    size_from: Literal["features", "user"] = "features"
    app: AppPart = Field(default_factory=AppPart)
    niche: NichePart = Field(default_factory=NichePart)
    people: list[PersonRecord] = Field(default_factory=list)
    groups: list[FeatureGroupRecord] = Field(default_factory=list)
    areas: list[AreaAnswer] = Field(default_factory=list)
    features: list[FeatureCard] = Field(default_factory=list)
    not_included: list[NotIncluded] = Field(default_factory=list)
    paths: list[PathRecord] = Field(default_factory=list)
    rules: list[RuleRecord] = Field(default_factory=list)
    messages: list[MessageRecord] = Field(default_factory=list)
    things: list[ThingRecord] = Field(default_factory=list)
    pretend_world: Line = Field(default_factory=Line)  # what the preview is filled with
    services: list[ServiceRecord] = Field(default_factory=list)
    offline: list[Line] = Field(default_factory=list)
    look: LookPart = Field(default_factory=LookPart)
    screens: list[ScreenSheet] = Field(default_factory=list)
    assumed: list[Assumed] = Field(default_factory=list)
    please_check: list[PleaseCheck] = Field(default_factory=list)
    open_points: list[OpenPoint] = Field(default_factory=list)
    look_ups: list[LookUp] = Field(default_factory=list)
    words: list[UserWords] = Field(default_factory=list)
    reading: ReadingResult | None = None
    last: dict[str, int] = Field(
        default_factory=dict
    )  # highest number given per kind: never reused

    def new_id(self, kind: str) -> str:
        """The next number of a kind. It is past every number ever given, also of records that were removed."""
        top = self.last.get(kind, 0)
        for rec in self.records():
            m = PACKAGE_ID_RE.match(rec.id)
            if m and m["kind"] == kind:
                top = max(top, int(m["n"]))
        self.last[kind] = top + 1
        return package_id(kind, top + 1)

    def records(self) -> Iterator[Any]:
        """Every numbered record, in the order of the parts."""
        for name in RECORD_LISTS.values():
            yield from getattr(self, name)

    def find(self, record_id: str) -> Any | None:
        name = RECORD_LISTS.get(record_id[:1])
        return next((r for r in getattr(self, name) if r.id == record_id), None) if name else None


# kind letter -> the list it lives in
RECORD_LISTS: dict[str, str] = {
    "W": "people",
    "G": "groups",
    "F": "features",
    "N": "not_included",
    "P": "paths",
    "R": "rules",
    "M": "messages",
    "T": "things",
    "V": "services",
    "S": "screens",
    "A": "assumed",
    "C": "please_check",
    "O": "open_points",
    "L": "look_ups",
    "U": "words",
}
