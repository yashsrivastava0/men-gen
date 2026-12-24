"""Wire models of the package calls (prompt 14, 3.5, 3.6, 4). Flat lists that point at each other by ids or, for
something new, by short refs (``f1``, ``s1``, ``r1`` ...); code turns refs into ids (``engine/package_merge``).

* ``cmp.plan_package``: one call: the app, the niche, the people, the NAMES of all features, screens, things and paths,
  what is not included, open points, look-ups. Everything the slices share.
* ``cmp.write_package``: one call per slice (a few feature groups with their screens), side by side: the cards, the
  sheets, the rules, messages and lives of the things of that slice. One slice is the frame of the app: its people,
  main paths, look and what works without internet. The same call repairs a slice (``issues``) or follows a change of
  the person (``request``).
* ``cmp.review_package``: the second reading. It gets only the printed document, in pieces, and lists contradictions.

Every table an input carries is ONE text, a row per line, cells separated by `` | `` (``row``/``cells``): an untrusted
field is wrapped once, so forty features do not cost forty wrappers. A field holds at most ``FIELD_MAX`` characters.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from typing import Literal

from pydantic import Field

from mde_compass.domain.common import Strict
from mde_compass.domain.package import Mark, NoKind

SEPARATOR = " | "
FIELD_MAX = 19_500  # an untrusted field is cut at 20,000 characters by the gateway; code cuts before, at a line


def row(*parts: object) -> str:
    """One line of a table. A separator or a line break inside a cell would break the table, so both are replaced."""
    return SEPARATOR.join(" ".join(str(p).replace("|", "/").split()) for p in parts)


def cells(line: str, width: int) -> list[str]:
    """The cells of a line, padded with empty ones to ``width``."""
    found = [c.strip() for c in line.split("|")]
    return found + [""] * (width - len(found))


def rows(text: str) -> list[str]:
    return [line for line in text.split("\n") if line.strip()]


def table(lines: Iterable[str], limit: int = FIELD_MAX) -> str:
    """The lines as one text, cut at a whole line when there is more than a field may hold."""
    out: list[str] = []
    used = 0
    for line in lines:
        clean = line[: limit - used]
        if not clean or (used and len(line) + used > limit):
            break
        out.append(clean)
        used += len(clean) + 1
    return "\n".join(out)


class Row(Strict):
    """A marked row: ``words`` are the WRD-### ids of the sentences it rests on, ``reason`` says why a guess was made."""

    mark: Mark = "guess"
    words: list[str] = Field(default_factory=list)
    reason: str = ""


class PartRow(Row):
    """A line of a part that has no records: ``of`` is app, niche, offline or look."""

    of: str = ""
    kind: str
    text: str = ""


class LineRow(PartRow):
    """``of`` may also be the ref or id of a record."""

    case: str = Field(
        default="",
        description="what_if and special: the moment. action: the name on the button; text says what happens then",
    )
    to: str = Field(
        default="",
        description="action: the id of the screen it leads to; several ids when it depends on the moment, the usual one first",
    )


# --- plan ---------------------------------------------------------------------------------------------------------


class PackagePlanInput(Strict):
    language: str = "en"
    app_name: str = ""
    project_card: str
    user_words: str = ""  # WRD-001 | asked | answer | "look" when it is about the look; verbatim
    facts: str = ""
    checklist: str = ""  # line | said, follows, usual, look_up, can_wait, only_user, half_sure | what is known | WRD ids
    people: str = ""  # ROL-001 | name | what they want
    features: str = (
        ""  # FTR-001 | group | name | first, later or no | user or usual | words | sentence
    )
    not_included: str = ""  # what | kind | words | the person's sentence | reason | instead | group
    open_points: str = ""  # what the talk left open: question | safe answer | expensive yes/no
    look: str = ""
    groups: str = ""  # the ten groups: id | what to ask yourself
    feature_questions: str = ""


class PersonRow(Row):
    ref: str
    name: str
    first_screen: str = ""


class PlannedFeature(Row):
    ref: str  # an FTR id that was given, or a new short ref
    name: str
    group: str
    sentence: str = ""
    people: list[str] = Field(default_factory=list)


class RuleRow(Row):
    ref: str
    text: str
    exceptions: str = ""
    figures: list[str] = Field(default_factory=list)  # "50 | likes a day": value | unit
    people: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)


class PlannedScreen(Strict):
    ref: str
    name: str
    group: str
    features: list[str] = Field(default_factory=list)
    people: list[str] = Field(default_factory=list)
    main_place: int = 0
    start: str = ""
    # "label | screen it leads to", without a screen when one stays
    buttons: list[str] = Field(default_factory=list)


class PlannedThing(Row):
    ref: str
    name: str
    group: str = ""  # the slice that writes its details
    states: list[str] = Field(default_factory=list)  # the names of its states; none = no life


class PathRow(Row):
    ref: str
    name: str
    people: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)


class StepRow(Strict):
    path: str
    screen: str
    action: str = ""


class GroupRow(Row):
    group: str
    answer: Literal["in", "not_needed", "open"]


class ConsequenceRow(Row):
    text: str
    features: list[str] = Field(default_factory=list)


class NoRow(Row):
    what: str
    kind: NoKind
    instead: str = ""
    falls_away: list[str] = Field(default_factory=list)
    also_called: list[str] = Field(default_factory=list)


class ServiceRow(Row):
    name: str
    used_for: str = ""
    preview: str = ""
    features: list[str] = Field(default_factory=list)


class OpenRow(Row):
    question: str
    options: list[str] = Field(default_factory=list)
    safe: str = ""
    expensive: bool = False
    targets: list[str] = Field(default_factory=list)


class LookUpRow(Strict):
    question: str
    helps: list[str] = Field(default_factory=list)


class PackagePlanOutput(Strict):
    app_name: str = ""
    lines: list[PartRow] = Field(default_factory=list)  # of: app, niche or offline
    consequences: list[ConsequenceRow] = Field(default_factory=list)
    people: list[PersonRow] = Field(default_factory=list)
    groups: list[GroupRow] = Field(default_factory=list)
    features: list[PlannedFeature] = Field(default_factory=list)
    screens: list[PlannedScreen] = Field(default_factory=list)
    things: list[PlannedThing] = Field(default_factory=list)
    paths: list[PathRow] = Field(default_factory=list)
    steps: list[StepRow] = Field(default_factory=list)
    rules: list[RuleRow] = Field(default_factory=list)  # what counts in more than one group
    switches: list[str] = Field(default_factory=list)  # the names of the switches for messages
    not_included: list[NoRow] = Field(default_factory=list)
    services: list[ServiceRow] = Field(default_factory=list)
    open_points: list[OpenRow] = Field(default_factory=list)
    look_ups: list[LookUpRow] = Field(default_factory=list)


# --- one slice ----------------------------------------------------------------------------------------------------


class PackageSliceInput(Strict):
    language: str = "en"
    project_card: str
    user_words: str = ""
    facts: str = ""
    plan: str = ""  # the names of everything, with ids
    buttons: str = ""  # screen id | the names of its buttons: planned, or as they stand
    one_way: str = ""  # what every screen does without internet and when something is not allowed
    not_included: str = ""  # what | kind | other names
    rules: str = ""  # rules that are already written: id | text | features | screens
    switches: str = ""
    features: str = (
        ""  # write these: id | group | name | mark | words | people | screens | sentence
    )
    screens: str = ""  # write these: id | group | name | people | features | main place | start
    things: str = ""  # write these: id | name | life yes/no
    people: str = ""  # write these: id | name | first screen
    paths: str = ""  # write these: id | name | people | steps
    ways: str = ""  # from | to | what one does | by: the steps of the paths that start on a screen of this slice
    look: str = ""  # only for the slice that writes the frame of the app
    current: str = (
        ""  # a repair or an edit: the lines as they stand, id | kind | case | text | mark | to
    )
    request: str = ""  # an edit: the person's own words
    issues: str = ""


class LinkRow(Strict):
    """What a feature needs, leads to and remembers."""

    feature: str
    needs: list[str] = Field(default_factory=list)
    leads_to: list[str] = Field(default_factory=list)
    remembers: list[str] = Field(default_factory=list)


class MessageRow(Row):
    ref: str
    when: str
    to: list[str] = Field(default_factory=list)
    to_whom: str = ""
    text: str = ""
    opens: str = ""
    switch: str = ""
    features: list[str] = Field(default_factory=list)


class ThingRow(Row):
    ref: str
    details: list[str] = Field(default_factory=list)
    how_many: str = ""
    features: list[str] = Field(default_factory=list)


class StateRow(Row):
    thing: str
    name: str
    how: str = ""
    others: str = ""
    then: str = ""  # what stops, what goes on, what comes next and who does it
    message: str = ""


class PackageSliceOutput(Strict):
    lines: list[LineRow] = Field(default_factory=list)  # of features and screens
    links: list[LinkRow] = Field(default_factory=list)
    rules: list[RuleRow] = Field(default_factory=list)
    messages: list[MessageRow] = Field(default_factory=list)
    things: list[ThingRow] = Field(default_factory=list)
    states: list[StateRow] = Field(default_factory=list)
    # a repair: the numbers of the issues this writer cannot close
    not_mine: list[str] = Field(default_factory=list)


# --- the second reading ---------------------------------------------------------------------------------------------


class PackageReviewInput(Strict):
    """Only the printed package, whole: one untrusted field holds 20,000 characters, so a long document goes into
    several. Fourteen of them hold an app of sixty screens with every reason printed."""

    language: str = "en"
    part_a: str
    part_b: str = ""
    part_c: str = ""
    part_d: str = ""
    part_e: str = ""
    part_f: str = ""
    part_g: str = ""
    part_h: str = ""
    part_i: str = ""
    part_j: str = ""
    part_k: str = ""
    part_l: str = ""
    part_m: str = ""
    part_n: str = ""

    @classmethod
    def of(cls, language: str, parts: Sequence[str]) -> PackageReviewInput:
        return cls.model_validate(
            {"language": language, **dict(zip(REVIEW_PARTS, parts, strict=False))}
        )

    @property
    def parts(self) -> list[str]:
        return [text for name in REVIEW_PARTS if (text := getattr(self, name))]


REVIEW_PARTS = tuple(n for n in PackageReviewInput.model_fields if n.startswith("part_"))


class ReviewRow(Strict):
    kind: Literal["contradiction", "gap", "invented", "unclear"]
    text: str  # what is wrong, one sentence
    # the short ids as printed (F04, S09, N2), or app, niche, offline, look
    targets: list[str] = Field(default_factory=list)
    fix: str = ""
    only_the_user: bool = False  # nobody but the user can decide it
    question: str = ""  # then: the question, with two or three ready answers
    options: list[str] = Field(default_factory=list)
    safe: str = ""


class PackageReviewOutput(Strict):
    findings: list[ReviewRow] = Field(default_factory=list)
