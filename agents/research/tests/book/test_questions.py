"""Step 5: every order becomes questions with searches; code decides how many and which searches may leave the machine."""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pytest
from support.book_run import open_run
from support.book_world import tool_shelf_export

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.orders import make_orders
from mde_research_agent.book.questions import allowances, ask, groups_of
from mde_research_agent.book.wording import QueryGate, language_of, place_of, words_of
from mde_research_agent.calls.base import RunResult
from mde_research_agent.calls.book.questions import (
    CALL_ID,
    MissingIn,
    QuestionOut,
    QuestionsIn,
    QuestionsOut,
    SearchOut,
)
from mde_research_agent.core.refused import names_refused
from mde_research_agent.domain.book_run import BookState, CastApp, Order, Question
from mde_research_agent.ports.search import SearchRequest


def begin(folder: Path, **more: Any) -> tuple[BookContext, BookState]:
    ctx = open_run(folder, **more)
    state = BookState(
        cast=[
            CastApp(id="X01", name="Shedshare", kind="rival", why="", help="https://help.shedshare.example/"),
            CastApp(id="X02", name="Borrowbee", kind="neighbour", why=""),
        ]
    )  # fmt: skip
    state.orders, state.stop = make_orders(ctx)
    return ctx, state


def answers(ctx: BookContext, *questions: QuestionOut) -> list[QuestionsIn]:
    """The model gives these questions in its first answer and none after it. Returns what it was asked."""
    seen: list[QuestionsIn] = []

    async def call(cs: Any, inp: Any, **more: Any) -> RunResult[Any]:
        assert cs.id == CALL_ID
        seen.append(inp)
        return RunResult(output=QuestionsOut(questions=list(questions) if len(seen) == 1 else []))

    ctx.call = call  # type: ignore[method-assign]
    return seen


def one(order: str, text: str, *searches: str, only_in: str = "", **more: Any) -> QuestionOut:
    rows = [SearchOut(query=s, family="help", only_in=only_in) for s in searches]
    return QuestionOut(
        orders=[order], view="user", text=text, searches=rows, settles=[], **more
    )  # fmt: skip


def of(questions: Sequence[Question], order: str) -> list[Question]:
    return [q for q in questions if order in q.orders]


async def test_every_order_every_guess_and_every_look_up_is_asked_about(tmp_path: Path) -> None:
    ctx, state = begin(tmp_path)
    questions = await ask(ctx, state, state.orders)
    assert [q.id for q in questions] == [f"q{n:03d}" for n in range(1, len(questions) + 1)]
    most = allowances(ctx, state.orders, 0)
    for o in state.orders:
        mine = of(questions, o.id)
        assert 1 <= len(mine) <= most[o.id], o.id
        for g in o.guesses:
            assert [q for q in mine if g.text.rstrip(".") in q.text], g.text
    assert of(questions, "L01")[0].text.startswith("For how many days")
    assert all(len(q.searches) <= ctx.limits.searches_per_question for q in questions)
    assert {q.view for q in questions} >= {"user", "other_side", "goes_wrong", "designer"}


async def test_no_question_and_no_search_carries_what_must_stay_here(tmp_path: Path) -> None:
    ctx, state = begin(tmp_path)
    questions = await ask(ctx, state, state.orders)
    for q in questions:
        assert not names_refused(q.text, ctx.pack.refused())
        for s in q.searches:
            assert ctx.pool.blocked(s.query) == "" and "corner" not in s.query.casefold()


async def test_what_the_model_forgets_is_filled_in_and_what_the_user_refused_is_dropped(
    tmp_path: Path,
) -> None:
    ctx, state = begin(tmp_path)
    answers(
        ctx,
        one("F02", "How does one borrow in one tap?", "borrow tool one tap help"),
        one("F02", "How do ratings of people work?", "how do ratings work in apps"),
        one("F99", "Something about nothing at all?", "nothing at all searched"),
    )
    questions = await ask(ctx, state, state.orders)
    assert questions[0].text == "How does one borrow in one tap?"
    assert [s.query for s in questions[0].searches] == ["borrow tool one tap help"]
    assert not [q for q in questions if "ratings" in q.text.casefold()]
    assert all(
        of(questions, o.id) for o in state.orders if o.kind != "look_up" or o.depth == "full"
    )
    assert [q for q in of(questions, "F02") if "3 tools" in q.text]  # its guessed figure


async def test_no_search_is_made_up_for_an_open_point_the_model_asked_nothing_about(
    tmp_path: Path,
) -> None:
    ctx, state = begin(tmp_path)
    opens = [o.id for o in state.orders if o.kind == "look_up" and o.depth == "short"]
    assert opens
    answers(ctx)
    questions = await ask(ctx, state, state.orders)
    assert not [o for o in opens if of(questions, o)]
    assert of(questions, "L01")  # a real look-up is never left out


async def test_a_question_whose_searches_are_all_refused_gets_those_of_the_pattern(
    tmp_path: Path,
) -> None:
    ctx, state = begin(tmp_path)
    answers(ctx, one("F02", "How does one borrow a thing?", "Corner Shed borrow tool", "stars for neighbours in apps"))  # fmt: skip
    first = (await ask(ctx, state, state.orders))[0]
    assert first.searches
    assert all("corner" not in s.query.casefold() for s in first.searches)


async def test_a_search_inside_one_help_centre_keeps_its_address(tmp_path: Path) -> None:
    ctx, state = begin(tmp_path)
    answers(
        ctx,
        one("F02", "How does one borrow there?", "borrow tool steps button", only_in="X01"),
        one("F03", "How does one bring it back there?", "return tool hook button", only_in="X02"),
    )
    first, second, *_ = await ask(ctx, state, state.orders)
    assert first.searches[0].site == "help.shedshare.example"
    assert second.searches[0].site == ""  # no help centre is known


async def test_the_place_goes_only_into_searches_whose_answer_depends_on_it(tmp_path: Path) -> None:
    export = tool_shelf_export()
    pack = export["brief"]["package"]
    pack["app"]["place"] = {"text": "One street in Porto, Portugal.", "mark": "said"}
    pack["look_ups"][0]["here"] = "Portugal"
    ctx, state = begin(tmp_path, export=export)
    questions = await ask(ctx, state, state.orders)
    look_up = of(questions, "L01")
    assert any("portugal" in s.query.casefold() and s.place for q in look_up for s in q.searches)
    others = [s for q in questions if "L01" not in q.orders for s in q.searches]
    assert not [s for s in others if "portugal" in s.query.casefold() or s.place]
    lk = state.order("L01")
    assert lk is not None and place_of(ctx, lk) == "Portugal"


async def test_an_open_place_is_asked_without_a_place(tmp_path: Path) -> None:
    ctx, state = begin(tmp_path)
    lk = state.order("L01")
    assert lk is not None and place_of(ctx, lk) == ""
    questions = await ask(ctx, state, state.orders)
    assert not [s for q in questions for s in q.searches if s.place]


def test_fewer_searches_mean_fewer_questions_but_nobody_goes_without(tmp_path: Path) -> None:
    ctx, state = begin(tmp_path)
    rich, poor = allowances(ctx, state.orders, 100), allowances(ctx, state.orders, 140)
    assert sum(poor.values()) < sum(rich.values())
    assert min(poor.values()) >= 1
    assert rich["S01"] > rich["S04"]


def test_related_orders_share_a_call_and_whole_app_orders_stand_alone(tmp_path: Path) -> None:
    _, state = begin(tmp_path)
    state.order("L01").place_matters = True  # type: ignore[union-attr]
    groups = [[o.id for o in g] for g in groups_of(state.orders, 6)]
    assert sorted(n for g in groups for n in g) == sorted(o.id for o in state.orders)
    assert all(len(g) <= 6 for g in groups)
    for alone in ("look", "content", "hints", "L01"):
        assert [alone] in groups
    assert {"F02", "S02"} <= set(next(g for g in groups if "F02" in g))


async def test_a_gap_round_asks_only_for_what_is_missing_and_counts_on(tmp_path: Path) -> None:
    ctx, state = begin(tmp_path)
    state.questions = await ask(ctx, state, state.orders)
    seen = answers(ctx, one("S02", "What stands under the photo?", "tool page below photo order"))
    more = await ask(
        ctx, state, state.orders, missing=[MissingIn(order="S02", text="What stands under the photo?")], round_=1
    )  # fmt: skip
    assert [o.id for o in seen[0].orders] == ["S02"]
    assert [(q.id, q.round, q.orders) for q in more] == [
        (f"q{len(state.questions) + 1:03d}", 1, ["S02"])
    ]


async def test_the_same_state_gives_the_same_prompts_and_questions(tmp_path: Path) -> None:
    made = []
    for name in ("a", "b"):
        ctx, state = begin(tmp_path / name)
        questions = await ask(ctx, state, state.orders)
        made.append(([q.model_dump() for q in questions], sorted(p.name for p in (ctx.folder / "calls").iterdir())))  # fmt: skip
    assert made[0] == made[1]


async def test_searches_of_these_questions_do_not_change_the_plan_of_a_run_that_goes_on(
    tmp_path: Path,
) -> None:
    ctx, state = begin(tmp_path)
    first = await ask(ctx, state, state.orders)
    for q in first[:20]:
        for s in q.searches:
            await ctx.pool.search(SearchRequest(query=s.query), family=s.family, question=q.id)
    again = await ask(ctx, state, state.orders)
    assert again == first


# --- the gate ----------------------------------------------------------------------------------------------------------
@pytest.mark.parametrize(
    ("query", "why"),
    [
        ("tool", "too_short"),
        ("how to borrow " + "a very long wording " * 5, "too_long"),
        ("Corner Shed borrow tools app", "private_term"),
        ("stars for neighbours sharing app", "refused"),
        ("borrow tools app privacy policy law", "left_out"),
        ("tool borrow apps", "double"),
    ],
)
def test_the_gate_says_why_a_search_stays_here(tmp_path: Path, query: str, why: str) -> None:
    ctx, state = begin(tmp_path)
    gate = QueryGate.after(ctx, ["borrow tool app"])
    assert gate(query, [state.orders[0]]) == ""
    assert list(gate.refused) == [why]


def test_the_gate_takes_quotation_marks_and_the_place_out(tmp_path: Path) -> None:
    export = tool_shelf_export()
    export["brief"]["package"]["app"]["place"] = {"text": "One street in Porto, Portugal.", "mark": "said"}  # fmt: skip
    ctx, state = begin(tmp_path, export=export)
    gate = QueryGate.after(ctx, [])
    assert gate('borrow "power tools" Porto app', [state.orders[0]]) == "borrow power tools app"


def test_a_look_up_may_ask_about_a_topic_the_sheets_leave_out(tmp_path: Path) -> None:
    ctx, _ = begin(tmp_path)
    lk = Order(id="L09", kind="look_up", name="Which law applies?")
    assert QueryGate.after(ctx, [])("borrow tools app privacy law", [lk])


# --- words ---------------------------------------------------------------------------------------------------------------
def test_search_words_are_content_words_of_the_order(tmp_path: Path) -> None:
    ctx, state = begin(tmp_path)
    words = words_of(ctx, state.order("F02") or state.orders[0])  # type: ignore[arg-type]
    assert "borrow" in words.split() and "tool" in words.split()
    assert not {"a", "and", "it"} & set(words.split())


@pytest.mark.parametrize(
    ("text", "code"),
    [
        ("How long is a loan and when do I have to bring it back to the shed", "en"),
        ("Wie lange kann ich das Werkzeug behalten und wann muss es zurück sein", "de"),
        ("Κάθε μέλος μπορεί να δανειστεί έως 2 εργαλεία για 10 ημέρες.", "el"),
        ("12345 67890", ""),
        (
            "Bokningssystem för tvättstugan i er förening. Boende bokar tid i mobilen och ser direkt vilka tider som är lediga. "
            "Ingen app att installera, alla får en länk och en kod.",
            "sv",
        ),
        ("Vaskerom borettslag kalender beboere reservere maskin tidspunkt ledig oversikt", ""),
    ],
)
def test_the_language_of_a_page_by_its_script_and_its_small_words(text: str, code: str) -> None:
    assert language_of(text) == code


async def test_a_screen_and_its_feature_that_ask_the_same_share_one_question(
    tmp_path: Path,
) -> None:
    ctx, state = begin(tmp_path)
    same = "How far away may a tool be before nobody fetches it any more?"
    answers(
        ctx,
        one("F01", same, "tool distance walk neighbours limit"),
        one("S01", same.replace("any more?", "?"), "tool distance walk neighbours limit"),
    )
    questions = await ask(ctx, state, state.orders)
    [asked] = [q for q in questions if q.text.startswith("How far away may a tool be")]
    assert set(asked.orders) >= {"F01", "S01"} and asked.searches
