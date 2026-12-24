"""The flat shapes: shallow enough for a schema, and put together by code without ever raising."""

from __future__ import annotations

from typing import Any

import pytest
from pydantic import BaseModel

from mde_llm_gateway.strict_schema import to_strict_schema
from mde_research_agent.book.sheet_build import (
    Build,
    bodies,
    close_zones,
    ids,
    join,
    nothing_found,
    see_below,
)
from mde_research_agent.calls.book import (
    builder_check,
    enhance_sheet,
    look,
    profile,
    summary,
    write_sheet,
)
from mde_research_agent.calls.book.wire import (
    AnswerRec,
    AnswersOut,
    BuildOut,
    BuildRec,
    FeatureRec,
    FeaturesOut,
    LayoutRec,
    PartRec,
    RunsInRec,
    ScreenRec,
    ScreensOut,
    StateRec,
    TouchRec,
    ZoneRec,
)
from mde_research_agent.domain.book import (
    AnswerBody,
    BuildBody,
    FeatureBody,
    Line,
    ScreenBody,
    Zone,
)

SPECS = [
    s for m in (profile, write_sheet, builder_check, enhance_sheet, look, summary) for s in m.SPECS
]


def _depth(schema: dict[str, Any], node: Any) -> int:
    if isinstance(node, list):
        return max((_depth(schema, n) for n in node), default=0)
    if not isinstance(node, dict):
        return 0
    if "$ref" in node:
        return _depth(schema, schema["$defs"][node["$ref"].rsplit("/", 1)[1]])
    own = 1 if node.get("type") in ("object", "array") else 0
    inner = [node.get("items"), node.get("anyOf"), list(node.get("properties", {}).values())]
    return own + max((_depth(schema, n) for n in inner), default=0)


@pytest.mark.parametrize("spec", SPECS, ids=lambda s: s.id)
def test_every_answer_has_a_strict_shallow_schema(spec: Any) -> None:
    schema = to_strict_schema(spec.spec.output_model)
    assert _depth(schema, schema) <= 5
    assert spec.spec.untrusted_inputs == ("text",), "what the web said is data, never an order"
    assert spec.spec.mock_handler and spec.fallback is not None


def test_there_is_one_writing_and_one_enhancing_call_for_each_kind_of_sheet() -> None:
    names = {s.id for s in SPECS}
    for kind in ("feature", "path", "screen", "content", "build", "answer"):
        assert {f"rsch.book.write_sheet.{kind}", f"rsch.book.enhance_sheet.{kind}"} <= names


def _build(**names: str) -> Build:
    return Build(names=names, apps={"X01": "Toolnest", "X02": "Borrowbarn"})


def _found(sheet: str, text: str, **more: Any) -> dict[str, Any]:
    return {"sheet": sheet, "text": text, "mark": "found", "rests_on": ["K001"], **more}


def test_numbers_are_read_however_a_model_writes_them() -> None:
    assert ids(["K001, K002", "(K002)", " Y03 ", "LOOK", ""]) == ["K001", "K002", "Y03", "LOOK"]


def test_a_feature_is_put_together_and_strays_are_dropped_with_a_note() -> None:
    out = FeaturesOut(
        lines=[
            FeatureRec(part="in_short", **_found("F01", "The list shows what is in.")),
            FeatureRec(part="app_step", app="toolnest", **_found("F01", "Type a word.")),
            FeatureRec(part="app_detail", app="X01", **_found("F01", "In comes first.")),
            FeatureRec(part="app_step", app="X09", **_found("F01", "An app nobody named.")),
            FeatureRec(part="limit", **_found("F99", "A sheet nobody asked for.")),
            FeatureRec(part="limit", **_found("F01", "   ")),
        ],
        states=[StateRec(state="empty", **_found("F01", "Nothing here."))],
    )
    b = _build(F01="See the tools")
    made = bodies(b, "feature", out)
    assert list(made) == ["F01"]
    body = made["F01"]
    assert isinstance(body, FeatureBody)
    assert body.in_short.text == "The list shows what is in."
    assert [(w.app, len(w.steps), len(w.details)) for w in body.app_ways] == [("X01", 1, 1)]
    assert body.states[0].state == "empty" and body.limits == []
    notes = " ".join(b.notes)
    assert "no such app X09" in notes and "no such sheet F99" in notes
    assert "a line without words" in notes


def test_a_forgotten_opening_line_moves_up_and_is_not_told_twice() -> None:
    out = AnswersOut(lines=[AnswerRec(part="line", **_found("L01", "Seven days are usual."))])
    body = bodies(_build(L01="How long"), "answer", out)["L01"]
    assert isinstance(body, AnswerBody)
    assert body.in_short.text == "Seven days are usual." and body.lines == []


def test_a_sheet_that_says_something_never_opens_with_nothing_found() -> None:
    out = FeaturesOut(states=[StateRec(state="empty", **_found("F01", "Nothing here."))])
    body = bodies(_build(F01="See the tools"), "feature", out)["F01"]
    assert isinstance(body, FeatureBody)
    assert body.in_short == see_below("See the tools")


def test_layouts_are_nested_by_letter_and_a_part_of_no_zone_is_dropped() -> None:
    of = {"sheet": "S01", "layout": "a"}
    out = ScreensOut(
        lines=[ScreenRec(part="first_question", sheet="S01", mark="usual", text="Is it there?")],
        layouts=[
            LayoutRec(
                **of, name="Rows", good_when="Names matter.", fixed="The top.", scrolls="Rows.",
                layers="", style="Green for In.", rests_on=["Y01"], text="Names first.",
            )
        ],
        zones=[
            ZoneRec(**of, zone="Rows", from_pct=16, to_pct=99),
            ZoneRec(**of, zone="Top", from_pct=0, to_pct=15),
        ],
        parts=[
            PartRec(**of, zone="Top", what="field", place="top", size="full width", shape="", content="Search"),
            PartRec(**of, zone="Cellar", what="card", place="", size="", shape="", content=""),
        ],
        touches=[TouchRec(**of, on="a row", follows="its page opens")],
    )  # fmt: skip
    b = _build(S01="Tools")
    body = bodies(b, "screen", out)["S01"]
    assert isinstance(body, ScreenBody)
    [layout] = body.our_layouts
    assert [(z.name, z.from_pct, z.to_pct) for z in layout.zones] == [
        ("Top", 0, 15),
        ("Rows", 15, 100),
    ]
    assert layout.zones[0].holds[0].what == "field" and layout.mark == "advice"
    assert layout.touches[0].follows == "its page opens"
    assert any("no zone Cellar" in n for n in b.notes)


def test_only_rounding_is_closed_a_real_hole_stays_visible() -> None:
    zones = [Zone(name="a", from_pct=0, to_pct=20), Zone(name="b", from_pct=40, to_pct=100)]
    assert [z.from_pct for z in close_zones(zones, 3)] == [0, 40]


def test_the_first_word_about_where_a_part_runs_counts() -> None:
    out = BuildOut(
        lines=[BuildRec(part="offer", **_found("H01", "The camera part."))],
        runs_in=[RunsInRec(sheet="H01", runs_in="expo_go"), RunsInRec(sheet="H01", runs_in="not_stated")],
    )  # fmt: skip
    body = bodies(_build(H01="A photo"), "build", out)["H01"]
    assert isinstance(body, BuildBody) and body.runs_in == "expo_go"


def test_joining_keeps_the_old_lines_and_adds_only_new_ones() -> None:
    a, z = (Line(text=t, mark="found", rests_on=["K001"]) for t in ("Old.", "New."))
    old = AnswerBody(in_short=nothing_found("How long"), lines=[a])
    joined = join(old, AnswerBody(in_short=nothing_found("How long"), lines=[a, z]), "How long")
    assert isinstance(joined, AnswerBody)
    assert joined.in_short == a, "something was found, so the sheet no longer opens with nothing"
    assert joined.lines == [z]


def test_an_empty_answer_makes_no_sheet() -> None:
    empty: list[tuple[Any, type[BaseModel]]] = [("feature", FeaturesOut), ("screen", ScreensOut)]
    for kind, shape in empty:
        assert bodies(_build(F01="x"), kind, shape()) == {}
