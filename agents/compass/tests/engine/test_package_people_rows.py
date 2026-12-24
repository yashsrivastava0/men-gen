"""What two complete packages of the middle size taught us: a bottom row for each kind of person, the name of a button in
its own place, everything read, what was left to us shown once, and one row for one matter."""

from __future__ import annotations

from dataclasses import replace
from typing import Any

import pytest

from mde_compass.calls.plan_package.fallback import wire_fallback as plan_floor
from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import AppPackage, Line, NotIncluded, ScreenSheet, UserWords
from mde_compass.engine.package_answers import is_heading, speaks_about
from mde_compass.engine.package_checks import FeatureDecision, has_button, run_checks
from mde_compass.engine.package_fix import add_buttons, keep_decided
from mde_compass.engine.package_frame import (
    ChecklistMark,
    PackageInputs,
    frame,
    one_row_each,
    plan_input,
    prepare,
    set_places,
)
from mde_compass.engine.package_links import links_of, records
from mde_compass.engine.package_merge import settle
from mde_compass.engine.package_testing import example, small_talk
from mde_compass.views.package_document import MAX_PARTS, document_parts, render_package, was_cut
from mde_compass.views.package_page import assumed, sketch_of

T = load_catalog().strings["en"]


def ledger(package: AppPackage) -> IdLedger:
    ids = IdLedger()
    for i in (*records(package), *(w.id for w in package.user_words)):
        ids.note_existing(i)
    return ids


def codes(package: AppPackage) -> set[str]:
    return {f.code for f in run_checks(package)}


# --------------------------------------------------------------------------- 1: a bottom row for each person


def _two_rows(each: int = 4) -> tuple[AppPackage, str, str]:
    """Two kinds of people with ``each`` screens of their own at the bottom and one that both have."""
    package = example()
    one, two = (p.id for p in package.people[:2])
    first = package.screens[0]
    package.screens = [
        ScreenSheet(
            id=f"SCR-{n + 1:03d}",
            name=f"Screen {n + 1}",
            group="main_thing",
            people=[one, two] if n == 0 else [one if n <= each else two],
            features=first.features,
            main_place=1 if n == 0 else (n - 1) % each + 2,
            mark="usual",
        )
        for n in range(2 * each + 1)
    ]
    set_places(package)
    return package, one, two


def test_every_person_has_up_to_five_places_of_their_own() -> None:
    package, one, two = _two_rows()
    rows = links_of(package).row_of
    assert len(rows[one]) == len(rows[two]) == 5
    assert rows[one][0] == rows[two][0] == "SCR-001"  # one screen, one place that fits both rows
    assert [s.main_place for s in package.screens] == [1, 2, 3, 4, 5, 2, 3, 4, 5]
    assert "main_places" not in codes(package)


def test_who_has_five_gets_no_sixth_and_the_other_one_keeps_it() -> None:
    package, one, two = _two_rows()
    package.screens.append(
        package.screens[1].model_copy(
            update={"id": "SCR-020", "people": [one, two], "main_place": 5, "main_for": []}
        )
    )
    package.screens = [s for s in package.screens if s.id != "SCR-009"]
    set_places(package)
    extra = records(package)["SCR-020"]
    assert extra.main_for == [two] and extra.main_place == 5
    rows = links_of(package).row_of
    assert len(rows[one]) == len(rows[two]) == 5 and "main_places" not in codes(package)


def test_a_package_from_before_still_loads_and_means_everybody() -> None:
    raw = example().model_dump(mode="json")
    for screen in raw["screens"]:
        del screen["main_for"]
    package = AppPackage.model_validate(raw)
    rows = links_of(package).row_of
    assert rows == links_of(example()).row_of and all(rows.values())


def test_the_document_and_the_page_show_each_row_to_its_people() -> None:
    package, _, two = _two_rows(2)
    printed = render_package(package)
    names = [p.name for p in package.people[:2]]
    assert f"At the bottom for {names[0]}: S01 Screen 1, S02 Screen 2, S03 Screen 3." in printed
    assert f"At the bottom for {names[1]}: S01 Screen 1, S04 Screen 4, S05 Screen 5." in printed
    sketch = sketch_of(package)
    assert sketch is not None and records(package)[two].name == names[1]
    assert "Screen 4" not in str(sketch.model_dump())


# ------------------------------------------------------------------------------- 2: where a button's name stands


def test_a_button_under_its_case_is_there_and_no_copy_is_added() -> None:
    package = example()
    screen = package.screens[0]
    screen.lines = [
        Line(kind="action", case="Français", text="Shows the app in French", mark="usual")
    ]
    assert has_button(screen, "Français", screen.id)
    add_buttons(package, {screen.id: [("Français", screen.id), ("Deutsch", screen.id)]})
    added = [x for x in screen.lines if x.kind == "action"][1:]
    assert [(x.case, x.text) for x in added] == [("Deutsch", T["package.fill.stays"])]
    assert added[0].reason == T["package.reason.button"]
    assert all(a.text != added[0].text for a in assumed(package))  # nobody has to check a button


def test_two_buttons_of_one_name_are_reported_and_two_lines_about_one_moment_are_one() -> None:
    package = example()
    screen = package.screens[0]
    for text in ("Turns the sound off", "Turns the letters off"):
        screen.lines.append(Line(kind="action", case="Off", text=text, mark="usual"))
    for text in ("The list stays", "Buttons are grey"):
        screen.lines.append(Line(kind="special", case="No signal", text=text, mark="usual"))
    settle(package)
    assert "same_button" in codes(package)
    (moment,) = [x for x in screen.lines if x.case == "No signal"]
    assert "The list stays" in moment.text and "Buttons are grey" in moment.text


# --------------------------------------------------------------------------------------- 3: everything is read


def test_an_app_of_sixty_screens_is_read_whole() -> None:
    package = example()
    long = "Every row says who has it, since when, and what one can do about it now. " * 3
    for n in range(100, 160 - len(package.screens)):
        lines = [Line(kind="purpose", text="What is here?", mark="usual")]
        lines += [Line(kind="shows", text=f"{long} {k}", mark="usual") for k in range(5)]
        lines += [Line(kind="special", case=f"Case {k}", text=long, mark="usual") for k in range(4)]
        sheet = package.screens[1].model_copy(deep=True)
        package.screens.append(
            sheet.model_copy(update={"id": f"SCR-{n}", "name": f"Sheet {n}", "lines": lines})
        )
    assert len(package.screens) == 60
    parts = document_parts(package)
    assert len(render_package(package)) > 120_000 and len(parts) <= MAX_PARTS
    assert not was_cut(package, parts)
    assert all(s.name in "".join(parts) for s in package.screens)


# ------------------------------------------------------------------------------------- 4: what was left to us

ASKED = "A member names a stand-in on the same day. Does it count at once?"
TAKEN = "Only after the keeper has checked the stand-in"


def test_what_was_left_to_us_stands_first_among_the_assumptions() -> None:
    package = example()
    keep_decided(package, [(ASKED, TAKEN)], ledger(package))
    keep_decided(package, [(ASKED, TAKEN)], ledger(package))
    first = assumed(package)[0]
    assert TAKEN in first.text and first.reason.startswith(T["package.reason.left_to_us"])
    assert sum(TAKEN in r.text for r in package.rules) == 1


def test_a_rule_that_says_it_already_gets_the_reason_and_no_twin() -> None:
    package = example()
    rule = package.rules[0]
    rule.text, rule.mark, rule.words = (
        "A stand-in counts only after the keeper has checked the stand-in.",
        "guess",
        [],
    )
    rule.reason, before = "safer", len(package.rules)
    keep_decided(package, [(ASKED, TAKEN)], ledger(package))
    assert len(package.rules) == before
    assert rule.reason == f"{T['package.reason.left_to_us']}; safer"


def test_a_rule_in_their_words_is_never_what_they_left_to_us() -> None:
    package = example()
    rule = package.rules[0]
    rule.text = (
        "When no stand-in comes the same day, the member waits while the keeper has checked it."
    )
    rule.mark, rule.words = "said", ["WRD-001"]
    keep_decided(package, [(ASKED, TAKEN)], ledger(package))
    assert rule.mark == "said" and not rule.reason
    assert package.rules[-1].text == f"{ASKED} {TAKEN}" and package.rules[-1].mark == "guess"


def test_the_same_assumption_in_two_places_is_one_row() -> None:
    package = example()
    rule, card = package.rules[0], package.features[0]
    rule.text, rule.mark, rule.words, rule.reason = "Five wrong codes close it", "guess", [], "x"
    rule.features = [card.id]
    card.lines.append(
        Line(kind="what_if", case="Wrong code", text="Five wrong codes close it", mark="guess")
    )
    shown = [a for a in assumed(package) if "wrong codes" in a.text.casefold()]
    assert len(shown) == 1


# --------------------------------------------------------------------- 5: an answer in the rows it speaks about


def test_an_answer_about_something_broken_does_not_say_how_money_moves() -> None:
    word = UserWords(id="WRD-090", asked="What happens when a drill breaks?", answer="They talk")
    money = UserWords(id="WRD-091", asked="Who pays for it?", answer="They talk")
    assert not speaks_about("N08", [word]) and speaks_about("N08", [money])
    talk = small_talk()
    mark = ChecklistMark("N08 money", "said", "They talk", ("WRD-090",))
    for sentence, state in ((word, False), (money, True)):
        words = (*talk.user_words, replace_id(sentence))
        ready = prepare(replace(talk, user_words=words, checklist=(mark,)), IdLedger())
        assert (ready.checklist[0].state == "said") is state


def replace_id(w: UserWords) -> UserWords:
    return w.model_copy(update={"id": "WRD-090"})


# ------------------------------------------------------------------------------------- 7 and 8: what is left out


def _no(what: str, **more: Any) -> NotIncluded:
    fields = {"kind": "refused", "mark": "said", "words": ["WRD-001"], **more}
    return NotIncluded(id="", what=what, **fields)


def test_a_refusal_that_was_cut_off_is_the_same_row() -> None:
    whole, cut = "showing the address to other members", "showing the address to other"
    said = [UserWords(id="WRD-001", answer=f"Not wanted: chat, {whole}.")]
    (row,) = one_row_each([_no(cut, also_called=["map"]), _no(whole)], said)
    assert row.what == whole and row.also_called == ["map"]
    both = [UserWords(id="WRD-001", answer="No chat, no chat groups")]
    assert len(one_row_each([_no("chat"), _no("chat groups")], both)) == 2


@pytest.mark.parametrize(("first", "stays"), [("No chat.", False), ("No chat, no map.", True)])
def test_what_they_wanted_back_stays_when_the_package_is_built_again(
    first: str, stays: bool
) -> None:
    talk = small_talk()
    old = UserWords(id="WRD-080", answer=first, ref="message")
    new = UserWords(id="WRD-081", answer="We want chat after all", ref="evt_9")
    chat = FeatureDecision("Chat", from_user=True, group="between_people", words=(new.id,))
    refused = tuple(_no(x, words=[old.id]) for x in (["chat", "map"] if stays else ["chat"]))
    inputs = replace(
        talk,
        user_words=(*talk.user_words, new, old),
        features=(*talk.features, chat),
        refused=refused,
    )
    package = _framed(inputs)
    assert "Chat" in {f.name for f in package.features}
    left = {n.what for n in package.not_included}
    assert "chat" not in left and ("map" in left) is stays
    assert (old.id in {w.id for w in package.user_words}) is stays
    # the same words in the talk, before or after the "no": nobody knows which is later, so the "no" stays
    early = tuple(w.model_copy(update={"ref": "Q-004"}) for w in inputs.user_words)
    assert "chat" in {n.what for n in _framed(replace(inputs, user_words=early)).not_included}


def test_what_was_put_off_is_not_called_taken_away() -> None:
    package = example()
    package.not_included = [
        _no("A calendar", kind="later", words=[]).model_copy(update={"id": "NIN-001"}),
        _no("A wallet", words=[]).model_copy(update={"id": "NIN-002"}),
    ]
    rows = [x for x in render_package(package).splitlines() if "A calendar" in x or "A wallet" in x]
    assert T["package.kind.put_off"] in rows[0] and T["package.kind.ticked"] in rows[1]


# --------------------------------------------------------------------------------------- 13 and 14: small things


def test_who_uses_the_app_counts_also_when_it_was_said_about_the_look() -> None:
    talk = small_talk()
    old = UserWords(id="WRD-005", asked="Which colours?", answer="Big letters, some are over 80")
    talk = replace(talk, user_words=(*talk.user_words[:4], old))
    request = plan_input(prepare(talk, IdLedger()))
    (line,) = [x for x in request.user_words.splitlines() if "over 80" in x]
    assert line.endswith("| look")  # it is there, and the planner knows where it was said


def test_a_question_has_no_full_stop_and_a_group_no_empty_heading() -> None:
    package = example()
    screen, card = package.screens[0], package.features[0]
    screen.lines = [Line(kind="purpose", text="Who are you?", mark="said", words=["WRD-001"])]
    card.lines[0].text = "May I come in?"
    gone = next(g for g in package.groups if g.answer != "in")
    gone.answer, gone.reason, gone.mark, gone.words = "in", "", "said", ["WRD-001", "WRD-002"]
    printed = render_package(package)
    assert "?." not in printed
    assert not [x for x in printed.splitlines() if x.strip().startswith("(U")]


@pytest.mark.parametrize("answer", ["Wanted in the first version.", "Not wanted", "नहीं चाहिए"])
def test_a_title_from_their_list_needs_no_place(answer: str) -> None:
    package = example()
    package.user_words.append(UserWords(id="WRD-090", answer=answer))
    assert is_heading(answer) and "words_without_place" not in codes(package)
    package.user_words[-1].answer = "Only on Sundays"
    assert "words_without_place" in codes(package)


def _framed(talk: PackageInputs) -> AppPackage:
    ids = IdLedger()
    inputs = prepare(talk, ids)
    floor = plan_floor(plan_input(inputs))
    return frame(inputs, floor, floor, ids).package


def test_the_floor_of_a_plan_gives_everybody_a_row() -> None:
    package = _framed(small_talk())
    rows = links_of(package).row_of
    assert all(0 < len(rows.get(p.id, [])) <= 5 for p in package.people)
