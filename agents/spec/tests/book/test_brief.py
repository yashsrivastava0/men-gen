"""Step 2: every line of a screen is loosened without a loss, every line of a feature has a place, what is open is settled."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
from typing import Any

import pytest

from evals.spec_book import mock_inputs
from mde_llm_gateway.render import PromptRenderer
from mde_spec_agent.lanes.book import backbone_brief as step
from mde_spec_agent.lanes.book.backbone_keep import give_ids
from mde_spec_agent.lanes.book.backbone_links import Links, even
from mde_spec_agent.lanes.book.backbone_text import (
    camel,
    figures,
    given_lines,
    kebab,
    pascal,
    route_path,
    server_path,
    snake,
)
from mde_spec_agent.lanes.book.loosen.mock import handle as loosen_baseline
from mde_spec_agent.lanes.book.loosen.schema import DropRow, FactRow, FormRow, LoosenOut
from mde_spec_agent.lanes.book.loosen.spec import CALL as LOOSEN
from mde_spec_agent.lanes.book.loosen.spec import every_screen, lost_lines, nothing_lost
from mde_spec_agent.lanes.book.settle.mock import handle as settle_baseline
from mde_spec_agent.lanes.book.settle.schema import AddedFactRow, DecisionRow, NewRuleRow, SettleOut
from mde_spec_agent.lanes.book.settle.spec import CALL as SETTLE
from mde_spec_agent.lanes.book.settle.spec import (
    every_line,
    says_something,
    what_does_not_work_says_what_it_was,
)
from mde_spec_core.book import CheckInput, Finding, dumps
from mde_spec_core.book.checks import run_checks

OUTPUTS = Path(__file__).resolve().parents[4] / "evals" / "spec_book" / "packages"
MINE = ("SCR", "FTR", "RR", "NICHE", "APP", "GROUP", "SERVICE", "OFFLINE", "CHK")


def go(work):
    return asyncio.run(work)


def real(name: str):
    return json.loads((OUTPUTS / f"{name}.json").read_text(encoding="utf-8"))


def unused(run) -> list[str]:
    found = run_checks(CheckInput(book=run.book), [1])
    return [f.where for f in found if f.where.startswith(MINE)]


# --------------------------------------------------------------------------------------------------- names and lines
def test_names_are_written_as_code_writes_them():
    assert snake("who ordered, and the name for the bag") == "who_ordered_name_bag"
    assert (pascal("things on the shelf"), pascal("ShelfPlace")) == ("ThingsShelf", "ShelfPlace")
    assert (camel("takeItem"), camel("Take it back now")) == ("takeItem", "takeBackNow")
    assert (kebab("My own things"), snake("3 days")) == ("my-own-things", "n_3_days")
    assert route_path("/Items/{itemId}/edit") == "/items/:item_id/edit"
    assert server_path("items/:item_id/") == "/items/{item_id}"


def test_a_shown_line_is_read_back():
    text = (
        "== SCR-001 Shelf\n"
        "SCR-001.action.1 [usual] Take it: Takes the thing: it is yours. -> SCR-002 or SCR-003 (WRD-001, WRD-002)\n"
        "SCR-001.shows.1 [guess] Two: a and b\nsecond half (guessed because (well))\n"
    )
    a, b = given_lines(text)
    assert (a.case, a.text, a.to, a.words) == ("Take it", "Takes the thing: it is yours.", ("SCR-002", "SCR-003"), ("WRD-001", "WRD-002"))  # fmt: skip
    assert (b.case, b.text, b.kind, b.record) == (
        "",
        "Two: a and b second half",
        "shows",
        "SCR-001",
    )
    assert figures("SCR-003.shows.2 at 19:59, 4.80 for 2") == ["19:59", "4.80", "2"]


# ------------------------------------------------------------------------------------------------------- without a model
@pytest.mark.parametrize("name", ["small", "small-moving", "medium-bakery", "big"])
def test_without_a_model_every_line_still_has_a_place(name: str, small, open_book):
    export = small if name == "small" else mock_inputs.big(60) if name == "big" else real(name)
    run = open_book(export)
    go(step.both(run))
    assert unused(run) == [] and run.book.flags == []
    for b in run.book.briefs:
        assert b.facts and b.facts[0].topic == "job" and b.kind and b.family == b.kind
        assert [f.id for f in b.facts] == list(dict.fromkeys(f.id for f in b.facts))
    points = {p.id for p in run.book.open_points}
    assert points <= {n for d in run.book.decisions for n in d.from_lines}
    again = open_book(export)
    go(step.both(again))
    assert dumps(again.book) == dumps(run.book)


def test_an_empty_package_part_breaks_nothing(open_book):
    package = mock_inputs.small_package()
    for part in ("features", "things", "open_points", "look_ups", "rules", "messages", "paths"):
        package[part] = []
    for s in package["screens"]:
        s["features"] = []
    run = open_book(mock_inputs.export_with(package))
    go(step.both(run))
    assert run.book.decisions == [] and all(b.facts for b in run.book.briefs)


# ------------------------------------------------------------------------------------------------------------- loosen
def loosened(given):
    """The baseline, with one line split the way a good writer does it."""
    out = loosen_baseline(given)
    out.facts = [f for f in out.facts if "SCR-001.shows.2" not in f.from_lines]
    if "SCR-001.shows.2" in given.screens:
        out.facts.append(FactRow(screen="SCR-001", topic="shows", text="For each time one sees whether it is free or which flat has it.", from_lines=["SCR-001.shows.2", "WRD-001"]))  # fmt: skip
        out.forms.append(FormRow(screen="SCR-001", text="a row for each time, the hour left", from_lines=["SCR-001.shows.2"]))  # fmt: skip
    for k in out.kinds:
        k.kind = "calendar" if k.screen == "SCR-001" else k.kind
    return out


def test_fact_and_form_go_into_different_halves(small, open_book):
    run = open_book(small, answers={LOOSEN.id: loosened})
    go(step.both(run))
    b = run.book.brief("SCR-001")
    fact = next(f for f in b.facts if "SCR-001.shows.2" in f.from_lines)
    assert fact.origin == "said" and "row" not in fact.text and fact.id.startswith("SCR-001.f.")
    assert [(f.id, f.origin) for f in b.forms] == [("SCR-001.o.1", "said")]
    assert (b.kind, b.family) == ("calendar", "calendar")
    assert run.book.flags == [] and unused(run) == []


def test_a_forgotten_line_comes_back_whole_and_many_are_asked_again(small, open_book):
    def forgetful(given):
        out = loosened(given)
        out.facts = [f for f in out.facts if "SCR-003.action.1" not in f.from_lines]
        return out

    run = open_book(small, answers={LOOSEN.id: forgetful})
    go(step.both(run))
    back = [f for f in run.book.brief("SCR-003").facts if "SCR-003.action.1" in f.from_lines]
    assert back and "Asks once" in back[0].text
    given = run.ctx.runner.given[0]
    assert nothing_lost(given, forgetful(given)) == []  # one line: code repairs it
    assert len(nothing_lost(given, LoosenOut())) > 10


def test_a_number_must_not_get_lost_but_a_quoted_example_is_none(small, open_book):
    run = open_book(small)
    run.book.line("SCR-002.shows.1").text = "The machine, and at most 14 days."
    given = step._loosen_in(run, [run.book.brief("SCR-002")], [])
    out = loosen_baseline(given)
    assert lost_lines(given, out) == {}
    fact = next(f for f in out.facts if "SCR-002.shows.1" in f.from_lines)
    fact.text = "The machine and the days."
    assert list(lost_lines(given, out)) == ["SCR-002.shows.1"]
    quoted = next(f for f in out.facts if "SCR-002.special.2" in f.from_lines)
    quoted.text = (
        "The limit is said."  # “You have 2 times ahead already.” is an example of a sentence
    )
    assert "SCR-002.special.2" not in lost_lines(given, out)


def test_a_kind_outside_the_list_and_a_foreign_screen_are_named(small, open_book):
    run = open_book(small)
    given = step._loosen_in(run, run.book.briefs[:1], [])
    out = loosen_baseline(given)
    assert every_screen(given, out) == []
    out.kinds[0].kind = "poster"
    out.facts.append(FactRow(screen="SCR-009", topic="shows", text="x", from_lines=[]))
    said = " | ".join(every_screen(given, out))
    assert "'poster' is no kind" in said and "SCR-009 was not asked for" in said


def test_a_said_line_cannot_be_dropped(small, open_book):
    run = open_book(small)
    given = step._loosen_in(run, run.book.briefs[:1], [])
    out = loosen_baseline(given)
    out.facts = [f for f in out.facts if not {"SCR-001.shows.1", "SCR-001.shows.2"} & set(f.from_lines)]  # fmt: skip
    out.not_needed = [DropRow(lines=["SCR-001.shows.1", "SCR-001.shows.2"], because="form")]
    assert list(lost_lines(given, out)) == ["SCR-001.shows.2"]


# ------------------------------------------------------------------------------------------------------------- settle
def settled(given):
    out = settle_baseline(given)
    out.decisions.append(DecisionRow(kind="cannot_work", question="Is the owner of a booking told when the machine breaks?", decision="A message goes out once; My times shows it too.", about=["SCR-003", "ENT-002", "SCR-999"], from_lines=["ENT-002.state.2"], origin="decided", reason="Nobody knows whether a message was read.", was="Who had booked it is told."))  # fmt: skip
    out.decisions.append(DecisionRow(kind="gap", question="What if two book the same time at the same moment?", decision="The first one that arrives has it.", about=["SCR-002"], from_lines=[], origin="decided", reason="One machine, one booking."))  # fmt: skip
    out.rules.append(NewRuleRow(text="The code is the same for all 24 flats.", screens=["SCR-004", "SCR-999"], from_lines=["FTR-002.sentence.1"]))  # fmt: skip
    out.facts.append(AddedFactRow(screen="SCR-004", topic="rule", text="The code is typed only once on a phone.", from_lines=["FTR-002.sentence.1"]))  # fmt: skip
    return out


def test_decisions_rules_and_facts_become_records(small, open_book, research_file):
    run = open_book(small, research=research_file, answers={SETTLE.id: settled})
    go(step.both(run))
    book = run.book
    assert [d.id for d in book.decisions] == [f"DEC-{n:03d}" for n in range(1, len(book.decisions) + 1)]  # fmt: skip
    d = next(d for d in book.decisions if d.kind == "cannot_work")
    assert d.show and d.was and d.about == ["SCR-003", "ENT-002"]
    find = next(d for d in book.decisions if d.kind == "find")
    # the look-up and the find itself, so that ``book why`` leads to the page it was read on
    assert (find.from_lines, find.origin) == (["RR-001", "K02"], "found")
    rule = next(r for r in book.rules if r.id == "RUL-901")
    assert (rule.origin, rule.screens, rule.figures) == ("approved", ["SCR-004"], ["24"])
    assert "RUL-901" in book.brief("SCR-004").rules
    added = [f for f in book.brief("SCR-004").facts if ".f.a" in f.id]
    assert added[-1].text.startswith("The code is typed")
    assert Links(run).rules_of_features(["FTR-002"]) == ["RUL-901"]


def test_what_a_good_settling_must_hold(small, open_book):
    run = open_book(small, answers={SETTLE.id: settled})
    go(step.both(run))
    given = next(g for g in run.ctx.runner.given if hasattr(g, "features"))
    out = settled(given)
    assert every_line(given, out) == [] and what_does_not_work_says_what_it_was(given, out) == []
    assert "lines of the features are in no row" in every_line(given, SettleOut())[0]
    out.decisions[-2].was = ""
    assert "needs in was" in what_does_not_work_says_what_it_was(given, out)[0]


def test_each_open_point_and_look_up_is_settled_in_one_order_only(open_book):
    run = open_book(real("medium-bakery"))
    go(step.both(run))
    given = [g.points for g in run.ctx.runner.given if hasattr(g, "points")]
    assert len(given) == 5  # 33 features in even portions
    for n in ("CHK-001", "CHK-005", "RR-003", "RR-006"):
        assert sum(f"{n} " in p for p in given) == 1
    assert even(33, 8) == 7 and even(5, 8) == 5 and even(0, 8) == 8


# ------------------------------------------------------------------------------------------------- changes and repairs
def worded_anew(call_baseline, word: str):
    """A model never writes the same sentence twice."""

    def answer(given):
        out = call_baseline(given)
        for f in out.facts:
            f.text = f"{word} {f.text}"
        return out

    return answer


def test_every_order_sees_all_rules_and_every_screen_is_settled_once(open_book):
    """An order that could not see a rule decided against it; a screen shown to three orders was corrected three times."""
    run = open_book(real("medium-bakery"))
    links = Links(run)
    size = even(len(links.features), run.limits.portions.settle_features)
    parts = [links.features[n : n + size] for n in range(0, len(links.features), size)]
    given = [step._settle_in(run, links, part, {}, []) for part in parts]
    rules = {x.id for x in run.book.lines if x.kind == "rule"}
    for g in given:
        shown = {x.record for t in (g.rules, g.beside, g.other_rules) for x in given_lines(t)}
        assert rules <= shown
    heads = [line.split()[1] for g in given for line in g.screens.splitlines() if line[:3] == "== "]
    assert sorted(heads) == sorted(set(heads)) and len(heads) == len(links.screens)


def test_what_a_change_does_not_touch_stays_byte_for_byte(small, open_book):
    first = open_book(small, answers={LOOSEN.id: worded_anew(loosened, "Once:"), SETTLE.id: worded_anew(settled, "Once:")})  # fmt: skip
    go(step.both(first))
    package = mock_inputs.small_package()
    package["screens"][1]["lines"][1]["text"] = "The machine, the day, the hour and its floor."
    package["features"][3]["lines"][0]["text"] = "Only neighbours can say that a machine is broken."
    second = open_book(
        mock_inputs.export_with(package),
        previous=dumps(first.book),
        answers={LOOSEN.id: worded_anew(loosened, "Anew:"), SETTLE.id: worded_anew(settled, "Anew:")},
    )  # fmt: skip
    go(step.both(second))
    for s in ("SCR-001", "SCR-003", "SCR-004", "SCR-005"):
        assert second.book.brief(s) == first.book.brief(s)
    changed = second.book.brief("SCR-002")
    assert any("its floor" in f.text for f in changed.facts)
    assert all(f.text.startswith("Anew:") for f in changed.facts if ".f.a" not in f.id)
    assert second.book.decisions == first.book.decisions and unused(second) == []


def test_an_answered_point_gets_a_new_decision_under_its_old_number(small, open_book):
    first = open_book(small)
    go(step.both(first))
    second = open_book(small, previous=dumps(first.book), changes={"answers": {"CHK-001": "A week"}})  # fmt: skip
    go(step.both(second))
    old, new = first.book.decisions[0], second.book.decisions[0]
    assert old.id == new.id == "DEC-001" and old.origin == "open"
    assert (new.origin, new.decision) == ("said", "A week")


def test_numbers_are_never_given_twice(small, open_book):
    run = open_book(small, answers={SETTLE.id: settled})
    go(step.both(run))
    rows = [d.model_copy(update={"id": "", "question": q, "from_lines": []}) for d, q in zip(run.book.decisions, "abc", strict=False)]  # fmt: skip
    got = give_ids(rows, run.book.decisions, lambda n: f"DEC-{n:03d}", same=lambda a, b: False)
    assert not {d.id for d in got} & {d.id for d in run.book.decisions}


def test_a_repair_settles_only_what_was_found(small, open_book):
    def lazy(given):
        out = settled(given)
        if not given.faults:
            for d in out.not_needed:
                d.lines = [n for n in d.lines if n != "FTR-005.sentence.1"]
        else:
            out.not_needed = [DropRow(lines=["FTR-005.sentence.1"], because="SCR-005.action.1 says it")]  # fmt: skip
        return out

    run = open_book(small, answers={SETTLE.id: lazy})
    go(step.both(run))
    before = run.book.model_copy(deep=True)
    found = run_checks(CheckInput(book=run.book), [1])
    mine = [f for f in found if f.order.startswith("settle:")]
    assert [f.where for f in mine] == ["FTR-005.sentence.1", "WRD-006"]  # the look carries WRD-006
    go(step.repair_settle(run, mine))
    assert unused(run) == []
    assert run.book.decisions == before.decisions and run.book.briefs == before.briefs
    assert run.ctx.runner.given[-1].features.count("== FTR-") == 1


def test_a_repair_of_a_screen_gets_the_finding_and_keeps_what_the_features_added(small, open_book):
    def answer(given):
        out = loosen_baseline(given)
        if given.faults:
            out.facts[1].text = "The day, and how to get to the next one."
        return out

    run = open_book(small, answers={LOOSEN.id: answer, SETTLE.id: settled})
    go(step.both(run))
    added = [f for f in run.book.brief("SCR-001").facts if ".f.a" in f.id]
    found = Finding(check=9, where="SCR-001.f.2", what="It names a place.", order="loosen:SCR-001")
    go(step.repair_loosen(run, [found]))
    b = run.book.brief("SCR-001")
    assert b.facts[1].text.startswith("The day, and how") and added
    assert [f for f in b.facts if ".f.a" in f.id] == added


# ------------------------------------------------------------------------------------------------------------ prompts
def test_the_prompts_show_what_is_needed_and_no_empty_part(small, open_book):
    run = open_book(small)
    go(step.both(run))
    render: Any = PromptRenderer(max_untrusted_chars=120_000).render
    by_call = {c: g for (c, _), g in zip(run.ctx.runner.asked, run.ctx.runner.given, strict=True)}
    loosen = render(LOOSEN.spec, by_call[LOOSEN.id])
    assert "- calendar:" in loosen.system and "SCR-006.special.1" in loosen.user
    assert "WHAT IS WRONG" not in loosen.user and "RUL-001" not in loosen.user
    settle = render(SETTLE.spec, by_call[SETTLE.id])
    assert "CHK-001 May one book" in settle.user and "Chat between neighbours" in settle.user
    assert "WHAT RESEARCH FOUND" not in settle.user  # there is no research in this run


def test_lines_left_out_are_asked_for_once_and_do_not_fail_the_part() -> None:
    assert every_line in SETTLE.asks_again and every_line not in SETTLE.validators
    assert says_something in SETTLE.validators
