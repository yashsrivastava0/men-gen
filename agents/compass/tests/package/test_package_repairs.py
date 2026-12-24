"""What two played packages showed (D-285): lines doubled by a repair, repairs that could not reach their record, a no
that was only in the person's words, a chosen feature marked as a guess, faults that were left and told nobody."""

from __future__ import annotations

from mde_compass.domain.brief import Brief
from mde_compass.domain.package import (
    Assumed,
    CheckAnswer,
    FeatureCard,
    Finding,
    Line,
    NotIncluded,
    Package,
    PleaseCheck,
    ReadingResult,
    RuleRecord,
    ScreenSheet,
    UserWords,
)
from mde_compass.engine import package_join as join
from mde_compass.engine.package_marks import settle_marks
from mde_compass.engine.package_plan import _left_out
from mde_compass.engine.package_repair import repair_jobs
from mde_compass.engine.package_wire import (
    AssumedOut,
    DoubtOut,
    LeftOutNote,
    LineOut,
    OutlineOutput,
)
from mde_compass.engine.package_write import _same_thing, please_check
from mde_compass.views.package_doc import print_package
from mde_compass.views.package_view import approval_view


def said(text: str, *words: str) -> Line:
    return Line(text=text, mark="said", words=list(words))


def test_a_said_line_stands_once_and_where_the_call_put_it() -> None:
    old = [Line(text="Day and time"), said("One line about the heating", "U05")]
    out = [
        LineOut(text="Day and time in big letters"),
        LineOut(text="The name"),
        LineOut(text="One line about the heating, with its time", mark="said", words="U05"),
    ]
    got = [x.text for x in join.lines(out, old)]
    assert got == ["Day and time in big letters", "The name", "One line about the heating"]


def test_a_said_line_the_call_forgot_comes_back_where_it_was() -> None:
    old = [Line(text="One"), said("Two is what they said", "U01"), Line(text="Three")]
    got = [x.text for x in join.lines([LineOut(text="One"), LineOut(text="Three")], old)]
    assert got == ["One", "Two is what they said", "Three"]


def _pack() -> Package:
    return Package(
        features=[FeatureCard(id=f"F0{i}", name=f"Feature {i}") for i in range(1, 4)],
        screens=[ScreenSheet(id=f"S0{i}", name=f"Screen {i}", features=["F01"]) for i in (1, 2)],
        rules=[RuleRecord(id="R01", text="Three days at most", screens=["S01", "S02"])],
    )


def test_findings_about_the_same_record_go_to_one_repair() -> None:
    owners = {"F01": "slice 1", "S01": "slice 1", "F02": "slice 2", "R01": "slice 2"}
    findings = [
        Finding(code="contradiction", text="a", ids=["F01", "S01"]),
        Finding(code="contradiction", text="b", ids=["F02", "S01"]),
    ]
    jobs, over = repair_jobs(_pack(), findings, owners)
    assert not over and len(jobs) == 1
    assert {"F01", "S01", "F02"} <= set(jobs[0].writes)


def test_a_repair_may_write_the_records_beside_it_but_none_twice() -> None:
    findings = [
        Finding(code="gap", text="a", ids=["R01"]),
        Finding(code="gap", text="b", ids=["F02"]),
    ]
    jobs, _ = repair_jobs(_pack(), findings, {"R01": "slice 1", "F02": "slice 2"})
    assert {"R01", "S01", "S02"} <= set(jobs[0].writes)
    written = [i for j in jobs for i in j.writes]
    assert len(written) == len(set(written))


def _numbers(pack: Package) -> join.Numbers:
    return join.Numbers(pack=pack, before=None)


def test_a_no_in_their_own_words_becomes_an_entry_only_when_they_said_it() -> None:
    pack = _pack()
    pack.words = [
        UserWords(id="U01", text="No comments on photos, people get nasty. A list first.")
    ]
    pack.not_included = [NotIncluded(id="N01", what="Calls", kind="refused")]
    notes = [
        LeftOutNote(id="N01", instead="They phone", falls_away=["Ringing"]),
        LeftOutNote(id="newN1", what="Comments on photos", words=["U01"]),
        LeftOutNote(id="newN2", what="Payments", words=["U01"]),  # nobody said that
        LeftOutNote(id="newN3", what="Feature 2", words=["U01"]),  # that one was chosen
    ]
    _left_out(pack, OutlineOutput(left_out=notes), _numbers(pack))
    assert [n.what for n in pack.not_included] == ["Calls", "Comments on photos"]
    assert pack.not_included[0].instead == "They phone" and pack.not_included[1].mark == "said"


def test_a_figure_in_the_sentence_does_not_turn_a_chosen_feature_into_a_guess() -> None:
    pack = Package(
        words=[UserWords(id="U01", text="First version: Show photos")],
        features=[
            FeatureCard(
                id="F01", name="Show photos", mark="said", words=["U01"],
                sentence=Line(text="Somebody shows 2 to 4 photos", mark="said", words=["U01"]),
            )
        ],
    )  # fmt: skip
    settle_marks(pack)
    assert pack.features[0].mark == "said" and pack.features[0].sentence.mark == "guess"


def test_what_is_asked_is_neither_asked_twice_nor_decided_beside_it() -> None:
    pack = _pack()
    first = DoubtOut(question="What happens when somebody moves away or behaves badly?", about=["F01"], answers=["A keeper takes them out", "Nothing"], weight=3)  # fmt: skip
    again = DoubtOut(question="What shall happen when a person moves away or behaves badly?", about=["F01"], answers=["Out", "In"], weight=2)  # fmt: skip
    please_check(pack, [first, again], None, _numbers(pack))
    assert len(pack.please_check) == 1
    decided = AssumedOut(text=f"{again.question} The keeper can take them out.", about=["F01"])
    other = AssumedOut(text="The list shows 20 lines at once.", about=["F01"])
    assert _same_thing(decided, pack.please_check[0])
    assert not _same_thing(other, pack.please_check[0])


def test_the_document_says_what_does_not_fit_and_tells_a_rule_once() -> None:
    pack = _pack()
    pack.assumed = [
        Assumed(id="A01", text="Three days at most", about=["R01"], figure=True),
        Assumed(id="A02", text="Everybody says du", about=["S01"]),
    ]
    pack.please_check = [
        PleaseCheck(
            id="C01", question="Which?", answers=[CheckAnswer(id="a1", text="x")], proposal="a1"
        )
    ]
    left = [
        Finding(code="contradiction", text="S01 shows 0, F01 says fewer than 10", ids=["S01"]),
        Finding(code="figure", text="a detail", ids=["S01"], serious=False),
    ]
    pack.reading = ReadingResult(found=2, left=left)
    text = print_package(pack)
    assert text.count("Three days at most") == 1 and "marked as a guess: R01" in text
    assert "S01 shows 0, F01 says fewer than 10" in text and "a detail" not in text


def test_the_approval_page_says_it_too_in_plain_words() -> None:
    pack = _pack()
    pack.written = True
    left = [Finding(code="contradiction", text="S01 says 0 -> S01: write 10", ids=["S01"])]
    pack.reading = ReadingResult(found=1, left=left)
    view = approval_view(Brief(package=pack))
    assert len(view.unsettled) == 1
    assert "Screen 1" in view.unsettled[0] and "->" not in view.unsettled[0]
