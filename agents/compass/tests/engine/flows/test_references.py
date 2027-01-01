"""References: a named business is noticed, "exactly like" is noticed, a named app is held back from the facts."""

from __future__ import annotations

import time

import pytest

from mde_compass.engine.flows import references as refs


@pytest.mark.parametrize(
    ("text", "brand"),
    [
        ("I own Swiggy and want a new delivery app for Pune restaurants", "Swiggy"),
        ("we run Fresh Bake Cafe in Jaipur", "Fresh Bake Cafe"),
        ("My company is Acme and I need an app", "Acme"),
        ("meri company Zoop hai", "Zoop"),
    ],
)
def test_a_business_named_as_the_users_own_is_found(text: str, brand: str) -> None:
    found = refs.own_business(text)
    assert found is not None and found[0] == brand


@pytest.mark.parametrize(
    "text",
    [
        "I own a bakery in Pune",  # lower-case noun, no brand
        "we are in Pune",  # a place, not a business
        "I want an app like Swiggy",
        "we run on Hindi and English",
        "",
    ],
)
def test_ordinary_text_names_no_own_business(text: str) -> None:
    assert refs.own_business(text) is None


def test_exactly_like_is_detected() -> None:
    assert refs.exact_copy_cue("exactly like Zomato, same logo and same screens")
    assert refs.exact_copy_cue("bilkul jaisa Zomato")
    assert not refs.exact_copy_cue("something like Zomato but simpler")


def test_matchers_are_linear_on_hostile_text() -> None:
    started = time.perf_counter()
    refs.own_business("I own " + "Aaaa " * 8000)
    refs.own_business("i own " * 8000)
    refs.exact_copy_cue("exactly " * 8000)
    assert time.perf_counter() - started < 2.0


def test_labels_are_read_from_every_shape_of_the_slot_value() -> None:
    assert refs.labels_in([{"label": "Swiggy"}, {"label": " "}, "Notion", 3]) == [
        "Swiggy",
        "Notion",
    ]
    assert refs.labels_in({"label": "Zomato", "borrow": []}) == ["Zomato"]
    assert refs.labels_in(None) == []


def test_a_named_app_is_held_back_from_the_projector() -> None:
    """BUG-21: a reference in the interpreter's facts or updates is named for ``_flow_references`` (stored assumed),
    never projected; the rest of the understanding, removals included, is left as it is."""
    from mde_compass.domain.interview import FactEffect
    from mde_compass.engine.flows.hooks import FlowHooks
    from mde_compass.engine.ports import ExtractedFact, SlotUpdate, TurnUnderstanding

    named_ref = FactEffect(slot_id=refs.SLOT, value_json='[{"label": "Zomato"}]')
    geo = FactEffect(slot_id="context.geo", value_json='{"city": "Pune"}')
    gone = FactEffect(slot_id=refs.SLOT, value_json='[{"label": "Uber"}]', mode="remove")
    understood = TurnUnderstanding(
        references=["Swiggy"],
        slot_updates=[
            SlotUpdate(slot_id=refs.SLOT, value=[{"label": "Dunzo"}], quote="like Dunzo"),
            SlotUpdate(slot_id=refs.SLOT, value=[{"label": "Uber"}], quote="not Uber", remove=True),
            SlotUpdate(slot_id="context.geo", value={"city": "Pune"}, quote="in Pune"),
        ],
        facts=[
            ExtractedFact(type="reference", statement="Like Zomato in Pune", quote="like Zomato", effects=[named_ref, geo]),
            ExtractedFact(type="reference", statement="Not like Uber", quote="not Uber", effects=[gone]),
            ExtractedFact(type="reference", statement="Bad value", effects=[FactEffect(slot_id=refs.SLOT, value_json="{")]),
        ],
    )  # fmt: skip
    kept, named = FlowHooks()._flow_hold_references(understood)
    assert named == ["Swiggy", "Dunzo", "Zomato"]
    assert [(u.slot_id, u.remove) for u in kept.slot_updates] == [
        (refs.SLOT, True),
        ("context.geo", False),
    ]
    assert [f.effects for f in kept.facts] == [[geo], [gone], []]
    assert [f.statement for f in kept.facts] == [f.statement for f in understood.facts]
    assert understood.facts[0].effects == [named_ref, geo]  # the input is not changed
