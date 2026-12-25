"""One touch on the approval page changes a line and everything that depends on it (D-285)."""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime
from typing import Any

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.brief import Brief
from mde_compass.domain.events import PackageAction
from mde_compass.domain.package import Line, OpenPoint, Package
from mde_compass.engine import package_wire as wire
from mde_compass.engine.package_change import ChangePlan, plan_change
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_marks import open_lines
from mde_compass.engine.package_walk import numbers_in, pointed_at, text_spots
from mde_compass.engine.patch import apply_ops

from .conftest import CTX, Player, write

NOW = datetime(2026, 12, 24, tzinfo=UTC)


def touch(pack: Package, player: Player | None = None, **action: Any) -> ChangePlan:
    do = PackageAction.model_validate({"event_id": "evt_9", "type": "package_action", **action})
    ports = (player or Player(pack)).ports
    return asyncio.run(plan_change(Brief(package=pack), do, ports, CTX, turn_id="evt_9"))


def applied(pack: Package, plan: ChangePlan) -> Package:
    """The operations give exactly the package of the plan, undo gives exactly the old one, and it still fits."""
    assert not plan.error and plan.ops
    brief = Brief(package=pack)
    done = apply_ops(brief, plan.ops, load_catalog(), now=NOW)
    assert done.errors == []
    assert done.brief.package == plan.package
    back = apply_ops(done.brief, done.inverse_ops, load_catalog(), now=NOW)
    assert back.errors == [] and back.brief.package is not None
    want, got = pack.model_dump(), back.brief.package.model_dump()
    for data in (want, got):  # a number is never given twice, also after undo
        data.pop("last")
    assert got == want
    out = done.brief.package
    assert out is not None
    assert [f for f in run_checks(out) if f not in run_checks(pack)] == [
        f
        for f in plan.findings
        if f.code != "not_followed"  # said by the change itself, not by a check
    ]
    return out


@pytest.mark.parametrize(("value", "kind"), [("later", "later"), ("no", "refused")])
def test_a_feature_that_goes_takes_everything_along(
    example: Package, value: str, kind: str
) -> None:
    plan = touch(example, action="set_feature", target="F07", value=value)
    out = applied(example, plan)
    assert plan.findings == []
    assert out.find("F07") is None and out.find("S12") is None  # the screen only it needed
    assert out.find("S14") is not None  # this one serves others too
    entry = next(n for n in out.not_included if n.what == "Tell the house team about somebody")
    assert (entry.kind, entry.mark, entry.falls_away) == (kind, "said", ["Tell the house team"])
    word: Any = out.find(entry.words[0])
    assert word.origin == "change" and word.source == "evt_9" and entry.what in word.text
    assert not {"F07", "S12"} & pointed_at(out)
    assert any("Tell the house team" in n for n in plan.notices)
    assert example.find("F07") is not None  # the plan is made on a copy


def test_a_feature_comes_back_with_a_card_and_a_screen(example: Package) -> None:
    player = Player(example)
    plan = touch(example, player, action="set_feature", target="N01", value="first")
    out = applied(example, plan)
    assert out.find("N01") is None
    card = next(f for f in out.features if f.name == "Payment and deposit")
    assert card.mark == "said" and card.screens
    page = next(s for s in out.screens if s.id == card.screens[0])
    assert page.shows and page.comes_from and any(page.id in p.screens for p in out.paths)
    request = player.requests("change")[0]
    assert [f.id for f in request.write.features] == [card.id]
    assert plan.findings == []


def test_a_change_of_mind_about_what_is_not_included(example: Package) -> None:
    player = Player(example)
    out = applied(example, touch(example, player, action="set_feature", target="N03", value="no"))
    entry: Any = out.find("N03")
    assert entry.kind == "refused" and entry.edited and entry.words
    assert player.asked == []  # nothing else depends on it, so no call


def test_a_changed_rule_carries_its_figure_and_calls_only_what_speaks_of_it(
    example: Package,
) -> None:
    def follow(request: wire.ChangeInput, out: wire.ChangeOutput) -> wire.ChangeOutput:
        return out.model_copy(update={"notices": ["The loan page follows."]})

    player = Player(example, change=follow)
    text = "A loan lasts at most 14 days; the owner can set fewer for a tool"
    plan = touch(example, player, action="change_line", target="R04.text", text=text)
    out = applied(example, plan)
    rule: Any = out.find("R04")
    assert (rule.text, rule.mark, rule.edited) == (text, "said", True)
    assert [f.value for f in rule.figures] == ["14"]
    asked = player.requests("change")
    assert asked and "14 days" in " ".join(asked[0].asked)
    assert "The loan page follows." in plan.notices


def test_the_call_cannot_touch_what_it_was_not_given(example: Package) -> None:
    before: Any = example.find("F01")

    def grab(request: wire.ChangeInput, out: wire.ChangeOutput) -> wire.ChangeOutput:
        stolen = Player(example).slice(
            wire.SliceInput.model_construct(
                todo=wire.Todo.model_construct(
                    features=[type("X", (), {"id": "F01"})()], screens=[]
                )
            )
        )
        stolen.features[0].sentence.text = "Something else"
        return out.model_copy(update={"features": stolen.features})

    player = Player(example, change=grab)
    text = "A loan lasts at most 14 days"
    out = applied(
        example, touch(example, player, action="change_line", target="R04.text", text=text)
    )
    now: Any = out.find("F01")
    assert now.sentence == before.sentence


@pytest.mark.parametrize(
    "target", ["F05.sentence", "app.name", "S05.shows[0]", "S05.name", "niche.who", "W01.wants"]
)
def test_a_changed_line_is_kept_word_for_word(example: Package, target: str) -> None:
    text = "Exactly my words, bus A12"
    out = applied(example, touch(example, action="change_line", target=target, text=text))
    word = out.words[-1]
    assert (word.text, word.origin) == (text, "change")
    spot = [s for s in text_spots(out) if s.value == text]
    assert spot, target
    holder: Any = spot[0].holder
    if isinstance(holder, Line):
        assert holder.mark == "said" and holder.words == [word.id]


def test_an_assumed_figure_changed_by_the_person_changes_its_rule(example: Package) -> None:
    out = applied(example, touch(example, action="assumed", target="A02", text="It comes at 9:00"))
    row: Any = out.find("A02")
    assert (row.state, row.mark, row.text) == ("changed", "said", "It comes at 9:00")
    yes = applied(example, touch(example, action="assumed", target="A02"))
    assert yes.find("A02").state == "accepted"  # type: ignore[union-attr]


def test_another_figure_goes_into_the_rule_without_a_call(example: Package) -> None:
    plan = touch(example, action="assumed", target="A01", text="A loan lasts at most 10 days")
    rule: Any = applied(example, plan).find("R04")
    assert rule.text == "A loan lasts at most 10 days; the owner can set fewer for a tool"
    assert [f.value for f in rule.figures] == ["10"] and rule.mark == "said"


def test_a_touch_leaves_everything_else_as_it_was(example: Package) -> None:
    pack = write(example, Player(example)).package
    plan = touch(pack, action="change_line", target="S13.purpose", text="Everything about me")
    applied(pack, plan)
    changed = {op.path for op in plan.ops}
    assert changed == {"package.S13", "package.words", "package.last"}
    yes = touch(pack, action="assumed", target="A03")
    assert {op.path for op in yes.ops} == {"package.A03"}


def test_an_answered_open_point_replaces_its_stand_in(example: Package) -> None:
    stand_in = example.open_points[0].stand_in
    card: Any = example.find("F10")
    card.does.text += f" {stand_in}"
    plan = touch(example, action="answer_open", target="O01", text="Ana and Rui")
    out = applied(example, plan)
    assert out.open_points == []
    now: Any = out.find("F10")
    assert "Ana and Rui" in now.does.text and stand_in not in now.does.text
    assert now.does.mark == "said" and now.does.words[-1] == out.words[-1].id


def test_an_answered_check(example: Package) -> None:
    player = Player(example)
    out = applied(example, touch(example, player, action="answer_check", target="C01", value="a"))
    assert out.please_check[0].answer == "a" and player.asked == []  # it says so already
    out = applied(example, touch(example, player, action="answer_check", target="C01", value="c"))
    assert out.please_check[0].answer == "c"
    assert "The house team decides" in " ".join(player.requests("change")[0].asked)
    own = applied(example, touch(example, action="answer_check", target="C01", text="They talk"))
    assert (own.please_check[0].own_words, own.please_check[0].answer) == ("They talk", "")


def test_size_and_look_are_the_persons_choice(example: Package) -> None:
    out = applied(example, touch(example, action="set_size", value="large"))
    assert (out.size, out.size_from) == ("large", "user")
    out = applied(
        example, touch(example, action="change_look", target="colours", text="It must be #AA3322")
    )
    assert out.look.colours.own_words == "It must be #AA3322"
    assert out.look.colours.strength == "rule" and out.look.palette is not None
    assert out.look.palette.main.upper() == "#AA3322"


@pytest.mark.parametrize(
    "action",
    [
        {"action": "set_feature", "target": "F99", "value": "no"},
        {"action": "set_feature", "target": "F01", "value": "maybe"},
        {"action": "change_line", "target": "F01.id", "text": "F07"},
        {"action": "change_line", "target": "F01.does", "text": " "},
        {"action": "change_line", "target": "U01.text", "text": "I never said that"},
        {"action": "answer_check", "target": "C01", "value": "z"},
        {"action": "answer_open", "target": "O09", "text": "x"},
        {"action": "set_size", "value": "huge"},
    ],
)
def test_what_is_not_possible_says_so_and_changes_nothing(example: Package, action: Any) -> None:
    before = example.model_dump_json()
    plan = touch(example, **action)
    assert plan.error and not plan.ops and example.model_dump_json() == before


def test_no_sentence_speaks_of_a_number_that_left(example: Package) -> None:
    card: Any = example.find("F05")
    card.does.text = "Sends the request. The report is F07."
    out = applied(example, touch(example, action="set_feature", target="F07", value="later"))
    assert out.find("F05").does.text == "Sends the request."  # type: ignore[union-attr]
    known = {r.id for r in out.records()}
    assert all(n in known for s in text_spots(out) for n in numbers_in(s.value))


PLACE = "One house in [town and country of the house]. All times are the local time of the house."


def _open_place(example: Package, *points: dict[str, Any]) -> Package:
    pack = example.model_copy(deep=True)
    pack.app.place = Line(text=PLACE, mark="open")
    pack.open_points = [OpenPoint(mark="open", **x) for x in points]
    pack.last["O"] = 9
    return pack


def test_the_answer_about_the_country_stands_in_the_line_about_the_place(example: Package) -> None:
    """Agent 2 reads the country out of this line, and only when it is not open (D-310)."""
    gap = "[town and country of the house]"
    where = {"id": "O01", "question": "In which town and country is it?", "stand_in": gap}
    line = {"id": "O02", "question": f'Only you can know this: "{PLACE}"', "stand_in": ""}
    pack = _open_place(example, {**where, "about": ["R01"]}, line)
    for target in ("O01", "O02"):  # both ask for the same thing: one answer settles both
        plan = touch(pack, action="answer_open", target=target, text="Porto, Portugal")
        out = applied(pack, plan)
        assert out.app.place.text.startswith("One house in Porto, Portugal. ")
        assert out.app.place.mark != "open" and out.app.place.words == [out.words[-1].id]
        assert out.open_points == []


def test_a_country_question_without_a_gap_decides_the_open_line_too(example: Package) -> None:
    pack = _open_place(
        example, {"id": "O01", "question": "Which country do they live in?", "stand_in": ""}
    )
    pack.app.place.text = "Until a country is named, it names no office"
    out = applied(pack, touch(pack, action="answer_open", target="O01", text="Portugal"))
    assert (out.app.place.text, out.app.place.mark) == ("Portugal", "said")


def test_another_question_leaves_the_line_about_the_place_alone(example: Package) -> None:
    pack = _open_place(
        example, {"id": "O01", "question": "Who opens the door?", "stand_in": "[a name]"}
    )
    out = applied(pack, touch(pack, action="answer_open", target="O01", text="The caretaker"))
    assert out.app.place.text == PLACE and out.app.place.mark == "open"


def test_a_gap_that_is_asked_for_is_not_asked_for_twice(example: Package) -> None:
    gap = "[town and country of the house]"
    pack = _open_place(
        example,
        {"id": "O01", "question": "In which town is it?", "stand_in": gap, "about": ["R01"]},
    )
    open_lines(pack)
    assert [o.id for o in pack.open_points] == ["O01"]
