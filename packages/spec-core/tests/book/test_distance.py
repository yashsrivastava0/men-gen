"""How far looks are apart, and what the memory keeps of one."""

from __future__ import annotations

from mde_spec_core.book.distance import (
    distance,
    fingerprint,
    nameless,
    part_distances,
    remembered,
    shared,
)
from mde_spec_core.book.look_tables import empty_words_in
from mde_spec_core.book.looks import ColourUse, FontPair, FontUse, Look, PatternOption


def look(number: int = 1, **k: object) -> Look:
    base: dict[str, object] = {
        "number": number,
        "name": "Boards",
        "idea": "A shelf seen from the front, one board for each floor",
        "colours": [
            ColourUse(role="ground", light="#F7F4EE", dark="#171512"),
            ColourUse(role="main", light="#2F5D8A", dark="#8DB6E2"),
            ColourUse(role="second", light="#A9552F", dark="#E2A184"),
        ],
        "fonts": [
            FontPair(
                name="a",
                uses=[
                    FontUse(role="title", family="Fraunces", points=30, weight=600),
                    FontUse(role="body", family="Karla", points=17, weight=400),
                ],
            )
        ],
        "corner_points": 4,
        "patterns": ["PAT.bar.1"],
    }
    return Look.model_validate({**base, **k})


BAR = [
    PatternOption(id="PAT.bar.1", topic="bar", name="No bar, one way back", how="x"),
    PatternOption(id="PAT.bar.2", topic="bar", name="Three places at the foot", how="x"),
]


def test_the_same_look_is_no_distance_and_another_name_changes_nothing() -> None:
    a = fingerprint(look(), "boards one below the other", BAR)
    assert distance(a, a) == 0
    assert distance(a, fingerprint(look(2, name="Other"), "boards one below the other", BAR)) == 0
    assert set(part_distances(a, a)) == {"colours", "typefaces", "shapes", "idea", "patterns", "structure"}  # fmt: skip


def test_a_shift_nobody_sees_stays_near_and_a_real_change_is_far() -> None:
    a = fingerprint(look(), "boards one below the other", BAR)
    light = [
        ColourUse(role="ground", light="#F8F5EF", dark="#171512"),
        ColourUse(role="main", light="#315F8C", dark="#8DB6E2"),
        ColourUse(role="second", light="#A9552F", dark="#E2A184"),
    ]
    near = fingerprint(look(2, colours=light, corner_points=5), "boards below each other", BAR)
    assert distance(a, near) < 0.15
    assert "nearly the same colours" in shared(a, near)[0]
    far = fingerprint(
        look(
            3,
            colours=[
                ColourUse(role="ground", light="#14201A", dark="#0D1511"),
                ColourUse(role="main", light="#F2C14E", dark="#F2C14E"),
            ],
            fonts=[
                FontPair(
                    name="b",
                    uses=[
                        FontUse(role="title", family="Anton", points=40, weight=400),
                        FontUse(role="body", family="Archivo", points=17, weight=400),
                    ],
                )
            ],  # fmt: skip
            corner_points=22,
            idea="A note somebody left on the door",
            patterns=["PAT.bar.2"],
        ),
        "one large sentence and nothing else",
        BAR,
    )
    assert distance(a, far) > 0.8
    assert shared(a, far) == []


def test_a_part_one_look_does_not_have_counts_for_neither() -> None:
    a = fingerprint(look())
    assert "structure" not in a and "patterns" not in a
    assert distance(a, {"corners": 4}) == 0
    assert distance(a, {}) == 1


def test_the_memory_keeps_no_names() -> None:
    a = fingerprint(look(idea="The board of Marta Oduya in Stairwell Nine, seen at night"), "x")
    kept = remembered(a, ["Marta Oduya", "stairwell nine"])
    assert "Marta" not in str(kept) and "Oduya" not in str(kept) and "Nine" not in str(kept)
    assert kept["idea"].startswith("The board of") and "seen at night" in kept["idea"]
    assert a["idea"] != kept["idea"]
    assert nameless("A list. Then Priya signs it.") == "A list. Then signs it."
    assert nameless("It says “Bread for Saturday” and “until 8”.") == "It says “…” and “…”."


def test_empty_words_are_found_unless_the_person_said_them() -> None:
    assert empty_words_in("A clean and modern surface")
    word = empty_words_in("A clean and modern surface")[0]
    assert word not in empty_words_in("A clean and modern surface", f"I want it {word}")
    assert empty_words_in("Boards with a thin shadow under each thing") == []
