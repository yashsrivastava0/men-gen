"""Building the complete package in mock mode through the real gateway pipeline, and with ports that fail or answer badly."""

from __future__ import annotations

import dataclasses
from dataclasses import replace
from typing import Any

import pytest

from mde_compass.calls.plan_package.fallback import wire_fallback as plan_floor
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    CheckOption,
    GroupAnswer,
    Line,
    OpenPoint,
    UserWords,
)
from mde_compass.engine.package_answers import already_answered
from mde_compass.engine.package_build import build_package
from mde_compass.engine.package_checks import FeatureDecision, errors, run_checks
from mde_compass.engine.package_fix import add_point, open_invented, place_words, take_out_refused
from mde_compass.engine.package_frame import (
    ChecklistMark,
    PackageInputs,
    frame,
    plan_input,
    prepare,
)
from mde_compass.engine.package_links import places, records, used_words
from mde_compass.engine.package_slices import cut
from mde_compass.engine.package_testing import (
    CTX,
    build_mock,
    example,
    larger_talk,
    mock_ports,
    small_talk,
)
from mde_compass.engine.package_wire import (
    LineRow,
    OpenRow,
    PackageReviewOutput,
    PackageSliceInput,
    PackageSliceOutput,
    ReviewRow,
)
from mde_compass.engine.package_words import business_facts, was_said
from mde_compass.engine.ports import CallResult


async def test_a_small_talk_becomes_a_package_that_holds_together() -> None:
    talk = small_talk()
    ids = IdLedger()
    built = await build_mock(talk, ids)
    p = built.package
    assert errors(p.findings) == [] and not built.used_fallback
    assert built.calls >= 2 + built.slices
    names = {f.name for f in p.features}
    assert {"List of clothes", "Keep it for me", "Messages when somebody asks"} <= names
    left = {n.what: n for n in p.not_included}
    assert left["Paying"].kind == "refused" and left["Calendar"].kind == "later"
    assert "No prices, nobody pays" in left["Paying"].quote
    assert [w.answer for w in p.user_words[:5]] == [w.answer for w in talk.user_words]
    assert {w.id for w in talk.user_words} <= used_words(p)
    assert p.size.band == "small" and p.size.set_by == "counted"
    assert p.size.screens == len(p.screens) and p.size.features == len(p.features)
    assert ids.allocate("FTR") not in records(p) and ids.allocate("WRD") not in records(p)


async def test_no_line_of_the_mock_invents_a_business_fact() -> None:
    p = (await build_mock(small_talk())).package
    sentences = [f"{w.asked} {w.answer}" for w in p.user_words]
    for place in places(p):
        if place.mark != "open":
            assert all(was_said(x, sentences) for x in business_facts(place.text)), place.text


async def test_a_larger_talk_is_cut_into_slices_and_gets_the_middle_size() -> None:
    built = await build_mock(larger_talk())
    p = built.package
    assert errors(p.findings) == []
    assert p.size.band == "medium" and built.slices > 3
    assert len({f.id for f in p.features}) == len(p.features)
    assert len(p.people) == 3


async def test_a_size_the_person_set_stays() -> None:
    bands = [s.id for s in package_groups().sizes]
    talk = dataclasses.replace(small_talk(), size_by_user=bands[-1])
    size = (await build_mock(talk)).package.size
    assert size.band == bands[-1] and size.set_by == "user"


@pytest.mark.parametrize(
    "talk",
    [
        PackageInputs(project_card=""),
        PackageInputs(
            project_card="",
            user_words=(
                UserWords(id="WRD-001", answer="A shop, 20 euro a month, call +49 170 1234567"),
            ),
        ),
        PackageInputs(
            project_card="गाँव",
            language="hi",
            user_words=(
                UserWords(id="WRD-001", answer="गाँव के लोग ट्रैक्टर साझा करें"),
                UserWords(id="WRD-002", asked="कितने दिन?", answer="तीन दिन"),
            ),
            features=(
                FeatureDecision(
                    "ट्रैक्टर की सूची", group="main_thing", from_user=True, words=("WRD-001",)
                ),
            ),
        ),
    ],
    ids=["nothing", "one sentence", "hindi"],
)
async def test_even_very_little_becomes_a_package(talk: PackageInputs) -> None:
    p = (await build_mock(talk)).package
    assert errors(p.findings) == [] and p.features and p.screens and p.people


def test_slices_hold_every_record_once_and_stay_small() -> None:
    p = example()
    things = {t.id: ("", bool(t.states)) for t in p.things}
    pieces = cut(p, things)
    everything = [i for piece in pieces for i in piece.ids]
    wanted = [r.id for part in (p.features, p.screens, p.things, p.people, p.paths) for r in part]
    assert sorted(everything) == sorted(wanted)
    assert sum(piece.frame for piece in pieces) >= 1


# ------------------------------------------------------------------------------------------ when things go wrong


class _Broken:
    async def plan(self, *_: Any) -> Any:
        raise RuntimeError("no answer")

    write = read = plan


async def test_ports_that_raise_still_give_a_whole_package() -> None:
    broken = _Broken()
    ports = dataclasses.replace(
        mock_ports(), package_planner=broken, package_writer=broken, package_reader=broken
    )
    built = await build_package(ports, CTX, small_talk(), ids=IdLedger(), max_parallel=2)
    assert built.used_fallback and built.fallbacks[0] == "plan_package"
    assert errors(built.package.findings) == []
    assert "reading_missing" in {f.code for f in built.package.findings}
    assert {"List of clothes", "Keep it for me"} <= {f.name for f in built.package.features}


class _Reader:
    """A second reading with one thing for the writer and one only the person can decide."""

    def __init__(self) -> None:
        self.documents: list[str] = []

    async def read(self, _ctx: Any, request: Any) -> CallResult[PackageReviewOutput]:
        self.documents.append(request.part_a)
        rows = [
            ReviewRow(kind="gap", text="Nobody says what happens when it is lost", targets=["F01"]),
            ReviewRow(
                kind="unclear",
                text="Who decides?",
                targets=["F01"],
                only_the_user=True,
                question="May everybody see who asked?",
                options=["Yes | the list shows names", "No | the list shows a number"],
                safe="No",
            ),
        ]
        return CallResult(output=PackageReviewOutput(findings=rows))


class _Writer:
    def __init__(self, inner: Any) -> None:
        self.inner, self.repairs = inner, list[PackageSliceInput]()

    async def write(self, ctx: Any, request: PackageSliceInput) -> CallResult[PackageSliceOutput]:
        if not request.issues:
            return await self.inner.write(ctx, request)
        self.repairs.append(request)
        target = next((x for x in request.issues.split("[")[-1].rstrip("]").split()), "")
        line = LineRow(
            of=target,
            kind="what_if",
            case="it is lost",
            text="The two settle it",
            reason="usual here",
        )
        return CallResult(output=PackageSliceOutput(lines=[line]))


async def test_the_second_reading_leads_to_one_repair_and_to_a_question_for_the_person() -> None:
    ports = mock_ports()
    reader, writer = _Reader(), _Writer(ports.package_writer)
    ports = dataclasses.replace(ports, package_reader=reader, package_writer=writer)
    built = await build_package(ports, CTX, small_talk(), ids=IdLedger(), max_parallel=3)
    p = built.package
    assert len(reader.documents) == 1 and "WRD-" not in reader.documents[0]
    assert built.found_by_reading == 2 and len(writer.repairs) == built.repaired >= 1
    assert "Nobody says what happens" in writer.repairs[0].issues
    assert any(x.text == "The two settle it" for f in p.features for x in f.lines)
    asked = next(o for o in p.open_points if o.question == "May everybody see who asked?")
    assert asked.safe == "No" and [o.text for o in asked.options] == ["Yes", "No"]
    assert asked.source == "reading" and errors(p.findings) == []


async def test_what_the_repair_did_not_touch_stays_as_a_finding() -> None:
    class Quiet(_Writer):
        async def write(self, ctx: Any, request: PackageSliceInput) -> CallResult[Any]:
            if request.issues:
                return CallResult(output=PackageSliceOutput())
            return await self.inner.write(ctx, request)

    ports = mock_ports()
    ports = dataclasses.replace(
        ports, package_reader=_Reader(), package_writer=Quiet(ports.package_writer)
    )
    built = await build_package(ports, CTX, small_talk(), ids=IdLedger(), max_parallel=3)
    left = [f for f in built.package.findings if f.source == "reading"]
    assert [f.code for f in left] == ["reading_gap"]
    assert left[0].text == "Nobody says what happens when it is lost" and left[0].targets


# ------------------------------------------------------------------------------------------- what code closes


def _ids_of(p: AppPackage) -> IdLedger:
    ids = IdLedger()
    for i in records(p):
        ids.note_existing(i)
    return ids


def test_an_invented_price_becomes_open_and_a_question() -> None:
    p = example()
    line = p.features[0].lines[0]
    line.text, line.mark, line.words = "It costs 49 euro a month", "guess", []
    open_invented(p, _ids_of(p))
    assert line.mark == "open" and any("49 euro" in o.question for o in p.open_points)
    assert "invented_fact" not in {f.code for f in run_checks(p)}


def test_a_refused_thing_leaves_the_lines_that_brought_it_back() -> None:
    p = example()
    entry = next(n for n in p.not_included if n.kind == "refused")
    entry.what, entry.also_called = "Zorbles", ["pink qwertys"]
    line = (
        p.features[0]
        .lines[-1]
        .model_copy(
            update={
                "kind": "special",
                "text": "Show the pink qwertys",
                "mark": "usual",
                "words": [],
            }
        )
    )
    p.features[0].lines.append(line)
    p.features[1].name = "Zorbles"
    take_out_refused(p, _ids_of(p))
    assert all(x.text != "Show the pink qwertys" for x in p.features[0].lines)
    asked = [
        o for o in p.open_points if o.targets == [p.features[1].id] and "Zorbles" in o.question
    ]
    assert len(asked) == 1


def test_a_sentence_without_a_place_becomes_a_rule_word_for_word() -> None:
    p = example()
    p.user_words.append(
        UserWords(id="WRD-090", answer="Only  the old ones may ring the bell twice")
    )
    place_words(p, frozenset(), _ids_of(p))
    rule = p.rules[-1]
    assert rule.words == ["WRD-090"] and rule.mark == "said" and rule.features
    assert rule.text == "Only the old ones may ring the bell twice"


def test_at_most_five_open_points_are_expensive() -> None:
    p = example()
    p.open_points = [
        OpenPoint(
            id=f"CHK-{n:03d}", question=f"Q{n}", expensive=True, options=[CheckOption(text="a")]
        )
        for n in range(1, 6)
    ]
    ids = _ids_of(p)
    sixth = add_point(p, ids, "Q6", [], targets=[], safe="", expensive=True)
    assert sixth is not None and not sixth.expensive
    assert add_point(p, ids, "Q6", [], targets=[], safe="", expensive=True) is None


# ------------------------------------------------------------------------------- nothing is asked twice
PAY = "Somebody starts to use “the list”. When do they pay something?"


def _talk_about_money(answer: str, state: str = "said", asked: str = PAY) -> PackageInputs:
    """A talk in which only paying was settled, by a tapped answer, a sentence, or by leaving it to us."""
    talk = small_talk()
    words = [talk.user_words[0]]
    if answer:
        words.append(UserWords(id="WRD-002", asked=asked, answer=answer))
    return replace(
        talk,
        user_words=tuple(words),
        look_words=frozenset(),
        refused=(),
        open_points=(),
        features=tuple(replace(f, words=()) for f in talk.features if f.decision == "first"),
        checklist=(ChecklistMark("N08 How money moves", state, answer if asked else "a reason"),),
    )


def _money(package: AppPackage) -> tuple[Line, GroupAnswer]:
    line = next(x for x in package.app.lines if x.kind == "money")
    return line, next(g for g in package.groups if g.group == "money")


@pytest.mark.parametrize("asked", [PAY, ""])
async def test_an_answered_line_is_said_and_not_asked_again(asked: str) -> None:
    package = (
        await build_mock(_talk_about_money("Never, nobody pays in the app", asked=asked))
    ).package
    line, group = _money(package)
    assert (line.text, line.mark, line.words) == (
        "Never, nobody pays in the app",
        "said",
        ["WRD-002"],
    )
    assert (group.answer, group.mark, group.words) == ("not_needed", "said", ["WRD-002"])
    assert package.open_points == [] and errors(package.findings) == []


async def test_somebody_who_pays_gets_a_feature_for_it() -> None:
    package = (await build_mock(_talk_about_money("Each time they use it"))).package
    line, group = _money(package)
    paying = [f for f in package.features if f.group == "money"]
    assert line.text == "Each time they use it" and group.answer == "in"
    assert [f.words for f in paying] == [["WRD-002"]]
    assert package.open_points == [] and errors(package.findings) == []


async def test_what_they_left_to_us_is_decided_and_not_asked() -> None:
    package = (await build_mock(_talk_about_money("", state="usual"))).package
    line, group = _money(package)
    assert line.mark == "guess" and line.reason and group.answer == "not_needed"
    assert package.open_points == []


async def test_what_nobody_settled_is_still_asked() -> None:
    package = (await build_mock(_talk_about_money("", state="only_user"))).package
    assert _money(package)[0].mark == "open"
    assert len(package.open_points) == 1


async def test_a_plan_that_asks_again_is_corrected() -> None:
    """A model leaves the line open and asks in other words: the answer of the talk stands."""
    inputs = prepare(_talk_about_money("Never, nobody pays in the app"), IdLedger())
    floor = plan_floor(plan_input(inputs))
    plan = floor.model_copy(deep=True)
    for line in plan.lines:
        if line.kind == "money":
            line.text, line.mark, line.words = "Not known", "open", []
    for g in plan.groups:
        if g.group == "money":
            g.answer, g.mark, g.words = "open", "open", []
    plan.open_points = [
        OpenRow(question="Does somebody pay for something?", mark="open"),
        OpenRow(question="Who decides who may come in?", mark="open"),
    ]
    package = frame(inputs, plan, floor, IdLedger()).package
    line, group = _money(package)
    assert line.words == ["WRD-002"] and group.answer == "not_needed"
    assert [o.question for o in package.open_points] == ["Who decides who may come in?"]


@pytest.mark.parametrize(
    ("question", "answered"),
    [
        ("Does somebody pay in the app?", True),
        ("How much do people pay?", False),  # that they pay does not say how much
        ("What is allowed when somebody changes their mind at the last minute?", True),
        ("Who may see the list?", False),
    ],
)
def test_already_answered(question: str, answered: bool) -> None:
    mind = "Somebody changes their mind at the last minute in “the list”. What is allowed?"
    words = [
        UserWords(id="WRD-001", asked=PAY, answer="Each time they use it"),
        UserWords(id="WRD-002", asked=mind, answer="Only up to a certain time before"),
    ]
    assert bool(already_answered(question, words)) is answered


@pytest.mark.parametrize(("language", "name"), [("en", "English"), ("hi", "हिंदी")])
async def test_the_floor_names_the_language_and_the_people(language: str, name: str) -> None:
    package = (await build_mock(replace(small_talk(), language=language))).package
    assert next(x.text for x in package.app.lines if x.kind == "languages") == name
    who = next(x for x in package.niche.lines if x.kind == "who")
    assert who.text == small_talk().user_words[0].answer and who.mark == "said"


def test_a_refused_fee_answers_the_question_about_paying() -> None:
    words = [UserWords(id="WRD-001", answer="No fees in the app and no public page.")]
    assert already_answered("Does somebody pay in the app?", words) == "WRD-001"
    assert already_answered("What should people feel when they open it?", words) == ""


async def test_the_answer_of_the_feature_card_is_no_rule() -> None:
    talk = small_talk()
    names = ", ".join(f.name for f in talk.features if f.decision == "first")
    card = UserWords(
        id="WRD-009", asked="What belongs in it?", answer=f"In it: {names}. Later: Calendar"
    )
    package = (await build_mock(replace(talk, user_words=(*talk.user_words, card)))).package
    assert not [r for r in package.rules if "WRD-009" in r.words]
    assert errors(package.findings) == []
