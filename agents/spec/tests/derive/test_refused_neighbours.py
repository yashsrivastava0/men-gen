"""What a refusal takes away and what it leaves alone (SPC-32): the refused thing goes, its neighbours stay."""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake import SpecInput, read_export
from mde_spec_agent.derive import derive_graph
from mde_spec_agent.derive.refused import names_of, never_build_lines, strip_input, sweep
from mde_spec_core.graph import Acceptance, SpecGraph, Story

ROOT = Path(__file__).resolve().parents[4]
EXPORT = ROOT / "packages/compass-intake/tests/fixtures/package/toolshelf-export.json"


def export(*left_out: dict[str, Any]) -> dict[str, Any]:
    data = json.loads(EXPORT.read_text(encoding="utf-8"))
    for n, row in enumerate(left_out):
        data["brief"]["package"]["not_included"].append({"id": f"N9{n}", "mark": "said", **row})
    return data


def no(what: str, *also: str, kind: str = "refused") -> dict[str, Any]:
    return {"what": what, "kind": kind, "also_called": list(also)}


def plant(data: dict[str, Any], kind: str, id_: str, name: str, **more: Any) -> None:
    """A record of the older sections that the package knows nothing about."""
    row = copy.deepcopy(data["brief"][kind][0])
    row.update(id=id_, name=name, **more)
    data["brief"][kind].append(row)


def derived(data: dict[str, Any]) -> tuple[SpecGraph, SpecInput]:
    si = strip_input(read_export(data))
    return derive_graph(si).graph.model_copy(deep=True), si


def swept(data: dict[str, Any]) -> tuple[SpecGraph, list[dict[str, str]]]:
    g, si = derived(data)
    return g, sweep(g, names_of(si), si)


def removed(rows: list[dict[str, str]]) -> set[str]:
    return {r["node"] for r in rows if "kind" not in r}


def to_check(rows: list[dict[str, str]]) -> set[str]:
    return {r["node"] for r in rows if r.get("kind") == "needs_decision"}


@pytest.mark.parametrize("kind", ["not_picked", "refused"])
def test_a_left_out_word_inside_a_chosen_name_takes_nothing_away(kind: str) -> None:
    before, _ = derived(export())
    g, rows = swept(export(no("Shelf", kind=kind)))
    assert g.features["FTR-004"].name == "Put a tool on the shelf"
    assert g.features["FTR-004"].status == before.features["FTR-004"].status == "in"
    assert g.screens["SCR-005"].name == "Shelf" and g.screens["SCR-005"].status == "in"
    assert set(g.stories) == set(before.stories) and set(g.behaviors) == set(before.behaviors)
    assert {i for i, s in g.screens.items() if s.status == "in"} == {
        i for i, s in before.screens.items() if s.status == "in"
    }
    assert removed(rows) == set()
    # a real refusal the word cannot settle is shown to the person; an option nobody picked is not
    assert to_check(rows) == ({"FTR-004"} if kind == "refused" else set())


def test_another_name_of_a_refusal_never_beats_a_chosen_feature() -> None:
    si = strip_input(read_export(export(no("Talk to everybody", "ask to borrow"))))
    assert "FTR-005" in {f.id for f in si.features}
    assert "Talk to everybody" in names_of(si) and "ask to borrow" not in names_of(si)


def test_a_chosen_feature_that_is_the_refused_thing_itself_goes() -> None:
    si = strip_input(read_export(export(no("Asks to borrow"))))
    assert "FTR-005" not in {f.id for f in si.features}


@pytest.mark.parametrize("name", ["Deposits", "Pay the deposit", "Floor plans"])
def test_a_feature_nobody_chose_is_removed_and_listed(name: str) -> None:
    data = export()
    plant(data, "scope", "FTR-099", name)
    g, rows = swept(data)
    assert "FTR-099" not in g.features
    assert "FTR-099" in removed(rows)


def test_a_feature_with_only_the_name_of_an_unpicked_option_is_no_feature() -> None:
    data = export()
    plant(data, "scope", "FTR-098", "Stars for neighbours")
    plant(data, "scope", "FTR-099", "Count the stars for neighbours")
    ids = {f.id for f in strip_input(read_export(data)).features}
    assert "FTR-098" not in ids and "FTR-099" in ids


def test_a_screen_is_kept_for_its_chosen_feature_and_goes_when_it_is_the_refused_thing() -> None:
    data = export(no("Tools of others", "loan"))
    package = data["brief"]["package"]
    loans = next(s for s in package["screens"] if s["id"] == "S10")
    assert loans["mark"] == "usual"
    data["brief"]["screens"][9]["name"] = loans["name"] = "All loans of the block"
    g, rows = swept(data)
    assert g.screens["SCR-010"].status == "in"  # only a word in its name: kept, and shown
    assert "SCR-010.name" in to_check(rows)
    assert "SCR-011" not in {s.id for s in strip_input(read_export(data)).structure.screens}


def test_a_sentence_about_a_refused_thing_goes_and_its_feature_stays() -> None:
    g, si = derived(export())
    g.features["FTR-006"].intent = "The borrower pays a deposit"
    g.stories["US-T"] = Story(
        id="US-T",
        role_id=next(iter(g.roles)),
        want="hand over and bring back",
        so_that="the deposit is paid back",
        feature_ids=["FTR-006"],
        acceptance=[
            Acceptance(given="a loan", when="it ends", then="the tool is back"),
            Acceptance(given="a loan", when="it ends", then="the deposit is paid"),
        ],
    )
    rows = sweep(g, names_of(si), si)
    assert g.features["FTR-006"].status == "in"
    assert "deposit" not in g.features["FTR-006"].intent
    story = g.stories["US-T"]
    assert "deposit" not in story.so_that
    assert [a.then for a in story.acceptance] == ["the tool is back"]
    assert {"FTR-006.intent", "US-T.so_that", "US-T.acceptance"} <= removed(rows)


def test_a_story_nobody_asked_for_goes_whole() -> None:
    g, si = derived(export())
    g.stories["US-T"] = Story(
        id="US-T", role_id=next(iter(g.roles)), want="pay the rent", so_that="it is paid"
    )
    rows = sweep(g, names_of(si), si)
    assert "US-T" not in g.stories and "US-T" in removed(rows)


def test_a_step_about_a_refused_thing_does_not_take_the_journey_with_it() -> None:
    g, si = derived(export())
    flow = next(f for f in g.flows.values() if f.status == "in" and f.stages)
    flow.stages[0].goal = "Pay the deposit"
    rows = sweep(g, names_of(si), si)
    assert flow.status == "in" and "deposit" not in flow.stages[0].goal
    assert flow.id in {r["node"].split(".")[0] for r in rows}


def test_a_rule_in_the_persons_own_words_is_shown_not_removed() -> None:
    data = export()
    rule = data["brief"]["package"]["rules"][2]
    assert rule["mark"] == "said"
    rule["text"] = "The house team keeps the floor plan on paper"
    g, si = derived(data)
    screen = g.screens["SCR-006"]
    screen.acceptance += [
        Acceptance(given="g", when="w", then=rule["text"]),
        Acceptance(given="g", when="w", then="The floor plan opens"),
    ]
    rows = sweep(g, names_of(si), si)
    thens = [a.then for a in screen.acceptance]
    assert rule["text"] in thens and "The floor plan opens" not in thens
    assert "SCR-006.acceptance" in to_check(rows) & removed(rows)


def test_an_older_export_keeps_what_a_quote_supports() -> None:
    data = export()
    del data["brief"]["package"]
    data["brief"]["declined"].append({"what": "Shelf"})
    si = read_export(data)
    said = si.features[3].model_copy(update={"user_evidenced": True})
    si = si.model_copy(update={"features": (*si.features[:3], said, *si.features[4:])})
    assert "FTR-004" in {f.id for f in strip_input(si).features}


def test_the_prompt_does_not_say_no_to_what_was_only_not_picked() -> None:
    lines = never_build_lines(read_export(export()))
    heads = [i for i, x in enumerate(lines) if not x.startswith("- ")]
    never = lines[heads[0] : heads[1]]
    assert any("Payment and deposit" in x for x in never)
    assert not any("Stars" in x for x in never) and any("Stars" in x for x in lines)


def test_stripping_twice_is_the_same_as_once() -> None:
    data = export(no("Shelf"))
    plant(data, "scope", "FTR-099", "Deposits")
    once = strip_input(read_export(data))
    assert strip_input(once) == once
