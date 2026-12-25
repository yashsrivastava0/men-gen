"""Step 1: the package becomes orders. Everything is read, nothing private gets into a search word, nothing can break it."""

from __future__ import annotations

from copy import deepcopy
from typing import Any

import pytest
from support.book_run import export

from mde_research_agent.book.order_words import key_words, short_name
from mde_research_agent.book.orders import keep_numbers, read_work
from mde_research_agent.domain.book_work import LOOK_ORDER, WorkList
from mde_research_agent.domain.input import PrivateTerms


def work(raw: dict[str, Any] | None = None) -> WorkList:
    return read_work((raw or export())["brief"])


def package(raw: dict[str, Any]) -> dict[str, Any]:
    return raw["brief"]["package"]


def test_one_order_for_everything_the_package_holds() -> None:
    w = work()
    kinds = {k: [o.id for o in w.of(k)] for k in ("feature", "path", "screen", "look_up")}
    assert sorted(kinds["feature"]) == ["F01", "F02", "F03", "F04"]
    assert sorted(kinds["path"]) == ["P01", "P02"]
    assert sorted(kinds["screen"]) == ["S01", "S02", "S03", "S04"]
    assert kinds["look_up"] == ["L01"]
    assert [o.id for o in w.of("look")] == [LOOK_ORDER]
    assert len({o.id for o in w.orders}) == len(w.orders)


def test_main_orders_come_first_and_ranks_are_the_order_of_the_list() -> None:
    w = work()
    main = [o.main for o in w.orders]
    assert main == sorted(main, reverse=True)
    assert [o.rank for o in w.orders] == list(range(1, len(w.orders) + 1))
    assert {o.id for o in w.orders if o.main} >= {"S01", "F01", "F02", "F03", "P01"}
    s03 = w.order("S03")
    assert s03 is not None and not s03.main, "a small screen on the way gets the short sheet"


def test_only_guessed_figures_are_questioned() -> None:
    raw = export()
    w = work(raw)
    checked = {o.id for o in w.of("figure")}
    assert checked, "the package guesses some figures"
    for rule in package(raw)["rules"]:
        if rule["mark"] == "said":
            assert rule["id"] not in checked, "what the person said is never questioned"


def test_content_and_build_hints_come_from_things_and_signs() -> None:
    w = work()
    assert [(o.id, o.about[0]) for o in w.of("content")] == [("J01", "T01"), ("J02", "T02")]
    names = [o.name for o in w.of("build")]
    assert "Taking a photo with the camera" in names, "a photo stands in the package"
    assert not any("chart" in n.casefold() or "map" in n.casefold() for n in names), (
        "no sign, no hint"
    )


def test_refused_with_its_other_names_and_later_apart() -> None:
    w = work()
    assert {"messenger", "direct messages", "rental fee", "late fee"} <= set(w.stop)
    assert "Reserve a tool for later" in w.later and "Reserve a tool for later" not in w.stop


def test_no_name_of_the_app_and_no_sentence_in_the_search_words() -> None:
    raw = export()
    w = work(raw)
    said = " ".join(x for o in w.orders for x in o.search_words).casefold()
    assert w.app.name and w.app.name.casefold() not in said
    assert w.app.name.casefold() not in " ".join(w.app.kind_words).casefold()
    assert w.app.sentence.casefold() not in said


def test_the_whole_package_is_there_for_the_checks() -> None:
    raw = export()
    w = work(raw)
    for part in ("features", "screens", "rules"):
        for record in package(raw)[part]:
            assert record["id"] in w.package_numbers
    assert "18:00" in w.package_text


def test_a_place_only_when_the_package_names_one() -> None:
    w = work()
    assert w.app.place_open and w.app.countries == [], "there is no default country"


@pytest.mark.parametrize("part", ["look", "paths", "look_ups", "rules", "things", "messages"])
def test_a_missing_part_is_no_problem(part: str) -> None:
    raw = export()
    assert package(raw).pop(part, None) is not None, part
    w = work(raw)
    assert w.of("feature") and w.of("screen") and w.of("look")


def test_broken_records_are_left_out() -> None:
    raw = export()
    pack = package(raw)
    pack["features"] += [None, 7, "a word", {"name": "no number"}, {"id": "F99"}, []]
    pack["screens"].insert(0, {"id": None, "name": 3})
    pack["rules"] = {"not": "a list"}
    w = work(raw)
    assert {"F01", "F02", "F03", "F04"} <= {o.id for o in w.of("feature")}
    assert not w.of("figure")


def test_nothing_but_a_name_still_gives_a_work_list() -> None:
    w = read_work({"package": {"features": [{"id": "F1", "name": "Do it"}]}})
    assert [o.id for o in w.of("feature")] == ["F1"]
    assert w.app.countries == []


def test_a_fingerprint_changes_with_the_content_only() -> None:
    raw = export()
    before = {o.id: o.fingerprint for o in work(raw).orders}
    assert before == {o.id: o.fingerprint for o in work(export()).orders}
    package(raw)["features"][1]["name"] = "Take a tool home"
    after = {o.id: o.fingerprint for o in work(raw).orders}
    changed = {i for i in before if before[i] != after[i]}
    assert "F02" in changed and not changed & {"F01", "F03", "F04", "S02", "R01"}, (
        "a new name of one feature does not make every sheet around it old"
    )


def test_a_changed_rule_touches_what_it_belongs_to() -> None:
    raw = export()
    before = {o.id: o.fingerprint for o in work(raw).orders}
    rule = next(r for r in package(raw)["rules"] if r["id"] == "R01")
    rule["text"] = "A tool may be kept for at most 21 days."
    changed = {o.id for o in work(raw).orders if before[o.id] != o.fingerprint}
    assert {"R01", "F02"} <= changed and "F01" not in changed


def test_a_new_feature_is_the_only_new_thing() -> None:
    raw = export()
    before = {o.id: o.fingerprint for o in work(raw).orders}
    new = deepcopy(package(raw)["features"][3])
    new |= {"id": "F05", "name": "Pass a tool on to the next household"}
    package(raw)["features"].append(new)
    after = {o.id: o.fingerprint for o in work(raw).orders}
    assert {i for i in after if after[i] != before.get(i)} == {"F05"}


def test_an_older_book_keeps_its_numbers() -> None:
    w = work()
    keep_numbers(w, {"content": {"T02": "J01"}, "build": {"Messages to the phone": "H07"}})
    by_thing = {o.about[0]: o.id for o in w.of("content")}
    assert by_thing["T02"] == "J01" and by_thing["T01"] == "J02"
    hints = {o.name: o.id for o in w.of("build")}
    assert hints["Messages to the phone"] == "H07"
    assert min(i for n, i in hints.items() if n != "Messages to the phone") == "H08"


@pytest.mark.parametrize(
    ("name", "typed"),
    [
        ("Οι πρόβες της χορωδίας", "πρόβες"),  # the final sigma stays
        ("ΠΡΟΒΕΣ", "προβες"),
        ("पुस्तक लौटाना", "पुस्तक"),  # vowel signs do not cut a word
        ("Straße sperren", "straße"),
    ],
)
def test_words_of_every_script_stay_as_a_person_types_them(name: str, typed: str) -> None:
    assert typed in short_name(name, PrivateTerms()).split()
    assert typed in key_words(name)


def test_a_greek_name_goes_whole_into_the_search_words() -> None:
    raw = export()
    package(raw)["features"][0]["name"] = "Πρόβες"
    order = work(raw).order("F01")
    assert order is not None and order.search_words[0] == "πρόβες"


def test_a_rule_or_message_a_text_only_points_to_is_told_in_full() -> None:
    raw = export()
    pack = package(raw)
    rule, message = pack["rules"][0]["id"], pack["messages"][0]["id"]
    before = work(raw).order("S01")
    screen = next(r for r in pack["screens"] if r["id"] == "S01")
    screen["rules"] = []
    screen["special"] = [
        {"text": f"Too many tools: see {rule}. Then {message} comes.", "mark": "said"}
    ]
    order = work(raw).order("S01")
    assert order is not None and before is not None
    assert pack["rules"][0]["text"] in order.named and pack["messages"][0]["text"] in order.named
    assert pack["rules"][0]["text"] not in order.text
    pack["messages"][0]["text"] = "Other words."
    changed = work(raw).order("S01")
    assert changed is not None and changed.fingerprint != order.fingerprint


def test_a_screen_and_a_feature_know_what_the_paths_do_there() -> None:
    """Sheets are written one by one: whoever writes the screen must see that a path chooses "3 days" on it."""
    raw = export()
    pack = package(raw)
    path = next(r for r in pack["paths"] if any(x["screen"] == "S01" for x in r["steps"]))
    step = next(x for x in path["steps"] if x["screen"] == "S01")
    step["text"] = "Touches the tool and chooses 3 days."
    pack["messages"][0]["opens"] = "S01"
    feature = next(r for r in pack["features"] if "S01" in r["screens"])
    elsewhere = next(r for r in pack["features"] if "S01" not in r["screens"])
    read = work(raw)
    for number in ("S01", feature["id"]):
        order = read.order(number)
        assert order is not None
        assert step["text"] in order.named and path["id"] in order.named
        assert pack["messages"][0]["text"] in order.named
    far, itself = read.order(elsewhere["id"]), read.order(path["id"])
    assert far is not None and step["text"] not in far.named
    assert itself is not None and step["text"] not in itself.named, "a path tells its own steps"
