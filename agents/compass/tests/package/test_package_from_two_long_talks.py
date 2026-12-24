"""What two whole packages, written by a stand-in and built from by a stranger, showed to be wrong (D-285)."""

from __future__ import annotations

import pytest

from mde_compass.domain.claims import Claim
from mde_compass.domain.package import Finding, NotIncluded, Package, UserWords
from mde_compass.engine import feature_card as fc
from mde_compass.engine import package_marks as marks
from mde_compass.engine.document_flow import plan_from_claims
from mde_compass.engine.look_cards import _own_label
from mde_compass.engine.package_base import _laters
from mde_compass.engine.package_repair import repair_jobs
from mde_compass.views.package_doc import print_package


@pytest.mark.parametrize(
    ("said", "names"),
    [
        (
            "The app has no chat, no payments, no map and no selling of seeds",
            ["Chat", "Payments", "Map", "Selling of seeds"],
        ),
        ("No cartoon vegetables", ["Cartoon vegetables"]),
        ("No booking after 22:00", []),
        ("Prices are not shown before the person signs in", []),
    ],
)
def test_a_sentence_with_several_noes_is_several_entries(said: str, names: list[str]) -> None:
    assert fc.names_left_out(said) == names


@pytest.mark.parametrize(
    ("said", "names"),
    [
        ("No chat. Lending of tools maybe later.", ["Lending of tools"]),
        ("Free for now. Later maybe a paid plan.", ["Paid plan"]),
        ("Voice later", ["Voice"]),
        ("Later", []),
        ("The packets go back 7 days later", []),
        ("A librarian sees the list and decides later", []),
    ],
)
def test_what_is_wanted_later_is_heard(said: str, names: list[str]) -> None:
    assert fc.later_in(said) == names


def test_a_later_stands_under_not_included_with_its_sentence(example: Package) -> None:
    said = UserWords(id=example.new_id("U"), asked="", text="Voice later", origin="message")
    example.words.append(said)
    _laters(example)
    _laters(example)
    found = [n for n in example.not_included if n.what == "Voice"]
    assert [(n.kind, n.mark, n.words) for n in found] == [("later", "said", [said.id])]


def test_the_call_that_may_write_the_record_gets_the_finding(example: Package) -> None:
    owners = {"S01": "a", "S02": "b", "R01": "b"}
    first = Finding(code="gap", text="x", ids=["S01"])
    second = Finding(code="gap", text="y", ids=["S02", "R01"])
    third = Finding(code="contradiction", text="z", ids=["S01", "S02", "R01"])
    world = Finding(code="contradiction", text="w", ids=["pretend_world", "R01"])
    jobs, over = repair_jobs(example, [first, second, third, world], owners)
    assert not over
    assert next(j for j in jobs if third in j.findings).writes[0] == "S01"
    assert next(j for j in jobs if world in j.findings).home == "shared"
    writes = [i for j in jobs for i in j.writes]
    assert len(writes) == len(set(writes))


def test_each_kind_of_person_has_a_row_of_places(example: Package) -> None:
    who = [w.id for w in example.people][:2]
    places = [s for s in example.screens if s.main_place]
    for s in places:
        s.people = [who[0]]
    other = next(s for s in example.screens if not s.main_place)
    other.people, other.main_place = [who[1]], 1
    rows = [x for x in print_package(example).splitlines() if "Main places at the bottom" in x]
    assert len(rows) == 2 and other.id in rows[1] and other.id not in rows[0]


def test_the_document_reads_cleanly(example: Package) -> None:
    text = print_package(example)
    assert ".;" not in text
    for r in example.rules:
        r.mark = "guess"
    example.assumed[0].about, example.assumed[0].state = [example.rules[0].id], "shown"
    example.assumed[0].text = example.rules[0].text
    line = next(x for x in print_package(example).splitlines() if "marked as a guess" in x)
    assert all(r.id in line for r in example.rules)
    assert _own_label("Look: calm, like an old herbarium book.").startswith("calm")


def test_a_not_picked_line_is_not_a_later(example: Package) -> None:
    example.not_included.append(NotIncluded(id=example.new_id("N"), what="Voice", kind="refused"))
    example.words.append(UserWords(id=example.new_id("U"), asked="", text="Voice later"))
    _laters(example)
    assert [n.kind for n in example.not_included if n.what == "Voice"] == ["refused"]


def _claim(n: int, text: str, name: str) -> Claim:
    said = {"text": text, "quote": text, "type": "requirement", "confidence": 0.9, "name": name}
    return Claim.model_validate(
        {"id": f"CLM-{n:03d}", "source_id": "SRC-001", "statement": said, "status": "used"}
    )


def test_every_feature_a_document_lists_stays_one_of_its_own() -> None:
    claims = [
        _claim(1, "Members see all seed kinds with a photo.", "See all seed kinds"),
        _claim(2, "Librarians add and change seed kinds.", "Add and change seed kinds"),
        _claim(3, "The app is in Estonian and English.", ""),
    ]
    write = next(w for w in plan_from_claims(claims, listed=True).writes if "features" in w.slot_id)
    assert isinstance(write.value, list)
    names = [x["name"] for x in write.value if isinstance(x, dict)]
    assert names == ["See all seed kinds", "Add and change seed kinds"]


def test_an_address_kept_for_examples_is_nobodys_contact() -> None:
    assert marks.invented_facts("Please check it, for example mari@example.org.", "") == []
    assert marks.invented_facts("Write to mari@seeds.ee", "") == [("contact", "mari@seeds.ee")]
    assert marks.invented_facts("Write to help@example.com", "")  # said as if it were ours


def test_a_question_about_a_stand_in_that_is_gone_goes_too(example: Package) -> None:
    before = [o.id for o in example.open_points]
    screen = example.screens[0]
    screen.purpose.text = "Write to mari@seeds.ee."
    marks.take_out_invented(example)
    marks.drop_answered(example)
    assert len(example.open_points) == len(before) + 1
    screen.purpose.text = "Write to the caretaker."
    marks.drop_answered(example)
    assert [o.id for o in example.open_points] == before
