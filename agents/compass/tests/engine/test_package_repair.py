"""The repair round of the complete package: where each finding goes, what code closes alone, what the writers are told about
each other, and that nothing the second reader found is lost."""

from __future__ import annotations

import dataclasses
from typing import Any

import pytest

from mde_compass.calls.plan_package.fallback import wire_fallback as plan_floor
from mde_compass.catalog.size_bands import get_band
from mde_compass.catalog.structure_rules import CHECK_CODES
from mde_compass.domain.brief import DomainFact
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    Line,
    NotIncluded,
    PathRecord,
    PathStep,
    UserWords,
)
from mde_compass.engine import structure_checks
from mde_compass.engine.package_build import MAX_ISSUES, PackageBuild, build_package
from mde_compass.engine.package_checks import (
    FeatureDecision,
    has_button,
    owed_checks,
    run_checks,
)
from mde_compass.engine.package_fix import (
    add_buttons,
    add_ways,
    change_kind,
    close_holes,
    say_in_look,
    take_back,
)
from mde_compass.engine.package_frame import (
    Frame,
    KnownPerson,
    PackageInputs,
    frame,
    plan_input,
    prepare,
)
from mde_compass.engine.package_links import WRITTEN_PARTS, links_of, records, way_on
from mde_compass.engine.package_merge import Merger, as_one
from mde_compass.engine.package_slices import Background, cut, slice_input, slices_of
from mde_compass.engine.package_testing import CTX, build_mock, example, mock_ports, small_talk
from mde_compass.engine.package_wire import (
    LineRow,
    NoRow,
    PackagePlanOutput,
    PackageReviewOutput,
    PackageSliceInput,
    PackageSliceOutput,
    PartRow,
    PlannedThing,
    ReviewRow,
    StateRow,
    ThingRow,
)
from mde_compass.engine.package_words import clear_names
from mde_compass.engine.ports import CallResult
from mde_compass.engine.structure_testing import sample_app


def framed(talk: PackageInputs, change: Any = None) -> Frame:
    """The package after the plan, with the floor's plan changed by a test."""
    ids = IdLedger()
    inputs = prepare(talk, ids)
    floor = plan_floor(plan_input(inputs))
    plan = floor.model_copy(deep=True)
    if change is not None:
        change(plan)
    return frame(inputs, plan, floor, ids)


class _Reads:
    def __init__(self, *rows: ReviewRow) -> None:
        self.rows = list(rows)

    async def read(self, _ctx: Any, _request: Any) -> CallResult[PackageReviewOutput]:
        return CallResult(output=PackageReviewOutput(findings=self.rows))


class _Repairs:
    """Writes like the mock the first time; a repair is answered by the test."""

    def __init__(self, answer: Any = None) -> None:
        self.inner, self.answer = mock_ports().package_writer, answer
        self.asked: list[PackageSliceInput] = []

    async def write(self, ctx: Any, request: PackageSliceInput) -> CallResult[PackageSliceOutput]:
        if not request.issues:
            return await self.inner.write(ctx, request)
        self.asked.append(request)
        out = self.answer(request) if self.answer is not None else PackageSliceOutput()
        return CallResult(output=out)


async def build(rows: list[ReviewRow], writer: _Repairs, planner: Any = None) -> PackageBuild:
    ports = dataclasses.replace(mock_ports(), package_reader=_Reads(*rows), package_writer=writer)
    if planner is not None:
        ports = dataclasses.replace(ports, package_planner=planner)
    return await build_package(ports, CTX, small_talk(), ids=IdLedger(), max_parallel=3)


def reading(built: PackageBuild) -> list[tuple[str, list[str]]]:
    return [(f.text, f.targets) for f in built.package.findings if f.source == "reading"]


# ------------------------------------------------------------------------- 1: every finding has somewhere to go


@pytest.mark.parametrize("target", [*WRITTEN_PARTS, "N1"])
def test_the_parts_without_a_writer_of_their_own_go_to_the_writer_of_the_frame(target: str) -> None:
    p = example()
    pieces = cut(p, {t.id: ("", bool(t.states)) for t in p.things})
    named = p.not_included[0].id if target == "N1" else target
    (n,) = slices_of(pieces, p, [named])
    assert pieces[n].frame


async def test_a_finding_about_a_part_reaches_its_writer_and_is_closed_by_a_new_line() -> None:
    def answer(request: PackageSliceInput) -> PackageSliceOutput:
        return PackageSliceOutput(
            lines=[
                LineRow(of="look", kind="words", text="It says swap, never sell", mark="usual"),
                LineRow(
                    of="app", kind="goal", text="Nothing outgrown is thrown away", mark="usual"
                ),
                LineRow(of="offline", kind="offline", text="The list stays readable", mark="usual"),
                LineRow(of="N1", kind="instead", text="They settle it at the gate"),
                LineRow(of="N1", kind="falls_away", text="Amounts"),
            ]
        )

    rows = [
        ReviewRow(kind="contradiction", text=f"About {t}", targets=[t])
        for t in ("look", "App", "offline", "N1")
    ]
    writer = _Repairs(answer)
    built = await build(rows, writer)
    p = built.package
    told = " ".join(r.issues for r in writer.asked)
    assert all(f"About {t}" in told for t in ("look", "App", "offline", "NIN-001"))
    assert "1. contradiction: About look" in told
    assert [x.text for x in p.look.lines if x.kind == "words"] == ["It says swap, never sell"]
    assert [x.kind for x in p.offline] == ["way", "offline"]
    assert p.not_included[0].instead == "They settle it at the gate"
    assert p.not_included[0].falls_away == ["Amounts"]
    assert reading(built) == []


async def test_a_writer_reads_the_ids_they_know() -> None:
    row = ReviewRow(kind="gap", text="F01 and U77 say nothing", targets=["F01"], fix="See F01")
    writer = _Repairs()
    await build([row], writer)
    told = " ".join(r.issues for r in writer.asked)
    assert "FTR-001 and U77 say nothing Write instead: See FTR-001 [FTR-001]" in told


async def test_what_no_writer_can_close_is_a_finding_and_never_lost() -> None:
    def answer(request: PackageSliceInput) -> PackageSliceOutput:
        # the writer changes the record for another reason and says that the first point is not theirs
        return PackageSliceOutput(
            lines=[LineRow(of="F01", kind="what_if", case="late", text="It ends", mark="usual")],
            not_mine=["1"],
        )

    rows = [
        ReviewRow(kind="gap", text="A colleague has to do it", targets=["F01"]),
        ReviewRow(kind="gap", text="Nobody says when it ends", targets=["F01"]),
        ReviewRow(kind="gap", text="It names nothing we have", targets=["F88"]),
    ]
    built = await build(rows, _Repairs(answer))
    assert [text for text, _ in reading(built)] == [
        "A colleague has to do it",
        "It names nothing we have",
    ]


async def test_a_question_the_person_has_answered_goes_to_the_writer_not_away() -> None:
    row = ReviewRow(
        kind="contradiction",
        text="Two lengths for keeping",
        targets=["F01"],
        only_the_user=True,
        question="How long is something kept for somebody?",
        options=["Two days", "Three days"],
    )
    writer = _Repairs()
    built = await build([row], writer)
    assert any("Two lengths for keeping" in r.issues for r in writer.asked)
    assert reading(built) and not any(o.question == row.question for o in built.package.open_points)


def _left_out(p: AppPackage, **more: Any) -> NotIncluded:
    entry = NotIncluded.model_validate(
        {"id": "NIN-090", "what": "Bells", "kind": "offered", "mark": "usual", **more}
    )
    p.not_included.append(entry)
    return entry


def test_the_kind_of_a_left_out_row_is_changed_by_code_when_the_finding_names_both() -> None:
    p = example()
    entry = _left_out(p)
    text = "The person wants it later, but N9 says offered, not picked."
    assert change_kind(p, ["NIN-090"], text, "Mark it as later.") == ["NIN-090"]
    assert entry.kind == "later"


@pytest.mark.parametrize(
    ("more", "text", "fix"),
    [
        ({}, "N9 says offered, not picked", "Mark it refused"),  # nobody said no to it
        ({"feature": "FTR-001"}, "N9 says offered, not picked", "Mark it later"),  # the card
        ({}, "It comes up on a screen", "Say that it comes later"),  # not about the kind
    ],
    ids=["no sentence", "decided on the card", "not about the kind"],
)
def test_a_kind_is_not_changed_without_ground(more: dict[str, str], text: str, fix: str) -> None:
    p = example()
    entry = _left_out(p, **more)
    assert change_kind(p, ["NIN-090"], text, fix) == [] and entry.kind == "offered"


# --------------------------------------------------------------------- 2: marked as said, but nobody said it


def test_a_heading_that_nobody_said_becomes_our_guess() -> None:
    p = example()
    word = p.user_words[0].id
    person = p.people[0]
    person.name, person.mark, person.words = "Zorble keeper", "said", [word]
    kept = [(x.mark, list(x.words)) for x in p.people[1].lines]
    short = f"U{int(word[-3:]):02d}"
    assert take_back(p, [person.id], f"W1 is marked {short}, but nobody spoke of a keeper")
    assert (person.mark, person.words) == ("guess", []) and person.reason
    assert [(x.mark, list(x.words)) for x in p.people[1].lines] == kept


def test_only_the_line_that_has_nothing_to_do_with_its_sentence_is_taken_back() -> None:
    p = example()
    p.user_words.append(UserWords(id="WRD-090", answer="Only old members may ring the brass bell"))
    f = p.features[0]
    fits = Line(
        kind="what_if",
        text="Only old members ring the brass bell",
        mark="said",
        words=["WRD-090"],
    )
    alien = Line(kind="follows", text="A letter goes out", mark="said", words=["WRD-090"])
    f.lines += [fits, alien]
    assert take_back(p, [f.id], "The line about the letter is marked U90, which does not say so")
    assert fits.mark == "said" and (alien.mark, alien.words) == ("guess", [])


async def test_code_repairs_the_mark_without_asking_a_writer() -> None:
    class Planner:
        async def plan(self, _ctx: Any, request: Any) -> CallResult[PackagePlanOutput]:
            plan = plan_floor(request)
            plan.features[-1].mark, plan.features[-1].words = "said", ["WRD-004"]
            plan.features[-1].ref, plan.features[-1].name = "f9", "Zorbles"
            return CallResult(output=plan)

    built = await build([], _Repairs(), Planner())
    target = next(f for f in built.package.features if f.name == "Zorbles")
    assert target.mark == "said"
    row = ReviewRow(
        kind="invented",
        text="Zorbles are marked as said in U04, but the person never spoke of them",
        targets=[f"F{int(target.id[-3:]):02d}"],
    )
    writer = _Repairs()
    built = await build([row], writer, Planner())
    target = next(f for f in built.package.features if f.name == "Zorbles")
    assert (target.mark, target.words) == ("guess", []) and target.reason
    assert not any("never spoke of them" in r.issues for r in writer.asked)
    assert reading(built) == []


def test_a_person_rests_only_on_sentences_that_name_them() -> None:
    talk = PackageInputs(
        project_card="",
        user_words=(
            UserWords(id="WRD-001", answer="If it is late I look after it myself"),
            UserWords(id="WRD-002", answer="The tool owner decides"),
        ),
        people=(
            KnownPerson("Person looking after the group", words=("WRD-001",)),
            KnownPerson("Tool owner", words=("WRD-002",)),
        ),
    )
    people = prepare(talk, IdLedger()).people
    assert [p.words for p in people] == [(), ("WRD-002",)]
    marks = {p.name: p.mark for p in framed(talk).package.people}
    assert marks["Person looking after the group"] != "said" and marks["Tool owner"] == "said"


# --------------------------------------------------------------------------- 3 and 4: what is left out


@pytest.mark.parametrize(
    ("decision", "touched", "kind", "mark"),
    [
        ("later", False, "later", "usual"),
        ("later", True, "later", "said"),
        ("no", False, "offered", "usual"),
        ("no", True, "refused", "said"),
    ],
)
def test_the_kind_of_a_row_of_the_feature_card(
    decision: Any, touched: bool, kind: str, mark: str
) -> None:
    row = FeatureDecision(
        "Star ratings", decision=decision, from_user=touched, words=("WRD-002",) * touched
    )
    talk = dataclasses.replace(small_talk(), features=(small_talk().features[0], row))
    entry = next(n for n in framed(talk).package.not_included if n.what == "Star ratings")
    assert (entry.kind, entry.mark) == (kind, mark)


def _no(what: str, kind: Any = "refused", **more: Any) -> NoRow:
    return NoRow(what=what, kind=kind, **more)


def test_nothing_is_refused_without_a_sentence_that_says_so() -> None:
    p = framed(small_talk(), lambda plan: plan.not_included.append(_no("Zorbles"))).package
    assert next(n for n in p.not_included if n.what == "Zorbles").kind == "offered"


REFUSED = NotIncluded(
    id="", what="Show the exact place of a member", kind="refused", mark="said", words=["WRD-009"]
)


def _with_refusal(sentence: str) -> PackageInputs:
    talk = small_talk()
    word = UserWords(id="WRD-009", answer=sentence)
    return dataclasses.replace(talk, user_words=(*talk.user_words, word), refused=(REFUSED,))


def test_the_same_refusal_under_another_name_is_one_row() -> None:
    row = _no(
        "Distance or place of somebody",
        words=["WRD-009"],
        also_called=["how far away", "map view"],
        instead="The name of the quarter",
        falls_away=["the map"],
    )
    talk = _with_refusal("only the quarter, never more")
    p = framed(talk, lambda plan: plan.not_included.append(row)).package
    (entry,) = [n for n in p.not_included if "WRD-009" in n.words]
    assert entry.what == REFUSED.what and entry.instead == "The name of the quarter"
    assert entry.falls_away == ["the map"] and "map view" in entry.also_called
    assert "Distance or place of somebody" in entry.also_called


def test_a_row_that_calls_itself_by_the_name_of_another_one_is_that_one() -> None:
    row = _no("Money in the app", "offered", also_called=["Paying"], instead="At the gate")
    p = framed(small_talk(), lambda plan: plan.not_included.append(row)).package
    assert "Money in the app" not in {n.what for n in p.not_included}
    entry = next(n for n in p.not_included if n.what == "Paying")
    assert entry.kind == "refused" and entry.instead == "At the gate"


def test_two_things_one_sentence_refuses_stay_two_rows() -> None:
    row = _no("Place on a map", words=["WRD-009"])
    talk = _with_refusal("Never show the exact place of a member and no place on a map")
    p = framed(talk, lambda plan: plan.not_included.append(row)).package
    assert len([n for n in p.not_included if "WRD-009" in n.words]) == 2


# ------------------------------------------------------------------------------- 5: one ordinary word


def test_one_ordinary_word_counts_only_for_what_was_refused() -> None:
    assert clear_names(["block", "a block", "blocked list"]) == ["blocked list"]
    for kind, code in (("later", "left_out_in_package"), ("refused", "refused_in_package")):
        p = example()
        _left_out(p, what="Zorble qwerty", kind=kind, also_called=["zorbles"])
        p.features[0].lines[0].text = "Your phone zorbles messages"  # a word of the refused name
        assert (code in {f.code for f in run_checks(p)}) == (kind == "refused")


# --------------------------------------------------------------------------- 6 and 15: things and their life


def test_a_thing_without_details_is_repaired_by_its_writer_and_closed_in_the_end() -> None:
    p = example()
    thing = p.things[0]
    thing.details, thing.how_many = [], ""
    (found,) = [f for f in run_checks(p) if f.code == "thing_incomplete"]
    assert found.targets == [thing.id] and found.severity == "error"
    things = {t.id: ("", bool(t.states)) for t in p.things}
    pieces = cut(p, things)
    assert any(thing.id in pieces[n].ids for n in slices_of(pieces, p, found.targets))
    ids = IdLedger()
    for i in records(p):
        ids.note_existing(i)
    close_holes(p, ids, things=things)
    assert thing.details and thing.how_many
    assert "thing_incomplete" not in {f.code for f in run_checks(p)}


def test_how_many_alone_does_not_change_where_the_details_come_from() -> None:
    p = example()
    thing = p.things[0]
    before = (thing.mark, list(thing.words), list(thing.details))
    row = ThingRow(ref=thing.id, how_many="About ten", mark="guess", reason="few people")
    Merger(p, IdLedger()).merge(PackageSliceOutput(things=[row]), [thing.id])
    assert thing.how_many == "About ten"
    assert (thing.mark, list(thing.words), list(thing.details)) == before


def test_a_state_says_what_it_stops_and_what_comes_next() -> None:
    p = example()
    thing = next(t for t in p.things if t.states)
    assert next(f.targets for f in owed_checks(p, {})) == [thing.id]
    states = [
        StateRow(thing=thing.id, name=s.name, how="so", others="see it", then="Reminders stop")
        for s in thing.states
    ]
    Merger(p, IdLedger()).merge(PackageSliceOutput(states=states), [thing.id])
    assert {s.then for s in thing.states} == {"Reminders stop"}
    assert thing.id not in {i for f in owed_checks(p, {}) for i in f.targets}


def test_the_writers_get_the_planned_names_of_the_states() -> None:
    def change(plan: PackagePlanOutput) -> None:
        plan.things = [
            PlannedThing(ref="t1", name="Zorble", group="main_thing", states=["Asked", "Gone"])
        ]

    f = framed(small_talk(), change)
    ((entity, names),) = f.states.items()
    assert names == ["Asked", "Gone"] and f.things[entity][1]
    piece = cut(f.package, f.things)[0]
    background = Background(things=f.things, states=f.states)
    assert "states: Asked, Gone" in slice_input(f.package, piece, background).plan


# --------------------------------------------------------------------------------- 7: how one gets on


def _path(p: AppPackage, *screens: str) -> PathRecord:
    steps = [PathStep(screen=s, action=f"touch {n}") for n, s in enumerate(screens)]
    path = PathRecord(id="FLW-090", name="Round", people=[p.people[0].id], steps=steps)
    p.paths = [path]
    return path


def _three(p: AppPackage) -> tuple[str, str, str]:
    """Three screens: from the first a button leads to the second; the third nobody can reach."""
    a, b, c = p.screens[:3]
    for s in p.screens:
        s.main_place, s.start = 0, ""
        s.lines = [x for x in s.lines if x.kind != "action"]
    a.lines.append(Line(kind="action", text="Go", to=b.id, mark="usual"))
    p.messages, p.paths = [], []
    return a.id, b.id, c.id


def test_a_step_needs_a_button_only_when_nothing_else_leads_there() -> None:
    p = example()
    a, b, c = _three(p)
    path = _path(p, a, a, b, a, c)
    found = [way_on(links_of(p), path, n) for n in range(4)]
    assert found == ["stays", "button", "back", ""]
    add_ways(p)
    screens = {s.id: s for s in p.screens}
    assert [x.to for x in screens[a].lines if x.kind == "action"] == [b, c]
    assert not [x for x in screens[b].lines if x.kind == "action"]


def test_a_place_in_the_bottom_row_needs_no_button_and_the_writer_is_told() -> None:
    p = example()
    a, b, c = _three(p)
    screens = {s.id: s for s in p.screens}
    screens[c].main_place = 1
    path = _path(p, a, b, c)
    assert way_on(links_of(p), path, 1) == "main_place"
    assert "path_step_without_way" not in {f.code for f in run_checks(p)}

    def told() -> str:
        return "\n".join(slice_input(p, x, Background()).ways for x in cut(p, {}))

    # from a screen without the bottom row (signing in) the writer still gives the button its goal
    assert f"{a} | {b} | touch 0 | button" in told() and f"{b} | {c} | touch 1 | button" in told()
    screens[b].main_place = 2
    assert f"{b} | {c} | touch 1 | bottom row" in told()


# ---------------------------------------------------------- 8: the buttons both writers are told about


def _with_buttons(plan: PackagePlanOutput) -> None:
    first, second = plan.screens[:2]
    first.buttons = [f"Ring the bell | {second.ref}", "Hush", "Paying | s99", "Lost | s99"]


def test_the_plan_names_the_buttons_and_every_writer_sees_them() -> None:
    f = framed(small_talk(), _with_buttons)
    here, there = f.package.screens[:2]
    # one leads nowhere: it is gone, a button without a screen stays where one is
    assert f.buttons[here.id] == [("Ring the bell", there.id), ("Hush", here.id)]
    background = Background(things=f.things, buttons=f.buttons)
    for piece in cut(f.package, f.things):
        assert (
            f"{here.id} | Ring the bell; Hush" in slice_input(f.package, piece, background).buttons
        )


def test_a_button_with_the_name_of_something_refused_is_not_planned() -> None:
    def change(plan: PackagePlanOutput) -> None:
        plan.screens[0].buttons = ["Paying", "Hush"]

    f = framed(small_talk(), change)
    assert [name for name, _ in f.buttons[f.package.screens[0].id]] == ["Hush"]


def test_a_button_is_known_by_its_name_or_by_where_it_leads() -> None:
    p = example()
    a, b, c = _three(p)
    screen = next(s for s in p.screens if s.id == a)
    screen.lines.append(Line(kind="action", text="Ask for the days", to=a, mark="usual"))
    assert has_button(screen, "Something else", b)  # it leads there under another name
    assert has_button(screen, "Ask", a) and has_button(screen, "Ask for days", a)
    assert not has_button(screen, "Something else", a) and not has_button(screen, "Far", c)


async def test_a_planned_button_nobody_wrote_is_asked_for_and_then_added() -> None:
    class Planner:
        async def plan(self, _ctx: Any, request: Any) -> CallResult[PackagePlanOutput]:
            plan = plan_floor(request)
            plan.screens[0].buttons = ["Ring the brass bell"]
            return CallResult(output=plan)

    writer = _Repairs()
    built = await build([], writer, Planner())
    assert any("Ring the brass bell" in r.issues for r in writer.asked)
    lines = [x for x in built.package.screens[0].lines if x.case == "Ring the brass bell"]
    assert [(x.kind, x.to, x.mark) for x in lines] == [
        ("action", built.package.screens[0].id, "guess")
    ]
    assert lines[0].reason and lines[0].text == "does this, and one stays here"
    assert "planned_button_missing" not in {f.code for f in built.package.findings}


def test_buttons_are_added_once() -> None:
    p = example()
    buttons = {p.screens[0].id: [("Ring the brass bell", p.screens[0].id)]}
    add_buttons(p, buttons)
    before = p.model_dump_json()
    add_buttons(p, buttons)
    assert p.model_dump_json() == before and owed_checks(p, buttons) == owed_checks(p, {})


# ------------------------------------------------------------------- 9: one line of each kind where one is meant


def test_two_lines_of_a_kind_become_one_that_claims_the_least() -> None:
    p = example()
    rows = [
        LineRow(of="look", kind="pictures", text="Large", mark="said", words=["WRD-001"]),
        LineRow(
            of="look", kind="pictures", text="A drawing while none", mark="guess", reason="new"
        ),
        LineRow(of=p.people[0].id, kind="who", text="Somebody", mark="usual"),
        LineRow(of=p.people[0].id, kind="who", text="Somebody", mark="usual"),
    ]
    Merger(p, IdLedger()).merge(PackageSliceOutput(lines=rows), ["look", p.people[0].id])
    (line,) = [x for x in p.look.lines if x.kind == "pictures"]
    assert line.text == "Large. A drawing while none." and line.mark == "guess" and line.reason
    assert [x.text for x in p.people[0].lines if x.kind == "who"] == ["Somebody."]
    assert as_one([line]) is line


def test_the_sentences_of_the_person_about_the_look_stand_in_one_line_of_their_own() -> None:
    p = example()
    ours = [x.text for x in p.look.lines if x.kind == "words"]
    say_in_look(p, "Nothing shouting", "WRD-001")
    say_in_look(p, "Like a quiet morning!", "WRD-002")
    (line,) = [x for x in p.look.lines if x.kind == "own_words"]
    assert line.text == "Nothing shouting. Like a quiet morning!" and line.mark == "said"
    assert line.words == ["WRD-001", "WRD-002"]
    assert [x.text for x in p.look.lines if x.kind == "words"] == ours


# --------------------------------------------------------------- 11: what the older checks of the structure say


def test_a_package_silences_the_older_checks_it_answers_itself_and_no_other() -> None:
    brief = sample_app()
    brief.screens = [s for s in brief.screens if s.id != "SCR-005"]
    brief.modules[0] = brief.modules[0].model_copy(update={"name": "Account"})
    brief.flows = brief.flows[:1]
    brief.domain_facts.append(
        DomainFact(id="FCT-009", type="rule", statement="Pallets are weighed twice", kind="rule")
    )
    band = get_band("medium")
    without = {i.code for i in structure_checks.run_checks(brief, band)}
    assert {"rule_unmet", "fact_orphan", "thin_draft"} <= without
    brief.package = example()
    found = {i.code for i in structure_checks.run_checks(brief, band)}
    assert found == without - structure_checks.SAID_BY_THE_PACKAGE and found
    assert set(CHECK_CODES) >= structure_checks.SAID_BY_THE_PACKAGE


# ----------------------------------------------------------------------- 14 and 21: the reading, the one way


async def test_twenty_four_findings_all_get_through() -> None:
    rows = [ReviewRow(kind="gap", text=f"Hole {n}.", targets=["F01"]) for n in range(1, 25)]
    writer = _Repairs()
    built = await build(rows, writer)
    told = " ".join(r.issues for r in writer.asked)
    assert MAX_ISSUES >= 24 and all(f"Hole {n}." in told for n in range(1, 25))
    assert built.found_by_reading == len(reading(built)) == 24


async def test_the_one_way_for_what_cannot_be_done_reaches_every_writer() -> None:
    def change(plan: PackagePlanOutput) -> None:
        plan.lines = [x for x in plan.lines if x.of != "offline"]
        plan.lines.append(PartRow(of="offline", kind="way", text="It is grey", mark="usual"))

    f = framed(small_talk(), change)
    for piece in cut(f.package, f.things):
        assert slice_input(f.package, piece, Background(things=f.things)).one_way == "It is grey"
    p = (await build_mock(small_talk())).package
    assert [x.kind for x in p.offline][:2] == ["way", "offline"]
