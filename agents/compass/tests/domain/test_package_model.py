"""The shape of the complete package (prompt 14, D-282) and what it must not disturb: the hashes and dumps of a Brief
that has none."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from mde_compass.catalog.loader import CatalogError
from mde_compass.catalog.package_groups import package_groups, parse
from mde_compass.config import InterviewPolicy
from mde_compass.domain.brief import LIST_SECTIONS, OPTIONAL_SECTIONS, READ_ONLY_SECTIONS, Brief
from mde_compass.domain.cards import Card
from mde_compass.domain.events import INBOUND_ADAPTER
from mde_compass.domain.hashing import brief_hash, section_hashes
from mde_compass.domain.ids import ID_PREFIXES
from mde_compass.domain.package import (
    FEATURE_LINES,
    PACKAGE_ID_PREFIXES,
    PALETTE_ROLES,
    SHORT_LETTER,
    AppPackage,
    Palette,
    short_id,
)

EXAMPLE = Path(__file__).parents[1] / "fixtures" / "package_example.json"


def example() -> AppPackage:
    return AppPackage.model_validate_json(EXAMPLE.read_text(encoding="utf-8"))


def test_the_example_is_complete_and_survives_a_round_trip() -> None:
    package = example()
    assert AppPackage.model_validate(package.model_dump(mode="json")) == package
    assert (package.size.features, package.size.screens) == (
        len(package.features),
        len(package.screens),
    )
    for card in package.features:
        assert {line.kind for line in card.lines} == set(FEATURE_LINES), card.name
    assert {g.group for g in package.groups} == set(package_groups().ids)


def test_a_brief_without_a_package_is_stored_and_hashed_as_before() -> None:
    brief = Brief(summary="x")
    assert "package" not in brief.model_dump(mode="json")
    assert "package" not in section_hashes(brief)
    before = brief_hash(brief)
    with_package = brief.model_copy(update={"package": example()})
    assert brief_hash(with_package) != before
    assert "package" in section_hashes(with_package)
    assert Brief.model_validate(json.loads(with_package.model_dump_json())) == with_package


def test_the_package_is_one_record_that_only_its_own_engine_edits() -> None:
    assert "package" in OPTIONAL_SECTIONS and "package" in READ_ONLY_SECTIONS
    assert "package" not in LIST_SECTIONS


def test_every_package_id_can_be_allocated_and_printed_short() -> None:
    for prefix in PACKAGE_ID_PREFIXES.values():
        assert prefix in ID_PREFIXES and prefix in SHORT_LETTER
    assert len(set(SHORT_LETTER.values())) == len(SHORT_LETTER)
    assert [
        short_id(i) for i in ("FTR-004", "RUL-011", "MSG-001", "RR-009", "WRD-013", "APP-001")
    ] == [
        "F04",
        "R11",
        "M1",
        "L9",
        "U13",
        "APP-001",
    ]


def test_a_palette_takes_only_real_colours() -> None:
    good = dict.fromkeys(PALETTE_ROLES, "#112233")
    assert Palette(name="a", **good).main == "#112233"
    with pytest.raises(ValidationError):
        Palette(name="a", **{**good, "main": "green"})


def test_the_groups_file_is_checked_and_gives_the_size() -> None:
    groups = package_groups()
    assert [groups.size_for(n).id for n in (1, 20, 21, 60, 61)] == [
        "small",
        "small",
        "medium",
        "medium",
        "large",
    ]
    assert [groups.tier_of(b) for b in ("small", "medium", "large")] == [
        "quick",
        "standard",
        "thorough",
    ]
    with pytest.raises(CatalogError):
        parse({"groups": [{"id": "one", "asks": "x"}]})


def test_the_new_events_and_the_bare_policy() -> None:
    event = INBOUND_ADAPTER.validate_python(
        {
            "type": "package_action",
            "event_id": "e1",
            "action": "answer",
            "target": "CHK-001",
            "option": 0,
        }
    )
    assert event.type == "package_action"
    assert (
        INBOUND_ADAPTER.validate_python(
            {"type": "look_more", "event_id": "e2", "card_id": "Q-001"}
        ).type
        == "look_more"
    )
    assert InterviewPolicy().talk == "tiers"
    card = Card(
        id="Q-001", frame="look", slots=[], type="look_signals", question="?", look_part="style"
    )
    assert Card.model_validate(card.model_dump(mode="json")) == card
