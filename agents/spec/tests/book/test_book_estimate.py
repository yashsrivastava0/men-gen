"""What a book run costs before it starts: a row for every call that is made, also those made a second time, and a change
that counts only what can be written again."""

from __future__ import annotations

import collections
import json
from pathlib import Path
from typing import Any

import pytest

from mde_compass_intake.book_package import Package, read_book_package
from mde_spec_agent.views._data import estimate_table
from mde_spec_agent.views.book_estimate import (
    book_calls,
    book_estimate,
    change_calls,
    change_preview,
    price,
)
from mde_spec_core.book.trace import read_trace
from mde_spec_core.profiles import load_profiles

OUTPUTS = Path(__file__).resolve().parents[4] / "evals/spec_book/packages"
WRITER = load_profiles().get("weak-default")
# a kind of call and the rows that count it: the first writing and every later one
ROWS = {
    "screen_works": (
        "screen_works",
        "works_again",
        "works_deepened",
        "works_repaired",
        "works_verified",
    ),
    "screen_layouts": ("screen_layouts", "layouts_again", "layouts_repaired", "layouts_verified"),
    "same": ("verify_same",),
    "clash": ("verify_clash",),
    "thin": ("verify_thin",),
    "enrich": ("verify_enrich",),
    "look": ("look", "looks_again"),
}
SHARED = {"things", "ways", "operations", "patterns", "paths", "messages", "words", "pretend_data"}


def package_of(export: dict[str, Any]) -> Package:
    package = read_book_package(export["brief"])
    assert package is not None
    return package


@pytest.fixture
def bakery() -> Package:
    text = (OUTPUTS / "medium-bakery.json").read_text(encoding="utf-8")
    return package_of(json.loads(text))


def test_no_call_of_a_run_is_missing_in_the_estimate(small, whole_run) -> None:
    folder = whole_run(small)
    made = collections.Counter(
        x.name.rsplit(".", 1)[-1] for x in read_trace(folder) if x.kind == "call" and not x.cached
    )
    rows = book_calls(package_of(small))
    spare = rows["shared_repaired"] + rows["reasks"]
    for kind, n in made.items():
        counted = sum(rows[r] for r in ROWS.get(kind, (kind,)))
        # a second writing after the checks may fall on more orders than its share says
        more = spare if kind in SHARED or kind in ROWS else 0
        assert n <= counted + more, (kind, n, counted)
    assert sum(made.values()) <= sum(rows.values())


def test_every_row_has_its_tokens_and_the_high_end_is_the_dearer_one(bakery: Package) -> None:
    rows = {**book_calls(bakery), **change_calls(bakery, ["SCR-001"], looks=True)}
    assert all(price({k: 1}, WRITER)["low_micros"] > 0 for k in rows)
    est = book_estimate(bakery, WRITER)
    assert est["priced"] and isinstance(est["high_micros"], int)
    assert est["low_micros"] < est["high_micros"]
    unused = {k for k, v in estimate_table()["book"].items() if isinstance(v, dict)} - set(rows)
    assert unused == set()


def test_a_change_counts_less_than_a_run_and_grows_with_what_it_touches(bakery: Package) -> None:
    whole, screens = book_calls(bakery), [s.id for s in bakery.screens]
    none, one, five = (change_calls(bakery, screens[:n]) for n in (0, 1, 5))
    assert "screen_works" not in none and one["screen_works"] == 1 and five["screen_works"] == 5
    assert sum(none.values()) < sum(one.values()) < sum(five.values()) < sum(whole.values())
    assert not {"loosen", "look", "patterns"} & set(five)
    looks = change_calls(bakery, [], looks=True)
    assert looks["look"] == whole["look"] and looks["looks_again"] == whole["looks_again"]
    everything = change_calls(bakery, screens, looks=True)
    assert all(n <= whole[k] for k, n in everything.items())


def test_a_change_that_does_not_fit_is_refused_in_words(bakery: Package) -> None:
    one = ["SCR-001"]
    fits = change_preview(bakery, WRITER, 5_000_000, one, one)
    assert fits["refused"] is False and "refusal_message" not in fits
    high = fits["estimate"]["high_micros"]
    assert change_preview(bakery, WRITER, high, one, one)["refused"] is False
    no = change_preview(bakery, WRITER, 120_000, one, one)
    assert no["refused"] is True and "USD 0.12 is left for this run" in no["refusal_message"]
    assert "still waits for your yes" in no["refusal_message"] and no["refusal_fix"]
    # a thing of this screen stands on others too: the dear end counts them, the cheap end does not
    wide = change_preview(bakery, WRITER, 5_000_000, one, [s.id for s in bakery.screens[:9]])
    assert wide["estimate"]["low_micros"] == fits["estimate"]["low_micros"]
    assert wide["estimate"]["high_micros"] > high and len(wide["screens"]) == 9
