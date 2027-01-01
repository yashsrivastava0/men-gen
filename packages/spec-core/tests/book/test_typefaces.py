"""The list of free typefaces: complete, neutral, and right about who can write what. No network."""

from __future__ import annotations

import re

import pytest
import yaml

from mde_spec_core.book.typefaces import (
    PATH,
    SHIPPED_ENOUGH,
    SYSTEM,
    families_for,
    missing_scripts,
    named_stand_ins,
    nearest_weight,
    package_of,
    scripts_for,
    scripts_of,
    shipped,
    shown,
    stand_in_note,
    stand_ins,
    typeface,
    typeface_list,
)
from mde_spec_core.platform_data import default_script_fonts


def test_the_list_is_long_free_and_says_nothing_about_kinds_of_apps():
    faces = typeface_list().typefaces
    assert 100 <= len(faces) <= 150
    assert {x.licence for x in faces.values()} <= {"OFL-1.1", "Apache-2.0", "UFL-1.0"}
    assert sum(not x.used_very_often for x in faces.values()) > len(faces) / 2
    assert {x.kind for x in faces.values()} == {"serif", "sans", "display", "handwriting", "mono"}
    assert all(
        x.weights and x.scripts and 4 <= len(x.character.split()) <= 20 for x in faces.values()
    )
    raw = yaml.safe_load(PATH.read_text(encoding="utf-8"))
    allowed = {"kind", "weights", "italic", "licence", "used_very_often", "scripts", "character"}
    assert all(set(x) == allowed for x in raw["typefaces"].values())
    told = " ".join(x.character for x in faces.values())
    assert not re.search(r"\b(apps? for|good for|suits?|ideal|brands?)\b", told)


def test_every_script_of_the_fallback_table_has_families():
    for x in default_script_fonts().scripts:
        for family in {x.family, *x.variants.values()}:
            assert typeface(family), family
    for name in typeface_list().scripts:
        assert families_for([name]) or name == "Yi", name


@pytest.mark.parametrize(
    ("code", "needs"),
    [
        ("en", ["Latin"]),
        ("tr", ["Latin", "Latin extended"]),
        ("vi", ["Latin", "Latin extended", "Vietnamese"]),
        ("ka", ["Georgian"]),
        ("ar", ["Arabic"]),
        ("zh", ["Han simplified"]),
        ("ii", ["Yi"]),
    ],
)
def test_what_a_language_needs(code: str, needs: list[str]):
    assert scripts_for(code) == needs


def test_a_family_is_measured_against_all_languages():
    assert missing_scripts("Young Serif", scripts_of(["en", "ka"])) == ["Georgian"]
    assert missing_scripts("No Such Family", ["Latin"]) == ["Latin"]
    assert missing_scripts(SYSTEM, ["Yi"]) == []
    assert {x.name for x in families_for(scripts_of(["ka", "en"]))} >= {"Noto Serif Georgian"}


def test_what_a_family_cannot_write_is_written_by_a_named_one():
    others = stand_ins("Young Serif", scripts_of(["en", "ka", "ii"]))
    assert others == {"Georgian": "Noto Serif Georgian", "Yi": SYSTEM}
    assert named_stand_ins(f"only its one weight; {stand_in_note(others)}") == others


def test_weights_and_packages():
    assert nearest_weight("Young Serif", 700) == 400
    assert nearest_weight(SYSTEM, 600) == 600
    assert package_of("M PLUS Rounded 1c") == "@expo-google-fonts/m-plus-rounded-1c"


def test_the_order_shown_is_fixed_but_begins_elsewhere_for_each_turn():
    one, two = shown(["Latin"], turn=1), shown(["Latin"], turn=2)
    assert one == shown(["Latin"], turn=1) and one != two
    assert sorted(one.splitlines()) == sorted(two.splitlines())
    assert "Young Serif (serif; 400): " in one and shown(["Yi"]) == ""


def test_families_made_for_another_script_are_not_shown_to_an_app_without_it():
    one = shown(["Latin"])
    assert "Noto Sans Georgian" not in one and "Noto Sans Georgian (" in shown(["Georgian"])
    assert (
        SHIPPED_ENOUGH <= len(one.splitlines()) <= len(shipped())
    )  # what the builder has the files of
