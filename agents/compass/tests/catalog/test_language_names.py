"""The language-name table (``catalog/language_names.yaml``, prompt 13 fix 2) loads, covers the world's common
languages in their own scripts, and refuses a broken file with the place of the fault."""

from __future__ import annotations

from pathlib import Path

import pytest

from mde_compass.catalog.language_names import (
    LOCALE_CODE,
    _load,
    language_table,
    locale_code,
)
from mde_compass.catalog.loader import CatalogError


def test_every_code_is_a_locale_code_the_slot_accepts() -> None:
    table = language_table()
    assert table and all(LOCALE_CODE.match(code) for code in table.values())


@pytest.mark.parametrize(
    ("name", "code"),
    [
        ("Marathi", "mr"),
        ("मराठी", "mr"),
        ("  english ", "en"),
        ("Español", "es"),
        ("Português", "pt"),
        ("Kiswahili", "sw"),
        ("العربية", "ar"),
        ("中文", "zh"),
        ("Bahasa Indonesia", "id"),
        ("Norwegian", "no"),  # a YAML "no" key stays a code, not a boolean
        ("Odia", "or"),
        ("FR", "fr"),
    ],
)
def test_names_and_codes_in_any_case_map_to_their_code(name: str, code: str) -> None:
    assert locale_code(name) == code


@pytest.mark.parametrize(
    "text", ["", "Klingon", "other", "English and Hindi", "x" * 500, "the app is in Marathi"]
)
def test_anything_else_is_not_a_language_name(text: str) -> None:
    assert locale_code(text) is None


def _write(tmp_path: Path, body: str) -> Path:
    path = tmp_path / "language_names.yaml"
    path.write_text(body, encoding="utf-8")
    return path


@pytest.mark.parametrize(
    ("body", "fault"),
    [
        ("languages: {}\n", "non-empty mapping"),
        ("languages:\n  English: [en]\n", "not a locale code"),
        ("languages:\n  en: []\n", "non-empty list"),
        ("languages:\n  en: ['']\n", "non-empty strings"),
        ("languages:\n  en: [English]\n  eo: [english]\n", "given to both"),
        ("languages: [\n", "cannot be read"),
    ],
)
def test_a_broken_file_is_refused_with_the_fault(tmp_path: Path, body: str, fault: str) -> None:
    with pytest.raises(CatalogError, match=fault):
        _load(_write(tmp_path, body))
