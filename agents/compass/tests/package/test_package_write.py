"""``write_package``: an outline, its pieces, one reading, one repair (D-285)."""

from __future__ import annotations

import asyncio
from dataclasses import replace
from typing import Any

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.registry import all_specs, build_ports
from mde_compass.calls.testing import make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.engine import package_floor as floor
from mde_compass.engine import package_wire as wire
from mde_compass.engine.package_base import WriteInput
from mde_compass.engine.package_checks import run_checks
from mde_compass.engine.package_write import size_of, write_package


def mock_ports() -> Any:
    specs = [s for s in all_specs() if s.spec.id.startswith("cmp.package_")]
    assert len(specs) == 7
    return build_ports(CallRunner(make_client(specs)), load_catalog())


def test_good_answers_come_out_as_they_went_in(kit: Any, example: Any) -> None:
    out = kit.write(example, kit.Player(example))
    pack = out.package
    assert out.findings == [] and out.fallbacks == []
    assert [s.id for s in pack.screens] == [s.id for s in example.screens]
    for f in example.features:
        got = pack.find(f.id)
        assert (got.name, got.does.text) == (f.name, f.does.text)
        assert [x.text for x in got.what_if] == [x.text for x in f.what_if]
        assert set(f.rules) <= set(got.rules) and set(f.screens) <= set(got.screens)
    assert [r.text for r in pack.rules] == [r.text for r in example.rules]
    assert [x.states for x in pack.things] == [x.states for x in example.things]
    assert pack.words == example.words
    assert pack.not_included == example.not_included
    assert pack.please_check[0].question == example.please_check[0].question
    assert pack.written and pack.size == "small" and pack.reading.by_model


@pytest.mark.parametrize(("features", "size"), [(6, "small"), (30, "medium")])
@pytest.mark.parametrize("language", ["en", "hi"])
def test_a_talk_without_a_model_still_ends_with_a_package_that_passes(
    kit: Any, features: int, size: str, language: str
) -> None:
    base = kit.decided(kit.make_big(features)).package
    base.language = language
    out = asyncio.run(write_package(WriteInput(package=base), mock_ports(), kit.ctx))
    assert out.findings == [] and run_checks(out.package) == []
    assert out.fallbacks == []
    assert out.package.size == size
    assert [f.name for f in out.package.features] == [f.name for f in base.features]


@pytest.mark.parametrize("mock", [True, False])
def test_the_same_talk_gives_the_same_package(kit: Any, example: Any, mock: bool) -> None:
    first = kit.decided(example)
    ports = mock_ports() if mock else kit.Player(example).ports
    one = asyncio.run(write_package(first, ports, kit.ctx)).package
    from mde_compass.domain.brief import Brief
    from mde_compass.engine.package_base import base_package

    again = WriteInput(package=base_package(Brief(package=one), one.words), before=one)
    ports = mock_ports() if mock else kit.Player(example).ports
    two = asyncio.run(write_package(again, ports, kit.ctx)).package
    assert two.model_dump_json() == one.model_dump_json()


def test_nothing_is_cut_with_a_package_far_larger_than_the_hand_written_one(kit: Any) -> None:
    pack = kit.make_big(48, words=150)
    found = [
        wire.FoundOut(kind="gap", text=f"F{n:02d} and S{n:02d} do not say who", ids=[f"F{n:02d}"])
        for n in range(1, 49)
    ]
    player = kit.Player(
        pack, read=lambda req, out: wire.ReadOutput(findings=found if req.part == 1 else [])
    )
    out = kit.write(pack, player)
    assert not out.fallbacks
    assert {n for n, _ in player.asked} == {"outline", "slice", "shared", "read", "repair"}
    for name, request in player.asked:
        assert wire.too_long(request) == [], name
        assert len(request.model_dump_json()) > 100
    told = "\n".join(x for r in player.requests("read") for x in r.document)
    for f in out.package.features:  # the reader really got everything
        assert f.does.text in told and f.what_if[1].text in told
    for s in out.package.screens:
        assert s.shows[0].text in told


def test_a_request_that_would_be_cut_is_never_sent(kit: Any, example: Any) -> None:
    inp = kit.decided(example)
    inp.package.features[0].sentence.text = "word " * 5000
    player = kit.Player(
        example,
        slice=lambda req, out: floor.floor_slice(req),
        shared=lambda req, out: floor.floor_shared(req),
    )
    out = kit.write(example, player, inp)
    assert any("too long" in f for f in out.fallbacks)
    assert all(wire.too_long(r) == [] for _, r in player.asked)
    assert out.findings == []


def test_every_record_has_one_writer_and_no_call_is_too_big(kit: Any) -> None:
    pack = kit.make_big(24)
    pack.features[4].group = "G01"  # one group of five, one of three
    player = kit.Player(pack)
    kit.write(pack, player)
    todos = [r.todo for r in player.requests("slice")]
    features = [f.id for t in todos for f in t.features]
    screens = [s.id for t in todos for s in t.screens]
    assert sorted(features) == sorted(set(features)) == sorted(f.id for f in pack.features)
    assert sorted(screens) == sorted(set(screens)) == sorted(s.id for s in pack.screens)
    assert max(len(t.features) for t in todos) <= 6
    assert min(len(t.features) for t in todos) >= 2
    wanted = [r.wanted for r in player.requests("shared")]
    assert wanted == [["paths"], ["things"]]  # a bigger app: two shared calls, side by side


def test_the_decisions_of_the_person_are_not_the_models_to_change(kit: Any, example: Any) -> None:
    def outline(req: Any, out: Any) -> Any:
        out.groups = [g.model_copy(update={"name": "Renamed"}) for g in out.groups]
        out.adds = [
            wire.AddOut(id="newF1", name=example.not_included[0].what, needed_by="F01"),
            wire.AddOut(
                id="newF2", name="Take back a request", needed_by="F05", reason="it is needed"
            ),
        ]
        return out

    def slice_(req: Any, out: Any) -> Any:
        for s in out.screens:
            s.name = "Another name"
        return out

    pack = kit.write(example, kit.Player(example, outline=outline, slice=slice_)).package
    assert [g.name for g in pack.groups] == [g.name for g in example.groups]
    names = [f.name for f in pack.features]
    assert names[: len(example.features)] == [f.name for f in example.features]
    assert names[len(example.features) :] == ["Take back a request"]  # the refused one stays out
    assert "Another name" not in [s.name for s in pack.screens]
    assert any("Take back a request" in a.text for a in pack.assumed)
    assert run_checks(pack) == []


def test_a_card_the_model_forgot_is_written_thin_and_told(kit: Any, example: Any) -> None:
    def forget(req: Any, out: Any) -> Any:
        out.features = [f for f in out.features if f.id != "F03"]
        return out

    player = kit.Player(example, slice=forget)
    pack = kit.write(example, player).package
    assert run_checks(pack) == [] and pack.find("F03").does.filled()
    asked = "\n".join(x for r in player.requests("repair") for x in r.findings)
    assert "F03" in asked and "was not written" in asked
    assert any(
        "F03" in f.ids for f in pack.reading.left
    )  # the player repaired nothing: it is not hidden


def test_what_the_reader_finds_is_repaired(kit: Any, example: Any) -> None:
    """A planted contradiction: a screen says another figure than the rule. The reader reports it, the repair call gets
    exactly the records it is about, and the new record is in the package."""
    rule = example.rules[3]
    wrong = "Shows 99 days"
    sheet = example.find("S06")
    sheet.shows[0].text = wrong

    def read(req: Any, out: Any) -> Any:
        if not any(wrong in x for x in req.document):
            return out
        return wire.ReadOutput(
            findings=[
                wire.FoundOut(
                    kind="contradiction",
                    text=f"S06 says 99 days, {rule.id} says something else",
                    ids=["S06", rule.id],
                    bad=2,
                    fix=f"S06 follows {rule.id}",
                )
            ]
        )

    def repair(req: Any, out: Any) -> Any:
        change = "\n".join(req.change)
        assert '"id":"S06"' in change and f'"id":"{rule.id}"' in change
        assert '"id":"S01"' not in change
        fixed = kit.to_wire(wire.ScreenOut, sheet)
        fixed.shows[0].text = f"What {rule.id} says"
        return wire.RepairOutput(screens=[fixed], outcome=[wire.OutcomeOut(n=1, done=True)])

    pack = kit.write(example, kit.Player(example, read=read, repair=repair)).package
    assert pack.find("S06").shows[0].text == f"What {rule.id} says"
    assert (pack.reading.found, pack.reading.repaired, pack.reading.left) == (1, 1, [])


@pytest.mark.parametrize("claims_done", [True, False])
def test_what_is_not_repaired_is_never_lost(kit: Any, example: Any, claims_done: bool) -> None:
    found = wire.FoundOut(kind="gap", text="F05 never says who ends it", ids=["F05"], bad=3)

    def repair(req: Any, out: Any) -> Any:  # says something, changes nothing
        return wire.RepairOutput(outcome=[wire.OutcomeOut(n=1, done=claims_done)])

    def read(req: Any, out: Any) -> Any:
        return wire.ReadOutput(findings=[found] if req.part == 1 else [])

    pack = kit.write(example, kit.Player(example, read=read, repair=repair)).package
    assert pack.reading.repaired == 0
    assert [f.text for f in pack.reading.left] == [found.text]


def test_what_only_the_person_can_decide_is_asked_the_most_expensive_first(
    kit: Any, example: Any
) -> None:
    def read(req: Any, out: Any) -> Any:
        if req.part != 1:
            return out
        return wire.ReadOutput(
            findings=[
                wire.FoundOut(
                    text=f"Nobody says it {n}",
                    ids=["F05"],
                    bad=1 + n % 3,
                    only_person=True,
                    question=f"Which one, number {n}?",
                    answers=["this", "that", "both", "none"],
                    proposal=7,
                )
                for n in range(8)
            ]
        )

    pack = kit.write(example, kit.Player(example, read=read)).package
    assert len(pack.please_check) == 5
    assert pack.please_check[0].question == "Which one, number 2?"  # bad 3
    for c in pack.please_check:
        assert 2 <= len(c.answers) <= 3 and c.proposal in {a.id for a in c.answers}
    shown = " ".join([c.question for c in pack.please_check] + [a.text for a in pack.assumed])
    for n in range(8):  # what does not fit among the five is shown as an assumption
        assert f"number {n}?" in shown
    assert run_checks(pack) == []


def test_a_price_nobody_named_stays_as_a_guess_and_a_made_up_contact_is_asked(
    kit: Any, example: Any
) -> None:
    def slice_(req: Any, out: Any) -> Any:
        for f in out.features:
            if f.id == "F05":
                f.does = wire.LineOut(text="Pays 49 euros and picks the days", mark="usual")
                f.follows = wire.LineOut(text="Writes to help@acme-shop.com", mark="usual")
        return out

    pack = kit.write(example, kit.Player(example, slice=slice_)).package
    card = pack.find("F05")
    assert "49 euros" in card.does.text  # seen and changeable, not taken out
    assert any("49 euros" in a.text and "F05" in a.about for a in pack.assumed)
    assert "[you tell us: contact]" in card.follows.text and card.follows.mark == "open"
    point = next(o for o in pack.open_points if "F05" in o.about)
    assert point.stand_in == "[you tell us: contact]"
    assert run_checks(pack) == []


def test_new_rules_of_two_groups_do_not_get_mixed_up(kit: Any) -> None:
    pack = kit.make_big(12)

    def slice_(req: Any, out: Any) -> Any:
        first = out.features[0]
        out.new_rules = [
            wire.RuleOut(id="new1", text=f"Only for {first.id}", features=[first.id], reason="so")
        ]
        first.rules = [*first.rules, "new1"]
        first.does.text += " (new1)"
        return out

    done = kit.write(pack, kit.Player(pack, slice=slice_)).package
    new = [r for r in done.rules if r.text.startswith("Only for ")]
    assert len(new) >= 2 and len({r.id for r in new}) == len(new)
    for r in new:
        card = done.find(r.features[0])
        assert r.text == f"Only for {card.id}"
        assert r.id in card.rules and f"({r.id})" in card.does.text
    assert "new1" not in done.model_dump_json()


def test_a_record_changed_by_hand_is_kept_when_everything_is_written_again(
    kit: Any, example: Any
) -> None:
    from mde_compass.domain.brief import Brief
    from mde_compass.engine.package_base import base_package

    one = kit.write(example, kit.Player(example)).package
    rule, card = one.find("R04"), one.find("F03")
    rule.text, rule.edited, rule.mark, rule.words = "Mine, word for word", True, "said", ["U01"]
    card.does.text, card.edited = "My own words", True
    again = WriteInput(package=base_package(Brief(package=one), one.words), before=one)
    player = kit.Player(example)
    two = asyncio.run(write_package(again, player.ports, kit.ctx)).package
    kept: Any = two.find
    assert kept("R04").text == "Mine, word for word"
    assert kept("F03").does.text == "My own words"
    assert any("R04" in x for x in player.requests("outline")[0].keep)


@pytest.mark.parametrize(
    ("screens", "size"),
    [(0, "small"), (20, "small"), (21, "medium"), (39, "medium"), (40, "large"), (61, "large")],
)
def test_the_size_follows_the_screens(screens: int, size: str) -> None:
    assert size_of(screens) == size


def test_the_size_the_person_chose_wins(kit: Any, example: Any) -> None:
    inp = kit.decided(example)
    inp.package.size, inp.package.size_from = "large", "user"
    assert kit.write(example, kit.Player(example), inp).package.size == "large"


def test_a_sentence_without_a_place_goes_to_the_repair_and_is_told(kit: Any, example: Any) -> None:
    from mde_compass.domain.package import UserWords

    example.words.append(UserWords(id="U10", text="Zebras quagga okapi"))
    player = kit.Player(example)
    pack = kit.write(example, player).package
    assert any("U10" in x for r in player.requests("repair") for x in r.findings)
    assert pack.find("U10").no_place and pack.find("U10").text == "Zebras quagga okapi"
    assert any(f.code == "words_without_place" and f.ids == ["U10"] for f in pack.reading.left)


def test_a_sentence_about_a_screen_that_left_says_its_name(kit: Any, example: Any) -> None:
    """The look is kept from the last writing; the screens are planned again and one of them is not there any more."""
    example.look.first_sight.text = "The pictures on S12"
    before = example.model_copy(deep=True)
    inp = replace(kit.decided(example), before=before)
    assert inp.package.look.first_sight.text == "The pictures on S12"
    example.screens = [s for s in example.screens if s.id != "S12"]
    card = example.find("F07")
    card.screens = ["S14"]
    out = kit.write(example, kit.Player(example), inp).package
    assert out.find("S12") is None
    assert out.look.first_sight.text == 'The pictures on "Tell the house team"'
