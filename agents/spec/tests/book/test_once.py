"""Two settle orders that settled the same thing: code finds them, an answer says what stays, nothing gets lost."""

from __future__ import annotations

import asyncio

from mde_spec_agent.lanes.book.backbone_once import alike, gone, settle_once
from mde_spec_agent.lanes.book.settle_join.schema import JoinRow, SettleJoinIn, SettleJoinOut
from mde_spec_agent.lanes.book.settle_join.spec import CALL, every_pair
from mde_spec_core.book.works import Decision, Rule


def decision(question: str, text: str, *lines: str, **more) -> Decision:
    return Decision(id="", question=question, decision=text, from_lines=list(lines), reason="because", **more)  # fmt: skip


def orders():
    grey = decision("Is the call button grey without a number?", "The call button is grey and says that no number is saved.", "FTR-001.what_if.1", about=["SCR-001"], show=True)  # fmt: skip
    away = decision("Is the call button there without a number?", "The call button is not there as long as no number is saved.", "FTR-002.what_if.1", about=["SCR-002"])  # fmt: skip
    twice = Rule(id="", text="The same touch that arrives twice counts once.", screens=["SCR-001"], from_lines=["FTR-001.follows.1"])  # fmt: skip
    colour = decision("Which day does the list open on?", "On the day of today, also after midnight.", "FTR-002.sees.1")  # fmt: skip
    # with a handful of texts no word is rare: a real order has twenty of them
    more = ("bread picture frame", "weather map wind", "helper leaves shop", "price money coin", "letters size grows", "clock noon midnight", "photo camera light", "phone lost stolen")  # fmt: skip
    rest = [decision(f"What about {x}?", f"Then {x} stays.", f"FTR-003.sees.{n}") for n, x in enumerate(more)]  # fmt: skip
    return [[grey, twice, *rest[:4]], [away, colour, *rest[4:]]]


def test_only_what_sounds_alike_across_orders_is_asked_about():
    first, second = orders()
    assert alike([first, second], 0.3, 30) == [(first[0], second[0])]
    assert alike([[*first, *second]], 0.3, 30) == []  # one order does not contradict itself
    assert alike([first, second], 0.3, 0) == [] and alike([], 0.3, 30) == []


def test_the_same_lines_bring_two_texts_together_that_share_few_words():
    first, second = orders()
    left = decision("Which loaf goes first?", "Sliced.", "ENT-002.detail.2", "RUL-015")
    kept = decision("Of two in one bag, what remains?", "That cut one.", "RUL-015", "ENT-002.detail.2")  # fmt: skip
    found = alike([[*first, left], [*second, kept]], 0.35, 30)
    assert (left, kept) in found


def test_a_contradiction_leaves_one_record_with_the_lines_of_both(small, open_book):
    first, second = orders()
    second[0].stand_in = "The button is grey."

    def answer(given: SettleJoinIn) -> SettleJoinOut:
        assert given.pairs[0] == "P1 S1 S2" and "Until then: The button is grey." in given.texts
        row = JoinRow(texts=["S1", "S2"], verdict="contradiction", keep="S2", text="Without a number the button is not there.", until_then="The button is not there.", reason="A button that can do nothing is in the way.")  # fmt: skip
        return SettleJoinOut(joins=[row], different=[x.split()[0] for x in given.pairs[1:]])

    run = open_book(small, answers={CALL.id: answer})
    asyncio.run(settle_once(run, [first, second]))
    grey, away = first[0], second[0]
    assert gone(grey) and not gone(away) and not gone(first[1])
    assert away.decision == "Without a number the button is not there." and away.show
    assert away.question == "Is the call button there without a number?"
    assert away.stand_in == "The button is not there."
    assert away.from_lines == ["FTR-002.what_if.1", "FTR-001.what_if.1"]
    assert away.about == ["SCR-002", "SCR-001"] and away.reason.startswith("A button")


def test_one_sentence_changes_and_both_stay(small, open_book):
    first, second = orders()

    def answer(given: SettleJoinIn) -> SettleJoinOut:
        row = JoinRow(texts=["S1"], verdict="changed", keep="S1", text="The button is not there.", reason="S2 is approved.")  # fmt: skip
        return SettleJoinOut(joins=[row], different=[x.split()[0] for x in given.pairs])

    run = open_book(small, answers={CALL.id: answer})
    asyncio.run(settle_once(run, [first, second]))
    assert first[0].decision == "The button is not there." and not gone(second[0])
    assert first[0].from_lines == ["FTR-001.what_if.1"]


def test_an_answer_has_to_speak_about_every_pair():
    given = SettleJoinIn(pairs=["P1 S1 S2", "P2 S1 S3"])
    wrong = SettleJoinOut(joins=[JoinRow(texts=["S1", "S2"], verdict="same", keep="S9")])
    assert every_pair(given, wrong) == [
        "S1 S2: keep has to be one of its texts",
        "P2 has no answer: join its texts or put it into different",
    ]
    three = SettleJoinOut(joins=[JoinRow(texts=["S1", "S2", "S3"], verdict="same", keep="S1")])
    assert every_pair(given, three) == []
    assert every_pair(given, CALL.fallback(given)) == []
    alone = SettleJoinOut(joins=[JoinRow(texts=["S1"], verdict="changed", keep="S1")], different=["P1", "P2"])  # fmt: skip
    assert len(every_pair(given, alone)) == 2  # no reason and no new wording
