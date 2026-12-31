"""Verify on a build book, offline: a model's answer is scripted, everything else is the real thing."""

from __future__ import annotations

import json
from collections.abc import Sequence
from typing import Any

from verify_support.book_sample import GROUND, MAIN, sample

from mde_llm_gateway.render import PromptRenderer
from mde_spec_core.book import Book, dumps
from mde_spec_core.verify_port import (
    BookReview,
    apply_review,
    book_verify_json,
    load_book_verifier,
)
from mde_verify_agent.book import facts
from mde_verify_agent.book.calls import CALLS, CLASH, ENRICH, SAME, THIN
from mde_verify_agent.book.calls.clash.schema import ClashIn, ClashOut, ClashRow
from mde_verify_agent.book.calls.enrich.schema import EnrichIn, EnrichOut, EnrichRow
from mde_verify_agent.book.calls.same.schema import SameIn, SameOut, SameRow
from mde_verify_agent.book.calls.thin.schema import ThinIn, ThinOut, ThinRow
from mde_verify_agent.book.review import review, wanted


class Asked:
    """Answers by call id; a call nobody scripted gets the mock's "nothing". ``None`` scripts a failed call."""

    def __init__(self, answers: dict[str, Any] | None = None) -> None:
        self.answers = answers or {}
        self.seen: list[tuple[str, Any]] = []

    async def __call__(
        self, call: Any, given: Any, *, order: str, about: Sequence[str] = ()
    ) -> Any:
        self.seen.append((call.id, given))
        if call.id not in self.answers:
            return call.fallback(given)
        answer = self.answers[call.id]
        return answer(given) if callable(answer) else answer


def _number(lines: str, screen: str, holds: str) -> int:
    for line in lines.splitlines():
        if line.startswith("[") and f"] {screen} |" in line and holds in line:
            return int(line[1 : line.index("]")])
    raise AssertionError(f"no line of {screen} with {holds!r} in:\n{lines}")


async def test_a_good_book_is_not_touched() -> None:
    book = sample()
    before = dumps(book)
    got = await review(book, Asked())
    assert got.empty
    assert not (got.open or got.not_checked or got.dropped)
    apply_review(book, got)
    assert dumps(book) == before


async def test_the_person_s_colour_is_put_back_by_code() -> None:
    book = sample()
    book.character.must_hold = [x for x in book.character.must_hold if MAIN not in x]
    got = await review(book, Asked())
    assert [x for x in got.hold if f"(main {MAIN})" in x]
    assert not [x for x in got.hold if GROUND in x]
    apply_review(book, got)
    again = await review(book, Asked())
    assert again.empty


async def test_payment_and_what_it_must_not_look_like_are_put_back() -> None:
    book = sample()
    book.app = [x for x in book.app if "money" not in x.id]
    book.character.must_not = []
    got = await review(book, Asked())
    assert got.hold == ["Free. There is no price anywhere."]
    assert got.refuse == ["It must not look like a bank."]


async def test_the_same_thing_done_two_ways_goes_to_one_writer() -> None:
    book = sample()
    book.work("SCR-002").inputs[0].label = "Find a room"

    def answer(given: SameIn) -> SameOut:
        one = _number(given.lines, "SCR-001", "input “Search”")
        two = _number(given.lines, "SCR-002", "input “Find a room”")
        return SameOut(
            found=[
                SameRow(
                    screen="SCR-002",
                    lines=[one, two],
                    problem="other_words",
                    change="Name the search field Search, as on SCR-001.",
                    on="what_it_does",
                ),
                SameRow(
                    screen="SCR-002",
                    lines=[999],
                    problem="other_words",
                    change="x",
                    on="what_it_does",
                ),
                SameRow(
                    screen="SCR-009",
                    lines=[one],
                    problem="missing_here",
                    change="x",
                    on="what_it_does",
                ),
                SameRow(
                    screen="SCR-002",
                    lines=[two],
                    problem="other_place",
                    change="x",
                    on="how_it_looks",
                ),
            ]
        )

    got = await review(book, Asked({SAME.id: answer}))
    [note] = got.notes
    assert (note.screen, note.half, note.source) == ("SCR-002", "works", "same")
    assert "SCR-001 input “Search”" in note.question and "change nothing" in note.question
    assert len(got.dropped) == 3


async def test_a_contradiction_is_rewritten_or_reported_by_where_the_fault_lies() -> None:
    book = sample()

    def answer(given: ClashIn) -> ClashOut:
        rule = _number(given.lines, "app", "at most two bookings")
        button = _number(given.lines, "SCR-002", "button “Book”")
        rows = [("screen", False), ("rule", False), ("screen", True)]
        return ClashOut(
            found=[
                ClashRow(
                    screen="SCR-002",
                    lines=[rule, button],
                    problem="breaks_a_rule",
                    change="Refuse the third booking and say why.",
                    fault_in=fault,  # type: ignore[arg-type]
                    only_the_person_can_decide=person,
                )
                for fault, person in rows
            ]
        )

    got = await review(book, Asked({CLASH.id: answer}))
    [note] = got.notes
    assert (note.screen, note.source) == ("SCR-002", "clash")
    assert [(d.cls, d.node, d.severity) for d in got.open] == [
        ("B", "RUL-001", "warning"),
        ("C", "SCR-002", "warning"),
    ]


async def test_a_thin_screen_asks_its_writer_and_an_invented_row_is_dropped() -> None:
    def answer(given: ThinIn) -> ThinOut:
        return ThinOut(
            found=[
                ThinRow(
                    screen="SCR-003",
                    about="SCR-003.rooms",
                    question="What stands there before it has loaded?",
                    kind="state",
                ),
                ThinRow(
                    screen="SCR-003", about="SCR-003.price", question="What price?", kind="value"
                ),
                ThinRow(screen="SCR-009", question="What is here?", kind="value"),
                ThinRow(screen="SCR-003", question="How are the rows arranged?", kind="look"),
            ]
        )

    got = await review(sample(), Asked({THIN.id: answer}))
    assert [(n.screen, n.half) for n in got.notes] == [
        ("SCR-003", "works"),
        ("SCR-003", "layouts"),
    ]
    assert len(got.dropped) == 2


async def test_what_a_plain_main_screen_may_get_is_decided_by_code() -> None:
    book = sample()
    assert "SCR-001" not in wanted(book)  # Verify added to it before
    book.work("SCR-001").handover.clear()
    layout = book.looks_of("SCR-002").layouts[0]
    layout.moves, layout.remembered_for = [], ""
    assert wanted(book) == {
        "SCR-001": ["first_screen"],
        "SCR-002": ["motion", "highlight", "effect"],
    }


async def test_suggestions_become_added_lines_without_quotes() -> None:
    book = sample()
    book.work("SCR-001").handover.clear()
    for z in book.looks_of("SCR-002").layouts[0].zones:
        z.parts = [p for p in z.parts if p.drawn_as != "picture"]

    def answer(given: EnrichIn) -> EnrichOut:
        return EnrichOut(
            found=[
                EnrichRow(
                    screen="SCR-001",
                    kind="first_screen",
                    add='Show the "next" booking on top.',
                    on="what_it_does",
                ),
                EnrichRow(
                    screen="SCR-002",
                    kind="picture",
                    add="A photo of the room.",
                    subject="a washing machine",
                    mood="bright",
                    search_words="laundry room",
                ),
                EnrichRow(screen="SCR-002", kind="motion", add="Bounce."),  # not asked for
                EnrichRow(
                    screen="SCR-002",
                    kind="picture",
                    add="See https://example.com",
                    subject="s",
                    search_words="s",
                ),
            ]
        )

    got = await review(book, Asked({ENRICH.id: answer}))
    assert [(n.screen, n.source) for n in got.notes] == [("SCR-001", "enrich")]
    assert [a.screen for a in got.added] == ["SCR-001", "SCR-002"]
    assert all(a.text.startswith("Added suggestion, ") and '"' not in a.text for a in got.added)
    assert len(got.dropped) == 2
    assert apply_review(book, got) == ["SCR-001", "SCR-002"]
    assert apply_review(book, got) == []
    ids = [x.id for x in book.work("SCR-001").handover]
    assert ids == ["SCR-001.v.1"]
    assert "SCR-001" not in wanted(book) and "SCR-002" not in wanted(book)


async def test_what_spec_left_open_is_asked_again_with_a_default() -> None:
    book = sample()
    book.work("SCR-003").still_open = ["May a booking be moved?"]
    [note] = (await review(book, Asked())).notes
    assert note.source == "left_open" and "normal app" in note.question


async def test_only_a_few_left_open_lines_reach_a_writer_the_critic_s_first() -> None:
    book = sample()
    book.work("SCR-003").still_open = [
        *(f"SCR-003: not said: q{n}: what then?" for n in range(20)),
        "May a booking be moved?",
    ]
    notes = (await review(book, Asked())).notes
    assert len(notes) == 6
    assert (
        "May a booking be moved?" in notes[0].question
        and notes[0].about == "May a booking be moved?"
    )


async def test_the_checklist_alone_never_writes_a_screen_again() -> None:
    book = sample()
    book.work("SCR-003").still_open = [f"SCR-003: not said: q{n}: what then?" for n in range(20)]
    assert (await review(book, Asked())).notes == []


async def test_a_button_that_says_nothing_is_asked_about_without_a_model() -> None:
    book = sample()
    works = next(w for w in book.works if w.actions)
    works.actions[0].does = "does it"

    async def nobody(call: Any, given: Any, *, order: str, about: Sequence[str] = ()) -> Any:
        return None

    notes = [n for n in (await review(book, nobody)).notes if n.source == "thin"]
    assert [n.screen for n in notes] == [works.id] and works.actions[0].id in notes[0].question


async def test_a_failed_call_is_not_checked_and_never_nothing_wrong() -> None:
    got = await review(sample(), Asked({CLASH.id: None}))
    assert got.not_checked == ["contradictions, part 1"]
    data = json.loads(book_verify_json(got.open, got.not_checked))
    assert data["schema"] == "spec.verify.v1"
    [row] = data["findings"]
    assert (row["severity"], row["cls"], row["node"]) == ("warning", "B", "APP")
    assert set(row) == {"severity", "cls", "node", "field", "reason", "change"}


async def test_one_call_gives_at_most_ten_findings() -> None:
    def answer(given: ThinIn) -> ThinOut:
        return ThinOut(
            found=[
                ThinRow(screen="SCR-003", question=f"Question {n}?", kind="value")
                for n in range(14)
            ]
        )

    got = await review(sample(), Asked({THIN.id: answer}))
    assert len(got.notes) == 10


def _large(screens: int) -> Book:
    book = sample()
    one, brief, looks = book.work("SCR-002"), book.brief("SCR-002"), book.looks_of("SCR-002")
    for n in range(4, screens + 1):
        new = f"SCR-{n:03d}"
        text = one.model_dump_json().replace("SCR-002", new)
        book.works.append(type(one).model_validate_json(text))
        book.briefs.append(brief.model_copy(update={"id": new, "main": False}))
        book.screen_looks.append(
            type(looks).model_validate_json(looks.model_dump_json().replace("SCR-002", new))
        )
        book.rules[0].screens.append(new)
    for w in book.works:
        w.job = "a long job " * 60
        w.moments *= 30
    return book


async def test_no_call_holds_more_than_its_budget() -> None:
    book = _large(30)
    ask = Asked()
    await review(book, ask)
    by_call: dict[str, int] = {}
    for call, given in ask.seen:
        by_call[call] = by_call.get(call, 0) + 1
        for name in ("lines", "sheets"):
            assert len(getattr(given, name, "")) <= facts.budget_chars() * 1.05, call
    assert by_call[THIN.id] > 1
    shown = [s for call, given in ask.seen if call == THIN.id for s in given.screens]
    assert sorted(shown) == sorted(w.id for w in book.works)


def test_the_calls_render_with_their_inputs_and_name_no_model() -> None:
    renderer = PromptRenderer()
    for call in CALLS:
        assert call.spec.route == "standard" and call.spec.reasoning_effort == "high"
        given = call.spec.input_model()
        got = renderer.render(call.spec, given)
        assert "Return ONE JSON object" in got.user and got.system.strip()
        assert call.fallback(given).found == []


def test_spec_finds_verify_for_books_by_its_entry_point() -> None:
    verifier = load_book_verifier()
    assert verifier is not None
    assert [c.id for c in verifier.calls] == [SAME.id, CLASH.id, THIN.id, ENRICH.id]


def test_an_empty_review_is_empty() -> None:
    assert BookReview().empty
