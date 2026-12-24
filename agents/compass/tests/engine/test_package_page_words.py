"""What people type and touch on the approval page, by the difficult ones: a wish is a feature and not a rule, a changed
mind counts, a name is not given twice, and nothing they wrote is lost, glued or written over by the next edit."""

from __future__ import annotations

import dataclasses
from typing import Any

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.events import PackageAction
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    CheckOption,
    Line,
    NotIncluded,
    OpenPoint,
    UserWords,
)
from mde_compass.engine.package_checks import errors
from mde_compass.engine.package_edit import EditResult, apply_action, apply_text, follow_up
from mde_compass.engine.package_fix import best_features, close_holes
from mde_compass.engine.package_keep import keep_said
from mde_compass.engine.package_links import place_at, records, used_words
from mde_compass.engine.package_testing import CTX, example, mock_ports
from mde_compass.engine.package_text import MAX_NAME, is_rule, short_name, wants_back, wish_in
from mde_compass.engine.package_wire import LineRow, PackageSliceInput, PackageSliceOutput, RuleRow
from mde_compass.engine.ports import CallResult

STRINGS = load_catalog().strings["en"]


def ledger(package: AppPackage) -> IdLedger:
    ids = IdLedger()
    for i in (*records(package), *(w.id for w in package.user_words)):
        ids.note_existing(i)
    return ids


def act(package: AppPackage, **action: Any) -> EditResult:
    event = PackageAction.model_validate({"event_id": "evt_1", **action})
    return apply_action(package, event, ids=ledger(package), strings=STRINGS, ref="evt_1")


def say(package: AppPackage, text: str) -> EditResult:
    return apply_text(package, text, ids=ledger(package), strings=STRINGS, ref="evt_1")


def new_features(done: EditResult, before: AppPackage) -> list[str]:
    old = {f.id for f in before.features}
    return [f.name for f in done.package.features if f.id not in old]


# ----------------------------------------------------------------------------------------------- names (F9)


@pytest.mark.parametrize("part", ["features", "screens", "people"])
def test_a_name_that_exists_is_refused_with_a_reason(part: str) -> None:
    package = example()
    first, second = getattr(package, part)[:2]
    done = act(package, action="change", target=second.id, line="name", text=first.name.upper())
    assert (done.error, done.changed, done.package) == ("name_taken", False, package)
    assert done.note == STRINGS["package.note.name_taken"]


def test_a_name_has_at_most_sixty_characters() -> None:
    package = example()
    target = package.features[1].id
    done = act(package, action="change", target=target, line="name", text="x" * (MAX_NAME + 1))
    assert done.error == "name_too_long" and done.note
    assert act(package, action="change", target=target, line="name", text="x" * MAX_NAME).changed
    long = act(package, action="change", target="app", line="name", text="y" * (MAX_NAME + 1))
    assert long.error == "name_too_long"


def test_a_screen_may_be_called_like_its_feature() -> None:
    package = example()
    screen = package.screens[-1]
    name = package.features[0].name
    done = act(package, action="change", target=screen.id, line="name", text=name)
    assert done.changed and records(done.package)[screen.id].name == name


# ----------------------------------------------------------------------------------------- "please add" (F5)


def test_ten_wishes_are_ten_features_and_each_reply_says_so() -> None:
    package = example()
    before = len(package.features)
    for n in range(1, 11):
        done = say(package, f"please add Extra thing number {n} for tools")
        assert done.note == f"Added as a feature: “Extra thing number {n} for tools”."
        package = done.package
    assert len(package.features) == before + 10 and errors(package.findings) == []


@pytest.mark.parametrize(
    ("text", "name"),
    [
        ("Also a calendar", "Calendar"),
        ("Also, a calendar", "Calendar"),
        ("Add: a map of the street", "Map of the street"),
        ("oh and please add a list of broken tools", "List of broken tools"),
    ],
)
def test_also_and_add_are_wishes(text: str, name: str) -> None:
    package = example()
    done = say(package, text)
    assert new_features(done, package) == [name]
    assert [r.id for r in done.package.rules] == [r.id for r in package.rules]


@pytest.mark.parametrize(
    "text",
    [
        "Add a limit of three tools for each person",
        "also 3 days at most",
        "The keeper must also be able to remove people",
        "add that nobody sees the house number",
    ],
)
def test_a_border_for_what_is_there_is_a_rule_and_the_reply_names_the_feature(text: str) -> None:
    package = example()
    done = say(package, text)
    assert new_features(done, package) == []
    assert text in {r.text for r in done.package.rules}
    assert done.note.startswith("Noted as a rule for “")


def test_a_long_wish_keeps_its_words_and_gets_a_short_name() -> None:
    package = example()
    wish = (
        "please add a page where everybody sees who has what at the moment and until when it must "
        "be back in the shed again"
    )
    done = say(package, wish)
    assert new_features(done, package) == ["Page where everybody sees"]
    assert done.package.features[-1].lines[0].text.endswith("back in the shed again")
    assert len(short_name("Wonderful" * 20)) <= MAX_NAME


def test_what_says_nothing_about_the_app_changes_nothing() -> None:
    for text in ("you decide", "Please add", "also", "you decide everything"):
        assert say(example(), text).error == "unknown_target"
    assert wish_in("add that it is quiet") == "" and is_rule("Rule for guests")


def test_a_rule_goes_to_the_feature_that_is_named_and_not_to_a_usual_line_of_ours() -> None:
    package = example()
    named, usual = package.features[1], package.features[-1]
    named.name = "Neighbours lend each other zorbles"
    usual.lines.append(
        Line(kind="does", text="Shows what others keep for themselves", mark="usual")
    )
    sentence = "Nobody may keep a zorble longer than nine days"
    assert best_features(package, sentence) == [named.id]
    done = say(package, sentence)
    rule = next(r for r in done.package.rules if r.text == sentence)
    assert rule.features[0] == named.id and named.name in done.note


# ------------------------------------------------------------------------------------------ after all (F6)


def _without_chat() -> AppPackage:
    package = example()
    package.user_words.append(UserWords(id="WRD-090", answer="No chat."))
    package.not_included.append(
        NotIncluded(id="NIN-090", what="Chat", kind="refused", mark="said", words=["WRD-090"])
    )
    return package


@pytest.mark.parametrize(
    "text",
    [
        "Actually I do want chat",
        "We want chat after all",
        "bring back the chat please",
        "मुझे चैट चाहिए",
    ],
)
def test_the_later_statement_wins_and_the_old_no_is_no_source(text: str) -> None:
    package = _without_chat()
    done = say(package, text)
    assert "Chat" not in {n.what for n in done.package.not_included}
    card = next(f for f in done.package.features if f.name == "Chat")
    word = done.package.user_words[-1]
    assert word.answer == text and card.words == [word.id]
    assert "No chat." not in {w.answer for w in done.package.user_words}
    assert "WRD-090" not in used_words(done.package)
    assert done.note == "Back in the first version: “Chat”."
    assert errors(done.package.findings) == []


def test_a_sentence_that_only_touches_it_brings_nothing_back() -> None:
    assert not wants_back("We don't want chat", "Chat")
    assert not wants_back("The neighbours want to see who pays", "Payments")
    assert wants_back("We changed our mind, we want paying after all", "Payments")
    done = say(example(), "The neighbours want to see who pays")
    assert "Payments" in {n.what for n in done.package.not_included}


def test_what_they_said_for_it_stays_when_it_comes_back() -> None:
    package = example()
    card = next(f for f in package.features if f.mark == "said" and f.words)
    out = act(package, action="leave_out", target=card.id, decision="no")
    entry = next(n for n in out.package.not_included if n.feature == card.id)
    back = act(out.package, action="bring_in", target=entry.id).package
    words = {w.id: w for w in back.user_words}
    again = records(back)[card.id]
    assert set(card.words) <= set(again.words)
    assert STRINGS["package.page.no"] not in {words[w].answer for w in again.words}


# ----------------------------------------------------------------- their earlier words and the next edit (R2)


class _Writer:
    """Answers every slice with the same rows, whatever it was asked."""

    def __init__(self, *rows: Any) -> None:
        self.rows, self.asked = rows, 0

    async def write(self, _ctx: Any, _request: PackageSliceInput) -> CallResult[PackageSliceOutput]:
        self.asked += 1
        lines = [r for r in self.rows if isinstance(r, LineRow)]
        rules = [r for r in self.rows if isinstance(r, RuleRow)]
        return CallResult(output=PackageSliceOutput(lines=lines, rules=rules))


async def _follow(done: EditResult, *rows: Any) -> AppPackage:
    writer = _Writer(*rows)
    ports = dataclasses.replace(mock_ports(), package_writer=writer)
    after = await follow_up(ports, CTX, done, ids=ledger(done.package))
    assert writer.asked
    return after.package


NINE = "A tool may be kept for nine whole days, never longer"


@pytest.mark.parametrize("text", ["A tool may be kept for some days", ""])
async def test_the_next_edit_never_writes_over_an_earlier_one(text: str) -> None:
    package = example()
    rule = package.rules[0]
    feature = rule.features[0]
    package = act(package, action="change", target=rule.id, line="text", text=NINE).package
    done = act(package, action="change", target=feature, line="sentence", text="A new sentence")
    rows = (
        RuleRow(ref=rule.id, text=text, features=[feature], words=list(rule.words)),
        LineRow(of=feature, kind="done_when", text="It is back", reason="follows"),
    )
    after = await _follow(done, *rows)
    kept = records(after)[rule.id]
    assert (kept.text, kept.mark) == (NINE, "said")
    assert [r.text for r in after.rules if "nine" in r.text or "some days" in r.text] == [NINE]
    sentence = place_at(after, feature, "sentence")
    assert sentence is not None and sentence.text == "A new sentence"
    assert "It is back" in [x.text for x in records(after)[feature].lines]
    assert errors(after.findings) == []


async def test_a_line_they_wrote_stands_again_when_the_writer_drops_or_empties_it() -> None:
    package = example()
    card = package.features[0]
    kind = next(x.kind for x in card.lines if x.kind not in ("sentence", "why"))
    bell = "They ring a small bell"
    package = act(package, action="change", target=card.id, line=kind, text=bell).package
    done = act(package, action="change", target=card.id, line="sentence", text="Come in by code")
    for text in ("They type", ""):
        after = await _follow(done, LineRow(of=card.id, kind=kind, text=text, reason="usual"))
        assert bell in [x.text for x in records(after)[card.id].lines if x.kind == kind]


def test_only_what_the_edit_is_about_may_be_written_again() -> None:
    before = example()
    card = next(f for f in before.features if any(x.mark == "said" and x.words for x in f.lines))
    n = next(i for i, x in enumerate(card.lines) if x.mark == "said" and x.words)
    for about, text in ((card.lines[n].words, "Another text"), ([], card.lines[n].text)):
        after = example()
        records(after)[card.id].lines[n].text = "Another text"
        keep_said(after, before, about=about)
        assert records(after)[card.id].lines[n].text == text


def test_a_line_changed_twice_says_the_last_one_and_the_first_is_gone() -> None:
    package = example()
    rule = package.rules[0].id
    once = act(package, action="change", target=rule, line="text", text=NINE).package
    twice = act(once, action="change", target=rule, line="text", text="Ten days, no more").package
    answers = [w.answer for w in twice.user_words]
    assert records(twice)[rule].text == "Ten days, no more"
    assert NINE not in answers and "Ten days, no more" in answers


# --------------------------------------------------------------------------------- a point answered twice (R7)


def _with_point() -> AppPackage:
    package = example()
    package.open_points.append(
        OpenPoint(
            id="CHK-090",
            question="Who becomes the keeper when you move away?",
            options=[CheckOption(text="You choose somebody"), CheckOption(text="The oldest one")],
            safe="You choose somebody",
            targets=[package.features[0].id],
            mark="open",
        )
    )
    return package


def test_the_second_answer_takes_the_place_of_the_first() -> None:
    package = _with_point()
    once = act(package, action="answer", target="CHK-090", option=0).package
    rule = once.rules[-1]
    other = "The one who joined first of all the neighbours"
    twice = act(once, action="answer", target="CHK-090", text=other).package
    point = next(o for o in twice.open_points if o.id == "CHK-090")
    assert point.answer == other
    assert len(twice.rules) == len(once.rules)
    assert twice.rules[-1].id == rule.id and twice.rules[-1].text == other
    assert "You choose somebody" not in str(twice.model_dump(exclude={"open_points"}))
    assert [w.answer for w in twice.user_words if w.asked == point.question] == [other]
    assert errors(twice.findings) == []
    same = act(twice, action="answer", target="CHK-090", text=other)
    assert not same.changed and not same.error


def test_a_feature_an_answer_took_out_comes_back_with_the_other_answer() -> None:
    package = example()
    card = package.features[1]
    take, keep = STRINGS["package.ask.take_out"], STRINGS["package.ask.keep_there"]
    package.open_points.append(
        OpenPoint(
            id="CHK-091",
            question="Is this one still wanted?",
            options=[CheckOption(text=take), CheckOption(text=keep)],
            targets=[card.id],
            mark="open",
        )
    )
    out = act(package, action="answer", target="CHK-091", option=0).package
    assert card.id not in records(out)
    back = act(out, action="answer", target="CHK-091", option=1).package
    assert records(back)[card.id].name == card.name
    assert card.name not in {n.what for n in back.not_included}


# ------------------------------------------------------------------------------- the old line is not theirs (R1b)


@pytest.mark.parametrize("lang", ["en", "hi"])
def test_a_sentence_over_a_line_of_the_page_becomes_a_rule_without_the_old_line(lang: str) -> None:
    package = example()
    asked = load_catalog().t("package.page.from_page", lang).replace("{line}", "English")
    answer = "Only German and Turkish are needed here"
    package.user_words.append(UserWords(id="WRD-091", asked=asked, answer=answer))
    close_holes(package, ledger(package), things={})
    (rule,) = [r for r in package.rules if "WRD-091" in r.words]
    assert rule.text == answer


# ------------------------------------------------------------------------------------ somebody was quicker (R10)


def test_a_line_that_says_something_else_by_now_is_not_written_over() -> None:
    package = example()
    rule = package.rules[0]
    change = {"action": "change", "target": rule.id, "line": "text", "text": NINE}
    late = act(package, was="What stood there an hour ago", **change)
    assert (late.error, late.changed, late.package) == ("line_changed", False, package)
    assert late.note == STRINGS["package.note.line_changed"]
    assert act(package, was=f"  {rule.text.replace(' ', '  ')} ", **change).changed
    assert act(package, **change).changed


def test_a_line_with_a_number_of_ours_is_recognised_as_the_page_prints_it() -> None:
    package = example()
    rule, first = package.rules[0], package.features[0]
    rule.text = f"See {first.id} first"
    was = f"See {first.name} first"
    done = act(package, action="change", target=rule.id, line="text", text=NINE, was=was)
    assert done.changed
