"""Wire models of the package calls (prompt 14, 3.5, 3.6, 4). Flat lists that point at each other by short refs
(``f1``, ``s1``, ``r1`` ...), at most two levels deep; code turns refs into ids (``engine/package_build``).

* ``cmp.plan_package``: one call: the app, the niche, the people, the NAMES of all features, screens, things and paths,
  what is not included, open points, look-ups. Everything the slices share.
* ``cmp.write_package``: one call per slice (a few feature groups with their screens), side by side: the cards, the
  sheets, the rules, messages and lives of the things of that slice. The same call repairs a slice (``issues``).
* ``cmp.review_package``: the second reading. It gets only the printed document, in pieces, and lists contradictions.
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_compass.domain.common import Strict
from mde_compass.domain.package import Mark, NoKind


class Row(Strict):
    """A marked row: ``words`` are the WRD-### ids of the sentences it rests on."""

    mark: Mark = "guess"
    words: list[str] = Field(default_factory=list)


class LineRow(Row):
    of: str = ""  # the ref or id the line belongs to; "app" or "niche" for those parts
    kind: str
    text: str = ""
    case: str = ""
    to: str = ""  # a screen ref


# --- plan ---------------------------------------------------------------------------------------------------------


class PackagePlanInput(Strict):
    language: str = "en"
    project_card: str
    user_words: list[str] = Field(default_factory=list)  # "WRD-001 | asked | answer", verbatim
    facts: str = ""
    features: list[str] = Field(
        default_factory=list
    )  # "FTR-001 | group | name | first|later|no | user|usual"
    not_included: list[str] = Field(default_factory=list)  # what is already known to stay out
    look: str = ""
    groups: list[str] = Field(default_factory=list)
    feature_questions: list[str] = Field(default_factory=list)
    issues: list[str] = Field(default_factory=list)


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
    main: bool = False


class PlannedScreen(Strict):
    ref: str
    name: str
    group: str
    features: list[str] = Field(default_factory=list)
    people: list[str] = Field(default_factory=list)
    main_place: int = 0
    start: str = ""


class PlannedThing(Row):
    ref: str
    name: str
    group: str = ""  # the slice that writes its details
    changes: bool = False  # it has a life (states)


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
    reason: str = ""


class ConsequenceRow(Row):
    text: str
    features: list[str] = Field(default_factory=list)


class NoRow(Row):
    what: str
    kind: NoKind
    reason: str = ""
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
    lines: list[LineRow] = Field(
        default_factory=list
    )  # of: app, niche, look, a person or a path ref
    consequences: list[ConsequenceRow] = Field(default_factory=list)
    people: list[PersonRow] = Field(default_factory=list)
    groups: list[GroupRow] = Field(default_factory=list)
    features: list[PlannedFeature] = Field(default_factory=list)
    screens: list[PlannedScreen] = Field(default_factory=list)
    things: list[PlannedThing] = Field(default_factory=list)
    paths: list[PathRow] = Field(default_factory=list)
    steps: list[StepRow] = Field(default_factory=list)
    not_included: list[NoRow] = Field(default_factory=list)
    services: list[ServiceRow] = Field(default_factory=list)
    open_points: list[OpenRow] = Field(default_factory=list)
    look_ups: list[LookUpRow] = Field(default_factory=list)


# --- one slice ----------------------------------------------------------------------------------------------------


class PackageSliceInput(Strict):
    language: str = "en"
    project_card: str
    user_words: list[str] = Field(default_factory=list)
    facts: str = ""
    plan: str = ""  # the names of everything: features, screens, things, people, with their refs
    not_included: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)  # the refs this slice writes
    screens: list[str] = Field(default_factory=list)
    things: list[str] = Field(default_factory=list)
    current: str = ""  # a repair or an edit: the records of the slice as they stand
    request: str = ""  # an edit: the person's own words
    issues: list[str] = Field(default_factory=list)


class LinkRow(Strict):
    """What a feature needs, leads to and remembers."""

    feature: str
    needs: list[str] = Field(default_factory=list)
    leads_to: list[str] = Field(default_factory=list)
    remembers: list[str] = Field(default_factory=list)


class RuleRow(Row):
    ref: str
    text: str
    exceptions: str = ""
    figures: list[str] = Field(default_factory=list)  # "50 | likes a day": value | unit
    people: list[str] = Field(default_factory=list)
    features: list[str] = Field(default_factory=list)
    screens: list[str] = Field(default_factory=list)
    reason: str = ""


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
    message: str = ""


class PackageSliceOutput(Strict):
    lines: list[LineRow] = Field(default_factory=list)  # of features and screens
    links: list[LinkRow] = Field(default_factory=list)
    rules: list[RuleRow] = Field(default_factory=list)
    messages: list[MessageRow] = Field(default_factory=list)
    things: list[ThingRow] = Field(default_factory=list)
    states: list[StateRow] = Field(default_factory=list)


# --- the second reading ---------------------------------------------------------------------------------------------


class PackageReviewInput(Strict):
    """Only the printed package, in at most four pieces (one untrusted field holds 20,000 characters)."""

    language: str = "en"
    part_a: str
    part_b: str = ""
    part_c: str = ""
    part_d: str = ""


class ReviewRow(Strict):
    kind: Literal["contradiction", "gap", "invented", "unclear"]
    text: str  # what is wrong, one sentence
    targets: list[str] = Field(default_factory=list)  # the short ids as printed (F04, S09, R07)
    fix: str = ""
    only_the_user: bool = False  # nobody but the user can decide it
    question: str = ""  # then: the question, with two or three ready answers
    options: list[str] = Field(default_factory=list)
    safe: str = ""


class PackageReviewOutput(Strict):
    findings: list[ReviewRow] = Field(default_factory=list)
