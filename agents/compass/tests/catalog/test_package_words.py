"""The word lists behind the checks of the package: they load, say what they mean, and refuse a broken file."""

from __future__ import annotations

import pytest

from mde_compass.catalog.loader import CatalogError
from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.package_words import package_words, parse
from mde_compass.catalog.structure_patterns import load_structure_patterns
from mde_compass.engine.package_words import (
    alike,
    business_facts,
    has_number_word,
    names_it,
    numbers_in,
    was_said,
)


def test_every_group_has_known_screen_patterns() -> None:
    words = package_words()
    assert set(words.patterns) == set(package_groups().ids)
    known = set(load_structure_patterns().patterns)
    assert all(set(pair) <= known for pair in words.patterns.values())
    assert words.standard_groups <= set(package_groups().ids)


def test_a_broken_file_is_refused() -> None:
    with pytest.raises(CatalogError):
        parse({})


@pytest.mark.parametrize(
    ("text", "found"),
    [
        ("It costs 20 euro a month", True),
        ("₹500 for everybody", True),
        ("Call +49 170 1234567", True),
        ("Open from 9:00 to 17:00", True),
        ("At most 7 people", False),
        ("Three days later it is free again", False),
    ],
)
def test_what_counts_as_a_business_fact(text: str, found: bool) -> None:
    assert bool(list(business_facts(text))) == found


def test_a_fact_the_person_said_is_theirs() -> None:
    fact = next(iter(business_facts("It costs 20 euro a month")))
    assert was_said(fact, ["We take 20 euro"]) and not was_said(fact, ["We take 30 euro"])


def test_a_name_is_found_but_not_where_it_is_denied() -> None:
    assert names_it("Everybody can pay with a card", ("card",))
    assert not names_it("There is no card", ("card",))
    assert numbers_in("50 likes, 1,000 people") >= {"50"} and has_number_word("three days")
    assert alike("the list of things", "the list of things")
