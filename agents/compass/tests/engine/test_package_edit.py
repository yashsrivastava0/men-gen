"""The touches on the approval page: what the person changes stays word for word, what hangs on it follows, all of it
can be undone, and nobody is left with a broken package."""

from __future__ import annotations

import dataclasses
from dataclasses import replace
from datetime import UTC, datetime
from typing import Any

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import Brief
from mde_compass.domain.events import PackageAction
from mde_compass.domain.hashing import brief_hash
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import AppPackage, CheckOption, OpenPoint, PackageFinding
from mde_compass.engine.package_checks import errors
from mde_compass.engine.package_edit import (
    EditResult,
    apply_action,
    apply_text,
    follow_up,
    package_op,
)
from mde_compass.engine.package_fix import open_invented
from mde_compass.engine.package_links import links_of, place_at, records
from mde_compass.engine.package_project import project
from mde_compass.engine.package_testing import CTX, build_mock, example, mock_ports, small_talk
from mde_compass.engine.package_text import refusals_in
from mde_compass.engine.package_wire import LineRow, PackageSliceInput, PackageSliceOutput, RuleRow
from mde_compass.engine.patch import apply_ops
from mde_compass.engine.ports import CallResult
from mde_compass.engine.validate import validate_brief

NOW = datetime(2026, 12, 24, tzinfo=UTC)
STRINGS = load_catalog().strings


def act(package: AppPackage, *, ids: IdLedger | None = None, **action: Any) -> EditResult:
    event = PackageAction.model_validate({"event_id": "evt_1", **action})
    strings = STRINGS[package.language]
    return apply_action(package, event, ids=ids or IdLedger(), strings=strings, ref="evt_1")


def test_a_changed_line_is_said_with_the_text_as_it_was_typed() -> None:
    old = example()
    rule = old.rules[0]
    done = act(old, action="change", target=rule.id, line="text", text="At most  7 people a day ")
    new = records(done.package)[rule.id]
    assert done.changed and new.text == "At most 7 people a day" and new.mark == "said"
    word = done.package.user_words[-1]
    assert word.answer == "At most  7 people a day" and rule.text in word.asked
    assert word.ref == "evt_1" and word.id in new.words
    assert [(f.value, "people" in f.unit) for f in new.figures] == [("7", True)]
    assert old == example()  # the old package is never touched
    assert set(rule.features) <= set(done.touched) and "7 people" in done.request
    assert errors(done.package.findings) == []


def test_a_new_name_stands_everywhere() -> None:
    old = example()
    screen = old.screens[0]
    line = next(x for x in old.screens[1].lines if x.kind == "purpose")
    line.text = f"It comes after {screen.name}"
    done = act(old, action="change", target=screen.id, line="name", text="Front door")
    assert records(done.package)[screen.id].name == "Front door"
    changed = records(done.package)[old.screens[1].id].lines
    assert "It comes after Front door" in [x.text for x in changed]
    assert done.touched == []  # code did all of it
    assert done.package.user_words[:-1] == old.user_words


@pytest.mark.parametrize(
    ("action", "error"),
    [
        ({"action": "change", "target": "FTR-001", "line": "name", "text": "  "}, "empty_text"),
        ({"action": "change", "target": "FTR-777", "line": "name", "text": "x"}, "unknown_line"),
        ({"action": "answer", "target": "CHK-777", "option": 0}, "unknown_target"),
        ({"action": "leave_out", "target": "FTR-777"}, "unknown_target"),
        ({"action": "bring_in", "target": "NIN-777"}, "unknown_target"),
    ],
)
def test_a_touch_that_means_nothing_changes_nothing(action: dict[str, Any], error: str) -> None:
    old = example()
    done = act(old, **action)
    assert done.error == error and not done.changed and done.package is old


@pytest.mark.parametrize("decision", ["no", "later"])
@pytest.mark.parametrize("feature", [f.id for f in example().features])
def test_any_feature_can_be_left_out_and_everything_of_it_goes(feature: str, decision: str) -> None:
    old = example()
    card = next(f for f in old.features if f.id == feature)
    done = act(old, action="leave_out", target=feature, decision=decision, text="not for us")
    p = done.package
    entry = next(n for n in p.not_included if n.feature == feature)
    assert entry.what == card.name and entry.quote == "not for us" and entry.mark == "said"
    assert entry.kind == ("refused" if decision == "no" else "later")
    assert feature not in records(p)
    at = links_of(p)
    assert feature not in at.screens_of_feature and feature not in at.rules_of_feature
    for s in old.screens:
        if s.features == [feature]:
            assert s.id not in records(p)
    assert errors(p.findings) == []
    assert p.size.features == len(p.features) and p.size.screens == len(p.screens)


def test_nothing_that_stays_is_called_after_what_was_refused() -> None:
    package = example()
    gone, other = package.features[1], package.features[0]
    gone.name = "Zorbles"
    screen = next(s for s in package.screens if gone.id in s.features)
    screen.name, screen.features = "All Zorbles", [gone.id, other.id]
    path = next(p for p in package.paths if gone.id in p.features)
    path.steps[0].action = "Open Zorbles"
    if path.features == [gone.id]:
        path.features.append(other.id)
    done = act(package, action="leave_out", target=gone.id, decision="no")
    names = [r.name for r in (*done.package.screens, *done.package.paths, *done.package.things)]
    assert f"All {other.name}" in names and not any("Zorbles" in n for n in names)
    assert all("Zorbles" not in s.action for p in done.package.paths for s in p.steps)
    assert errors(done.package.findings) == []


def test_the_last_feature_stays() -> None:
    package = example()
    package.features = package.features[:1]
    assert act(package, action="leave_out", target=package.features[0].id).error == "last_feature"


def test_leaving_out_what_another_feature_needs_asks_the_person() -> None:
    package = example()
    a, b = package.features[0], package.features[1]
    a.needs = [b.id]
    done = act(package, action="leave_out", target=b.id, decision="later")
    asked = done.package.open_points[-1]
    assert asked.targets == [a.id] and a.name in asked.question and b.name in asked.question
    also = act(done.package, action="answer", target=asked.id, option=0)
    assert a.id not in {f.id for f in also.package.features}
    assert {a.id, b.id} <= {n.feature for n in also.package.not_included}


def test_out_and_in_again_keeps_the_number_and_the_group() -> None:
    old = example()
    card = old.features[2]
    out = act(old, action="leave_out", target=card.id, decision="later")
    entry = next(n for n in out.package.not_included if n.feature == card.id)
    back = act(out.package, action="bring_in", target=entry.id)
    again = next(f for f in back.package.features if f.id == card.id)
    assert again.name == card.name and again.group == card.group and again.mark == "said"
    assert links_of(back.package).screens_of_feature[card.id]
    assert links_of(back.package).paths_of_feature[card.id]
    assert errors(back.package.findings) == [] and card.id in back.touched


@pytest.mark.parametrize("entry", [n.id for n in example().not_included])
def test_everything_left_out_can_be_brought_in(entry: str) -> None:
    done = act(example(), action="bring_in", target=entry)
    assert done.changed and entry not in {n.id for n in done.package.not_included}
    assert errors(done.package.findings) == []


def _with_point(question: str = "May everybody see who asked?") -> AppPackage:
    package = example()
    package.open_points.append(
        OpenPoint(
            id="CHK-090",
            question=question,
            options=[
                CheckOption(text="Yes", changes="the list shows names"),
                CheckOption(text="No"),
            ],
            safe="No",
            targets=[package.features[0].id],
            mark="open",
        )
    )
    return package


def test_an_answer_becomes_a_rule_of_what_it_was_about() -> None:
    package = _with_point()
    done = act(package, action="answer", target="CHK-090", option=0)
    point = next(o for o in done.package.open_points if o.id == "CHK-090")
    assert point.answer == "Yes" and point.mark == "said"
    rule = done.package.rules[-1]
    assert rule.text == "May everybody see who asked? Yes" and rule.mark == "said"
    assert rule.features == [package.features[0].id] and rule.screens
    assert "the list shows names" in done.request and errors(done.package.findings) == []
    own = act(package, action="answer", target="CHK-090", text="Only the people of the same street")
    assert own.package.rules[-1].text == "Only the people of the same street"
    assert act(package, action="answer", target="CHK-090", option=7).error == "no_such_option"
    assert act(package, action="answer", target="CHK-090").error == "empty_text"


def test_the_answer_about_money_fills_the_open_money_line() -> None:
    package = _with_point("How does the app earn money?")
    line = next(x for x in package.app.lines if x.kind == "money")
    line.text, line.mark, line.words, line.reason = "Not decided", "open", [], ""
    done = act(package, action="answer", target="CHK-090", text="A small yearly fee for shops")
    line = next(x for x in done.package.app.lines if x.kind == "money")
    assert line.text == "A small yearly fee for shops" and line.mark == "said"


def test_the_answer_about_the_country_fills_the_open_line_about_the_place() -> None:
    package = _with_point("In which country do they live?")
    line = next(x for x in package.app.lines if x.kind == "place")
    line.text, line.mark, line.words, line.reason = "Until a country is named, ...", "open", [], ""
    done = act(package, action="answer", target="CHK-090", text="Portugal")
    line = next(x for x in done.package.app.lines if x.kind == "place")
    assert line.text == "In which country do they live? Portugal" and line.mark == "said"
    assert done.package.user_words[-1].id in line.words
    other = act(_with_point(), action="answer", target="CHK-090", text="Portugal")
    before = next(x for x in _with_point().app.lines if x.kind == "place")
    assert next(x for x in other.package.app.lines if x.kind == "place") == before


def test_a_stand_in_can_be_confirmed_or_corrected() -> None:
    package, ids = example(), IdLedger()
    for i in records(package):
        ids.note_existing(i)
    line = package.features[0].lines[0]
    line.text, line.mark, line.words = "It costs 49 euro a month", "guess", []
    open_invented(package, ids)
    point = package.open_points[-1]
    yes = act(package, action="answer", target=point.id, option=0)
    assert yes.package.features[0].lines[0].mark == "said"
    other = act(package, action="answer", target=point.id, text="It costs 5 euro a month")
    fixed = other.package.features[0].lines[0]
    assert fixed.text == "It costs 5 euro a month" and fixed.mark == "said"
    assert errors(yes.package.findings) == errors(other.package.findings) == []


def test_the_size_is_the_persons_and_can_be_given_back() -> None:
    done = act(example(), action="set_size", band="large")
    assert done.package.size.band == "large" and done.package.size.set_by == "user"
    assert not done.needs_follow_up
    counted = act(done.package, action="set_size")
    assert counted.package.size == example().size


def test_an_edit_is_undone_completely() -> None:
    package = example()
    before = project(package, Brief())
    card = package.features[1]
    done = act(package, ids=before.ids.model_copy(deep=True), action="leave_out", target=card.id)
    stored = apply_ops(before, [package_op(done.package)], load_catalog(), now=NOW, turn_id="evt_1")
    assert stored.errors == [] and stored.brief.package == done.package
    assert validate_brief(stored.brief, load_catalog()) == []
    status = {f.id: f.scope_status for f in stored.brief.scope}
    assert status[card.id] == "later"
    back = apply_ops(stored.brief, stored.inverse_ops, load_catalog(), now=NOW, turn_id="evt_2")
    assert back.errors == [] and back.brief.package == package
    assert brief_hash(back.brief) == brief_hash(before)


# ------------------------------------------------------------------------------------- a sentence, typed


def say(package: AppPackage, text: str, asked: str = "") -> EditResult:
    strings = STRINGS[package.language]
    return apply_text(package, text, ids=IdLedger(), strings=strings, ref="evt_1", asked=asked)


def _named(package: AppPackage, name: str) -> AppPackage:
    package.features[1].name = name
    return package


@pytest.mark.parametrize(
    ("name", "text"),
    [
        ("Chat", "no chat please"),
        ("Chat with neighbours", "We dont want chat."),
        ("चैट", "चैट नहीं चाहिए"),
        ("Chat", "chat nahi chahiye"),
        ("Checkout", "no payments"),
        ("Report a person or a problem", "Please leave out: Report a person or a problem"),
        ("Report a person or a problem", "please leave out Report a person or a problem."),
    ],
)
def test_a_typed_refusal_takes_the_feature_out(name: str, text: str) -> None:
    old = _named(example(), name)
    done = say(old, text)
    gone = old.features[1]
    entry = next(n for n in done.package.not_included if n.feature == gone.id)
    assert entry.kind == "refused" and entry.quote == text and entry.what == name
    assert gone.id not in records(done.package)
    word = done.package.user_words[-1]
    assert word.answer == text and word.ref == "evt_1" and word.id in entry.words
    assert errors(done.package.findings) == []


@pytest.mark.parametrize(
    ("text", "refused", "rest"),
    [
        ("Not wanted: online payment, a shop", ["online payment", "shop"], ""),
        ("No payments, ratings or adverts", ["payments", "ratings", "adverts"], ""),
        ("No chat. Also let people export a list", ["chat"], "Also let people export a list"),
        (
            "no adverts, and also let people print the list",
            ["adverts"],
            "and also let people print the list",
        ),
        (
            "people can look around without an account",
            [],
            "people can look around without an account",
        ),
    ],
)
def test_what_a_typed_sentence_refuses(text: str, refused: list[str], rest: str) -> None:
    assert refusals_in(text) == (refused, rest)


def test_a_feature_that_only_might_bring_it_in_becomes_a_question() -> None:
    old = _named(example(), "Messages when somebody asks")
    done = say(old, "no chat please")
    assert old.features[1].id in records(done.package)
    assert "Messages when somebody asks" in done.package.open_points[-1].question
    assert done.package.not_included[-1].kind == "refused"


@pytest.mark.parametrize(
    ("text", "name"),
    [
        ("also let people export a list", "Export a list"),
        ("Please add a calendar", "Calendar"),
        ("पुराने मौसम की जानकारी भी चाहिए", "पुराने मौसम की जानकारी"),
    ],
)
def test_a_wish_nothing_covers_comes_in_whole(text: str, name: str) -> None:
    done = say(example(), text)
    card = next(f for f in done.package.features if f.name == name)
    assert card.mark == "said" and done.package.user_words[-1].id in card.words
    at = links_of(done.package)
    assert at.screens_of_feature[card.id] and at.paths_of_feature[card.id]
    assert card.id in done.touched and text in done.request
    assert errors(done.package.findings) == []


def test_a_wish_for_something_left_out_brings_it_back() -> None:
    old = example()
    card = old.features[2]
    out = act(old, action="leave_out", target=card.id, decision="later").package
    back = say(out, f"please add {card.name}").package
    assert card.id in {f.id for f in back.features}
    assert card.id not in {n.feature for n in back.not_included}


def test_a_rule_that_is_typed_goes_where_it_belongs() -> None:
    old = _named(example(), "Bookings")
    text = "bookings must be free until 24 hours before"
    done = say(old, text)
    rule = next(r for r in done.package.rules if r.text == text)
    assert rule.mark == "said" and old.features[1].id in rule.features and rule.screens
    assert old.features[1].id in done.touched and text in done.request
    assert done.kept is not None and done.kept.target == rule.id
    assert errors(done.package.findings) == []


@pytest.mark.parametrize(
    ("text", "name"),
    [
        ("call it Shed", "Shed"),
        ("इसका नाम शेड रखो", "शेड"),
        ("Please call it “Our Shed”.", "Our Shed"),
    ],
)
def test_the_name_of_the_app_is_set_directly(text: str, name: str) -> None:
    done = say(example(), text)
    assert done.package.app.name == name and done.package.app.name_mark == "said"
    assert done.touched == [] and errors(done.package.findings) == []


@pytest.mark.parametrize("text", ["make the colours darker", "make it blue and calm"])
def test_a_wish_about_the_look_stays_in_the_look(text: str) -> None:
    done = say(example(), text)
    assert done.package.look.lines[-1].text == text
    assert done.touched == ["look"] and done.package.rules == example().rules


def test_two_wishes_about_the_look_stand_in_one_line_word_for_word() -> None:
    done = say(say(example(), "make the colours darker").package, "make it blue and calm")
    (line,) = [x for x in done.package.look.lines if x.kind == "own_words"]
    assert line.text == "make the colours darker. make it blue and calm." and len(line.words) == 2


def test_a_finding_about_a_part_is_kept_when_something_else_changes() -> None:
    old = example()
    old.findings = [
        PackageFinding(code="reading_gap", text=text, targets=targets, source="reading")
        for text, targets in (
            ("Nobody says how a no sounds", ["look"]),
            ("It names a thing that went", ["FTR-777"]),
            ("It names nothing", []),
        )
    ]
    left = [f.text for f in say(old, "call it Shed").package.findings if f.source == "reading"]
    assert left == ["Nobody says how a no sounds", "It names nothing"]


@pytest.mark.parametrize("text", ["zxcv qwerty", "hm"])
def test_what_means_nothing_here_changes_nothing(text: str) -> None:
    old = example()
    done = say(old, text)
    assert done.error == "unknown_target" and done.package is old and old == example()
    assert say(old, " ").error == "empty_text"


async def test_another_answer_takes_the_place_of_the_earlier_one() -> None:
    old = (await build_mock(small_talk())).package
    asked = "How long is something kept for somebody?"
    done = say(old, "Five days", asked)
    p = done.package
    assert "Three days" not in p.model_dump_json(exclude={"findings"})
    mine = [r for r in p.rules if r.words and r.words[0] == p.user_words[-1].id]
    assert any("Five days" in r.text for r in mine) and done.touched
    assert errors(p.findings) == []
    assert not say(p, "five days", asked).changed  # the same answer again


async def _nobody_asked_about_money() -> AppPackage:
    talk = small_talk()
    first = tuple(replace(f, words=()) for f in talk.features if f.decision == "first")
    return (
        await build_mock(
            replace(
                talk,
                user_words=talk.user_words[:1],
                refused=(),
                look_words=frozenset(),
                features=first,
            )
        )
    ).package


def _money(package: AppPackage) -> tuple[str, str, int]:
    line = next(x.text for x in package.app.lines if x.kind == "money")
    group = next(g.answer for g in package.groups if g.group == "money")
    return line, group, len([f for f in package.features if f.group == "money"])


async def test_the_answer_about_paying_decides_the_line_and_the_group() -> None:
    p = await _nobody_asked_about_money()
    point = p.open_points[0]
    no = act(p, action="answer", target=point.id, text="Nobody pays in the app").package
    assert _money(no) == ("Nobody pays in the app", "not_needed", 0)
    yes = act(p, action="answer", target=point.id, text="People pay in the app").package
    assert _money(yes) == ("People pay in the app", "in", 1)
    assert errors(no.findings) == errors(yes.findings) == []
    # the other answer later: what it brought in goes again
    back = say(yes, "Never, nobody pays", point.question).package
    assert _money(back) == ("Never, nobody pays", "not_needed", 0) and errors(back.findings) == []


async def test_a_typed_sentence_closes_the_question_it_answers() -> None:
    p = say(await _nobody_asked_about_money(), "nobody pays, it is free of charge").package
    assert _money(p)[1:] == ("not_needed", 0) and p.open_points == []
    assert errors(p.findings) == []


def test_a_second_name_takes_the_place_of_the_first() -> None:
    p = say(say(example(), "call it Shed").package, "call it Yard").package
    assert p.app.name == "Yard" and errors(p.findings) == []
    assert "call it Shed" not in [w.answer for w in p.user_words]


def test_their_own_rule_about_a_feature_falls_with_it() -> None:
    old = _named(example(), "Bookings")
    p = say(old, "bookings must be free until 24 hours before").package
    after = act(p, action="leave_out", target=old.features[1].id, decision="no").package
    assert not [r for r in after.rules if "24 hours" in r.text]
    assert errors(after.findings) == []


def test_an_answer_to_an_open_question_decides_it() -> None:
    done = say(_with_point(), "Only for one street", "May everybody see who asked?")
    point = next(o for o in done.package.open_points if o.id == "CHK-090")
    assert point.answer == "Only for one street"


# ----------------------------------------------------------------------------------------------- the follow-up


class _Writer:
    def __init__(self, *rows: Any, fail: bool = False) -> None:
        self.rows, self.fail, self.seen = rows, fail, list[PackageSliceInput]()

    async def write(self, _ctx: Any, request: PackageSliceInput) -> CallResult[PackageSliceOutput]:
        self.seen.append(request)
        if self.fail:
            raise RuntimeError("no answer")
        lines = [r for r in self.rows if isinstance(r, LineRow)]
        rules = [r for r in self.rows if isinstance(r, RuleRow)]
        return CallResult(output=PackageSliceOutput(lines=lines, rules=rules))


async def test_the_writer_gets_only_the_touched_records_with_the_request() -> None:
    package = example()
    rule = package.rules[0]
    done = act(package, action="change", target=rule.id, line="text", text="At most 7 people a day")
    of = rule.features[0]
    line = LineRow(
        of=of, kind="done_when", text="The eighth sees that it is full", reason="follows"
    )
    writer = _Writer(line, RuleRow(ref=rule.id, text="At most 99 people", features=[of]))
    ports = dataclasses.replace(mock_ports(), package_writer=writer)
    after = await follow_up(ports, CTX, done, ids=IdLedger())
    assert writer.seen and all(done.request in r.request for r in writer.seen)
    assert all(r.current for r in writer.seen)
    card = records(after.package)[of]
    assert "The eighth sees that it is full" in [x.text for x in card.lines]
    kept = place_at(after.package, rule.id, "text")
    assert kept is not None and kept.text == "At most 7 people a day"  # never written over
    assert not after.needs_follow_up and errors(after.package.findings) == []


async def test_a_writer_that_fails_leaves_the_edit_as_it_is() -> None:
    package = example()
    entry = package.not_included[0]
    done = act(package, action="bring_in", target=entry.id)
    ports = dataclasses.replace(mock_ports(), package_writer=_Writer(fail=True))
    after = await follow_up(ports, CTX, done, ids=IdLedger())
    assert after.used_fallback and errors(after.package.findings) == []
    assert entry.what in {f.name for f in after.package.features}


async def test_nothing_to_follow_makes_no_call() -> None:
    writer = _Writer(fail=True)
    ports = dataclasses.replace(mock_ports(), package_writer=writer)
    done = act(example(), action="set_size", band="medium")
    assert await follow_up(ports, CTX, done, ids=IdLedger()) is done and writer.seen == []


async def test_a_whole_visit_to_the_page_in_mock_mode() -> None:
    brief = Brief()
    package = (await build_mock(small_talk(), brief.ids)).package
    brief = project(package, brief)
    ports = mock_ports()
    steps: list[dict[str, Any]] = [
        {"action": "leave_out", "target": package.features[1].id, "decision": "no", "text": "No"},
        {"action": "change", "target": "app", "line": "sentence", "text": "Clothes go on"},
        {"action": "bring_in", "target": package.not_included[-1].id},
        {"action": "set_size", "band": "medium"},
    ]
    hashes = [brief_hash(brief)]
    undo = []
    for step in steps:
        assert brief.package is not None
        ids = brief.ids.model_copy(deep=True)
        done = act(brief.package, ids=ids, **step)
        assert done.error == ""
        done = await follow_up(ports, CTX, done, ids=ids, project_card="Clothes")
        assert errors(done.package.findings) == []
        stored = apply_ops(brief, [package_op(done.package)], load_catalog(), now=NOW)
        assert stored.errors == []
        undo.append(stored.inverse_ops)
        brief = stored.brief
        hashes.append(brief_hash(brief))
    for ops, wanted in zip(reversed(undo), reversed(hashes[:-1]), strict=True):
        result = apply_ops(brief, ops, load_catalog(), now=NOW)
        assert result.errors == []
        brief = result.brief
        assert brief_hash(brief) == wanted
