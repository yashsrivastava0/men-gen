"""The printed package (what the second reader and agents read) and the short approval page (what the person reads)."""

from __future__ import annotations

import re

import pytest

from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.brief import Brief
from mde_compass.domain.package import AppPackage, CheckOption, OpenPoint
from mde_compass.engine.package_links import place_at
from mde_compass.engine.package_project import project
from mde_compass.engine.package_testing import build_mock, example, larger_talk, small_talk
from mde_compass.views.build import build_view_model
from mde_compass.views.package_document import (
    MAX_PART_CHARS,
    MAX_PARTS,
    document_parts,
    render_package,
    was_cut,
)
from mde_compass.views.package_models import PackagePage
from mde_compass.views.package_page import MAX_CHECKS, package_page
from mde_compass.views.testing import make_session

CATALOG = load_catalog()


def page(package: AppPackage) -> PackagePage:
    return package_page(
        package,
        session_id="ses_1",
        version=3,
        brief_hash="abc",
        approvable=True,
        blockers=[],
        strings=CATALOG.strings[package.language],
    )


def test_the_document_has_fourteen_parts_and_short_numbers() -> None:
    text = render_package(example())
    parts = re.findall(r"^## (\d+)", text, re.M)
    assert parts == [str(n) for n in range(1, 15)]
    assert not re.search(r"\b[A-Z]{3}-\d{3}\b", text)
    assert {"F01", "S01", "R01", "U01"} <= set(re.findall(r"\b[FSRU]\d\d\b", text))


def test_every_text_stands_in_the_document() -> None:
    package = example()
    text = " ".join(render_package(package).split())
    for w in package.user_words:
        assert " ".join(w.answer.split()) in text
    for f in package.features:
        assert f.name in text
    for r in package.rules:
        assert text.count(" ".join(r.text.split())) == 1  # one fact, one place


def test_the_life_of_a_thing_says_what_comes_next() -> None:
    package = example()
    thing = next(t for t in package.things if t.states)
    thing.states[0].then = "Reminders stop; the owner can open it again"
    document = "\n".join(document_parts(package))
    assert (
        "| Thing | State | How it gets there | What the others see | What goes on, what comes next | Message |"
        in document
    )
    assert "| Reminders stop; the owner can open it again |" in document


async def test_the_pieces_for_the_second_reading_are_small_enough() -> None:
    for package in (example(), (await build_mock(larger_talk(40))).package):
        pieces = document_parts(package)
        assert 1 <= len(pieces) <= MAX_PARTS
        assert all(len(p) <= MAX_PART_CHARS for p in pieces)
        if not was_cut(package, pieces):
            assert all(s.name in "".join(pieces) for s in package.screens)


def test_the_page_is_short_and_speaks_without_numbers() -> None:
    package = example()
    shown = page(package)
    assert shown.title == package.app.name and shown.lines
    assert len(shown.please_check) <= MAX_CHECKS
    listed = [f.id for g in shown.groups for f in g.features]
    assert sorted(listed) == sorted(f.id for f in package.features)
    titles = [CATALOG.strings["en"][f"package.group.{g}"] for g in package_groups().ids]
    assert [g.title for g in shown.groups] == [
        t for t in titles if t in {g.title for g in shown.groups}
    ]
    assert {x.id for x in shown.left_out} == {n.id for n in package.not_included}
    assert shown.size.screens == len(package.screens)
    texts = " ".join([*(a.text for a in shown.assumed), *(c.question for c in shown.please_check)])
    assert not re.search(r"\b[A-Z]{3}-\d{3}\b", texts)


def test_assumptions_with_a_figure_come_first_and_lead_back_to_their_line() -> None:
    package = example()
    shown = page(package).assumed
    figures = [a.figure for a in shown]
    assert figures == sorted(figures, reverse=True) and any(figures)
    for a in shown:
        assert place_at(package, a.target, a.line) is not None


def test_the_expensive_questions_stand_on_top_and_decided_ones_below() -> None:
    package = example()
    option = [CheckOption(text="Yes")]
    package.open_points = [
        OpenPoint(id="CHK-001", question="Done?", options=option, answer="Yes", expensive=True),
        OpenPoint(id="CHK-002", question="Small?", options=option),
        OpenPoint(id="CHK-003", question="Dear?", options=option, expensive=True),
    ]
    assert [c.id for c in page(package).please_check] == ["CHK-003", "CHK-002", "CHK-001"]


async def test_the_page_of_a_mock_talk_shows_the_refusal_in_the_persons_words() -> None:
    shown = page((await build_mock(small_talk())).package)
    paying = next(x for x in shown.left_out if x.what == "Paying")
    assert paying.kind == "refused" and "nobody pays" in paying.quote


@pytest.mark.parametrize("lang", ["en", "hi"])
def test_the_page_can_be_shown_in_every_language(lang: str) -> None:
    package = example()
    package.language = lang
    package.app.name = ""
    assert page(package).title == CATALOG.strings[lang]["package.no_name"]
    assert "package." not in render_package(package)


def test_the_older_brief_view_still_works_with_a_package_in_the_brief() -> None:
    brief = project(example(), Brief())
    model = build_view_model(
        brief, catalog=CATALOG, language="en", session=make_session(), blockers=[]
    )
    assert example().features[0].name in model.model_dump_json()
