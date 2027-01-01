"""Checks 2, 3, 9, 10 and 17: quiet on Appendix A, loud on a copy with one fault."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from mde_spec_core import vocab
from mde_spec_core.book import (
    Book,
    CheckInput,
    Finding,
    Line,
    PackageLine,
    dumps,
    limits,
    load,
    loads,
)
from mde_spec_core.book import looks as lk
from mde_spec_core.book import screens as sc
from mde_spec_core.book import works as wk
from mde_spec_core.book.base import NotNeeded, Sourced
from mde_spec_core.book.book import walk
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.checks_screens import source_problem, touch_height
from mde_spec_core.book.depth import (  # fmt: skip
    anchors,
    asked_of,
    button_open,
    depth_of,
    first_and_last,
    written_order,
)
from mde_spec_core.book.questions import button_questions, kinds, questions_of, screen_questions
from mde_spec_core.book.texts import texts_of

APPENDIX = Path(__file__).parents[1] / "fixtures/book/appendix-a.json"
S = "SCR-003"


@pytest.fixture
def book() -> Book:
    return load(APPENDIX)


def holes(book: Book, number: int) -> list[Finding]:
    return [f for f in run_checks(CheckInput(book=book), [number]) if f.severity == "hole"]


def button(book: Book, key: str = "send_order") -> sc.Action:
    return next(a for a in book.work(S).actions if a.id == f"{S}.{key}")


@pytest.mark.parametrize("number", [2, 3, 9, 10, 17])
def test_the_hand_written_screen_has_no_hole(book: Book, number: int):
    assert holes(book, number) == []


# ------------------------------------------------------------------------------------------------ one fault, one finding
def _no_second_press(b: Book) -> None:
    button(b).second_press = ""


def _error_forgotten(b: Book) -> None:
    a = button(b)
    a.failures = [f for f in a.failures if f.code != "price_changed"]


def _one_mode_only(b: Book) -> None:
    a = button(b)
    a.failures = [f for f in a.failures if not f.id.endswith("closed_change")]


def _failure_says_nothing(b: Book) -> None:
    button(b).failures[0].next = ""


def _unknown_error(b: Book) -> None:
    button(b).failures[0].code = "bread_burnt"


def _value_not_sent(b: Book) -> None:
    a = button(b)
    a.sends = [x for x in a.sends if x.name != "send_id"]


def _unknown_call(b: Book) -> None:
    button(b).operation = "postOrder"


@pytest.mark.parametrize(
    ("fault", "says"),
    [
        (_no_second_press, "second press"),
        (_error_forgotten, "price_changed"),
        (_one_mode_only, "not in change"),
        (_failure_says_nothing, "does not say: next"),
        (_unknown_error, "bread_burnt"),
        (_value_not_sent, "needs send_id"),
        (_unknown_call, "postOrder"),
    ],
)
def test_check_2_finds_a_button_without_an_answer(book: Book, fault: Callable[[Book], None], says: str):  # fmt: skip
    fault(book)
    found = holes(book, 2)
    assert any(says in f.what for f in found)
    assert {f.order for f in found} == {f"screen_works:{S}"}


def test_a_reason_is_an_answer_and_a_small_button_needs_few(book: Book):
    a = button(book)
    a.others_see = ""
    assert holes(book, 2)
    a.not_needed = [NotNeeded(what="others_see", because="nobody else reads it")]
    assert holes(book, 2) == []
    a.failures = [f for f in a.failures if f.code != "signed_out"]
    assert holes(book, 2)
    book.everywhere.append(Line(id="EVW.signed_out", topic="signed_out", text="to the sign-in"))
    assert holes(book, 2) == []  # behaviour everywhere says it once for all screens
    assert [q.key for q in questions_of(button(book, "choose_sliced"), None)] == ["success"]
    reads = {q.key for q in button_questions("reads")}
    assert "failures" in reads and "answer_lost" not in reads and "second_press" not in reads


def test_check_3_finds_values_without_a_source(book: Book):
    parts = {p.id: p for p in book.work(S).parts}
    parts[f"{S}.total"].sources = ["checkOrder.sum"]
    parts[f"{S}.breads"].sources = []
    parts[f"{S}.morning"].sources = ["fixed"]
    button(book).sends[0].comes_from = "basket.check"
    found = {f.where: f.what for f in holes(book, 3)}
    assert "gives back no value sum" in found[f"{S}.total"]
    assert "Nothing says where" in found[f"{S}.breads"]
    assert "its words are missing" in found[f"{S}.morning"]
    assert "basket has no field check" in found[f"{S}.send_order"]


def test_which_sources_exist(book: Book):
    works = book.work(S)
    works.inputs = [sc.Input(id=f"{S}.note", what="a note")]
    book.route(S).needs = [wk.RouteParam(name="morning")]
    for ok in (
        "checkOrder.total",
        "checkOrder.lines.price",
        "checkOrder.check_id of the check on the screen",
        "getMyOrder.order.total",
        "basket.lines",
        "me.name",
        "route.morning",
        "typed.note",
        "phone.clock",
        "fixed",
    ):
        assert source_problem(book, works, ok) == "", ok
    for bad in ("Order.total", "checkOrder.lines.colour", "getMyOrder.order.sum", "route.id", "typed.name", "phone", ""):  # fmt: skip
        assert source_problem(book, works, bad), bad


def test_check_9_finds_form_in_the_fixed_half_and_leaves_the_users_words(book: Book):
    parts = book.work(S).parts
    parts[2].what = "the total in a sticky banner at the bottom"
    found = holes(book, 9)
    assert [f.where for f in found] == [f"{S}.total"]
    assert "sticky" in found[0].what and "banner" in found[0].what
    parts[2].what = "the total; a button beside it says “Swipe the banner”"
    assert holes(book, 9) == []  # button is a plain word, and quoted words belong to the app
    parts[2].what = "the total, as a badge"
    assert holes(book, 9)
    book.line("WRD-012").text += " and the total as a badge please"
    assert holes(book, 9) == []


def test_check_9_reads_the_rules_and_the_behaviour_everywhere(book: Book):
    rule = book.rules[1]
    assert rule.origin == "approved"
    rule.text += " It is shown in a red banner."
    book.everywhere.append(Line(id="EVW.failed", text="A failure stands in a toast at the bottom.", origin="usual"))  # fmt: skip
    found = holes(book, 9)
    assert [f.where for f in found] == [rule.id, "EVW.failed"]
    assert [f.order for f in found] == [f"settle:{rule.id}", "ways:EVW.failed"]
    book.line(rule.id).text += " In a red banner."  # the package says it itself
    book.everywhere[-1].origin = "said"
    assert holes(book, 9) == []


def test_check_9_finds_a_new_fact_in_a_layout(book: Book):
    zones = book.looks_of(S).layouts[0].zones
    zones[-1].parts[0].content = "Send order and save 15%"
    found = holes(book, 9)
    assert [f.where for f in found] == [f"{S}.layout.A"] and "15" in found[0].what
    zones[-1].parts[0].content = "Send order"
    zones[1].parts[0].content = "2 rye loaves by Müllerbrot 7.77"
    notes = [f for f in run_checks(CheckInput(book=book), [9]) if "7.77" in f.what]
    assert notes and notes[0].severity == "note" and "Müllerbrot" in notes[0].what


def test_an_example_for_a_value_of_the_moment_is_no_new_fact(book: Book):
    """The sheet says "call {phone_number}"; a layout has to put some number in, and no source can hold it."""
    looks, sheet = book.looks_of(S), next(w for w in book.works if w.id == S)
    sheet.actions[
        0
    ].does += " Otherwise: “Only {left} left. If you need more, call the shop: {phone_number}.”"
    placed = looks.layouts[0].zones[-1].parts[0]
    placed.content = "Only 5 left. If you need more, call the shop: +1 555 010 0199.; Send order"
    assert holes(book, 9) == []
    placed.content += " and save 15%"  # beside the example a new promise is still found
    assert [f.where for f in holes(book, 9)] == [f"{S}.layout.A"]


def test_a_figure_a_decision_has_settled_may_stand_in_a_text(book: Book):
    book.words = [w.model_copy(update={"text": w.text}) for w in texts_of(book)]
    book.lines = book.lines or [PackageLine(id="X.1", record=S, kind="shows", text="One order.")]
    word = book.words[0]
    word.text = "More than 973 of one bread cannot be ordered."
    assert any("973" in f.what for f in run_checks(CheckInput(book=book), [14]))
    book.decisions.append(
        wk.Decision(id="DEC-973", question="Where does it stop?", decision="At 973.", reason="So it fits.")
    )  # fmt: skip
    assert not any("973" in f.what for f in run_checks(CheckInput(book=book), [14]))


def test_check_10_finds_a_missing_place_a_flat_zone_and_a_small_target(book: Book):
    layout = book.looks_of(S).layouts[1]
    foot = layout.zones[-1]
    foot.to_percent = foot.from_percent  # a zone without height
    foot.parts = [p for p in foot.parts if p.part != f"{S}.send_order"]
    layout.zones[1].parts[1].height_points = 44
    layout.zones[1].parts[0].part = f"{S}.bread"
    told = " ".join(f.what for f in holes(book, 10))
    assert f"no place for {S}.send_order" in told and f"no place for {S}.breads" in told
    assert "has no height" in told
    assert "44 points high" in told and "at least 48" in told
    assert f"places {S}.bread, which this screen does not have" in told
    book.looks_of(S).same_in_all.append(
        f"Send order stands at the foot; {S}.breads fills the rest."
    )
    told = " ".join(f.what for f in holes(book, 10))
    assert "no place for" not in told


def test_the_name_above_a_field_is_not_what_one_touches(book: Book):
    """Three layouts went back because "My name" stood 24 points high above a field of 56."""
    layout = book.looks_of(S).layouts[1]
    zone = layout.zones[1]
    field = next(p for p in zone.parts if p.part and p.height_points >= 48)
    before = [f.what for f in holes(book, 10)]
    zone.parts.insert(
        0, field.model_copy(update={"height_points": 24, "place": "its name, above it"})
    )
    assert [f.what for f in holes(book, 10)] == before
    field.height_points = 40
    assert len([f for f in holes(book, 10) if "40 points high" in f.what or "24 points high" in f.what]) == 1  # fmt: skip


def test_the_package_can_ask_for_larger_targets(book: Book):
    assert touch_height(book, limits()) == 48
    book.rules.append(
        wk.Rule(id="RUL-900", text="Every button is at least 60 points high.", origin="said")
    )
    assert touch_height(book, limits()) == 60
    assert any("56 points high" in f.what for f in holes(book, 10))


def test_a_screen_without_layouts_is_a_hole(book: Book):
    book.screen_looks = []
    assert "has 0 layouts" in holes(book, 10)[0].what


# ------------------------------------------------------------------------------------------------------------- depth
def _copies(book: Book, count: int) -> Book:
    """The sheet of Appendix A as many screens of one family, written one after the other."""
    text = dumps(Book(works=book.works, screen_looks=book.screen_looks))
    out = book.model_copy(deep=True)
    brief = book.brief(S)
    out.briefs, out.works, out.screen_looks, out.lines = [], [], [], []
    for n in range(1, count + 1):
        name = f"SCR-{n:03d}"
        part = loads(text.replace(S, name))
        out.works += part.works
        out.screen_looks += part.screen_looks
        out.briefs.append(brief.model_copy(update={"id": name, "wave": n - 1, "lines": []}))
    return out


def test_check_17_sends_a_thin_sheet_back_to_the_level_of_its_anchor(book: Book):
    many = _copies(book, 3)
    assert anchors(many) == {"other": "SCR-001"}
    assert holes(many, 17) == []
    thin = many.work("SCR-002")
    thin.actions = [sc.Action(id="SCR-002.go", label="Go", does="goes on", operation="sendOrder")]
    thin.parts = thin.parts[:1]
    thin.parts[0].format = thin.parts[0].missing = ""
    found = holes(many, 17)
    assert [f.where for f in found] == ["SCR-002"] and "its anchor SCR-001" in found[0].what
    assert found[0].order == "screen_works:SCR-002"


def test_check_17_compares_the_last_five_with_the_first_five(book: Book):
    many = _copies(book, 12)
    assert written_order(many)[0] == "SCR-001" and holes(many, 17) == []
    for w in many.works[-5:]:
        w.parts, w.moments = [], []
        for a in w.actions:
            a.failures, a.sends, a.never, a.reloads, a.empties = [], [], [], [], []
            a.second_press = a.locked = a.no_internet = a.answer_lost = ""
    first, last = first_and_last(many)
    assert last < first
    assert any("written last" in f.what for f in holes(many, 17))


def test_an_approved_line_that_got_lost_is_found(book: Book):
    works = book.work(S)
    works.parts = [p for p in works.parts if p.id != f"{S}.bag_name"]
    found = holes(book, 17)
    assert [f.where for f in found] == [f"{S}.shows.4"]


def test_not_needed_counts_as_an_answer_but_is_counted_apart(book: Book):
    works = book.work(S)
    before = depth_of(book, works)
    works.answered = [
        sc.Answered(question="iphone_android", not_needed="nothing differs"),
        sc.Answered(question="back", answer="to the breads"),
    ]
    after = depth_of(book, works)
    assert after.answered == before.answered + 2 and after.not_needed == before.not_needed + 1
    assert "first_question" not in before.open


def test_how_long_it_can_get_is_asked_only_of_what_can_get_long(book: Book):
    """A number or a day shows its form in the example; what somebody typed, and a list, can run over. The phone's own
    copy of a value says nothing else about it."""
    works, op = book.work(S), book.operation("checkOrder")
    assert op is not None
    may_miss: dict[str, Any] = {"required": False}
    op.outs += [wk.Value(name="count_of_it", type="whole_number", **may_miss), wk.Value(name="photo", type="picture", **may_miss),
                wk.Value(name="written", type="text", **may_miss), wk.Value(name="rows", type="list", many=True, **may_miss)]  # fmt: skip
    copy = book.shared[0].name

    def asked(*sources: str) -> set[str]:
        part = sc.Part(id=f"{S}.x", what="x", sources=list(sources))
        return {q.key for q in asked_of(book, works, part)}

    every = {"source", "format", "missing", "longest"}
    assert asked("checkOrder.count_of_it", f"{copy}.{book.shared[0].fields[0].name}") == every - {
        "longest"
    }
    assert asked("checkOrder.photo") == {"source", "missing"}
    assert asked("checkOrder.written") == asked("checkOrder.rows") == asked("unknown.x") == every
    assert (
        asked("checkOrder.count_of_it", "checkOrder.written") == every and asked("fixed") == set()
    )


def test_what_cannot_be_missing_is_not_asked_about(book: Book):
    """Six second writings of one run were asked what stands there when "Today is moving day." is missing."""
    works, op = book.work(S), book.operation("checkOrder")
    assert op is not None
    op.outs += [wk.Value(name="title"), wk.Value(name="note", required=False), wk.Value(name="left", with_error="too_many")]  # fmt: skip

    def asked(source: str, says: str = "", modes: tuple[str, ...] = ()) -> set[str]:
        part = sc.Part(id=f"{S}.x", what="x", sources=[source], says=says, modes=list(modes))
        return {q.key for q in asked_of(book, works, part)}

    assert "missing" not in asked("checkOrder.title") and "longest" in asked("checkOrder.title")
    for source in ("checkOrder.note", "checkOrder.left", f"{book.shared[0].name}.x", "typed.x"):
        assert "missing" in asked(source)
    assert "missing" in asked("checkOrder.note", "Gone.")  # when does it stand there?
    # the mode says it; fixed words are written as they stand (book B asked how "Collected" is written)
    assert asked("checkOrder.note", "Gone.", ("gone",)) == {"source"}
    assert "missing" in asked("checkOrder.note", "Note: {note}", ("gone",))


def test_a_value_is_explained_once_and_a_helper_not_at_all(book: Book):
    """The other wordings of a sentence do not say again how {day} is written; a currency only helps to write a price."""
    works, op = book.work(S), book.operation("checkOrder")
    assert op is not None
    op.outs += [wk.Value(name="day", type="date"), wk.Value(name="cost", type="money"), wk.Value(name="currency"), wk.Value(name="who")]  # fmt: skip
    first = sc.Part(id=f"{S}.a", what="x", sources=["checkOrder.day"], says="Waits on {day}.", format="“Saturday”")  # fmt: skip
    works.parts.append(first)

    def asked(says: str, *sources: str) -> set[str]:
        part = sc.Part(id=f"{S}.b", what="x", sources=list(sources), says=says)
        return {q.key for q in asked_of(book, works, part)}

    assert "format" not in asked("Baked on {day}.", "checkOrder.day")
    assert "format" in asked("Baked on {day} by {who}.", "checkOrder.day", "checkOrder.who")
    assert "longest" not in asked("{cost}", "checkOrder.cost", "checkOrder.currency")
    assert "longest" in asked("{who}", "checkOrder.who", "checkOrder.currency")


def test_every_kind_has_its_questions_and_nothing_older_is_lost():
    older = {t.name: t.adds for t in vocab.screen_types().values()}
    assert set(kinds()) == set(older)
    for kind, adds in older.items():
        own = [q for q in screen_questions(kind) if q.kinds]
        assert own and {c for q in own for c in q.covers} >= set(adds), kind
        keys = [q.key for q in screen_questions(kind)]
        assert len(keys) == len(set(keys)), kind
    assert len(screen_questions("something new")) == len(screen_questions("")) >= 18
    fields = set(sc.Action.model_fields)
    assert all(set(q.fields) <= fields for q in button_questions())
    assert lk.Component  # the free half is read by the same package


def test_an_error_that_cannot_come_may_be_excused_with_a_reason(book: Book):
    _one_mode_only(book)
    _failure_says_nothing(book)
    a = button(book)
    silent = f"{a.failures[0].code}.next"
    assert len(holes(book, 2)) == 2
    code = next(f.what for f in holes(book, 2) if "only in mode" in f.what)
    code = code.partition("happens at ")[2].partition(" ")[0]
    a.not_needed += [NotNeeded(what=w, because="It cannot come here.") for w in (code, silent)]
    assert holes(book, 2) == []


def test_a_button_whose_errors_all_have_a_reason_has_no_way_to_fail_left(book: Book):
    """Three switches were asked for "every way to fail" though each error stood in not_needed."""
    a, op = button(book), book.operation(button(book).operation)
    assert op is not None
    a.failures = []
    assert "failures" in button_open(book, a)
    a.not_needed += [NotNeeded(what=e.code, because="It cannot come here.") for e in op.errors[1:]]
    assert "failures" in button_open(book, a)
    a.not_needed.append(NotNeeded(what=op.errors[0].code, because="Neither can this."))
    assert (
        "failures" not in button_open(book, a)
        and f"{a.id}.failures" not in depth_of(book, book.work(S)).open
    )
    assert not [f for f in holes(book, 2) if f.where.startswith(a.id)]


def test_words_that_are_settled_everywhere_are_not_asked_again(book: Book):
    f = next(f for f in button(book).failures if f.says)
    f.says = ""
    assert "does not say: says" in holes(book, 2)[0].what
    book.everywhere.append(Line(id=f"EVW.{f.code}", topic=f.code, text="It says so.", origin="usual"))  # fmt: skip
    assert holes(book, 2) == []


def test_what_no_sheet_used_goes_back_to_the_screen_it_was_told_to(book: Book):
    """A promise of a feature that the writer of a screen was told counts as used only when the sheet rests on it."""
    from mde_spec_core.book.checks_base import homeless

    line = "FTR-004.what_if.1"
    for _, rec in walk(book):
        if isinstance(rec, Sourced):
            rec.from_lines = [n for n in rec.from_lines if n != line]
    told = sc.Fact(id=f"{S}.told", topic="moment", text="told", from_lines=[line], origin="usual")
    book.brief(S).facts.append(told)
    assert homeless(book) == {S: [line]}
    found = next(f for f in run_checks(CheckInput(book=book), [1]) if f.where == line)
    assert found.order == f"screen_works:{S}"
    book.work(S).moments[0].from_lines.append(line)
    assert homeless(book) == {}
