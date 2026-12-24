"""The complete package (prompt 14, D-282, D-283): everything the next agents need to build the app, as records.

The package is one optional section of the Brief (``Brief.package``). A model writes the records in slices, code gives
them their numbers, checks them and prints the document (``views/package_document``). Rules of the shape:

* **One id space.** A feature, screen, path, thing, person and look-up keeps the id prefix the Brief already uses
  (FTR, SCR, FLW, ENT, ROL, RR), so what the later agents link to today stays valid. New are RUL (rule), MSG (message),
  WRD (a sentence of the user), NIN (not included) and CHK (please check this). The document prints them short
  (FTR-004 is F04).
* **Each fact in one place.** A link is stored on one side only and read from the other: a rule names its features and
  screens, a screen names its features, an action names the screen it leads to, a message names the screen it opens.
  ``engine/package_links`` gives the other direction (the rules of a screen, where a screen is reached from).
* **Every line says where it comes from** (``Mark``): said by the user, usual for such apps, a guess, or open. A line
  that was said names the user's sentences (``words``); the sentences themselves are stored verbatim in ``user_words``.

Nothing here knows any kind of app: the ten groups stand in ``catalog/package_groups.yaml``, the rest comes from the idea.
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_compass.domain.common import Strict

Mark = Literal["said", "usual", "guess", "open"]
MARKS: tuple[str, ...] = ("said", "usual", "guess", "open")
NoKind = Literal["refused", "later", "offered", "not_possible"]
Decision = Literal["first", "later", "no"]
SizeBand = Literal["small", "medium", "large"]

PACKAGE_ID_PREFIXES: dict[str, str] = {
    "features": "FTR",
    "screens": "SCR",
    "people": "ROL",
    "paths": "FLW",
    "things": "ENT",
    "look_ups": "RR",
    "rules": "RUL",
    "messages": "MSG",
    "user_words": "WRD",
    "not_included": "NIN",
    "open_points": "CHK",
}
SHORT_LETTER: dict[str, str] = {
    "FTR": "F",
    "SCR": "S",
    "ROL": "W",
    "FLW": "P",
    "ENT": "T",
    "RR": "L",
    "RUL": "R",
    "MSG": "M",
    "WRD": "U",
    "NIN": "N",
    "CHK": "C",
}


class Marked(Strict):
    """Where something comes from. ``words`` are WRD-### ids; ``reason`` says why a guess was made."""

    mark: Mark = "guess"
    words: list[str] = Field(default_factory=list)
    reason: str = ""


class Line(Marked):
    """One line of a card, a sheet or a list. ``case`` is the "what if" or special moment the text answers;
    ``to`` is the screen an action leads to, ``or_to`` the others where it leads at another moment (``text`` says when);
    ``applies`` is False for "does not apply" (then ``text`` may be empty)."""

    kind: str = ""
    text: str = ""
    case: str = ""
    to: str = ""  # SCR-###
    or_to: list[str] = Field(default_factory=list)  # SCR-###
    applies: bool = True

    @property
    def leads(self) -> list[str]:
        """Every screen it can lead to."""
        return [x for x in dict.fromkeys([self.to, *self.or_to]) if x]


# --- the parts ----------------------------------------------------------------------------------------------------

AppLineKind = Literal[
    "sentence", "problem", "goal", "measure", "place", "languages", "money", "devices", "how_many"
]
APP_LINES: tuple[str, ...] = (
    "sentence",
    "problem",
    "goal",
    "measure",
    "place",
    "languages",
    "money",
    "devices",
    "how_many",
)


class AppPart(Strict):
    """Part 1: the app on one page. ``lines`` hold one line per kind of ``APP_LINES``."""

    name: str = ""
    name_mark: Mark = "guess"
    name_words: list[str] = Field(default_factory=list)
    lines: list[Line] = Field(default_factory=list)


class NicheConsequence(Marked):
    text: str
    features: list[str] = Field(default_factory=list)  # FTR-###


class NichePart(Strict):
    """Part 2: for whom exactly, and what follows from it. ``lines`` kinds: who, situation, wrong_today."""

    lines: list[Line] = Field(default_factory=list)
    follows: list[NicheConsequence] = Field(default_factory=list)


NICHE_LINES: tuple[str, ...] = ("who", "situation", "wrong_today")
PERSON_LINES: tuple[str, ...] = (
    "who",
    "wants",
    "signs_in",
    "may_see",
    "may_change",
    "never_sees",
)


class PersonCard(Marked):
    """Part 3: one kind of person. ``lines`` hold one line per kind of ``PERSON_LINES``."""

    id: str  # ROL-###
    name: str
    first_screen: str = ""  # SCR-###
    lines: list[Line] = Field(default_factory=list)


# The lines of a feature card. Together with name, group, who, links and rules they are the sixteen lines of
# AGENT-1-PACKAGE.md section 4. ``what_if`` and ``not_part`` may stand several times.
FEATURE_LINES: tuple[str, ...] = (
    "sentence",
    "why",
    "starts",
    "sees",
    "does",
    "steps",
    "follows",
    "other_side",
    "what_if",
    "not_part",
    "done_when",
)


class FeatureCard(Marked):
    """Part 4: one feature of the first version."""

    id: str  # FTR-###
    name: str
    group: str = ""  # a key of catalog/package_groups.yaml
    people: list[str] = Field(default_factory=list)  # ROL-###
    lines: list[Line] = Field(default_factory=list)
    needs: list[str] = Field(default_factory=list)  # FTR-### that must exist before
    leads_to: list[str] = Field(default_factory=list)  # FTR-### that come after
    remembers: list[str] = Field(default_factory=list)  # ENT-###


class GroupAnswer(Marked):
    """What the ten groups every app has came to: in, not needed (with the reason) or open."""

    group: str
    answer: Literal["in", "not_needed", "open"] = "in"


class NotIncluded(Marked):
    """Part 5. ``quote`` is the user's own sentence about it; ``also_called`` helps the check that a refused thing does
    not come back under another name; ``falls_away`` says what else goes with it."""

    id: str  # NIN-###
    what: str
    kind: NoKind = "later"
    quote: str = ""
    instead: str = ""
    falls_away: list[str] = Field(default_factory=list)
    also_called: list[str] = Field(default_factory=list)
    feature: str = ""  # the FTR-### it had or would have, so bringing it in keeps the number
    group: str = ""  # the group it would stand in


class PathStep(Strict):
    screen: str  # SCR-###
    action: str = ""


class PathRecord(Marked):
    """Part 6: a main path, step by step. ``lines`` kinds: what_if (with ``case``), done_when."""

    id: str  # FLW-###
    name: str
    people: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    steps: list[PathStep] = Field(default_factory=list)
    lines: list[Line] = Field(default_factory=list)


class Figure(Strict):
    """A number with its unit ("50", "likes a day"); ``value`` is text so a range or a time can be a figure too."""

    value: str
    unit: str = ""


class Rule(Marked):
    """Part 7: a rule as a full sentence with its numbers, and where it counts."""

    id: str  # RUL-###
    text: str
    exceptions: str = ""
    figures: list[Figure] = Field(default_factory=list)
    people: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)


class MessageRecord(Marked):
    """Part 8: one message to the phone. ``switch`` is the name of the switch it belongs to; "" = it always comes."""

    id: str  # MSG-###
    when: str
    to: list[str] = Field(default_factory=list)  # ROL-###
    to_whom: str = ""  # in words, when "the other one" says more than the role
    text: str = ""
    opens: str = ""  # SCR-###
    switch: str = ""
    features: list[str] = Field(default_factory=list)


class ThingState(Marked):
    """One state in the life of a thing: how it gets there, what the others see, what it stops and what comes next,
    which message goes out."""

    name: str
    how: str = ""
    others: str = ""
    then: str = ""  # what stops, what goes on, what comes next and who does it
    message: str = ""  # MSG-###


class Thing(Marked):
    """Part 9: something the app remembers, its details in plain words, how many, and its life when it changes."""

    id: str  # ENT-###
    name: str
    details: list[str] = Field(default_factory=list)
    how_many: str = ""
    how_many_mark: Mark = "guess"
    features: list[str] = Field(default_factory=list)
    states: list[ThingState] = Field(default_factory=list)


class Service(Marked):
    """Part 10: an outside service, what it is for and what the preview does instead."""

    name: str
    used_for: str = ""
    preview: str = ""
    features: list[str] = Field(default_factory=list)


# The eight colour roles of a palette, in the order they are drawn. ``*_on_*`` pairs are checked for contrast.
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
HEX_PATTERN = r"^#[0-9A-Fa-f]{6}$"


class Palette(Strict):
    """Named colours with fixed roles. Code checks that every text role is readable (4.5:1) before it is shown."""

    name: str
    ground: str = Field(pattern=HEX_PATTERN)
    card: str = Field(pattern=HEX_PATTERN)
    text: str = Field(pattern=HEX_PATTERN)
    quiet_text: str = Field(pattern=HEX_PATTERN)
    main: str = Field(pattern=HEX_PATTERN)
    text_on_main: str = Field(pattern=HEX_PATTERN)
    second: str = Field(pattern=HEX_PATTERN)
    text_on_second: str = Field(pattern=HEX_PATTERN)


class LookPick(Marked):
    """What was chosen for one part of the look. ``strength`` "rule" ("it must be our green") binds the later agents,
    "wish" (a tap) is a direction; ``not_chosen`` names what else was shown."""

    name: str = ""
    description: str = ""
    strength: Literal["wish", "rule"] = "wish"
    not_chosen: list[str] = Field(default_factory=list)


class LookPart(Strict):
    """Part 11. ``lines`` kinds: thought, pictures, words, must_work_for, must_not_look_like."""

    style: LookPick = Field(default_factory=LookPick)
    round: Literal[0, 1, 2] = 1
    density: Literal["calm", "balanced", "full"] = "balanced"
    dark: bool = False
    colours: LookPick = Field(default_factory=LookPick)
    palette: Palette | None = None
    main_screen: LookPick = Field(default_factory=LookPick)
    layout: str = ""  # a key of catalog/look.yaml
    liked_app: LookPick = Field(default_factory=LookPick)  # name + what about it
    lines: list[Line] = Field(default_factory=list)


LOOK_LINES: tuple[str, ...] = (
    "thought",
    "pictures",
    "words",
    "must_work_for",
    "must_not_look_like",
)
# The lines of a screen sheet. ``shows`` stand in the order of importance, ``action`` may name the screen it leads to,
# ``special`` has a ``case`` (loading, empty, refused, no internet, ...).
SCREEN_LINES: tuple[str, ...] = ("purpose", "shows", "action", "special")


class ScreenSheet(Marked):
    """Part 12: one screen as a page of its own."""

    id: str  # SCR-###
    name: str
    group: str = ""
    people: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    main_place: int = Field(default=0, ge=0, le=5)  # 1..5: its place in the bottom row; 0 = none
    # Every kind of person has a bottom row of their own: the people in whose row it stands; [] = all of ``people``.
    main_for: list[str] = Field(default_factory=list)
    start: str = ""  # how one gets here from outside the app ("first opening", "a shared link"); "" = from a screen
    lines: list[Line] = Field(default_factory=list)


class CheckOption(Strict):
    text: str
    changes: str = ""  # what follows from this answer


class OpenPoint(Marked):
    """Part 13: something only the user can decide. ``expensive`` ones stand on top of the approval page as "Please
    check these"; ``safe`` is what is built until somebody decides. ``answer`` is empty while it is open."""

    id: str  # CHK-###
    question: str
    options: list[CheckOption] = Field(default_factory=list)
    safe: str = ""
    expensive: bool = False
    targets: list[str] = Field(default_factory=list)  # ids of the records it touches
    answer: str = ""
    source: Literal["talk", "check", "reading"] = "talk"


class LookUp(Strict):
    """Part 13: a question for the research agent. The id is the id of the Brief's research request."""

    id: str  # RR-###
    question: str
    helps: list[str] = Field(default_factory=list)


class UserWords(Strict):
    """Part 14: one sentence of the user, verbatim, with what was asked. Never shortened, never corrected."""

    id: str  # WRD-###
    asked: str = ""
    answer: str
    ref: str = ""  # the event or card it came from


class PackageSize(Strict):
    """Taken from the finished lists; the user can change it on the approval page (``set_by`` user)."""

    band: SizeBand = "small"
    features: int = 0
    screens: int = 0
    set_by: Literal["counted", "user"] = "counted"


class PackageFinding(Strict):
    """What a check or the second reading found and one repair did not close."""

    code: str
    text: str
    targets: list[str] = Field(default_factory=list)
    source: Literal["check", "reading"] = "check"
    severity: Literal["error", "warning"] = "error"


class AppPackage(Strict):
    """The fourteen parts."""

    language: str = "en"
    size: PackageSize = Field(default_factory=PackageSize)
    app: AppPart = Field(default_factory=AppPart)  # 1
    niche: NichePart = Field(default_factory=NichePart)  # 2
    people: list[PersonCard] = Field(default_factory=list)  # 3
    groups: list[GroupAnswer] = Field(default_factory=list)  # 4
    features: list[FeatureCard] = Field(default_factory=list)  # 4
    not_included: list[NotIncluded] = Field(default_factory=list)  # 5
    paths: list[PathRecord] = Field(default_factory=list)  # 6
    rules: list[Rule] = Field(default_factory=list)  # 7
    messages: list[MessageRecord] = Field(default_factory=list)  # 8
    things: list[Thing] = Field(default_factory=list)  # 9
    services: list[Service] = Field(default_factory=list)  # 10
    offline: list[Line] = Field(default_factory=list)  # 10
    look: LookPart = Field(default_factory=LookPart)  # 11
    screens: list[ScreenSheet] = Field(default_factory=list)  # 12
    open_points: list[OpenPoint] = Field(default_factory=list)  # 13
    look_ups: list[LookUp] = Field(default_factory=list)  # 13
    user_words: list[UserWords] = Field(default_factory=list)  # 14
    findings: list[PackageFinding] = Field(default_factory=list)


def short_id(item_id: str) -> str:
    """How the document prints an id: FTR-004 is F04, MSG-001 is M1 (small lists have no leading zero)."""
    prefix, _, number = item_id.partition("-")
    letter = SHORT_LETTER.get(prefix)
    if letter is None or not number.isdigit():
        return item_id
    return f"{letter}{int(number):02d}" if letter in "FSRU" else f"{letter}{int(number)}"
