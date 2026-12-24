"""What a rewrite of the package must not lose or bring back: faults found by two stand-in talks with the final prompts.
A line given again keeps where it came from, a rule keeps its figures, a message its switch; what was decided once does
not come back as a second rule; a button may lead to several screens; the plan's word about a screen can be put right."""

from __future__ import annotations

from mde_compass.domain.brief import Brief
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import AppPackage, Line, PathRecord, PathStep, UserWords
from mde_compass.engine.package_fix import keep_decided, place_words, take_back
from mde_compass.engine.package_links import links_of
from mde_compass.engine.package_merge import Merger, drop_lost_ids
from mde_compass.engine.package_slices import Background, cut, slice_input, ways
from mde_compass.engine.package_testing import example
from mde_compass.engine.package_wire import LineRow, MessageRow, PackageSliceOutput, RuleRow
from mde_compass.engine.package_words import business_facts, names_it
from mde_compass.engine.structure_derive import nav_edges
from mde_compass.views.package_document import render_package


def _ledger(package: AppPackage) -> IdLedger:
    ids = IdLedger()
    for part in (package.rules, package.messages):
        for record in part:
            ids.note_existing(record.id)
    return ids


def _merge(package: AppPackage, out: PackageSliceOutput, *allowed: str) -> None:
    Merger(package, _ledger(package)).merge(out, allowed)


def test_a_line_given_again_keeps_where_it_came_from() -> None:
    package = example()
    feature = package.features[0]
    said = Line(kind="what_if", case="No answer", text="We ask once more", mark="said")
    said.words = [package.user_words[0].id]
    guess = Line(kind="what_if", case="Too late", text="The day is closed", mark="guess")
    guess.reason = "they start early"
    feature.lines = [x for x in feature.lines if x.kind != "what_if"] + [said, guess]
    rows = [
        LineRow(of=feature.id, kind="what_if", case="No answer", text="We ask once more"),
        LineRow(of=feature.id, kind="what_if", case="Too late", text="The day is closed now"),
        LineRow(of=feature.id, kind="what_if", case="Twice", text="One counts", reason="new"),
    ]
    _merge(package, PackageSliceOutput(lines=rows), feature.id)
    again, reworded, new = [x for x in feature.lines if x.kind == "what_if"]
    assert (again.mark, again.words) == ("said", said.words)
    assert (reworded.mark, reworded.reason) == ("guess", "they start early")
    assert (new.mark, new.reason) == ("guess", "new")


def test_a_rule_and_a_message_given_again_lose_nothing() -> None:
    package = example()
    rule, message = package.rules[0], package.messages[0]
    rule.exceptions, message.switch = "not on holidays", "Reminders"
    figures, to, opens = list(rule.figures), list(message.to), message.opens
    out = PackageSliceOutput(
        rules=[RuleRow(ref=rule.id, text=rule.text, features=rule.features)],
        messages=[MessageRow(ref=message.id, when=message.when, text="Something else is new")],
    )
    _merge(package, out, *(f.id for f in package.features))
    assert package.rules[0].exceptions == "not on holidays" and package.rules[0].figures == figures
    now = package.messages[0]
    assert now.text == "Something else is new"
    assert (now.switch, now.to, now.opens) == ("Reminders", to, opens)


def test_a_writer_reads_the_figures_the_exceptions_and_the_switch() -> None:
    package = example()
    rule = next(r for r in package.rules if r.figures and r.features)
    rule.exceptions = "not on holidays"
    piece = next(p for p in cut(package, {}) if rule.features[0] in p.features)
    current = slice_input(package, piece, Background(), current=True).current
    line = next(x for x in current.splitlines() if x.startswith(rule.id))
    assert "except: not on holidays" in line and rule.figures[0].value in line.split("figures:")[1]
    assert any("switch:" in x for x in current.splitlines()) or not package.messages


def test_what_was_decided_once_does_not_come_back_beside_the_better_rule() -> None:
    package = example()
    pair = ("The school never answered. What can you do?", "I open it again, the other one sees it")
    ids = _ledger(package)
    known = keep_decided(package, [pair], ids)
    rule = next(r for r in package.rules if r.id == known[pair[0]])
    rule.text, rule.reason = "Each of the two can undo a finished task.", "one may be wrong"
    before = len(package.rules)
    keep_decided(package, [pair], ids, known)
    assert len(package.rules) == before and "one may be wrong" in rule.reason
    assert rule.reason != "one may be wrong"  # it still says that they left it to us
    package.rules.remove(rule)  # a repair took it out: then the decision itself must stand again
    keep_decided(package, [pair], ids, known)
    assert any(pair[1] in r.text for r in package.rules)


def _depends(package: AppPackage) -> tuple[str, str, str]:
    a, b, c = (s.id for s in package.screens[:3])
    row = LineRow(of=a, kind="action", case="Come in", text="Whoever is new starts", to=f"{b} {c}")
    _merge(package, PackageSliceOutput(lines=[row]), a)
    return a, b, c


def test_a_button_may_lead_to_several_screens() -> None:
    package = example()
    a, b, c = _depends(package)
    line = next(x for x in package.screens[0].lines if x.kind == "action")
    assert line.leads == [b, c]
    assert set(links_of(package).leads_to[a]) >= {b, c}
    assert any(w.id == a for w in links_of(package).ways_to[c])
    short = [f"S{i[-2:]}" for i in (b, c)]
    assert f"→ {short[0]} or {short[1]}" in render_package(package)
    package.screens = [s for s in package.screens if s.id != b]
    drop_lost_ids(package)
    assert line.leads == [c]


def test_the_ways_of_the_export_are_all_buttons_and_not_only_the_paths() -> None:
    package = example()
    a, _, c = _depends(package)
    package.paths = []
    assert (a, c) in nav_edges(Brief(package=package))


def test_a_repair_puts_right_how_one_gets_to_a_screen_and_whose_it_is() -> None:
    package = example()
    screen, person = package.screens[1], package.people[0].id
    screen.start = "a message that access is ready"
    rows = [
        LineRow(of=screen.id, kind="start", text="-"),
        LineRow(of=screen.id, kind="people", text=person),
    ]
    _merge(package, PackageSliceOutput(lines=rows), screen.id)
    assert screen.start == "" and screen.people == [person]
    assert not any(x.kind in ("start", "people") for x in screen.lines)


def test_a_planned_button_is_a_button_before_it_is_written() -> None:
    package = example()
    a, b = package.screens[0], package.screens[1]
    b.start = "a shared link"
    for s in package.screens:
        s.lines = []
    steps = [PathStep(screen=a.id, action="touch it"), PathStep(screen=b.id, action="read")]
    person = package.people[0].id
    package.paths = [PathRecord(id="FLW-001", name="In", people=[person], steps=steps)]
    planned = {a.id: [("Open it", b.id)]}
    assert ways(package, [a.id], planned) == [(a.id, b.id, "Open it", "button")]


def test_a_mark_taken_back_in_one_place_leaves_the_other_one_open() -> None:
    """The finding names two people; code is sure about one of them only, so a writer still has to look."""
    package = example()
    package.user_words.append(UserWords(id="WRD-090", answer="My helper needs the lists too"))
    first, second = package.features[0], package.features[1]
    first.lines = [Line(kind="why", text="Purple zebras", mark="said", words=["WRD-090"])]
    text = "The helper needs the lists too, also at night"
    second.lines = [Line(kind="why", text=text, mark="said", words=["WRD-090"])]
    assert take_back(package, [first.id, second.id], "nobody said it (U90)") == {first.id}


def test_two_writers_close_the_same_finding_and_the_owner_words_the_rule() -> None:
    for owner_first in (True, False):
        package = example()
        mine, other = package.features[0].id, package.features[1].id
        rule = package.rules[0]
        rule.features = [mine]
        merger = Merger(package, _ledger(package))

        def write(text: str, feature: str) -> None:
            row = RuleRow(ref=rule.id, text=text, features=[feature])  # noqa: B023
            merger.merge(PackageSliceOutput(rules=[row]), [feature])  # noqa: B023

        rows = [("Two days at most", mine), ("Up to two days", other)]
        for text, feature in rows if owner_first else rows[::-1]:
            write(text, feature)
        now = next(r for r in package.rules if r.id == rule.id)
        assert now.text == "Two days at most" and {mine, other} <= set(now.features)


def test_a_sample_address_is_no_fact_about_the_business() -> None:
    assert list(business_facts("Under it stands mia@example.com")) == []
    assert list(business_facts("Write to help@boxbybox.app")) == ["help@boxbybox.app"]


def test_a_no_the_reader_finds_in_their_words_becomes_theirs() -> None:
    """The talk noted "nobody pays" as our choice; the person had said it (stand-in talk "moving")."""
    package = example()
    left_out, word = package.not_included[0], package.user_words[0].id
    left_out.mark, left_out.words, left_out.reason = (
        "guess",
        [],
        "nobody has said anything about it",
    )
    row = LineRow(of=left_out.id, kind="instead", text="It is free", mark="guess")
    _merge(package, PackageSliceOutput(lines=[row]), "app")
    assert (left_out.mark, left_out.instead) == ("guess", "It is free")
    for words in (["WRD-999"], [word]):
        said = LineRow(of=left_out.id, kind="instead", text="It is free", mark="said", words=words)
        _merge(package, PackageSliceOutput(lines=[said]), "app")
        assert (left_out.mark == "said") is (words == [word])
    assert (left_out.words, left_out.reason) == ([word], "")


def test_a_sentence_a_path_tells_is_no_rule_of_its_own() -> None:
    """The question and its answer stood pasted together as rule 75 (stand-in talk "bakery")."""
    package = example()
    package.user_words.append(
        UserWords(id="WRD-090", asked="How does the bread get to them?", answer="They collect it")
    )
    before = len(package.rules)
    told = package.model_copy(deep=True)
    told.paths.append(
        PathRecord(
            id="FLW-090",
            name="Collect the bread",
            words=["WRD-090"],
            steps=[PathStep(screen=package.screens[0].id, action="Collected")],
        )
    )
    place_words(told, frozenset(), _ledger(told))
    assert len(told.rules) == before
    place_words(package, frozenset(), _ledger(package))
    assert [r.words for r in package.rules[before:]] == [["WRD-090"]]


def test_two_touches_in_a_row_are_no_name() -> None:
    assert names_it("Messages to my phone → Order confirmed", ["Phone order"]) == ""
    assert names_it("Take a phone order", ["Phone order"]) == "Phone order"
