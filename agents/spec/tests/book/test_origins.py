"""Said and approved follow from the package, never from the model; unknown numbers never get in."""

from __future__ import annotations

import pytest

from mde_spec_agent.lanes.book.maker import BookIn, BookOut
from mde_spec_agent.lanes.book.origins import sourced, sources_hold


@pytest.mark.parametrize(
    ("numbers", "more", "want"),
    [
        (["RUL-001"], {}, ("said", "")),
        (["RUL-003"], {"origin": "said"}, ("approved", "guess")),  # a model cannot make it said
        (["RUL-002", "SCR-001.shows.2"], {}, ("said", "")),  # the stronger mark counts
        (["SCR-001.shows.1", "K01"], {}, ("approved", "usual")),
        (["K01"], {}, ("found", "")),
        (["K99"], {"origin": "found"}, ("decided", "")),  # no such find
        ([], {"origin": "decided", "reason": "a way out"}, ("decided", "")),
        (["CHK-001"], {}, ("open", "")),
        ([], {"origin": "open", "stand_in": "a week"}, ("open", "")),
    ],
)
def test_the_origin_of_a_record(small, open_book, research_file, numbers, more, want):
    run = open_book(small, research=research_file)
    got = sourced(run, numbers, **more)
    assert (got["origin"], got["mark"]) == want
    assert "K99" not in got["from_lines"]
    assert got["reason"] if got["origin"] == "decided" else True
    assert got["stand_in"] if got["origin"] == "open" else True


class Row(BookOut):
    key: str
    from_lines: list[str] = []
    origin: str = ""
    reason: str = ""


class Out(BookOut):
    rows: list[Row] = []


class In(BookIn):
    lines: str = ""


def test_the_validator_names_what_is_wrong():
    given = In(lines="SCR-001.shows.1 [usual] The day.\nK01 a find\nSCR-001.shows.12 [usual] More")
    good = Out(rows=[Row(key="a", from_lines=["SCR-001.shows.1"]), Row(key="b", from_lines=["K01"], origin="found")])  # fmt: skip
    assert sources_hold(given, good) == []
    emptied = Out(rows=[Row(key="a", from_lines=["SCR-001.shows.1"], origin="-", reason="-")])
    assert sources_hold(given, emptied) == [] and emptied.rows[0].origin == ""
    bad = Out(
        rows=[
            Row(key="a", from_lines=["SCR-001.shows.2"]),
            Row(key="b", origin="decided"),
            Row(key="c", origin="found", from_lines=["SCR-001.shows.1"]),
        ]
    )
    text = " | ".join(sources_hold(given, bad))
    assert "SCR-001.shows.2 (in a) is no number" in text
    assert "b: origin decided needs a reason" in text and "c: origin found needs" in text


def test_a_stray_number_beside_a_right_one_costs_no_second_answer():
    given = In(lines="SCR-001.shows.1 [usual] The day.")
    out = Out(
        rows=[
            Row(key="a", from_lines=["RUL-904", "SCR-001.shows.1"]),
            Row(key="b", from_lines=["RUL-904"], origin="decided", reason="it has to end"),
        ]
    )
    assert sources_hold(given, out) == []
    assert [r.from_lines for r in out.rows] == [["SCR-001.shows.1"], []]
    only = Out(rows=[Row(key="c", from_lines=["K99"], origin="found")])
    assert "c: origin found needs" in " | ".join(sources_hold(given, only))
