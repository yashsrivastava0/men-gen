"""The fixed half in waves: anchors, examples, names, second writings, cut off answers, what a change leaves alone. Scripted
answers over the real steps; no model."""

from __future__ import annotations

import asyncio
import json
from collections import Counter
from collections.abc import Callable
from typing import Any

import pytest

from evals.spec_book import mock_inputs
from mde_spec_agent.calls.base import RunResult, Truncated
from mde_spec_agent.lanes import book as lane
from mde_spec_agent.lanes.book import screen_given, screen_names, step_screens
from mde_spec_agent.lanes.book.blocks import names_text
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.screen_layouts import schema as sl
from mde_spec_agent.lanes.book.screen_layouts.spec import layouts_fit
from mde_spec_agent.lanes.book.screen_works import schema as ws
from mde_spec_agent.lanes.book.screen_works.mock import handle
from mde_spec_agent.lanes.book.screen_works.spec import CALL as WORKS
from mde_spec_agent.lanes.book.screen_write import Writer, portions
from mde_spec_agent.lanes.book.why import why
from mde_spec_core.book import Finding, Line, dumps, loads
from mde_spec_core.book.checks_screens import unplaced
from mde_spec_core.book.depth import depth_of
from mde_spec_core.book.print_screens import screen_sheet
from mde_spec_core.book.screens import ScreenLooks
from mde_spec_core.book.trace import read_trace
from mde_spec_core.book.works import SharedField, SharedState, Value

BEFORE = ("book_sort", "book_loosen", "book_backbone", "book_looks", "book_freeze")
MINE = ("book_anchors", "book_screens", "book_deepen", "book_family")
W = WORKS.id


def steps(run: BookRun, *names: str) -> BookRun:
    async def go() -> None:
        for name in names:
            await lane.STEPS[name](run.ctx)

    asyncio.run(go())
    return run


def full(given: ws.ScreenWorksIn, mark: str = "") -> ws.ScreenWorksOut:
    """The baseline with every question answered: what a careful model gives back. ``mark`` makes two answers differ."""
    if given.asked:
        return ws.ScreenWorksOut(closed=[ws.ClosedRow(question=q, because="settled", where=[]) for q in given.asked])  # fmt: skip
    out = handle(given)
    for p in out.parts:
        p.says = "Words"
        p.sources, p.format, p.missing, p.longest = ["fixed"], f"as text{mark}", "nothing", "wraps"
    for a in out.actions:
        a.changes, a.says, a.back_from_there = "it is done", "Done.", "here"
    asked = [(q.partition(":")[0], s) for q in given.asks for s in given.screens]
    for q, s in asked:
        key = q.partition(" ")[0]
        if s in q or "(only" not in q:
            out.answers.append(ws.AnswerRow(screen=s, question=key, answer=f"It is said here{mark}.", where=[]))  # fmt: skip
    return out


def asked(run: BookRun, call: str = W, round: int | None = None) -> list[str]:
    """The orders of a call, in the order they were asked."""
    nodes = [node.split(":", 1)[1] for c, node in run.ctx.runner.asked if c == call]  # type: ignore[union-attr]
    rows = [n.rsplit(":", 1) for n in nodes]
    return [o for o, r in rows if round is None or int(r) == round]


def inputs(run: BookRun, call: str = W) -> list[Any]:
    runner: Any = run.ctx.runner
    return [g for (c, _), g in zip(runner.asked, runner.given, strict=True) if c == call]


@pytest.fixture
def written(open_book: Callable[..., BookRun]) -> Callable[..., BookRun]:
    """The small app, or another one, up to and with the last step of the screens."""

    def go(export: dict[str, Any], *names: str, **options: Any) -> BookRun:
        return steps(open_book(export, sort=False, **options), *BEFORE, *(names or MINE))

    return go


# ------------------------------------------------------------------------------------------------------ the baseline
def test_without_a_model_every_screen_gets_an_honest_sheet(small, written):
    run = written(small)
    book = run.book
    assert [w.id for w in book.works] == [b.id for b in book.briefs] == [x.id for x in book.screen_looks]  # fmt: skip
    said = " ".join(f"{x.case} {x.text}" for x in book.lines)
    for w in book.works:
        assert w.job and all(p.what in said and p.from_lines for p in w.parts)
        assert (
            depth_of(book, w).open and w.still_open
        )  # what nobody answered is said, not filled in
        assert "first_time" in " ".join(w.still_open)
    assert not [f for f in book.flags if f.code == "fallback"]
    trace = read_trace(run.ctx.store.run_dir(run.ctx.run_id))
    assert "made by: spec.book.screen_works" in why(book, book.works[0].actions[0].id, trace=trace)


def test_each_family_has_one_anchor_and_the_first_one_is_written_alone(written):
    run = written(mock_inputs.big(60), "book_anchors", "book_screens", answers={W: full})
    level = Counter(b.family for b in run.book.briefs if b.wave == 0)
    assert set(level.values()) == {1} and set(level) == {b.family for b in run.book.briefs}
    first, second, *_ = [g for g in inputs(run) if not g.asked]
    assert len(first.screens) == 1 and not first.examples and second.examples


def test_sixty_screens_go_in_waves_and_the_last_gets_what_the_first_got(written):
    run = written(mock_inputs.big(60), "book_anchors", "book_screens", answers={W: full})
    assert len(run.book.works) == 60
    limits = run.limits
    for g in inputs(run):
        main = [s for s in g.screens if run.book.brief(s).main]
        assert len(g.screens) <= (limits.portions.main_screens if main else limits.portions.ordinary_screens)  # fmt: skip
        assert len({run.book.brief(s).family for s in g.screens}) == 1
        assert g.examples.count("== SCR-") <= limits.examples_per_order
    waves = Counter(b.wave for b in run.book.briefs)
    orders = portions(run, [b.id for b in run.book.briefs if b.wave])
    assert max(waves) == -(-len(orders) // limits.wave_orders) > 2
    early, late = inputs(run)[1], inputs(run)[-1]
    assert late.examples and late.buttons == early.buttons
    general = [q for q in early.asks if "(only" not in q]
    assert general == [q for q in late.asks if "(only" not in q]
    share = [depth_of(run.book, w).share for w in run.book.works]
    assert min(share) == max(share) == 1.0


def test_a_partial_book_writes_only_its_screens(small, written):
    run = written(small, only=("SCR-002",))
    assert [w.id for w in run.book.works] == ["SCR-002"]


# ------------------------------------------------------------------------------------------------- names between waves
def test_the_names_of_a_wave_are_asked_together_and_put_in_place(small, written, monkeypatch):
    waves: list[tuple[str, list[str]]] = []

    async def answer(run: BookRun, requests: Any, *, wave: str) -> dict[str, str]:
        waves.append((wave, [f"{r.asked_by} {r.needs}" for r in requests]))
        return {r.id: "Machine.colour" if r.needs == "its colour" else "" for r in requests}

    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = full(given)
        for s in given.screens if not given.asked else []:
            part = next((p for p in out.parts if p.screen == s), None)
            if part:
                n = f"NEW-{given.screens.index(s) + 1}"
                part.sources = [f"listMachines.{n}", n]
                out.needs_names.append(ws.NameRow(screen=s, placeholder=n, kind="field", needs="its colour" if s != "SCR-002" else "its door", why="shown"))  # fmt: skip
        return out

    monkeypatch.setattr(screen_names, "answer_requests", answer)
    run = written(small, "book_anchors", "book_screens", answers={W: script})
    sources = {s for w in run.book.works for p in w.parts for s in p.sources}
    assert not any("NEW-" in s for s in sources)
    assert {"listMachines.colour", "Machine.colour"} <= sources
    assert len(waves) <= 1 + run.limits.wave_orders and waves[0][0] == "anchors 1"
    assert any(len(rows) > 1 for _, rows in waves)
    flags = [f for f in run.book.flags if f.code == "names" and f.where == "SCR-002"]
    assert (
        flags and "its door" in flags[0].text
    )  # nobody answered: named by its own words, and said


# ------------------------------------------------------------------------------------------------------ second writings
def test_a_thin_sheet_comes_back_once(small, written):
    thin: list[str] = []

    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        first = not asked_before.issuperset(given.screens)
        asked_before.update(given.screens)
        if given.asked:
            thin.append("+".join(given.screens))
        return handle(given) if first and len(asked_before) > 3 and not given.asked else full(given)

    asked_before: set[str] = set()
    run = written(small, "book_anchors", "book_screens", answers={W: script})
    level = {b.id for b in run.book.briefs if b.wave == 0}
    again = [s for o in asked(run, round=2) for s in o.split("+")]
    late = [b.id for b in run.book.briefs if b.wave and depth_of(run.book, run.book.work(b.id)).share < 0.8]  # fmt: skip
    assert late and set(late) <= set(again) and max(Counter(again).values()) == 1
    assert all(s in level or s in late for s in again)


def test_the_second_writing_changes_its_rows_and_leaves_every_other_byte(small, written):
    run = written(small, "book_anchors", "book_screens", answers={W: full})
    screen = next(w for w in run.book.works if len(w.actions) > 1 and w.parts and w.moments)
    before = {w.id: w.model_dump_json() for w in run.book.works}
    old = screen.model_copy(deep=True)
    button, gone = old.actions[0].id, old.moments[0].id
    key = button.partition(".")[2]

    def second(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        assert given.asked == ["Q1", "Q2"] and button in given.questions and button in given.sheet
        size = run.limits.texts  # answers come on top of a sheet that may be full
        most = size.sheet_main if run.book.brief(old.id).main else size.sheet_ordinary
        assert (
            f"{old.id}: at most {round(most * size.grown)} characters of text in all" in given.order
        )
        return ws.ScreenWorksOut(
            actions=[
                ws.ActionRow(
                    screen=old.id,
                    key=key,
                    label="",
                    does="-",
                    locked="everything",
                    from_lines=[],
                )
            ],  # fmt: skip
            checks=[
                ws.CheckRow(
                    screen=old.id, action=key, condition="it is free", says_otherwise="It is taken."
                )
            ],  # fmt: skip
            drop=[gone],
            closed=[ws.ClosedRow(question=q, where=[key]) for q in given.asked],
        )

    run.ctx.runner.answers[W] = second  # type: ignore[union-attr]
    found = [Finding(check=2, where=button, what=w, order=f"{'screen_works'}:{old.id}") for w in ("no lock.", "no condition.")]  # fmt: skip
    asyncio.run(step_screens.repair_works(run, found))
    new = run.book.work(old.id)
    assert new.actions[0].locked == "everything" and new.actions[0].label == old.actions[0].label
    assert old.actions[0].does and new.actions[0].does == ""  # a hyphen empties a field
    assert new.actions[0].from_lines == old.actions[0].from_lines
    assert [c.says_otherwise for c in new.actions[0].works_when] == ["It is taken."]
    assert gone not in {m.id for m in new.moments} and new.parts == old.parts
    assert new.actions[1:] == old.actions[1:]
    rest = {w.id: w.model_dump_json() for w in run.book.works if w.id != old.id}
    assert rest == {k: v for k, v in before.items() if k != old.id}


def test_the_last_reason_why_something_is_not_needed_counts(small, written):
    """A writer said "only the bottom row leads here", learned better, said so, and the sheet kept the first reason."""
    run = written(small, "book_anchors", "book_screens", answers={W: full})
    old = run.book.works[0]
    question = next(a.question for a in old.answered if a.question != "first_question")

    def reason(text: str) -> Callable[[ws.ScreenWorksIn], ws.ScreenWorksOut]:
        row = ws.NotNeededRow(screen=old.id, what=question, because=text)
        return lambda given: ws.ScreenWorksOut(not_needed=[row], closed=[ws.ClosedRow(question=q, where=[question]) for q in given.asked])  # fmt: skip

    for text in ("Nobody comes here.", "Only one screen leads here."):
        run.ctx.runner.answers[W] = reason(text)  # type: ignore[union-attr]
        found = [Finding(check=2, where=old.id, what=text, order=f"screen_works:{old.id}")]
        asyncio.run(step_screens.repair_works(run, found))
        now = next(a for a in run.book.work(old.id).answered if a.question == question)
        assert now.not_needed == text


def test_a_cut_off_answer_is_asked_again_in_halves(written):
    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        if len(given.screens) > 1:
            raise Truncated("cut off")
        return full(given)

    run = written(mock_inputs.big(20), "book_anchors", "book_screens", answers={W: script})
    whole = [o for o in asked(run) if "+" in o]
    assert whole and all(s in asked(run) for o in whole for s in o.split("+"))
    assert len(run.book.works) == 20 and all(w.parts for w in run.book.works)


def test_what_a_writer_decides_becomes_a_decision_with_a_steady_number(small, written):
    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = full(given)
        if "SCR-001" in given.screens and not given.asked:
            out.decisions = [ws.DecisionRow(screen="SCR-001", question="What if?", decision="Then so.", reason="It is safe.", was="The other way.", show=True, from_lines=["SCR-001.purpose.1"])]  # fmt: skip
        return out

    run = written(small, answers={W: script})
    (made,) = [d for d in run.book.decisions if d.question == "What if?"]
    assert made.kind == "cannot_work" and made.show and made.about[0] == "SCR-001"
    assert made.origin == "decided" and made.reason == "It is safe."
    assert len({d.id for d in run.book.decisions}) == len(run.book.decisions)


def test_wordings_of_one_text_share_its_place(small, written):
    """Each wording of a text became a part, and three layouts were asked for a place for each of forty."""

    def script(given: ws.ScreenWorksIn) -> ws.ScreenWorksOut:
        out = full(given)
        first = next((p for p in out.parts if p.screen == "SCR-001"), None)
        if first is None:
            return out
        for key, place in (("one_left", first.key), ("two_left", "one_left"), ("lost", "nowhere"), ("own", "own")):  # fmt: skip
            out.parts.append(first.model_copy(update={"key": key, "what": f"when {key}", "says": f"It says {key}.", "in_place_of": place}))  # fmt: skip
        return out

    run = written(small, answers={W: script})
    works = run.book.work("SCR-001")
    first, *more = [p for p in works.parts if p.id == works.parts[0].id or p.what.startswith("when ")]  # fmt: skip
    assert [p.in_place_of for p in more] == [first.id, first.id, "", ""]
    rows = screen_given.pieces(works)
    shown = f"{more[0].id} “It says one_left.”; {more[1].id} “It says two_left.”"
    assert shown in next(r for r in rows if r.startswith(first.id))
    place = sl.PlaceRow.model_construct(piece=more[0].id, screen="SCR-001", layout="A", zone="")
    given = sl.ScreenLayoutsIn.model_construct(screens=["SCR-001"], pieces=["\n".join(rows)])
    nothing: dict[str, Any] = {n: [] for n in sl.ScreenLayoutsOut.model_fields}
    answer = sl.ScreenLayoutsOut.model_construct(None, **nothing)
    answer.places = [place]
    assert not any(
        "is no part" in e for e in layouts_fit(given, answer)
    )  # it may be placed by its own name
    assert not any(r.startswith(more[0].id) for r in rows) and any(r.startswith(more[2].id) for r in rows)  # fmt: skip
    layout = run.book.looks_of("SCR-001").layouts[0].model_copy(deep=True)
    for z in layout.zones:
        z.parts = []
    lost = {n for n, _ in unplaced(works, ScreenLooks(id="SCR-001"), layout)}
    assert first.id in lost and more[2].id in lost and not lost & {more[0].id, more[1].id}
    assert f"In place of `{first.id.rpartition('.')[2]}`: when one_left" in screen_sheet(run.book, "SCR-001")  # fmt: skip


def test_a_call_that_failed_is_flagged_until_a_second_writing_answers_everything(small, written):
    def script(given: ws.ScreenWorksIn) -> Any:
        if not given.asked:
            return RunResult(output=handle(given), flagged=True, reason="no answer")
        out = full(given.model_copy(update={"asked": []}))
        out.closed = [ws.ClosedRow(question=q, where=["x"]) for q in given.asked]
        return out if "SCR-001" not in given.screens else ws.ScreenWorksOut(closed=out.closed)

    run = written(small, answers={W: script})
    failed = {f.where for f in run.book.flags if f.code == "fallback"}
    assert failed and all("SCR-001" in w for w in failed)
    assert not [q for w in run.book.works if w.id not in "+".join(failed) for q in w.still_open]


# ---------------------------------------------------------------------------------------------- the same input, a change
def test_the_same_input_again_asks_nothing(small, written):
    one = written(small, answers={W: full})
    two = written(small, answers={W: full}, from_run=one.ctx.run_id)
    assert asked(one) and not asked(two)
    assert [w.model_dump() for w in two.book.works] == [w.model_dump() for w in one.book.works]


def test_a_stopped_run_goes_on_with_the_same_anchors_and_pays_nothing_twice(small, written):
    one = written(small, "book_anchors", answers={W: full})
    two = written(small, answers={W: full}, from_run=one.ctx.run_id)
    level = [{b.id for b in r.book.briefs if b.wave == 0} for r in (one, two)]
    assert level[0] == level[1] and not set(asked(one, round=1)) & set(asked(two, round=1))
    assert asked(two, round=1)


def test_a_change_leaves_every_other_sheet_byte_for_byte(small, written):
    """Also the names the screens had asked for: the sheets that stay still use them."""

    def script(given: ws.ScreenWorksIn, mark: str = "") -> ws.ScreenWorksOut:
        out = full(given, mark)
        for n, s in enumerate(given.screens if not given.asked else [], 1):
            next(p for p in out.parts if p.screen == s).sources = [f"NEW-{n}"]
            out.needs_names.append(ws.NameRow(screen=s, placeholder=f"NEW-{n}", kind="shared", needs=f"memory of {s}", why="kept"))  # fmt: skip
        return out

    one = written(small, answers={W: script})
    changed = json.loads(json.dumps(small).replace("A neighbour books one machine for one time.", "A neighbour books one or two machines for one time."))  # fmt: skip
    assert changed != small
    two = written(changed, answers={W: lambda g: script(g, " now")}, previous=dumps(one.book))
    before, now = loads(dumps(one.book)), two.book
    touched = {b.id for b in now.briefs if "FTR-001" in b.features}
    assert touched and len(touched) < len(now.briefs)
    for b in now.briefs:
        same = now.work(b.id) == before.work(b.id) and now.looks_of(b.id) == before.looks_of(b.id)
        assert same == (b.id not in touched), b.id
    first = [g for g in inputs(two) if not g.asked]
    assert first and all(before.work(s).actions[0].id in g.already for g in first for s in g.screens if before.work(s).actions)  # fmt: skip


# ------------------------------------------------------------------------------------------------- what is no answer
def test_an_answer_that_cannot_be_used_says_why():
    given = ws.ScreenWorksIn(screens=["SCR-001"], asks=[], buttons=[])
    row = ws.PartRow(screen="SCR-009", key="a", what="x", sources=[], format="", missing="", longest="", from_lines=["K01"])  # fmt: skip
    lost = ws.SendRow(screen="SCR-001", action="go", name="id", comes_from="NEW-2.id")
    out = ws.ScreenWorksOut(parts=[row, row], sends=[lost])
    said = " ".join(e for v in WORKS.validators for e in v(given, out))
    for wanted in ("SCR-009", "no such button", "SCR-001 has no sheet", "NEW-2 is used"):
        assert wanted in said
    later = given.model_copy(update={"asked": ["Q1"], "sheet": "- id: SCR-001.go"})
    said = " ".join(e for v in WORKS.validators for e in v(later, ws.ScreenWorksOut(sends=[lost])))
    assert "Q1 has no row in closed" in said and "no such button" not in said


def test_an_empty_input_and_a_book_without_screens_do_no_harm(small, written):
    assert handle(ws.ScreenWorksIn()) == ws.ScreenWorksOut()
    run = written(small, only=("SCR-999",))
    assert run.book.works == [] and Writer(run).written() == []


def test_a_value_of_a_calls_own_says_what_it_can_be_and_the_state_everywhere_speaks_of_is_shown(small, written):  # fmt: skip
    """The writer of the first sheet of a bakery saw "wrong_because: choice" and had to word the failure around it."""
    run = written(small, "book_freeze")
    book = run.book
    op = next(o for o in book.operations if o.screens)
    screen = op.screens[0]
    op.outs.append(Value(name="wrong_because", type="choice", means="too_short or too_long", with_error="not_valid"))  # fmt: skip
    book.shared.append(SharedState(id="SHD-99", name="shop_clock", means="What time it is there.", kept="until closed", fields=[SharedField(name="now", type="moment", means="now")]))  # fmt: skip
    book.everywhere.append(Line(id="EVW.too_late", topic="too_late", text="The time comes from shop_clock.", origin="decided", reason="r"))  # fmt: skip
    text = names_text(book, [screen])
    assert "wrong_because: choice (only with not_valid) [too_short or too_long]" in text
    assert "shop_clock: What time it is there. Holds now (moment)." in text
