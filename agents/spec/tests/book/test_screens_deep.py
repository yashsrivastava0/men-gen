"""The free half, the judge, the critic, the family, and what the prompts of the real bakery screen hold."""

from __future__ import annotations

import asyncio
import json
import re
from collections.abc import Callable
from pathlib import Path
from typing import Any

import pytest

from mde_llm_gateway.render import PromptRenderer
from mde_spec_agent.lanes import book as lane
from mde_spec_agent.lanes.book import (
    blocks,
    screen_given,
    screen_layout_write,
    screen_names,
    step_screens,
)
from mde_spec_agent.lanes.book.builder_check import schema as bc
from mde_spec_agent.lanes.book.connecting import connect
from mde_spec_agent.lanes.book.engine import RECORDS, BookRun
from mde_spec_agent.lanes.book.family_check import schema as fc
from mde_spec_agent.lanes.book.judge.schema import JudgeOut
from mde_spec_agent.lanes.book.judging import Verdict
from mde_spec_agent.lanes.book.screen_given import places_text
from mde_spec_agent.lanes.book.screen_layout_build import OF_COURSE, build_looks
from mde_spec_agent.lanes.book.screen_layouts import mock as layouts_mock
from mde_spec_agent.lanes.book.screen_layouts import schema as ls
from mde_spec_agent.lanes.book.screen_layouts.spec import CALL as LAYOUTS
from mde_spec_agent.lanes.book.screen_works import schema as ws
from mde_spec_agent.lanes.book.screen_works.mock import handle
from mde_spec_agent.lanes.book.screen_works.spec import CALL as WORKS
from mde_spec_agent.lanes.book.screen_write import Writer
from mde_spec_core.book import CheckInput, Finding, Line, Refused, dumps
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.drawing import draw_layout
from mde_spec_core.book.keys import NOT_IN_KEY
from mde_spec_core.book.print_screens import screen_sheet
from mde_spec_core.book.screens import Moment, Touch
from mde_spec_core.book.trace import read_trace
from mde_spec_core.book.works import Decision

ROOT = Path(__file__).resolve().parents[4]
OUTPUTS = ROOT / "evals/spec_book/packages"
BEFORE = ("book_sort", "book_loosen", "book_backbone", "book_looks", "book_freeze")
MINE = ("book_anchors", "book_screens", "book_deepen", "book_family")
W, L, CRITIC, FAMILY = WORKS.id, LAYOUTS.id, "spec.book.builder_check", "spec.book.family_check"


def package(name: str) -> dict[str, Any]:
    return json.loads((OUTPUTS / f"{name}.json").read_text(encoding="utf-8"))


def steps(run: BookRun, *names: str) -> BookRun:
    async def go() -> None:
        for name in names:
            await lane.STEPS[name](run.ctx)

    asyncio.run(go())
    return run


def shown(call: Any, given: Any) -> Any:
    return PromptRenderer(max_untrusted_chars=120_000).render(call.spec, given)


def holes(run: BookRun, *checks: int) -> list[Finding]:
    found = run_checks(CheckInput(book=run.book, limits=run.limits), checks)
    return [f for f in found if f.severity == "hole"]


def inputs(run: BookRun, call: str, round: int) -> list[Any]:
    runner: Any = run.ctx.runner
    rows = zip(runner.asked, runner.given, strict=True)
    return [g for (c, node), g in rows if c == call and node.endswith(f":{round}")]


@pytest.fixture
def written(open_book: Callable[..., BookRun]) -> Callable[..., BookRun]:
    def go(export: dict[str, Any], *names: str, **options: Any) -> BookRun:
        return steps(open_book(export, sort=False, **options), *BEFORE, *(names or MINE))

    return go


# -------------------------------------------------------------------------------------------------------- the free half
@pytest.mark.parametrize("name", ["medium-bakery", "small-moving"])
def test_the_real_packages_get_layouts_that_hold_everything(written, name: str):
    run = written(package(name))
    book = run.book
    assert len(book.works) == len(book.screen_looks) == len(book.briefs)
    for looks in book.screen_looks:
        wanted = 3 if book.brief(looks.id).main else 2
        assert len(looks.layouts) == wanted and sum(x.recommended for x in looks.layouts) == 1
    assert holes(run, 10, 11) == [] == holes(run, 2)


def test_research_goes_where_it_helps_and_only_known_numbers_stay(small, written, research_file):
    def script(given: ls.ScreenLayoutsIn) -> ls.ScreenLayoutsOut:
        out = layouts_mock.handle(given)
        for x in out.layouts:
            x.takes_from = [*sorted(set(re.findall(r"\bY\d+", given.research)))[:1], "Y99"]
        return out

    run = written(small, "book_anchors", "book_screens", research=research_file, answers={L: script})  # fmt: skip
    facts = " ".join(g.research for g in inputs(run, W, 1))
    looks = " ".join(g.research for g in inputs(run, L, 1))
    assert "longest: Flat 24, rear building" in " ".join(g.content for g in inputs(run, L, 1))
    assert re.search(r"\bK\d+", facts) and "LAYOUT" not in facts and re.search(r"\bY\d+", looks)
    used = {y for x in run.book.screen_looks for z in x.layouts for y in z.takes_from}
    assert used and "Y99" not in used


def test_a_missing_component_gets_its_name(small, written, monkeypatch):
    async def answer(run: BookRun, requests: Any, *, wave: str) -> dict[str, str]:
        return {r.id: "TimeStrip" for r in requests}

    def script(given: ls.ScreenLayoutsIn) -> ls.ScreenLayoutsOut:
        out = layouts_mock.handle(given)
        for s in given.screens if not given.asked else []:
            next(p for p in out.places if p.screen == s).component = "NEW-1"
        if not given.asked:
            out.needs_names = [ls.ComponentRow(screen=given.screens[0], placeholder="NEW-1", needs="a strip of times", why="no list shows a day")]  # fmt: skip
        return out

    monkeypatch.setattr(screen_names, "answer_requests", answer)
    run = written(small, "book_anchors", answers={L: script})
    used = {p.component for x in run.book.screen_looks for y in x.layouts for z in y.zones for p in z.parts}  # fmt: skip
    assert "TimeStrip" in used and "NEW-1" not in used


def test_a_second_writing_hears_what_other_sheets_say_about_the_screen(small, written):
    """The sheet of the last page of an account decided what the first screen says once; its writer never heard of it."""
    run = written(small, "book_anchors", "book_screens")
    book = run.book
    one = next(w for w in book.works if any(a.leads_to for a in w.actions))
    button = next(a for a in one.actions if a.leads_to)
    there = button.leads_to
    one.handover.append(Line(id="", text=f"arrival_note for {there}: “It is deleted.”", origin="decided", reason="nobody says it"))  # fmt: skip
    told = blocks.arrives_text(book, [there])
    assert f"{button.id} “{button.label}” opens {there}" in told and "“It is deleted.”" in told
    assert f"{one.id} hands over" not in blocks.arrives_text(book, [one.id])
    given = Writer(run)._given([there], {there: ["What is said first?"]}, later=True)
    assert "“It is deleted.”" in given.arrives
    assert Writer(run)._given([there], {}, later=True).arrives == ""
    assert "arrives" in NOT_IN_KEY  # another word there is no reason to write this screen again


def test_a_moment_can_open_another_screen_and_the_route_and_the_checks_know_it(small, written):
    """ "You are no longer in the group" sends one away without a touch; no list of what opens a screen knew it."""
    run = written(small, "book_anchors", "book_screens")
    book, one = run.book, run.book.works[0]
    away = next(b.id for b in book.briefs if b.id != one.id)
    m = Moment(
        id=f"{one.id}.m.out", moment="Out of the group.", happens="The page closes.", leads_to=away
    )
    one.moments.append(m)
    connect(book)
    assert m.id in next(r for r in book.routes if r.id == away).opened_from
    assert f"The page closes. {away} opens." in screen_sheet(book, one.id)
    assert m.id in blocks.arrives_text(book, [away])
    assert not [f for f in run_checks(CheckInput(book=book), [4]) if f.where == m.id]
    m.leads_to = "SCR-999"
    assert [f for f in run_checks(CheckInput(book=book), [4]) if f.where == m.id]


def test_a_first_writing_sees_the_buttons_that_lead_here_and_the_way_back(small, written):
    """ "Next box" keeps the room, said the sheet before; the form that opens did not know of it."""
    book = written(small, "book_anchors").book
    line = next(x for x in book.lines if x.kind == "action" and [t for t in x.to if t != x.record])
    here = next(t for t in line.to if t != line.record)
    assert f"{line.case or line.id} leads to {here}" in blocks.neighbours_text(book, [here])
    route = next(r for r in book.routes if r.id == here)
    route.back = f"{line.record}, as it was."
    name = book.brief(line.record).name
    assert f"the way back: {line.record} “{name}”, as it was." in places_text(
        book, [here], back=True
    )
    assert "the way back" not in places_text(book, [here])


def test_the_layout_writer_hears_the_question_before_something_final(small, written):
    """The words of the question and of its two answers stood in the sheet only; the layout had brackets instead."""
    run = written(small, "book_anchors")
    works = run.book.works[0]
    a = works.actions[0]
    a.danger, a.says, a.no_internet = (
        "“Delete it for both?”, “Yes, delete” or “No”.",
        "It is gone.",
        "Grey.",
    )
    told = screen_layout_write._given(Writer(run), [works.id], {}).moments
    assert f"{a.id} asks first: “Delete it for both?”, “Yes, delete” or “No”." in told
    assert "Says “It is gone.”" in told and f"{a.id} without internet: Grey." in told
    assert "On every screen, no_internet: " in told
    a.danger = "No question: nothing is lost."
    assert "asks first" not in screen_given.moments_text(works)


def test_the_name_book_of_a_sheet_holds_the_calls_it_only_speaks_of_and_keeps_routes_apart(
    small, written
):
    """The critic could not look up a call that stood in a moment only, and saw three routes run together as one."""
    book = written(small, "book_anchors", "book_screens").book
    pair = [w.id for w in book.works[:2]]
    for r in book.routes:
        r.opened_from = ["SCR-001.a", "SCR-002.b"]
    text = screen_given.names_text(book, pair, links=False)
    assert "opened_from" not in text and all(f"- id: {s}" in text for s in pair)
    away = next(o for o in book.operations if o.screens and not set(o.screens) & set(pair))
    assert f"\n{away.name} " not in text
    told = screen_given.names_text(book, pair, links=False, sheets=f"It asks {away.name} first.")
    assert f"{away.name} {away.method}" in told


def test_what_goes_with_a_refused_thing_is_said_with_it(small, open_book):
    book = open_book(small).book
    book.refused = [Refused(id="NIN-001", what="Reminder", also_called=["Nudge"], falls_away=["a switch for it"])]  # fmt: skip
    assert (
        blocks.refused_text(book) == "Reminder (also called: Nudge). Goes with it: a switch for it"
    )


def test_a_request_points_at_another_one_by_its_number(small, open_book):
    """Whoever gives the names sees requests only: "As NEW-1" told them nothing."""
    run = open_book(small)
    rows: list[screen_names.Row] = [
        ("SCR-001", "field", "the colour", "it is shown", "NEW-1"),
        ("SCR-002", "field", "the size", "the list needs it", "NEW-1"),
        ("SCR-002", "field", "the weight", "As NEW-1, and like NEW-7", "NEW-2"),
    ]
    a, b, c = screen_names._requests(run, rows)
    assert c.why == f"As {b.id}, and like NEW-7" and b.id != a.id


def test_small_slips_are_closed_and_flat_zones_are_written_once_more(small, written):
    def script(given: ls.ScreenLayoutsIn) -> ls.ScreenLayoutsOut:
        out = layouts_mock.handle(given)
        for z in out.zones if not given.asked else []:
            if z.layout == "A" and z.from_percent:
                z.from_percent += 2  # a slip
            if z.layout == "B" and z.name == "rest":
                z.to_percent = z.from_percent  # a zone without height
        if given.asked:
            again = layouts_mock.handle(given.model_copy(update={"asked": []}))
            for table in ("layouts", "zones", "places"):
                setattr(out, table, [r for r in getattr(again, table) if r.layout == "B"])
        return out

    run = written(small, "book_anchors", answers={L: script})
    assert holes(run, 10) == [] and inputs(run, L, 2)
    assert all("has no height" in g.questions for g in inputs(run, L, 2))
    assert all("layout.A" not in g.questions for g in inputs(run, L, 2))


def test_what_lies_below_the_first_view_has_a_place_of_its_own(small, written):
    """A long page was squeezed into the first view, or its end stood only in a sentence nobody builds."""

    def script(given: ls.ScreenLayoutsIn) -> ls.ScreenLayoutsOut:
        out = layouts_mock.handle(given)
        for z in [z for z in out.zones if z.layout == "A" and z.from_percent == 0]:
            out.zones.append(z.model_copy(update={"name": "the end of the page", "from_percent": 100, "to_percent": 140}))  # fmt: skip
            p = next(p for p in out.places if p.screen == z.screen and p.layout == "A")
            p.zone = "the end of the page"
        return out

    run = written(small, "book_anchors", answers={L: script})
    assert holes(run, 10) == []
    looks = run.book.screen_looks[0]
    last = looks.layouts[0].zones[-1]
    assert (last.name, last.from_percent, last.to_percent, last.below) == ("the end of the page", 100, 100, True)  # fmt: skip
    assert looks.layouts[0].zones[-2].to_percent == 100 and last.parts
    drawn = draw_layout(run.book, looks.id, looks.layouts[0], None)
    assert "Below the picture, when one scrolls: the end of the page." in drawn
    assert "below the first view the end of the page" in screen_layout_write._layout_words(looks.layouts[0])  # fmt: skip


def test_a_button_that_comes_later_gets_its_place(small, written):
    run = written(small, "book_anchors", "book_screens")
    works = run.book.works[0]
    number = f"{works.id}.call_somebody"

    def second(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = handle(given)
        out.actions = [ws.ActionRow(screen=works.id, key="call_somebody", label="Call", does="Calls.", from_lines=[], origin="decided", reason="Somebody must be asked.")]  # fmt: skip
        return out

    def places(given: ls.ScreenLayoutsIn) -> ls.ScreenLayoutsOut:
        assert number in given.questions and "layout.B" in given.questions
        rows = [
            ls.PlaceRow(screen=works.id, layout=x.id[-1], zone=x.zones[-1].name, piece=number, component="Button", place="last", width_percent=90, height_points=56, text_role="label", colour_role="text", content="Call")
            for x in run.book.looks_of(works.id).layouts
        ]  # fmt: skip
        return ls.ScreenLayoutsOut(places=rows)

    before = [z.parts for x in run.book.looks_of(works.id).layouts for z in x.zones]
    run.ctx.runner.answers.update({W: second, L: places})  # type: ignore[union-attr]
    found = [Finding(check=17, where=works.id, what="Nobody can be asked.", order=f"screen_works:{works.id}")]  # fmt: skip
    asyncio.run(step_screens.repair_works(run, found))
    assert holes(run, 10) == []
    after = [z.parts for x in run.book.looks_of(works.id).layouts for z in x.zones]
    assert [[p for p in z if p.part != number] for z in after] == before


# ------------------------------------------------------------------------------------------------------------ the judge
def test_what_the_judge_sends_back_is_written_once_more_then_said(small, written, monkeypatch):
    rounds: list[int] = []

    async def judge(run: Any, kind: str, cards: Any, *, about: str, keep: int = 0, round: int = 1, heads: Any = None) -> list[Verdict]:  # fmt: skip
        for c in cards:  # said once for all layouts of a screen: what it is for and what no layout is to blame for
            head = heads[c.id[:7]]
            assert head.startswith(c.id[:7]) and "came for" in head and "came for" not in c.text
            assert "Fixed for all of them: “" in head
        if kind == "layouts":
            rounds.append(round)
        bad = {".B"} if round == 1 else {".B", ".C", ".A"}
        return [Verdict(id=c.id, keep=c.id[-2:] not in bad, reason="Fits any app.", place=n, mend="" if round > 1 or c.id[-2:] in bad else "The row is too low.") for n, c in enumerate(cards, 1)]  # fmt: skip

    monkeypatch.setattr(screen_layout_write, "judge", judge)
    run = written(small, "book_anchors")
    assert set(rounds) == {1, 2}
    main = [w.id for w in run.book.works if run.book.brief(w.id).main]
    asked = inputs(run, L, 2)
    assert asked and all("Fits any app." in g.questions for g in asked)
    # what the judge would mend in the ones that stay goes along in the same call
    assert all("is good and stays. Mend only this: The row is too low." in g.questions for g in asked)  # fmt: skip
    for s in main:
        looks = run.book.looks_of(s)
        assert len(looks.layouts) == 2 and sum(x.recommended for x in looks.layouts) == 1
        assert looks.rejected and "Fits any app." in looks.rejected[0]
        assert any(f.code == "judge" and f.where.startswith(s) for f in run.book.flags)


# ----------------------------------------------------------------------------------------------------------- the critic
def test_the_critic_asks_the_second_writing_answers_and_the_rest_is_said(small, written):
    target = "SCR-001"

    def critic(given: bc.BuilderCheckIn) -> bc.BuilderCheckOut:
        if given.asked:
            assert "Who hears of it?" in given.before and "locked: the list" in given.sheets
            return bc.BuilderCheckOut(still=[bc.StillRow(question=q, answered=q != "Q2", left="Who hears of it first?") for q in given.asked])  # fmt: skip
        rows = [bc.QuestionRow(screen=target, about=f"{target}.x", question=q, breaks="Two ways.", kind="make_up") for q in ("What waits?", "Who hears of it?", *"abcdefgh")]  # fmt: skip
        return bc.BuilderCheckOut(questions=rows if target in given.screens else [])

    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = handle(given)
        if "What waits?" in given.questions:
            key = run.book.work(target).actions[0].id.partition(".")[2]
            out.actions = [ws.ActionRow(screen=target, key=key, label="", does="", locked="the list", from_lines=[])]  # fmt: skip
        return out

    run = written(small, "book_anchors", "book_screens")
    run.ctx.runner.answers.update({W: script, CRITIC: critic})  # type: ignore[union-attr]
    steps(run, "book_deepen")
    works = run.book.work(target)
    assert works.written == 2 and works.actions[0].locked == "the list"
    assert any("Who hears of it first?" in q for q in works.still_open)
    (flag,) = [f for f in run.book.flags if f.code == "critic"]
    assert flag.where == target and flag.order == f"screen_works:{target}"
    folder = run.ctx.store.run_dir(run.ctx.run_id)
    note = next(x for x in read_trace(folder) if x.name == "critic")
    assert "before 6, after 1" in note.model_dump_json() and target in note.orders
    assert inputs(run, CRITIC, 1)[0].already_found  # what code found is not asked a second time


def test_a_decision_for_two_screens_and_a_contradiction_reach_the_other_sheet_in_the_repair(
    small, written
):
    """One writer settled the words for all, the others kept theirs; and two sheets put the same mark into two places."""
    here, there = "SCR-001", "SCR-002"
    seen: list[str] = []

    def critic(given: bc.BuilderCheckIn) -> bc.BuilderCheckOut:
        if given.asked:
            row = bc.QuestionRow(screen=there, about=f"{there}.y", question="Here it is left, there it is kept. Which?", breaks="It is lost.", kind="make_up")  # fmt: skip
            return bc.BuilderCheckOut(still=[bc.StillRow(question=q, answered=True) for q in given.asked], questions=[row] * 5)  # fmt: skip
        return bc.BuilderCheckOut(questions=[bc.QuestionRow(screen=s, about=f"{s}.x", question="What waits?", breaks="Two ways.", kind="make_up") for s in given.screens])  # fmt: skip

    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = handle(given)
        if "What waits?" in given.questions and here in given.screens:
            out.decisions = [ws.DecisionRow(screen=here, question="Which words?", decision="It says “Nothing was lost today.”", reason="One wording.", also=[there, "SCR-999"], from_lines=[])]  # fmt: skip
        if "holds on this screen too" in given.questions:
            seen.append(given.questions)
            out.closed = [ws.ClosedRow(question=q, where=["x"]) for q in given.asked]
        return out

    run = written(small, "book_anchors", "book_screens")
    run.ctx.runner.answers.update({W: script, CRITIC: critic})  # type: ignore[union-attr]
    steps(run, "book_deepen")
    (made,) = [d for d in run.book.decisions if d.question == "Which words?"]
    assert made.holds_on == [there] and made.about[:2] == [here, there]
    assert (
        len([q for q in run.book.work(there).still_open if "Here it is left" in q]) == 4
    )  # no more than four
    asyncio.run(step_screens.repair_works(run, step_screens.told_by_others(run)))
    assert len(seen) == 1 and "Nothing was lost today." in seen[0] and "Here it is left" in seen[0]
    assert not [q for q in run.book.work(there).still_open if "Here it is left" in q]
    assert not [f for f in run.book.flags if f.code == "critic" and f.where == there]


def test_a_repaired_sheet_that_names_nothing_is_mended_once_more(small, written):
    """The repair mends one source and brings another that leads nowhere: the builder would refuse the whole book."""
    here, asked = "SCR-001", list[str]()

    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = handle(given)
        if given.asked and here in given.screens:
            asked.append(given.questions)
            source = "fixed" if "madeUp.second" in given.questions else "madeUp.second"
            out.parts = [ws.PartRow(screen=here, key=key, what="a line", format="", missing="", longest="", sources=[source], from_lines=[])]  # fmt: skip
        return out

    run = written(small, "book_anchors", "book_screens")
    part = run.book.work(here).parts[0]
    key = part.id.partition(".")[2]
    part.sources = ["madeUp.first"]
    run.ctx.runner.answers.update({W: script})  # type: ignore[union-attr]
    steps(run, "book_check")
    assert len(asked) == 2 and "madeUp.first" in asked[0] and "madeUp.second" in asked[1]
    assert next(p for p in run.book.work(here).parts if p.id == part.id).sources == ["fixed"]
    assert not [f for f in run.book.flags if f.where == part.id and "no source" in f.text]


def test_what_the_critic_calls_wrong_goes_to_whoever_wrote_it(small, written):
    """Two sheets were right and the name book was not; and of two decisions that contradict each other one is replaced, so
    that no third one stands beside them."""
    here, there = "SCR-001", "SCR-002"
    run = written(small, "book_anchors", "book_screens")
    book = run.book
    state, call = book.shared[0], book.operations[0]
    book.decisions += [
        Decision(id="DEC-901", question="Where does it wait?", decision="Here.", about=[here], holds_on=[there], decided_in="screens", reason="x"),
        Decision(id="DEC-902", question="Which one?", decision="This one.", about=["SCR-003"], decided_in="settle", reason="x"),
    ]  # fmt: skip
    route = next(r for r in book.routes if r.id == here)
    for about in (
        state.name,
        call.name,
        route.name,
        "EVW.no_internet",
        "DEC-901",
        "DEC-902",
        f"{there}.y",
    ):
        run.flag(step_screens.CRITIC, there, f"{step_screens.STILL}{about}: Which holds?", f"screen_works:{there}")  # fmt: skip
    told = [f for f in step_screens.told_by_others(run) if f.what == "Which holds?"]
    assert [f.order for f in told] == [
        f"ways:{state.name}",
        f"operations:{call.name}",
        f"ways:{here}",
        "ways:EVW.no_internet",
        f"screen_works:{here}",
        f"screen_works:{there}",
        f"screen_works:{there}",
    ]
    stood = step_screens.in_name_book(run, told)
    assert set(stood) == {state.name, call.name, route.name, "EVW.no_internet"}
    state.kept = "on this phone, also when the app is closed"
    step_screens.mended_names(run, stood)
    left = [f.text for f in book.flags if f.code == step_screens.CRITIC]
    assert len(left) == 6 and not any(f"{state.name}: " in x for x in left)

    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = handle(given)
        if "DEC-901: Which holds?" in given.questions:
            out.decisions = [
                ws.DecisionRow(screen=here, question="Where does it wait?", decision="In the shared state.", reason="One place.", instead_of="DEC-901", from_lines=[]),
                ws.DecisionRow(screen=here, question="And this?", decision="Mine.", reason="Not mine to replace.", instead_of="DEC-902", from_lines=[]),
            ]  # fmt: skip
        return out

    run.ctx.runner.answers[W] = script  # type: ignore[union-attr]
    asyncio.run(step_screens.repair_works(run, told))
    now = {d.id: d for d in book.decisions}
    assert now["DEC-901"].decision == "In the shared state." and now["DEC-901"].holds_on == [there]
    assert now["DEC-902"].decision == "This one."
    assert [d.decision for d in book.decisions].count("Mine.") == 1
    assert any(f.code == "decided_elsewhere" and f.where == there for f in book.flags)


def test_a_run_that_stopped_before_the_last_check_still_repairs_what_the_critic_found(
    small, written
):
    """The sheets of such a run looked finished: the next run kept them, and nobody repaired what was found."""

    def critic(given: bc.BuilderCheckIn) -> bc.BuilderCheckOut:
        if given.asked:
            return bc.BuilderCheckOut(still=[bc.StillRow(question=q, answered=False, left="Which day?") for q in given.asked])  # fmt: skip
        s = given.screens[0]
        row = bc.QuestionRow(screen=s, about=s, kind="make_up", question="Which day?", breaks="Two days.")  # fmt: skip
        return bc.BuilderCheckOut(questions=[row])

    one = written(small, answers={CRITIC: critic})
    store, first = one.ctx.store, one.ctx.run_id
    assert any(f.code == step_screens.CRITIC for f in one.book.flags)
    one.book.decisions.append(Decision(id="DEC-901", question="Where?", decision="Here.", about=["SCR-002"], holds_on=["SCR-001"], decided_in="screens", reason="x"))  # fmt: skip
    store.write_text(first, RECORDS, dumps(one.book))
    for last, repaired in (("book_family", True), ("book_check", False)):
        store.update_run(first, done_steps=[*BEFORE, *MINE, last])
        two = written(small, answers={CRITIC: critic}, from_run=first)
        two.book.decisions = [*two.book.decisions, one.book.decisions[-1]]
        told = " ".join(f.what for f in step_screens.told_by_others(two))
        assert ("Which day?" in told, "DEC-901" in told) == (repaired, repaired), last


def test_a_small_fault_of_a_layout_that_stays_is_mended_by_its_writer(small, written):
    """The note named a height the layout did not have: whoever builds it read two numbers."""
    run = written(small, "book_anchors", "book_screens")
    target = next(b.id for b in run.screens() if b.main)
    first, second = run.book.looks_of(target).layouts[:2]
    first.mend, second.mend = "Make the row 64 high.", "Say the day."

    def script(given: ls.ScreenLayoutsIn) -> ls.ScreenLayoutsOut:
        assert "Make the row 64 high." in given.questions or target not in given.screens
        out = layouts_mock.handle(given.model_copy(update={"asked": []}))
        out.layouts = [x for x in out.layouts if x.layout == "A"]
        out.zones = [x for x in out.zones if x.layout == "A"]
        out.places = [x for x in out.places if x.layout == "A"]
        for x in out.layouts:
            x.idea = "The same with a row 64 high."
        return out

    run.ctx.runner.answers[L] = script  # type: ignore[union-attr]
    steps(run, "book_deepen")
    now = run.book.looks_of(target).layouts
    assert (now[0].idea, now[0].mend) == ("The same with a row 64 high.", "")
    assert (
        now[1].mend == "Say the day."
    )  # it did not come back: the note stays for whoever builds it


# ----------------------------------------------------------------------------------------------------------- the family
def test_the_family_changes_words_and_nothing_else(small, written):
    run = written(small, "book_anchors", "book_screens", "book_deepen")
    book = run.book
    works = book.work(next(g for g in _families(run) if len(g) > 1)[-1])
    works.moments.append(Moment(id=f"{works.id}.m.failed", moment="loading fails", happens="It is said.", says="Retry in {n} minutes.", origin="decided", reason="Usual."))  # fmt: skip
    number, label = f"{works.id}.m.failed", works.actions[0].label

    def family(given: fc.FamilyCheckIn) -> fc.FamilyCheckOut:
        def change(n: str, field: str, text: str) -> fc.ChangeRow:
            return fc.ChangeRow(number=n, field=field, text=text, why="the others say it")

        if number not in given.side_by_side:
            return fc.FamilyCheckOut()
        return fc.FamilyCheckOut(
            changes=[
                change(number, "says", "Try again in {n} minutes."),
                change(number, "happens", "It is said after 5 seconds."),  # a new figure
                change(works.actions[0].id, "label", "Another word"),  # the package words it
            ]
        )

    run.ctx.runner.answers[FAMILY] = family  # type: ignore[union-attr]
    steps(run, "book_family")
    works = book.work(works.id)
    moment = next(m for m in works.moments if m.id == number)
    assert moment.says == "Try again in {n} minutes." and moment.happens == "It is said."
    assert works.actions[0].label == label


def _families(run: BookRun) -> list[list[str]]:
    out: dict[str, list[str]] = {}
    for b in run.book.briefs:
        out.setdefault(b.family or b.kind or "other", []).append(b.id)
    return list(out.values())


# ---------------------------------------------------------------------------------------- the prompts of a real screen
def test_the_prompt_of_a_real_screen_holds_what_a_person_needed_to_write_it(written):
    """Appendix A was written by hand from this package: everything it rests on must be in the prompt, none of its own
    answers."""
    run = written(package("medium-bakery"), "book_anchors")
    writer = Writer(run)
    given = writer._given(["SCR-003"], {}, later=False)  # pyright: ignore[reportPrivateUsage]
    prompt = shown(WORKS, given).user
    for wanted in (
        *run.book.brief("SCR-003").lines,
        *run.book.brief("SCR-003").rules,
        "RUL-030",  # signing in elsewhere: it names another screen
        "RUL-063",  # what is left on the phone after signing out
        "MSG-005",  # goes out when the order has arrived
        "CHK-003",
        "WRD-012",
        "FTR-004.what_if.2",
        "Customer (ROL-004)",
        "SCR-007 My order",
        "opened_from",
        "answer_lost",
        "two_phones",
    ):
        assert wanted in prompt, wanted
    for answer in ("We cannot see yet", "31.60", "send_id", "The receipt", "On the bag"):
        assert answer not in prompt, answer
    looks = screen_layout_write._given(writer, ["SCR-001"], {})  # pyright: ignore[reportPrivateUsage]
    text = shown(LAYOUTS, looks).user
    works = run.book.work("SCR-001")
    assert all(x.id in text for x in (*works.parts, *works.actions, *works.moments))
    assert looks.touch == 48 and "The receipt" not in text


def test_blocks_without_content_have_no_headline():
    text = shown(WORKS, ws.ScreenWorksIn(screens=["SCR-001"])).user
    for title in ("FINISHED SHEETS", "WHAT OTHER APPS DO", "ALREADY DECIDED", "STILL OPEN"):
        assert title not in text
    again = shown(WORKS, ws.ScreenWorksIn(screens=["SCR-001"], asked=["Q1"], questions="Q1 x"))  # fmt: skip
    assert "STILL OPEN" in again.user and "THIS IS THE SECOND WRITING" in again.system


def test_whoever_lays_out_a_screen_knows_the_letter_sizes_and_which_look_uses_which_pattern(small, written):  # fmt: skip
    """Heights have to add up to one screen: without sizes three writers guessed three different ones."""
    run = written(small, "book_anchors")
    book = run.book
    text = screen_given.roles_text(book)
    points = [u.points for x in book.looks for u in x.fonts[0].uses if u.role == "body"]
    assert f"body {min(points)}" in text and "from line to line" in text
    assert "Usual distance from the edge" in text
    chosen = {n for x in book.looks for n in x.patterns}
    for line in screen_given.patterns_text(book).splitlines():
        assert ("(look " in line) == (line.split()[0] in chosen)


def test_a_piece_that_stands_in_several_places_keeps_those_it_is_given_again(small, written):
    """Two writers left a needed correction undone, because one corrected row might have deleted nine others."""
    run = written(small, "book_anchors")
    looks = run.book.screen_looks[0]
    layout = looks.layouts[0]
    letter, zone, other = layout.id[-1], layout.zones[0], layout.zones[-1]
    piece = next(p.part for z in layout.zones for p in z.parts if p.part)
    names = [(p.part, p.component, p.place) for z in layout.zones for p in z.parts if p.part != piece]  # fmt: skip

    def row(where: str, place: str) -> ls.PlaceRow:
        return ls.PlaceRow(screen=looks.id, layout=letter, zone=where, piece=piece, component="Row", place=place, width_percent=40, height_points=60, text_role="body", colour_role="text", content="x")  # fmt: skip

    out = ls.ScreenLayoutsOut(screens=[], layouts=[], zones=[], places=[row(zone.name, "left"), row(zone.name, "right"), row(other.name, "last")], motions=[], moments=[], same_in_all=[ls.SameRow(screen=looks.id, text="The bar stays.")], touches=[], needs_names=[], closed=[])  # fmt: skip
    looks.same_in_all = ["The bar goes."]
    after = build_looks(run, looks.id, out, looks)
    now = next(x for x in after.layouts if x.id == layout.id)
    assert [p.place for z in now.zones for p in z.parts if p.part == piece] == ["left", "right", "last"]  # fmt: skip
    assert [(p.part, p.component, p.place) for z in now.zones for p in z.parts if p.part != piece] == names  # fmt: skip
    assert after.same_in_all == ["The bar goes.", "The bar stays."]  # nothing named: it is new
    after.same_in_all = ["The bar stays."]
    lines = [("The bar grows.", "the BAR"), ("The way back stays.", ""), ("Gone.", "")]
    one = [ls.SameRow(screen=looks.id, text=x, instead_of=y) for x, y in lines]
    same = build_looks(run, looks.id, out.model_copy(update={"same_in_all": one}), after)
    assert same.same_in_all == ["The bar grows.", "The way back stays.", "Gone."]
    no_more = [ls.SameRow(screen=looks.id, text="", instead_of="Gone")]
    same = build_looks(run, looks.id, out.model_copy(update={"same_in_all": no_more}), same)
    assert same.same_in_all == ["The bar grows.", "The way back stays."]
    assert after.layouts[1:] == looks.layouts[1:]

    paper = row(zone.name, "left of the number").model_copy(
        update={"piece": "", "component": "Paper"}
    )
    more = build_looks(run, looks.id, out.model_copy(update={"places": [paper]}), after)
    gone = build_looks(run, looks.id, out.model_copy(update={"places": [paper.model_copy(update={"width_percent": 0})]}), more)  # fmt: skip

    def papers(x: Any) -> int:
        return sum(p.component == "Paper" for y in x.layouts for z in y.zones for p in z.parts)

    assert (papers(after), papers(more), papers(gone)) == (0, 1, 0)

    name = run.book.briefs[0].name
    known = row(zone.name, "left").model_copy(update={"content": f"[name of {run.book.briefs[0].id}]; [{name}]; [price]"})  # fmt: skip
    named = build_looks(run, looks.id, out.model_copy(update={"places": [known]}), after)
    shown = {p.content for x in named.layouts for z in x.zones for p in z.parts}
    assert f"{name}; {name}; [price]" in shown  # the name of a screen is known, a price is not


def test_a_useful_touch_that_is_nothing_special_is_built_as_a_matter_of_course(small, written):
    """The judge sent back "the sound stops when the plug is pulled": nothing special, and then nobody would have done it."""
    run = written(small, "book_anchors")
    looks = run.book.screen_looks[0]
    plug = Touch(id=f"{looks.id}.touch.1", idea="The sound stops when the plug is pulled.", without="It goes on.")  # fmt: skip
    looks.touches = [plug]
    verdict = Verdict(id=plug.id, keep=False, reason="Every player does it.", do_anyway=True)
    w = Writer(run)
    screen_layout_write._send_back(w, looks.id, [(plug, verdict)])
    screen_layout_write._send_back(w, looks.id, [(plug, verdict)])
    [course] = [x for x in looks.same_in_all if x.startswith(OF_COURSE)]
    assert "The sound stops when the plug is pulled. Without it: It goes on." in course
    given = ls.ScreenLayoutsOut(screens=[], layouts=[], zones=[], places=[], motions=[], moments=[], same_in_all=[ls.SameRow(screen=looks.id, text="The bar stays.")], touches=[], needs_names=[], closed=[])  # fmt: skip
    assert build_looks(run, looks.id, given, looks).same_in_all == [course, "The bar stays."]
    assert (
        build_looks(run, looks.id, given, looks).touches == looks.touches
    )  # nothing given: nothing changes
    none = given.model_copy(update={"touches": [ls.TouchRow(screen=looks.id, idea="", without="", needs="")]})  # fmt: skip
    assert (
        build_looks(run, looks.id, none, looks).touches == []
    )  # this screen is better without one


def test_two_new_lines_do_not_push_out_the_twelve_that_stand(small, written):
    """A writer mended one layout and added two lines; ten sentences about loading and failing were gone. Only a writer
    who gives every layout anew gives the whole list anew."""
    run = written(small, "book_anchors")
    looks = run.book.screen_looks[0]
    course = f"{OF_COURSE} The sound stops."
    looks.same_in_all = ["Loading: grey rows.", "No internet: the line on top.", course]
    letters = [x.id[-1] for x in looks.layouts]
    assert len(letters) > 1
    new = [ls.SameRow(screen=looks.id, text="Largest letters: two rows.")]

    def given(of: list[str]) -> ls.ScreenLayoutsOut:
        zones = [ls.ZoneRow(screen=looks.id, layout=x, name="Top", from_percent=0, to_percent=100, stays=False) for x in of]  # fmt: skip
        return ls.ScreenLayoutsOut(screens=[], layouts=[], zones=zones, places=[], motions=[], moments=[], same_in_all=new, touches=[], needs_names=[], closed=[])  # fmt: skip

    for few in ([], letters[:1]):
        stays = build_looks(run, looks.id, given(few), looks).same_in_all
        assert stays == [*looks.same_in_all, "Largest letters: two rows."]
    assert build_looks(run, looks.id, given(letters), looks).same_in_all == [new[0].text, course]


def test_what_is_built_anyway_keeps_the_limits_of_the_judge(small, written):
    looks = written(small, "book_anchors").book.screen_looks[0]
    plug = Touch(id=f"{looks.id}.touch.1", idea="The phone stays lit in the queue.", without="It goes dark.")  # fmt: skip
    looks.touches = [plug]
    row = JudgeOut.model_validate({"verdicts": [{"label": "G1-A", "would_also_fit": "any shop", "nearest": "", "failed": ["swap"], "keep": False, "place": 1, "reason": "Any shop would.", "mend": "only while the counter is open", "do_anyway": True}]})  # fmt: skip
    assert row.verdicts[0].do_anyway and row.verdicts[0].mend
    w = Writer(written(small, "book_anchors"))
    verdict = Verdict(id=plug.id, keep=False, reason="Any shop would.", mend="only while the counter is open", do_anyway=True)  # fmt: skip
    screen_layout_write._send_back(w, looks.id, [(plug, verdict)])
    [course] = [x for x in w.book.looks_of(looks.id).same_in_all if x.startswith(OF_COURSE)]
    assert course.endswith("But: only while the counter is open")


def test_a_question_the_check_asks_in_full_is_not_asked_twice(monkeypatch: pytest.MonkeyPatch):
    from types import SimpleNamespace

    from mde_spec_agent.lanes.book.screen_write import Writer
    from mde_spec_core.book.questions import button_questions

    ask = {q.key: q.ask for q in button_questions()}
    w = Writer.__new__(Writer)
    w.book = SimpleNamespace(work=lambda s: s)  # type: ignore[assignment]
    rows = ["SCR-001: not said: empty: What?", "SCR-001.send: not said: never, locked", "SCR-001.back: not said: never"]  # fmt: skip
    monkeypatch.setattr(Writer, "open", lambda self, works: rows)
    found = [f"SCR-001.send: The button “Send” has no answer to: {ask['never']} Answer it.",
             f"SCR-001.back: The button “Back” has no answer to: {ask['never']} Answer it."]  # fmt: skip
    assert w.all_open("SCR-001", found) == [*found, rows[0], "SCR-001.send: not said: locked"]
