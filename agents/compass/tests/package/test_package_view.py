"""The approval page and the printed document (D-285)."""

from __future__ import annotations

import re
from typing import Any

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.domain.package import Package
from mde_compass.engine.package_text import t
from mde_compass.views.package_doc import print_package
from mde_compass.views.package_view import approval_view

NUMBER = re.compile(r"\b[A-Z]\d{2}\b")


def shown(view: Any) -> list[str]:
    """Every text a person reads on the page."""
    out: list[str] = []

    def walk(node: Any, key: str = "") -> None:
        if isinstance(node, dict):
            for k, v in node.items():
                walk(v, k)
        elif isinstance(node, list):
            for v in node:
                walk(v, key)
        elif isinstance(node, str) and key not in ("target", "proposal", "answer", "brief_hash"):
            out.append(node)

    walk(view.model_dump())
    return out


def test_the_page_shows_what_the_package_says_and_each_line_can_be_touched(
    example: Package,
) -> None:
    view = approval_view(Brief(package=example, version=7))
    assert view.ready and view.version == 7 and view.brief_hash
    assert view.title == example.app.name.text
    assert [f.target for g in view.groups for f in g.features] == [f.id for f in example.features]
    assert (view.features, view.screens) == (10, 14)
    assert [n.target for n in view.left_out] == [n.id for n in example.not_included]
    assert view.you_tell_us[0].text == "[your team: two phone numbers]"
    assert view.you_tell_us[0].label.startswith("Who are the two people")
    assert view.please_check[0].proposal == "a" and len(view.please_check[0].answers) == 3
    assert {c.target for c in view.look.choices} == {"style", "colours", "main_screen", "liked_app"}
    for line in [*view.summary, *view.assumed, *view.you_tell_us]:
        assert line.target and line.action
        head = line.target.split(".")[0]
        assert head in ("app", "niche") or example.find(head) is not None


def test_what_is_still_to_look_at_and_figures_come_first(example: Package) -> None:
    example.assumed[0].figure = False
    example.assumed[1].state = "accepted"
    rows = approval_view(Brief(package=example)).assumed
    by = {a.id: a for a in example.assumed}
    order = [(by[r.target].state != "shown", not by[r.target].figure) for r in rows]
    assert order == sorted(order) and rows[-1].target == example.assumed[1].id


def test_nobody_has_to_read_our_numbers(example: Package) -> None:
    card: Any = example.find("F03")
    card.sentence.text = "Opens from S05 (R03, S06), bus Z99"
    view = approval_view(Brief(package=example))
    row = next(f for g in view.groups for f in g.features if f.target == "F03")
    assert row.sentence == 'Opens from "Shelf", bus Z99'
    assert not [s for s in shown(view) if NUMBER.search(s) and "Z99" not in s]


def test_a_package_that_is_not_written_is_not_ready(example: Package) -> None:
    assert not approval_view(Brief()).ready
    example.written = False
    view = approval_view(Brief(package=example))
    assert not view.ready and not view.groups and not view.brief_hash


@pytest.mark.parametrize("language", ["en", "hi"])
def test_the_document_has_its_fourteen_parts_and_every_record(
    example: Package, language: Any
) -> None:
    example.language = language
    text = print_package(example)
    heads = re.findall(r"^## (.+)$", text, re.MULTILINE)
    assert len(heads) == 14
    for n, head in enumerate(heads, 1):
        assert head.startswith(str(n)) and t(language, f"doc.part_{n}") in head
    missing = [r.id for r in example.records() if r.id[0] not in "GCAO" and r.id not in text]
    assert missing == []
    for u in example.words:
        assert u.text in text
    for c in example.please_check:
        assert c.question in text
    for a in example.assumed:
        assert a.text in text
    for o in example.open_points:
        assert o.question in text and o.stand_in in text
    for s in example.screens:
        assert all(line.text in text for line in (*s.shows, *s.special))


def test_a_cell_with_a_bar_does_not_break_the_table(example: Package) -> None:
    example.messages[0].text = "yes | no\nnext"
    row = next(x for x in print_package(example).splitlines() if "yes" in x and "next" in x)
    assert "yes \\| no next" in row
