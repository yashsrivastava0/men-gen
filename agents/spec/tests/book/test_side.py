"""The sheets beside the screens: paths, messages, pretend data, words and the page, offline and with scripted answers."""

from __future__ import annotations

import asyncio
import json
import re
from pathlib import Path
from typing import Any

from evals.spec_book import five_apps
from mde_llm_gateway.render import PromptRenderer
from mde_spec_agent.lanes.book import (
    side_messages,
    side_page,
    side_paths,
    side_pretend,
    side_words,
    step_connect,
    step_side,
)
from mde_spec_agent.lanes.book.messages.mock import STAND_IN
from mde_spec_agent.lanes.book.messages.schema import MessagesOut
from mde_spec_agent.lanes.book.paths.schema import PathsIn, PathsOut
from mde_spec_agent.lanes.book.paths.spec import CALL as PATHS
from mde_spec_agent.lanes.book.pretend_data.schema import PretendDataOut
from mde_spec_agent.lanes.book.words.schema import WordRow, WordsIn, WordsOut
from mde_spec_agent.lanes.book.words.spec import CALL as WORDS
from mde_spec_agent.lanes.book.words.spec import whole
from mde_spec_core.book import CheckInput, dumps
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.screens import Action, ScreenWorks
from mde_spec_core.book.texts import texts_of
from mde_spec_core.book.works import DataField, Thing

BAKERY = (
    Path(__file__).resolve().parents[4] / "docs/compass/outputs/stand-in-package-medium-bakery.json"
)


def go(work):
    return asyncio.run(work)


def render(call: Any, given: Any) -> str:
    out = PromptRenderer(max_untrusted_chars=120_000).render(call.spec, given)
    return out.system + out.user


def _sheet() -> ScreenWorks:
    return ScreenWorks(
        id="SCR-001",
        job="Pick a time.",
        first_question="When is one free?",
        actions=[
            Action(id="SCR-001.book", label="Book it", does="books", says="Booked for {time}.")
        ],
    )


def test_the_baseline_paths_say_only_what_the_package_says(small, open_book):
    run = open_book(small)
    go(side_paths.write(run))
    path = run.book.paths[0]
    lines = {x.id: x for x in run.book.lines}
    assert path.branches and [b.case for b in path.branches] == ["somebody else was faster"]
    assert path.branches[0].way_out == lines["FLW-001.what_if.1"].text
    assert path.done_when[0].text == lines["FLW-001.done_when.1"].text
    assert not path.starts and not run.book.flags


def _answer(given: PathsIn) -> PathsOut:
    base = PATHS.fallback(given)
    for row in base.paths:
        row.starts = "A person opens the app."
    base.steps.insert(1, base.steps[0].model_copy(update={"package_step": 0, "does": "chooses", "reason": "a time must be chosen"}))  # fmt: skip
    base.branches.append(
        base.branches[0].model_copy(
            update={
                "case": "no connection",
                "way_out": "Nothing is sent.",
                "at": 1,
                "from_lines": [],
                "origin": "decided",
                "reason": "phones lose connection",
                "leads_to": "SCR-001",
            }
        )  # fmt: skip
    )
    return base


def test_branches_and_added_steps_become_records_with_decisions(small, open_book):
    run = open_book(small, answers={PATHS.id: _answer})
    go(side_paths.write(run, ids={"FLW-001"}))
    path = run.book.paths[0]
    assert [b.id for b in path.branches] == ["FLW-001.b1", "FLW-001.b2"]
    assert path.branches[1].origin == "decided" and path.branches[1].leads_to == "SCR-001"
    assert len(path.steps) == 4
    assert any("added" in d.decision for d in run.book.decisions)
    again = dumps(run.book)
    go(side_paths.write(run, ids={"FLW-001"}))
    assert dumps(run.book) == again  # the same input, the same bytes


def test_a_wrong_path_answer_is_told_what_is_wrong(small, open_book):
    run = open_book(small)
    given = side_paths._given(run, [run.book.paths[0]])
    out = PATHS.fallback(given)
    out.steps.pop(0)
    out.steps[0].screen = "SCR-099"
    out.branches.clear()
    said = " ".join(e for v in PATHS.validators for e in v(given, out))
    assert "in its order" in said and "SCR-099" in said and "not_needed" in said
    assert "THE PATHS" in render(PATHS, given) and "somebody else was faster" in render(
        PATHS, given
    )


def test_screens_no_path_walks_become_decisions(small, open_book):
    run = open_book(small)
    side_paths.gaps(run)
    about = {a for d in run.book.decisions for a in d.about}
    assert "SCR-004" in about and "SCR-001" not in about
    assert len({d.id for d in run.book.decisions}) == len(run.book.decisions)
    side_paths.gaps(run)
    assert len({tuple(d.about) for d in run.book.decisions}) == len(run.book.decisions)


def test_messages_keep_the_package_text_and_say_what_if_refused(small, open_book):
    run = open_book(small)
    go(side_messages.write(run))
    one = run.book.messages[0]
    assert one.text == "Your machine is free at 10:00." and one.if_refused == STAND_IN
    part = run.book.phone[0]
    assert part.ability == "push_remote" and part.link.startswith("https://docs.expo.dev")
    assert part.read_on and not run.book.flags


def test_what_expo_cannot_do_is_said_and_shown(small, open_book):
    def answer(given):
        base = MessagesOut.model_validate(
            {
                "cannot": [],
                "phone": [
                    {
                        "ability": "real_time_game_engine",
                        "asked_when": "",
                        "asks_with": "",
                        "if_refused": "",
                        "iphone": "",
                        "android": "",
                        "expo_part": "",
                    }
                ],
            }  # fmt: skip
        )
        return base

    run = open_book(small, answers={"spec.book.messages": answer})
    go(side_messages.write(run))
    shown = [d for d in run.book.decisions if d.show]
    assert shown and shown[0].kind == "cannot_work" and "Expo cannot" in shown[0].reason


def _arabic(given: WordsIn) -> WordsOut:
    rows = [json.loads(x) for x in given.texts.splitlines()]
    out = []
    for r in rows:
        for code in given.codes:
            text = r["text"] if code == given.codes[0] else "نص " + " ".join(f"{{{p}}}" for p in re.findall(r"\{(\w+)\}", r["text"]))  # fmt: skip
            digits = re.findall(r"\d+", r["text"])
            out.append({"key": r["key"], "language": code, "text": " ".join([text, *digits]) if code != given.codes[0] else text})  # fmt: skip
    return WordsOut.model_validate({"words": out})


def test_every_text_in_every_language_with_right_to_left_named(open_book):
    export = five_apps.FIVE["one-verse"]()
    run = open_book(export, answers={WORDS.id: _arabic})
    run.book.meta.languages = ["ar", "en"]
    run.book.works = [_sheet()]
    go(side_words.write(run))
    drafts = texts_of(run.book)
    assert drafts and len(run.book.words) == 2 * len(drafts)
    assert {w.language for w in run.book.words} == {"ar", "en"}
    prompt = render(WORDS, run.ctx.runner.given[-1])
    assert "Arabic (ar, right to left)" in prompt and "Book it" in prompt
    assert run_checks(CheckInput(book=run.book), [14]) == []


def test_words_that_lose_a_placeholder_or_a_row_are_sent_back(small, open_book):
    run = open_book(small)
    run.book.meta.languages = ["en", "de"]
    run.book.works = [_sheet()]
    given = side_words._given(run, texts_of(run.book), "")
    out = _arabic(given)
    for w in out.words:
        if w.language == "de":
            w.text = "ohne Platzhalter"
    out.words.pop()
    said = " ".join(WORDS.validators[0](given, out))
    assert "placeholders" in said and "missing" in said
    assert len("".join(WORDS.validators[0](given, _arabic(given)))) == 0


def test_the_baseline_translates_nothing_and_the_check_says_so(small, open_book):
    run = open_book(small)
    run.book.meta.languages = ["en", "de"]
    run.book.works = [_sheet()]
    go(side_words.write(run))
    assert {w.language for w in run.book.words} == {"en"}
    assert any("missing in de" in f.what for f in run_checks(CheckInput(book=run.book), [14]))


def test_an_unchanged_draft_keeps_its_words_after_a_change(small, open_book):
    run = open_book(small, answers={WORDS.id: _arabic})
    run.book.meta.languages = ["en", "de"]
    run.book.works = [_sheet()]
    go(side_words.write(run))
    later = open_book(small, previous=dumps(run.book))
    later.book.meta.languages = ["en", "de"]
    later.book.works = [_sheet()]
    go(side_words.write(later))
    assert later.ctx.runner.asked == [] and later.book.words == run.book.words


def test_a_sheet_mended_after_the_words_gets_new_words_only_for_what_changed(small, open_book):
    """The checks send a sheet back after the texts were worded; what it says then was shown with the old words."""
    run = open_book(small, answers={WORDS.id: _arabic})
    run.book.meta.languages = ["en", "de"]
    run.book.works = [_sheet()]
    go(side_words.write(run))
    before, asked = {(w.key, w.language): w for w in run.book.words}, len(run.ctx.runner.asked)
    run.book.works[0].actions[0].says = "Quite another sentence."
    go(side_words.write(run, round=2))
    now = {(w.key, w.language): w for w in run.book.words}
    changed = {key for key, _ in now if now[key, "en"] != before.get((key, "en"))}
    assert len(run.ctx.runner.asked) == asked + 1 and len(changed) == 1
    assert all(now[k].draft == "Quite another sentence." for k in now if k[0] in changed)
    go(side_words.write(run, round=2))
    assert len(run.ctx.runner.asked) == asked + 1  # nothing left to word


THING = Thing(
    id="ENT-001",
    name="Booking",
    label="Booking",
    means="a booked time",
    screens=["SCR-001"],
    fields=[
        DataField(id="ENT-001.id", name="id", type="id", means="number"),
        DataField(id="ENT-001.day", name="day", type="date", means="which day"),
        DataField(id="ENT-001.lines", name="lines", type="list", means="rows"),
        DataField(
            id="ENT-001.total",
            name="total",
            type="money",
            means="sum",
            formula="sum(lines.quantity * lines.price)",
        ),  # fmt: skip
    ],
)


def test_pretend_data_fits_and_code_recalculates_the_sum(small, open_book):
    def answer(given):
        values = {"id": "booking-1", "day": "2027-01-05", "total": 5, "lines": [{"quantity": 2, "price": 30}]}  # fmt: skip
        return PretendDataOut.model_validate(
            {
                "rows": [{"thing": "Booking", "set": "typical", "values": json.dumps(values)}],
                "recipes": [{"thing": "Booking", "more": "Copy one.", "empty": "None yet."}],
            }  # fmt: skip
        )

    run = open_book(small, answers={"spec.book.pretend_data": answer})
    run.book.things = [THING]
    go(side_pretend.write(run))
    assert run.book.pretend[0].values["total"] == 60
    assert run_checks(CheckInput(book=run.book), [16]) == []
    base = open_book(small)
    base.book.things = [THING]
    go(side_pretend.write(base))
    assert run_checks(CheckInput(book=base.book), [16]) == []
    assert [r.set for r in base.book.pretend] == ["typical", "typical", "broken"]


def test_the_page_offers_only_what_fits_and_is_not_refused(small, open_book, research_file: Path):
    run = open_book(small, research=research_file)
    go(side_page.write(run))
    assert [o.title for o in run.book.offers] == ["Swap a time"]
    offer = run.book.offers[0]
    assert offer.id == "OFF-01" and offer.origin == "found" and offer.about
    assert (
        run.book.page.will_be_built and "did not answer" in run.book.page.research_note
    )  # a hole is said
    bare = open_book(small)
    go(side_page.write(bare))
    assert bare.book.page.research_note and not bare.book.offers


def test_an_empty_app_is_no_crash(small, open_book):
    run = open_book(small, only=("SCR-404",))
    go(step_side.side_step(run.ctx))
    go(step_side.words_step(run.ctx))
    go(step_connect.page_step(run.ctx))


def test_the_real_package_runs_through_the_side_step(open_book):
    run = open_book(json.loads(BAKERY.read_text(encoding="utf-8")))
    go(step_side.side_step(run.ctx))
    assert not run.book.flags
    assert all(p.done_when or p.branches for p in run.book.paths)
    assert {m.channel for m in run.book.messages} == {"push", "text message"}
    assert run_checks(CheckInput(book=run.book), [14, 15, 16]) == []
    assert run.book.phone[0].link


def test_a_placeholder_may_take_the_place_of_an_example_and_nothing_else():
    rows = [
        {"key": "a.b", "kind": "text", "where": "SCR-001.b", "text": "Ordering for {day} is closed."},
        {"key": "a.c", "kind": "text", "where": "SCR-001.c", "text": "Your order for Friday stays."},
    ]  # fmt: skip
    given = WordsIn(texts="\n".join(map(json.dumps, rows)), keys=["a.b", "a.c"], codes=["en", "de"])

    def said(b: str, c: str, c_de: str) -> list[str]:
        words = [("a.b", "en", b), ("a.b", "de", "Bestellen für {day} ist zu."), ("a.c", "en", c), ("a.c", "de", c_de)]  # fmt: skip
        return whole(given, WordsOut(words=[WordRow(key=k, language=x, text=t) for k, x, t in words]))  # fmt: skip

    good = "Your order for {day} stays."
    assert said(rows[0]["text"], good, "Ihre Bestellung für {day} bleibt.") == []
    assert "a.c [de]" in said(rows[0]["text"], good, "Ihre Bestellung bleibt.")[0]
    assert (
        "a.c [en]" in said(rows[0]["text"], "Your order for {when} stays.", "Ihre für {when}.")[0]
    )
    assert "a.b [en]" in said("Ordering is closed.", rows[1]["text"], "Sie bleibt.")[0]
