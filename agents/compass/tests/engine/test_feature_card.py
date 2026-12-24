"""The feature card: what stands on it, and where every line ends after the answer."""

from __future__ import annotations

import json
from typing import Any

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.cards import Card, CardOption
from mde_compass.domain.package import Package
from mde_compass.engine import feature_card as fc
from mde_compass.engine.feature_wire import (
    FeatureGroupOut,
    FeatureOut,
    FeaturesInput,
    FeaturesOutput,
)

CAT = load_catalog()
IDEA = "Neighbours lend each other ladders. They reserve a ladder and we remind them to return it."


def inp(**kw: Any) -> FeaturesInput:
    return FeaturesInput.model_validate(
        {"language": "en", "idea": IDEA, "areas": fc.areas_in("en"), **kw}
    )


def line(name: str, choice: str = "first", basis: str = "typical", words: str = "") -> FeatureOut:
    return FeatureOut.model_validate(
        {
            "name": name,
            "sentence": f"about {name}",
            "choice": choice,
            "basis": basis,
            "words": words,
        }
    )


def proposal(*features: FeatureOut, area: str = "main_thing") -> FeaturesOutput:
    return FeaturesOutput(
        question="What should it do?",
        why="",
        groups=[FeatureGroupOut(title="Lending", area=area, features=list(features))],
    )


def by_label(card: Card) -> dict[str, CardOption]:
    return {o.label: o for o in card.options}


# ------------------------------------------------------------------------------------------------------------- the card
def test_own_features_are_always_there_and_first_and_refused_ones_never() -> None:
    out = proposal(
        line("Reserve a ladder", "no"),
        line("Video calls", "first"),
        line("Ratings", "later"),
        line("Reminder", basis="your_words", words="remind them to return it"),
        line("Insurance", basis="your_words", words="we insure every ladder"),  # never said
    )
    card = fc.build_features_card(
        out, inp(own_features=["Reserve a ladder", "Lend a drill"], refused=["video"]), CAT, card_id="Q-001"
    )  # fmt: skip
    got = by_label(card)
    for own in ("Reserve a ladder", "Lend a drill", "Reminder"):
        assert (got[own].choice, got[own].basis, got[own].ticked) == ("first", "your_words", True)
    assert "Video calls" not in got
    assert got["Insurance"].basis == "suggestion"
    assert got["Ratings"].choice == "later" and not got["Ratings"].ticked


def test_a_long_list_is_cut_to_25_and_never_loses_an_own_feature() -> None:
    own = [f"Own thing number {w}" for w in ("one", "two", "three")]
    out = proposal(*(line(f"Extra {i} thing", "no" if i % 2 else "later") for i in range(40)))
    card = fc.build_features_card(out, inp(own_features=own), CAT, card_id="Q-001")
    labels = set(by_label(card))
    assert len(card.options) == fc.MAX_LINES and set(own) <= labels
    # extras nobody ticked went first: every "later" is still there
    assert sum(o.choice == "later" for o in card.options) == 20


def test_an_unknown_area_and_a_repeated_line_are_mended() -> None:
    card = fc.build_features_card(
        proposal(line("Ratings"), line("ratings!"), area="nowhere"), inp(), CAT, card_id="Q-001"
    )
    assert [o.label for o in card.options].count("Ratings") == 1 and "ratings!" not in by_label(
        card
    )
    assert {o.area for o in card.options} <= set(fc.area_ids())


@pytest.mark.parametrize("language", ["en", "hi", "hi-Latn"])
def test_without_a_model_the_card_still_makes_sense(language: str) -> None:
    i = FeaturesInput(language=language, idea=IDEA, own_features=["Reserve a ladder"])
    card = fc.build_features_card(fc.floor(i), i, CAT, card_id="Q-001")
    assert 12 <= len(card.options) <= fc.MAX_LINES
    assert card.options[0].label == "Reserve a ladder"
    assert len({o.area for o in card.options}) >= 8
    assert {o.choice for o in card.options} == {"first", "later", "no"}
    assert all(o.group and o.label for o in card.options)


def test_the_card_learns_what_the_message_turned_out_to_say() -> None:
    card = fc.build_features_card(fc.floor(inp()), inp(), CAT, card_id="Q-001")
    card = fc.refresh_card(card, own=["Reserve a ladder"], refused=["blocking", "block"])
    got = by_label(card)
    assert got["Reserve a ladder"].choice == "first" and "Block somebody" not in got


# ----------------------------------------------------------------------------------------------------------- the answer
def small_card() -> Card:
    out = proposal(
        line("Reserve a ladder", basis="your_words", words="reserve a ladder"),
        line("Reminders"),
        line("Video calls"),
        line("Ratings", "later"),
        line("Insurance", "no"),
    )
    return fc.build_features_card(out, inp(), CAT, card_id="Q-001")


def ends(package: Package) -> dict[str, tuple[str, str]]:
    out = {f.name: ("first", f.mark) for f in package.features}
    assert not set(out) & {n.what for n in package.not_included}
    return out | {n.what: (n.kind, n.mark) for n in package.not_included}


def tap(card: Card, **choices: str) -> dict[str, Any]:
    """What the page sends: every line with its choice."""
    ids = {o.label.split()[0].lower(): o.id for o in card.options}
    return {o.id: o.choice or "no" for o in card.options} | {ids[k]: v for k, v in choices.items()}


def test_every_kind_of_no_is_told_apart() -> None:
    """CMP-18: not picked is no refusal."""
    card, package = small_card(), Package()
    fc.apply_features_answer(
        package, card, tap(card, reminders="no", ratings="first"), word_id="U01"
    )
    assert ends(package) == {
        "Reserve a ladder": ("first", "said"),
        "Ratings": ("first", "said"),
        "Reminders": ("refused", "said"),  # the tick was taken away
        "Video calls": ("first", "said"),
        "Insurance": ("not_picked", "usual"),
    }


def test_no_in_the_persons_words_is_a_refusal_with_those_words() -> None:
    card, package = small_card(), Package()
    words = "No video calls please, but no insurance before 2027"
    fc.apply_features_answer(package, card, tap(card), custom_text=words, word_id="U01")
    refused = [n for n in package.not_included if n.kind == "refused"]
    assert [(n.what, n.why, n.words) for n in refused] == [
        ("Video calls", "No video calls please", ["U01"])
    ]
    # the second part is a rule about it, not a refusal of it
    assert ends(package)["Insurance"][0] == "not_picked"


def test_you_decide_takes_the_choices_beforehand_and_says_nothing_was_said() -> None:
    card, package = small_card(), Package()
    fc.apply_features_answer(package, card, None, word_id="", own_word_id="U01", you_decide=True)
    assert ends(package) == {
        "Reserve a ladder": ("first", "said"),  # this one they had named themselves
        "Reminders": ("first", "usual"),
        "Video calls": ("first", "usual"),
        "Ratings": ("later", "usual"),
        "Insurance": ("not_picked", "usual"),
    }


def test_an_untouched_line_is_not_called_said() -> None:
    card, package = small_card(), Package()
    first = next(o for o in card.options if o.label == "Reminders")
    fc.apply_features_answer(package, card, {first.id: "first"}, word_id="U01")
    assert ends(package)["Reminders"] == ("first", "said")
    assert ends(package)["Video calls"] == ("first", "usual")


def test_an_edit_moves_lines_and_never_gives_a_number_twice() -> None:
    card, package = small_card(), Package()
    fc.apply_features_answer(package, card, tap(card), word_id="U01")
    before = {f.name: f.id for f in package.features}
    fc.apply_features_answer(package, card, tap(card, video="later"), word_id="U01")
    fc.apply_features_answer(package, card, tap(card, ratings="first"), word_id="U01")
    after = {f.name: f.id for f in package.features}
    assert after["Reserve a ladder"] == before["Reserve a ladder"]
    assert after["Video calls"] not in before.values()
    assert len(set(after.values())) == len(after)


CHOICE = st.sampled_from(["first", "later", "no", None, "nonsense"])


@settings(max_examples=60, deadline=None)
@given(st.lists(CHOICE, min_size=5, max_size=5), st.sampled_from(["", "no ratings", "bina video"]))
def test_every_line_ends_in_exactly_one_place(choices: list[str | None], text: str) -> None:
    card, package = small_card(), Package()
    value: dict[str, Any] = {
        o.id: c for o, c in zip(card.options, choices, strict=True) if c is not None
    }
    fc.apply_features_answer(package, card, value, custom_text=text, word_id="U01")
    assert set(ends(package)) == {o.label for o in card.options}
    ids = [r.id for r in (*package.features, *package.not_included, *package.groups)]
    assert len(ids) == len(set(ids))
    assert all(f.group in {g.id for g in package.groups} for f in package.features)
    # every "said" line has a number behind it
    assert all(r.words for r in (*package.features, *package.not_included) if r.mark == "said")


def test_later_features_and_refusals_go_into_the_package_once() -> None:
    card, package = small_card(), Package()
    fc.apply_features_answer(package, card, tap(card), word_id="U01")
    calls: list[int] = []

    def word() -> str:
        calls.append(1)
        return "U02"

    same: list[Any] = [{"name": "Reserve a ladder"}, {"name": "ratings", "status": "in"}]
    assert fc.take_in(package, same, word=word) == [] and not calls
    new: list[Any] = [{"name": "Gift cards"}, {"name": "Maps", "status": "later"}]
    assert fc.take_in(package, new, word=word, refused=["selling"]) == [
        "Gift cards",
        "Maps",
        "selling",
    ]
    got = ends(package)
    assert got["Gift cards"] == ("first", "said") and got["Maps"][0] == "later"
    assert got["selling"] == ("refused", "said") and len(calls) == 1
    rows = {r["name"]: r["status"] for r in fc.slot_value(package)}
    assert rows["Gift cards"] == "in" and rows["Maps"] == "later" and rows["selling"] == "out"
    assert "Insurance" not in rows and json.dumps(rows)


def test_two_features_with_nearly_the_same_name_stay_two() -> None:
    assert not fc.same_feature("Chat", "Video chat")
    assert fc.same_feature("Reserve a ladder", "ladder reserve")
    assert fc.is_refused("Video calls", ["video"]) and not fc.is_refused("Calls", ["video calls"])


def test_what_is_refused_beside_the_list_is_kept_and_a_rule_is_not() -> None:
    card, package = small_card(), Package()
    words = "No comments on photos, people get nasty. Never the exact place. Nobody may have more than two. No late fee before 2027."  # fmt: skip
    fc.apply_features_answer(package, card, tap(card), custom_text=words, word_id="U01")
    refused = {n.what: n.why for n in package.not_included if n.kind == "refused"}
    assert refused == {
        "Comments on photos": "No comments on photos",
        "The exact place": "Never the exact place",
    }
    assert all(n.words == ["U01"] for n in package.not_included if n.kind == "refused")


def test_an_edit_takes_an_older_refusal_back() -> None:
    card, package = small_card(), Package()
    for text in ("No comments on photos", "No maps"):
        word = fc.word_for(package, text, source=card.id, asked=card.question)
        fc.apply_features_answer(package, card, tap(card), custom_text=text, word_id=word)
    assert [n.what for n in package.not_included if n.kind == "refused"] == ["Maps"]
