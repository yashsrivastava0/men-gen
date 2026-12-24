"""The place-name table: a language, a country or a city is no brand name."""

from __future__ import annotations

from pathlib import Path

import pytest

from mde_compass.catalog import place_names
from mde_compass.catalog.loader import CatalogError


@pytest.mark.parametrize("word", ["Russian", "Estonian", "Polish", "Austria", "Tallinn", "york"])
def test_languages_countries_and_cities_are_known(word: str) -> None:
    assert place_names.is_language_or_place(word)


@pytest.mark.parametrize("word", ["Zapbox", "Tinder", "Strava", ""])
def test_anything_else_is_not(word: str) -> None:
    assert not place_names.is_language_or_place(word)


def test_a_broken_table_is_refused(tmp_path: Path) -> None:
    path = tmp_path / "place_names.yaml"
    path.write_text("version: 1\ncountries: [Austria]\npeople: []\n", encoding="utf-8")
    with pytest.raises(CatalogError, match="cities"):
        place_names._load(path)
