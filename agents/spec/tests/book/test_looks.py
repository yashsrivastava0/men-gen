"""The step ``book_looks``: three complete looks that can be read and are far apart, for apps of very different kinds; what
the person said holds in all of them; a judge who may refuse everything; a memory that keeps two apps apart."""

from __future__ import annotations

import asyncio
import copy
import json
from collections.abc import Callable
from pathlib import Path
from typing import Any
from xml.etree import ElementTree

import pytest

from evals.spec_book import mock_inputs
from evals.spec_book.five_apps import FIVE
from mde_spec_agent.lanes.book import step_looks
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.judge.mock import handle as judge_mock
from mde_spec_agent.lanes.book.look.memory import FILE, ideas_alike
from mde_spec_agent.lanes.book.look.mock import handle as look_mock
from mde_spec_agent.lanes.book.look_ideas.mock import handle as ideas_mock
from mde_spec_agent.lanes.book.look_ideas.schema import LookIdeasIn
from mde_spec_agent.lanes.book.patterns.mock import handle as patterns_mock
from mde_spec_agent.lanes.book.step_connect import freeze_step
from mde_spec_core.book import CheckInput, Finding, dumps
from mde_spec_core.book.checks_base import every_line
from mde_spec_core.book.checks_looks import CHECKS
from mde_spec_core.book.distance import distance, fingerprints
from mde_spec_core.book.drawing import draw_layout
from mde_spec_core.book.look_colours import fill_only, is_dark
from mde_spec_core.book.looks import PATTERN_TOPICS, Look
from mde_spec_core.book.screens import Layout, Placed, Zone

OUTPUTS = Path(__file__).resolve().parents[4] / "evals/spec_book/packages"
Open = Callable[..., BookRun]


def package(name: str) -> dict[str, Any]:
    if name == "small":
        return mock_inputs.small()
    if name in FIVE:
        return FIVE[name]()
    path = OUTPUTS / f"{name}.json"
    return json.loads(path.read_text(encoding="utf-8"))


APPS = ("small", "medium-bakery", "small-moving", *FIVE)


def write(run: BookRun) -> BookRun:
    async def step() -> None:
        await step_looks.looks_step(run.ctx)
        await freeze_step(run.ctx)  # patterns and components

    asyncio.run(step())
    return run


def found(run: BookRun, *numbers: int) -> list[Finding]:
    given = CheckInput(book=run.book, memory=step_looks.memory_of(run))
    return [f for n in numbers for f in CHECKS[n](given)]


def light(look: Look, role: str) -> str:
    return next(c.light for c in look.colours if c.role == role)


def asked(run: BookRun, call: str) -> list[Any]:
    runner: Any = run.ctx.runner
    return [g for (c, _), g in zip(runner.asked, runner.given, strict=True) if c == f"spec.book.{call}"]  # fmt: skip


# ------------------------------------------------------------------------------------------------- every kind of app
@pytest.mark.parametrize("name", APPS)
def test_three_looks_that_can_be_read_and_are_far_apart(name: str, open_book: Open) -> None:
    run = write(open_book(package(name)))
    book = run.book
    assert [x.number for x in book.looks] == [1, 2, 3]
    assert found(run, 12, 13) == []
    assert book.flags == []
    left = {f.where for f in every_line(CheckInput(book=book))}
    assert not {x for x in left if x.startswith("LOOK")}
    assert [x.recommended for x in book.looks].count(True) == 1
    assert next(x for x in book.looks if x.recommended).relation != "bolder"
    assert len([i for i in book.ideas if i.kept]) == 3 and len(book.ideas) == 6
    assert {a.id for a in book.character.answers} >= {"CHR.pace", "CHR.world", "CHR.carrier"}
    for x in book.looks:
        assert len(x.fonts) == 2 and len(x.spoilers) == 3 and x.motion and x.parts
        topics = [p.topic for p in book.patterns if p.id in x.patterns]
        assert topics == list(PATTERN_TOPICS)
    assert len(book.components) >= 8


def test_the_same_package_gives_the_same_book(open_book: Open) -> None:
    one, two = write(open_book(package("small"))), write(open_book(package("small")))
    assert dumps(one.book) == dumps(two.book)


def test_right_to_left_is_drawn_from_its_own_typefaces(open_book: Open) -> None:
    run = write(open_book(package("one-verse")))
    zone = Zone(name="z", from_percent=0, to_percent=100, parts=[Placed(component="Verse", content="بيت", place="")])  # fmt: skip
    layout = Layout(id="SCR-001.layout.A", name="A", idea="x", zones=[zone])
    svg = draw_layout(run.book, "SCR-001", layout, run.book.looks[0])
    assert ElementTree.fromstring(svg).get("direction") == "rtl"  # noqa: S314 - our own drawing
    assert "right to left" in asked(run, "look")[0].languages


def test_a_package_that_says_nothing_about_the_look(open_book: Open) -> None:
    run = open_book(package("small"))
    run.book.lines = [x for x in run.book.lines if x.record not in ("LOOK", "NICHE")]
    write(run)
    assert len(run.book.looks) == 3 and found(run, 12, 13) == []
    assert asked(run, "look_ideas")[0].left_open


# ------------------------------------------------------------------------------------------------ what the person said
def test_a_named_colour_that_cannot_be_read_is_kept_and_used_elsewhere_with_the_reason(
    open_book: Open,
) -> None:
    book = write(open_book(package("same-song"))).book
    assert any("(main #FFC800)" in x for x in book.character.must_hold)
    for x in book.looks:
        main = next(c for c in x.colours if c.role == "main")
        assert main.light == "#FFC800" and main.said
        assert next(c for c in x.other_colours if c.role == "main").light == "#FFC800"
        if not is_dark(light(x, "ground")):
            assert fill_only(main) and "to 1" in main.used_for and "text" in main.used_for


def test_one_look_shows_exactly_the_colours_the_person_picked(open_book: Open) -> None:
    """The judge found the ground of the palette too tame and asked for a real brown, and the look left the palette; then
    none of the three showed what the person had picked."""

    def browner(given: Any) -> Any:
        out = look_mock(given)
        for c in out.colours:
            if c.role == "ground" and given.number == 1 and c.set == "first":
                c.hex = "#DFCBA8"
        return out

    def strict(given: Any) -> Any:
        out = judge_mock(given)
        for v in out.verdicts if given.kind == "looks" else []:
            v.mend = "Take a real brown for the ground."
        return out

    answers = {"spec.book.look": browner, "spec.book.judge": strict}
    run = write(open_book(package("small-moving"), answers=answers))
    picked = next(x.text for x in run.book.lines if x.id == "LOOK.palette")
    assert f"ground {light(run.book.looks[0], 'ground')}" in picked and found(run, 13) == []
    again = [g for g in asked(run, "look") if g.questions]
    told = {g.number: "The person chose these colours and this look keeps them" in g.questions for g in again}  # fmt: skip
    assert told == {1: True, 2: False, 3: False}
    assert "You wrote ground #DFCBA8" in again[0].questions
    seen = next(g for g in asked(run, "judge") if g.kind == "looks")
    assert seen.items.count("The person chose these and they stay: ground") == 1
    run.book.looks[0].colours[0].light = "#DFCBA8"
    assert "ground is #DFCBA8" in found(run, 13)[0].what


def test_a_rule_keeps_all_three_inside(open_book: Open) -> None:
    def too_light(given: Any) -> Any:
        out = look_mock(given)
        for c in out.colours:
            if c.role == "ground" and given.number == 2:
                c.hex = "#FFF7E8"
        return out

    run = write(open_book(package("cellar-table"), answers={"spec.book.look": too_light}))
    assert {x.relation for x in run.book.looks} == {"inside"}
    assert all(is_dark(light(x, "ground")) for x in run.book.looks)
    assert all(g.tone == "dark" and g.relation != "bolder" for g in asked(run, "look"))
    again = [g for g in asked(run, "look") if g.questions]
    assert [g.number for g in again] == [2] and "is not dark" in again[0].questions
    assert all(g.rule for g in asked(run, "look_ideas"))


def test_a_rule_about_colours_leaves_no_look_its_own_ground(open_book: Open) -> None:
    export = package("small")
    look = _look_of(export)
    look["colours"]["strength"] = "rule"
    book = write(open_book(export)).book
    assert {light(x, "ground") for x in book.looks} == {"#F6F8FA"}
    assert {light(x, "second") for x in book.looks} == {"#E9F1F7"}


def _look_of(export: dict[str, Any]) -> dict[str, Any]:
    """The part of the export that holds the look, wherever agent 1 keeps the package."""

    def search(value: Any) -> dict[str, Any] | None:
        if isinstance(value, dict):
            if {"style", "colours", "palette"} <= set(value):
                return value
            value = list(value.values())
        if isinstance(value, list):
            return next((x for v in value if (x := search(v))), None)
        return None

    look = search(export)
    assert look is not None
    return look


def test_letters_keep_the_smallest_size_the_real_weights_and_the_list(open_book: Open) -> None:
    def odd(given: Any) -> Any:
        out = look_mock(given)
        for f in out.fonts:
            if f.role == "title" and given.number == 1 and not given.questions:
                f.family = "Invented Sans"
            if f.role == "body" and given.number == 3:
                f.family, f.weight, f.points = "Anton", 700, 9
        return out

    run = write(open_book(package("small"), answers={"spec.book.look": odd}))
    uses = {(x.number, u.role): u for x in run.book.looks for u in x.fonts[0].uses}
    assert all(u.points >= 16 for u in uses.values())
    assert uses[(3, "body")].family == "Anton" and uses[(3, "body")].weight == 400
    again = [g for g in asked(run, "look") if g.questions]
    assert [g.number for g in again] == [1] and "Invented Sans is not in the list" in again[0].questions  # fmt: skip
    assert found(run, 12) == []


def test_a_second_script_gets_a_family_beside_the_chosen_one(open_book: Open) -> None:
    run = open_book(package("small"))
    run.book.meta.languages = ["en", "ka"]
    write(run)
    assert "comes from" in asked(run, "look")[0].letters
    notes = [u.note for x in run.book.looks for u in x.fonts[0].uses]
    assert any("Georgian in " in n for n in notes) and found(run, 12) == []


def test_empty_words_go_back_to_the_writer(open_book: Open) -> None:
    def empty(given: Any) -> Any:
        out = look_mock(given)
        if given.number == 2 and not given.questions:
            out.idea = "A clean and modern surface with an elegant feel"
        return out

    run = write(open_book(package("small"), answers={"spec.book.look": empty}))
    again = [g for g in asked(run, "look") if g.questions]
    assert [g.number for g in again] == [2] and "“modern” says nothing" in again[0].questions
    assert again[0].before
    # "clean" is the person's own word here (Clean linen), so it is theirs to use
    assert "“clean”" not in again[0].questions


# ---------------------------------------------------------------------------------------------------------- the judge
def _refuse(kind: str) -> Callable[[Any], Any]:
    def judge(given: Any) -> Any:
        out = judge_mock(given)
        if given.kind == kind:
            for v in out.verdicts:
                v.keep, v.failed, v.reason = False, ["swap"], f"{v.label} would fit a list of anything"  # fmt: skip
        return out

    return judge


def test_when_all_ideas_are_refused_there_is_one_new_round_and_then_the_best_three(
    open_book: Open,
) -> None:
    run = write(open_book(package("small"), answers={"spec.book.judge": _refuse("ideas")}))
    ideas = asked(run, "look_ideas")
    assert len(ideas) == 4 and "would fit a list of anything" in ideas[2].rejected
    assert len([g for g in asked(run, "judge") if g.kind == "ideas"]) == 2
    assert len(run.book.looks) == 3
    assert [f.code for f in run.book.flags] == ["ideas"]
    kept = [i for i in run.book.ideas if i.kept]
    assert len(kept) == 3 and all(int(i.id[5:]) > 6 and i.failed == ["swap"] for i in kept)


def test_looks_that_are_refused_twice_are_flagged(open_book: Open) -> None:
    run = write(open_book(package("small"), answers={"spec.book.judge": _refuse("looks")}))
    assert len(asked(run, "look")) == 6
    assert [(f.code, f.where) for f in run.book.flags] == [("look", f"LOOK-{n}") for n in (1, 2, 3)]


def test_two_ideas_that_stay_are_joined_by_one_of_a_new_round(open_book: Open) -> None:
    rounds = iter((2, 3))

    def two(given: Any) -> Any:
        out = judge_mock(given)
        if given.kind == "ideas":
            most = next(rounds)
            for v in out.verdicts:
                v.keep = v.place <= most
                v.reason = v.reason or "one sees the same as in the first one"
        return out

    run = write(open_book(package("small"), answers={"spec.book.judge": two}))
    assert [g.want for g in asked(run, "look_ideas")] == [3, 3, 2, 2]
    assert asked(run, "look_ideas")[2].kept and run.book.flags == []


# --------------------------------------------------------------------------------------------------------- the memory
@pytest.fixture
def remembering(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SPEC_LOOKS_MEMORY", "on")


def test_two_apps_with_the_same_wishes_get_different_looks(
    open_book: Open, remembering: None
) -> None:
    one, two = write(open_book(package("small"))), write(open_book(package("small")))
    assert found(two, 13) == [] and two.book.flags == []
    first, second = fingerprints(one.book), fingerprints(two.book)
    assert min(distance(a, b) for a in first.values() for b in second.values()) >= 0.30
    assert all(x.near for x in two.book.looks) and not any(x.near for x in one.book.looks)


def test_a_run_reads_its_own_copy_and_adds_its_looks_once(
    open_book: Open, remembering: None
) -> None:
    run = write(open_book(package("small")))
    shared = run.ctx.store.root / FILE
    rows = [json.loads(x) for x in shared.read_text(encoding="utf-8").splitlines()]
    assert len(rows) == 3 and step_looks.memory_of(run) == ()
    before = dumps(run.book)
    write(run)
    assert dumps(run.book) == before
    assert len(shared.read_text(encoding="utf-8").splitlines()) == 3
    assert run.book.meta.name and run.book.meta.name not in shared.read_text(encoding="utf-8")


def test_an_offline_run_reads_the_memory_and_gives_nothing_out(open_book: Open) -> None:
    run = open_book(package("small"))
    shared = run.ctx.store.root / FILE
    shared.write_text('{"idea": "A clock", "corners": 3}\nbroken {\n', encoding="utf-8")
    write(run)
    assert step_looks.memory_of(run) == ({"idea": "A clock", "corners": 3},)
    assert len(shared.read_text(encoding="utf-8").splitlines()) == 2


def test_a_run_that_starts_from_another_sees_what_that_one_saw(
    open_book: Open, remembering: None
) -> None:
    one = write(open_book(package("small")))
    two = write(open_book(package("small"), from_run=one.ctx.run_id))
    assert step_looks.memory_of(two) == ()
    assert dumps(two.book) == dumps(one.book)
    shared = two.ctx.store.root / FILE
    assert len(shared.read_text(encoding="utf-8").splitlines()) == 3  # nothing new was given out


# ------------------------------------------------------------------------------------------------------ a later change
def test_a_change_elsewhere_leaves_the_looks_byte_for_byte(open_book: Open) -> None:
    one = write(open_book(package("small")))
    one.book.looks[1].name = "The name somebody chose"
    export = package("small")
    text = json.dumps(export).replace("The machine, the day and the hour.", "The machine and the hour.")  # fmt: skip
    two = write(open_book(json.loads(text), previous=dumps(one.book)))
    assert [x.model_dump() for x in two.book.looks] == [x.model_dump() for x in one.book.looks]
    assert two.book.character == one.book.character and two.book.ideas == one.book.ideas
    assert asked(two, "look") == [] and two.book.patterns == one.book.patterns


def test_a_changed_wish_makes_new_looks_and_names_stay(open_book: Open) -> None:
    one = write(open_book(package("small")))
    one.book.components[0].job = "The earlier job"
    export = package("small")
    _look_of(export)["style"]["description"] = "Like chalk on a dark board"
    two = write(open_book(export, previous=dumps(one.book)))
    assert len(asked(two, "look")) >= 3
    assert "MainButton" in asked(two, "patterns")[0].already
    assert two.book.components[0].job == "The earlier job"
    assert [c.id for c in two.book.components] == [c.id for c in one.book.components]


# ------------------------------------------------------------------------------------------- patterns and components
def test_each_look_recommends_one_option_of_a_topic(open_book: Open) -> None:
    def messy(given: Any) -> Any:
        out = patterns_mock(given)
        more = [o.model_copy(update={"name": f"More {n}", "for_looks": []}) for n in range(3) for o in out.options if o.topic == "bar"]  # fmt: skip
        for o in out.options:
            o.for_looks = [1, 2] if o.topic == "form" else o.for_looks
        out.options = [*more, *out.options]
        return out

    book = write(open_book(package("small"), answers={"spec.book.patterns": messy})).book
    bar = [p for p in book.patterns if p.topic == "bar"]
    assert len(bar) == 3 and {p.name for p in bar} >= {"Places at the foot", "One page and a way back"}  # fmt: skip
    for topic in PATTERN_TOPICS:
        numbers = sorted(n for p in book.patterns if p.topic == topic for n in p.for_looks)
        assert numbers == [1, 2, 3], topic


def test_the_looks_name_the_components_of_the_family(open_book: Open) -> None:
    def own(given: Any) -> Any:
        out = patterns_mock(given)
        out.components[0].name = "BookTimeButton"
        return out

    book = write(open_book(package("small"), answers={"spec.book.patterns": own})).book
    names = {c.name for c in book.components}
    assert "BookTimeButton" in names
    assert {p.component for p in book.looks[0].parts} <= names


def test_the_facts_of_a_very_large_app_are_shortened_out_loud(open_book: Open) -> None:
    run = open_book(mock_inputs.big(60))
    run.limits = run.limits.model_copy(update={"field_chars_max": 9000})
    from mde_spec_agent.lanes.book.patterns.build import facts_text

    text = facts_text(run)
    assert len(text) <= 9000 and text.count("== SCR-") == 60


# ------------------------------------------------------------------------------------------------------------- repairs
def test_a_repair_writes_only_the_look_it_was_sent_for(open_book: Open) -> None:
    run = write(open_book(package("small")))
    before = copy.deepcopy(run.book.looks)

    def other(given: Any) -> Any:
        out = look_mock(given)
        out.name = "Written again"
        return out

    runner: Any = run.ctx.runner
    runner.answers["spec.book.look"] = other
    said = Finding(check=13, where="LOOK-2", what="LOOK-2 is too near.", fix="Other corners.", order="look:LOOK-2")  # fmt: skip
    asyncio.run(step_looks.REPAIRS["look"](run, [said]))
    assert [x.name for x in run.book.looks] == [before[0].name, "Written again", before[2].name]
    assert run.book.looks[1].patterns == before[1].patterns
    assert run.book.looks[0] == before[0] and run.book.looks[2] == before[2]
    last = asked(run, "look")[-1]
    assert "Other corners." in last.questions and before[1].name in last.before


@pytest.mark.parametrize("call", ["character", "patterns"])
def test_the_other_repairs_ask_with_the_findings(call: str, open_book: Open) -> None:
    run = write(open_book(package("small")))
    names = [c.name for c in run.book.components]
    said = Finding(check=1, where="LOOK.shape", what="In no record.", fix="Use it.", order=f"{call}:LOOK")  # fmt: skip
    asyncio.run(step_looks.REPAIRS[call](run, [said]))
    assert "LOOK.shape: In no record. Use it." in asked(run, call)[-1].questions
    assert [c.name for c in run.book.components] == names and len(run.book.looks) == 3


def test_an_idea_call_that_fails_leaves_a_number_and_no_invention() -> None:
    from mde_spec_agent.lanes.book.look_ideas.schema import LookIdeasIn

    out = ideas_mock(LookIdeasIn())
    assert len(out.ideas) == 3 and all("Nothing is said" in i.idea for i in out.ideas)


def test_a_look_may_fill_its_buttons_and_walls_with_colours_of_its_own(open_book: Open) -> None:
    from mde_spec_agent.lanes.book.look.schema import ColourRow, OwnColourRow
    from mde_spec_core.book.print_looks import look_md, look_tokens

    def painted(given: Any) -> Any:
        out = look_mock(given)
        if given.number == 1:
            out.colours.append(ColourRow(set="first", role="button", hex="#5B2A86", used_for="what sends something"))  # fmt: skip
            out.own_colours = [OwnColourRow(name="North wall", hex="#CFE3EE", used_for="behind what stands north")]  # fmt: skip
            row = next(p for p in out.parts if p.part == "picture")
            row.looks, row.states = "not used: the name in large letters does its job", ""
        assert given.screens  # the writer knows the screens the look has to carry
        return out

    run = write(open_book(package("small"), answers={"spec.book.look": painted}))
    look = run.book.looks[0]
    assert next(c for c in look.colours if c.role == "button").used_for == "what sends something"
    text, tokens = look_md(run.book, look), json.loads(look_tokens(look))
    assert "Colours only this look has" in text and "North wall" in text and "not used:" in text
    assert tokens["color"]["dark"]["button"] and tokens["color"]["light"]["own"]["north_wall"]
    assert found(run, 12) == []
    assert "Colours only this look has" not in look_md(run.book, run.book.looks[1])


def test_whoever_has_ideas_knows_what_apps_about_the_same_things_have_already(
    open_book: Open,
) -> None:
    """The looks of a second bakery stayed away from the colours of the first and began with the same idea."""
    run = open_book(package("medium-bakery"))
    rows = [
        {"idea": "The screen is a loaf, cut into slices", "structure": "bread, order and morning from top to bottom"},
        {"idea": "The score of a band", "structure": "lines and notes"},
        {"idea": "The screen is a loaf, cut into slices", "structure": "the same bread once more"},
    ]  # fmt: skip
    path = run.ctx.store.root / FILE
    path.write_text("".join(json.dumps(r) + "\n" for r in rows), encoding="utf-8")
    about = "People order bread in the evening. A loaf for the morning."
    assert ideas_alike(run, about) == ["The screen is a loaf, cut into slices"]
    assert ideas_alike(run, "Nothing of it") == []
    write(run)
    runner: Any = run.ctx.runner
    asked = [x for x in runner.given if isinstance(x, LookIdeasIn)]
    assert asked and all("cut into slices" in x.others_have for x in asked)
