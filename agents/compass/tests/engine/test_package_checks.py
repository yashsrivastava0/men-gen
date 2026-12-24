"""The checks of the complete package: the worked example is clean, and every planted fault is found under its own code."""

from __future__ import annotations

from collections.abc import Callable

import pytest

from mde_compass.catalog.package_words import package_words
from mde_compass.domain.package import AppPackage, Figure, Line, NotIncluded, OpenPoint
from mde_compass.engine.package_checks import FeatureDecision, errors, run_checks
from mde_compass.engine.package_links import (
    links_of,
    long_id,
    place_at,
    places,
    records,
    touches,
)
from mde_compass.engine.package_merge import settle
from mde_compass.engine.package_testing import example

Plant = Callable[[AppPackage], object]


def codes(package: AppPackage) -> set[str]:
    return {f.code for f in run_checks(package)}


def test_the_worked_example_is_clean() -> None:
    assert run_checks(example()) == []


def _refuse(p: AppPackage, what: str, **more: object) -> None:
    entry = {"id": "NIN-090", "what": what, "kind": "refused", "mark": "usual", **more}
    p.not_included.append(NotIncluded.model_validate(entry))


def _line(p: AppPackage, target: str, kind: str) -> Line:
    return next(x for x in records(p)[target].lines if x.kind == kind)


def _rename_line(p: AppPackage, text: str, mark: str = "usual") -> None:
    line = p.features[0].lines[0]
    line.text, line.mark, line.words = text, mark, []  # pyright: ignore[reportAttributeAccessIssue]


def _drop(p: AppPackage, target: str, kind: str) -> None:
    record = records(p)[target]
    record.lines = [x for x in record.lines if x.kind != kind]


def _lonely_screen(p: AppPackage) -> None:
    copy = p.screens[-1].model_copy(deep=True)
    copy.id, copy.name, copy.main_place, copy.start = "SCR-090", "A place nobody finds", 0, ""
    p.screens.append(copy)


def _all_out(p: AppPackage) -> None:
    group = next(g for g in p.groups if g.group == p.features[0].group)
    group.answer = "not_needed"


def _no_way(p: AppPackage) -> None:
    path = p.paths[0]
    lonely = p.screens[-1].model_copy(deep=True)
    lonely.id, lonely.name, lonely.main_place, lonely.start = "SCR-090", "Far away", 0, ""
    p.screens.append(lonely)
    path.steps[-1].screen = "SCR-090"


def _closed_screen(p: AppPackage) -> None:
    next(s for s in p.screens if s.id == p.paths[0].steps[0].screen).people = []


PLANTS: dict[str, Plant] = {
    "feature_line_missing": lambda p: _drop(p, p.features[0].id, "done_when"),
    "feature_without_screen": lambda p: [
        s.features.remove(p.features[0].id) for s in p.screens if p.features[0].id in s.features
    ],
    "feature_without_path": lambda p: [
        x.features.remove(p.features[0].id) for x in p.paths if p.features[0].id in x.features
    ],
    "group_unanswered": _all_out,
    "refused_in_package": lambda p: _refuse(p, p.features[0].name),
    "needs_left_out": lambda p: (
        _refuse(p, "Something else", feature="FTR-090"),
        p.features[0].needs.append("FTR-090"),
    ),
    "words_without_place": lambda p: p.user_words.append(
        p.user_words[0].model_copy(update={"id": "WRD-090", "answer": "And bells everywhere"})
    ),
    "figure_without_unit": lambda p: setattr(p.rules[0], "figures", [Figure(value="4", unit="")]),
    "figure_not_said": lambda p: (
        setattr(p.features[0].lines[0], "text", "At most 8731 of them"),
        setattr(p.features[0].lines[0], "mark", "said"),
        setattr(p.features[0].lines[0], "words", [p.user_words[0].id]),
    ),
    "person_incomplete": lambda p: _drop(p, p.people[0].id, "may_see"),
    "niche_thin": lambda p: p.niche.follows.clear(),
    "dangling_id": lambda p: p.rules[0].screens.append("SCR-777"),
    "rule_without_screen": lambda p: p.rules[0].screens.clear(),
    "rule_without_feature": lambda p: p.rules[0].features.clear(),
    "screen_without_feature": lambda p: p.screens[0].features.clear(),
    "screen_unreachable": _lonely_screen,
    "screen_line_missing": lambda p: _drop(p, p.screens[0].id, "special"),
    "path_incomplete": lambda p: _drop(p, p.paths[0].id, "what_if"),
    "path_step_without_way": _no_way,
    "path_person_cannot_open": _closed_screen,
    "said_without_words": lambda p: _rename_line(p, "Something", "said"),
    "guess_without_reason": lambda p: _rename_line(p, "Something", "guess"),
    "invented_fact": lambda p: _rename_line(p, "It costs 49 euro a month"),
    "thing_without_life": lambda p: (
        p.things[0].states.clear(),
        p.things[0].details.append("the state it is in"),
    ),
    "state_incomplete": lambda p: setattr(
        next(t for t in p.things if t.states).states[0], "others", ""
    ),
    "thing_incomplete": lambda p: setattr(p.things[0], "how_many", ""),
    "same_name": lambda p: setattr(p.screens[1], "name", p.screens[0].name),
    "message_incomplete": lambda p: setattr(p.messages[0], "opens", ""),
    "app_line_missing": lambda p: p.offline.clear(),
    "main_places": lambda p: [
        (setattr(s, "main_place", 1), setattr(s, "people", [p.people[0].id])) for s in p.screens
    ],
    "same_button": lambda p: p.screens[0].lines.extend(
        Line(kind="action", case="Hush", text=text, to=p.screens[0].id) for text in ("One", "Two")
    ),
    "left_out_in_package": lambda p: _refuse(p, p.features[0].name, kind="later"),
}


@pytest.mark.parametrize("code", sorted(PLANTS))
def test_a_planted_fault_is_found(code: str) -> None:
    package = example()
    PLANTS[code](package)
    assert code in codes(package)


def test_every_code_of_the_data_file_is_planted_or_comes_from_elsewhere() -> None:
    elsewhere = {"option_without_end", "reading_missing"}
    # the first one has its own test, the others come from the build (test_package_repair.py has the last two)
    elsewhere |= {"not_all_was_read", "planned_button_missing", "state_without_next"}
    assert set(package_words().severity) == set(PLANTS) | elsewhere


def test_a_group_that_is_in_without_a_feature_is_left_out_without_a_word() -> None:
    package = example()
    empty = next(g for g in package.groups if g.group not in {f.group for f in package.features})
    empty.answer, empty.reason = "in", ""
    settle(package)
    assert empty.group not in {g.group for g in package.groups}
    assert codes(package) == set()


def test_every_offered_option_has_an_end() -> None:
    found = run_checks(example(), [FeatureDecision("A thing nobody wrote down")])
    assert [f.code for f in found] == ["option_without_end"]
    assert errors(found) == found


def test_a_refused_thing_is_found_under_its_other_name_but_not_where_it_is_denied() -> None:
    package = example()
    _refuse(package, "Qwertys", also_called=["pink zorbles"])
    package.features[0].lines[0].text = "People collect pink zorbles"
    assert "refused_in_package" in codes(package)
    package.features[0].lines[0].text = "There are no pink zorbles here"
    assert "refused_in_package" not in codes(package)


def test_one_word_as_another_name_counts_as_the_name_of_something_only() -> None:
    package = example()
    _refuse(package, "Qwertys of members", also_called=["zorble"])
    package.features[0].lines[1].text = "Compare the zorble with the list"
    assert "refused_in_package" not in codes(package)
    screen = package.screens[0]
    screen.lines.append(Line(kind="action", case="Zorble", text="opens it", mark="guess"))
    assert "refused_in_package" in codes(package)
    screen.lines[-1].case = "Qwertys of members"
    assert "refused_in_package" in codes(package)


def test_a_word_of_the_refused_name_counts_everywhere_unless_they_use_it_themselves() -> None:
    package = example()
    _refuse(package, "zorble between members", also_called=["zorble"])
    package.features[0].lines[0].text = "Opens the zorble"
    assert "refused_in_package" in codes(package)
    package.user_words[0].answer += " The zorble of the caretaker stands on the first page."
    assert "refused_in_package" not in codes(package)


def test_what_the_person_kept_after_being_asked_is_not_a_finding_any_more() -> None:
    package = example()
    first = package.features[0]
    _refuse(package, first.name)
    package.open_points.append(
        OpenPoint(id="CHK-090", question="Keep it?", answer="Fine there", targets=[first.id])
    )
    hits = [f for f in run_checks(package) if f.code == "refused_in_package"]
    assert all(first.id not in f.targets for f in hits)


def test_a_price_the_person_named_or_an_open_one_is_no_invention() -> None:
    package = example()
    _rename_line(package, "It costs 49 euro a month", "open")
    assert "invented_fact" not in codes(package)
    package.user_words[0].answer += " It costs 49 euro a month."
    _rename_line(package, "It costs 49 euro a month")
    assert "invented_fact" not in codes(package)


# ------------------------------------------------------------------------------------------------- the links


def test_links_read_the_package_from_the_other_side() -> None:
    package = example()
    at = links_of(package)
    for s in package.screens:
        for f in s.features:
            assert s.id in at.screens_of_feature[f]
        for line in s.lines:
            if line.to and line.to != s.id:
                assert s.id in {w.id for w in at.ways_to[line.to]}
    for r in package.rules:
        assert all(r.id in at.rules_of_screen[s] for s in r.screens)
    for m in package.messages:
        assert m.id in at.messages_opening[m.opens]


def test_touches_names_the_neighbours_and_never_the_record_itself() -> None:
    package = example()
    known = records(package)
    for record_id in known:
        found = touches(package, record_id)
        assert record_id not in found and set(found) <= set(known)
    rule = package.rules[0]
    assert {*rule.features, *rule.screens} <= set(touches(package, rule.id))
    assert touches(package, "FTR-777") == []


def test_every_line_has_one_address_and_is_found_again() -> None:
    package = example()
    all_places = list(places(package))
    addresses = [(p.target, p.line) for p in all_places]
    assert len(addresses) == len(set(addresses))
    for p in all_places:
        again = place_at(package, p.target, p.line)
        assert again is not None and again.item is p.item and again.attr == p.attr
    assert place_at(package, "FTR-777", "why") is None
    assert place_at(package, package.features[0].id, "nonsense") is None


def test_printed_short_numbers_become_ids_again() -> None:
    assert long_id("F04") == "FTR-004" and long_id("SCR-011") == "SCR-011"
    assert long_id("Z99") == "" and long_id("four") == ""
