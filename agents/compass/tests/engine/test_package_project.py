"""The package in the older sections of the Brief: valid for every existing check, the same ids, honest tiers, stable."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import cast

import pytest
from pydantic import JsonValue

from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.size_bands import get_band
from mde_compass.domain.brief import Brief
from mde_compass.domain.common import BriefItem, Provenance
from mde_compass.domain.hashing import brief_hash
from mde_compass.domain.package import AppPackage
from mde_compass.engine import structure_checks
from mde_compass.engine.assumptions import sync_assumptions
from mde_compass.engine.brief_builder import apply_slots
from mde_compass.engine.package_edit import package_op
from mde_compass.engine.package_links import place_at
from mde_compass.engine.package_project import project
from mde_compass.engine.package_testing import build_mock, example, larger_talk, small_talk
from mde_compass.engine.patch import apply_ops
from mde_compass.engine.slots import SlotStore
from mde_compass.engine.validate import validate_brief
from mde_compass.views.consumers import build_handoff
from mde_compass.views.diff import diff_briefs
from mde_compass.views.testing import rich_brief
from mde_core.clock import FakeClock

NOW = datetime(2026, 12, 24, tzinfo=UTC)


def _problems(brief: Brief) -> list[str]:
    assert brief.package is not None
    band = get_band(brief.package.size.band)
    issues = structure_checks.errors(structure_checks.run_checks(brief, band))
    return [*(str(v) for v in validate_brief(brief, load_catalog())), *(i.detail for i in issues)]


async def _package(name: str, brief: Brief) -> AppPackage:
    if name == "example":
        return example()
    talk = small_talk() if name == "small" else larger_talk()
    return (await build_mock(talk, brief.ids)).package


@pytest.mark.parametrize("name", ["example", "small", "medium"])
async def test_the_result_passes_every_check_of_the_brief(name: str) -> None:
    empty = Brief()
    package = await _package(name, empty)
    brief = project(package, empty)
    assert _problems(brief) == []
    assert [s.id for s in brief.screens] == [s.id for s in package.screens]
    assert [f.id for f in brief.scope if f.scope_status == "in"] == [f.id for f in package.features]
    assert [r.id for r in brief.roles] == [p.id for p in package.people]
    assert {e.id for e in brief.entities} == {t.id for t in package.things}
    assert {q.id for q in brief.research_requests} == {q.id for q in package.look_ups}
    assert brief.package == package and empty.package is None


async def test_projecting_twice_changes_nothing() -> None:
    package = example()
    once = project(package, Brief())
    twice = project(package, once)
    assert brief_hash(once) == brief_hash(twice)
    assert [a.id for a in once.assumptions] == [a.id for a in twice.assumptions]


def test_said_is_locked_with_the_sentence_and_a_guess_is_not() -> None:
    package = example()
    brief = project(package, Brief())
    words = {w.id: w for w in package.user_words}
    for card, record in zip(package.features, brief.scope, strict=False):
        assert record.tier == ("Locked" if card.mark == "said" else "Default")
        if card.mark == "said":
            quotes = [p.quote for p in record.provenance if p.type == "user_text"]
            assert quotes and quotes[0] == words[card.words[0]].answer[:300]
        else:
            assert all(p.type != "user_text" for p in record.provenance)
    assert brief.assumptions and all(a.tier != "Locked" for a in brief.assumptions)


def test_left_out_goes_to_scope_and_declined() -> None:
    package = example()
    brief = project(package, Brief())
    refused = {n.what for n in package.not_included if n.kind in ("refused", "not_possible")}
    assert {d.what for d in brief.declined} == refused
    status = {f.id: f.scope_status for f in brief.scope}
    for n in package.not_included:
        if n.feature:
            assert status[n.feature] == {"refused": "out", "later": "later"}.get(
                n.kind, status[n.feature]
            )


def test_what_the_person_fixed_elsewhere_is_not_overwritten_by_a_guess() -> None:
    brief = Brief()
    own = BriefItem(
        value="My own words about it",
        tier="Locked",
        provenance=[Provenance(type="user_text", ref="evt_1", quote="My own words about it")],
        status="confirmed",
    )
    brief.idea["summary"] = own
    package = example()
    line = next(x for x in package.app.lines if x.kind == "sentence")
    line.mark, line.words, line.reason = "guess", [], "we think so"
    assert project(package, brief).idea["summary"].value == "My own words about it"


def test_the_tier_of_the_size_is_what_the_older_agents_read() -> None:
    package = example()
    for band, tier in (("small", "quick"), ("medium", "standard"), ("large", "thorough")):
        package.size.band, package.size.set_by = band, "user"  # pyright: ignore[reportAttributeAccessIssue]
        plan = project(package, Brief()).meta.plan
        assert plan is not None and plan.interview_budget == tier


def test_the_views_of_the_other_agents_can_be_built() -> None:
    views = build_handoff(project(example(), Brief()))
    assert all(views[k] for k in ("research", "blueprint", "design"))


def _guessed_slots() -> SlotStore:
    """What the interview fills in on its own, next to one thing the person said."""
    slots = SlotStore(load_catalog(), clock=FakeClock())
    guess = Provenance(type="pattern", ref="")
    for slot_id, value in (
        ("idea.category", "commerce"),
        ("idea.business_model", "per_transaction_fee"),
        ("data.sensitive", ["financial"]),
        ("apps.list", [{"name": "Shop owner app"}]),
        ("scope.features", [{"name": "Discount codes"}]),
    ):
        assert slot_id in load_catalog().slots
        slots.write(
            slot_id, cast(JsonValue, value), state="assumed", provenance=guess, confidence=0.5
        )
    said = Provenance(type="user_text", ref="evt_1", quote="nothing in red")
    slots.write("constraints.must_not", ["Nothing in red"], state="confirmed", provenance=said)
    return slots


def _rebuilt(brief: Brief, slots: SlotStore) -> Brief:
    """What the service does after almost every turn."""
    return sync_assumptions(apply_slots(brief, slots, load_catalog()), slots.all(), load_catalog())


def test_the_guesses_of_the_interview_do_not_survive_the_package() -> None:
    before = _rebuilt(Brief(), _guessed_slots())
    text = before.model_dump_json()
    assert "commerce" in text and "per_transaction_fee" in text and before.assumptions
    after = project(example(), before)
    text = after.model_dump_json()
    for guess in ("commerce", "per_transaction_fee", "Shop owner app", "Discount codes"):
        assert guess not in text
    assert "sensitive" not in after.data
    assert after.constraints["must_not"].value == ["Nothing in red"]
    assert _problems(after) == []


def test_projecting_after_every_rebuild_gives_the_same_brief() -> None:
    slots = _guessed_slots()
    once = project(example(), _rebuilt(Brief(), slots))
    again = once
    for _ in range(3):
        again = project(example(), _rebuilt(again, slots))
        assert brief_hash(again) == brief_hash(once)
        assert [a.id for a in again.assumptions] == [a.id for a in once.assumptions]
        assert not set(again.ids.tombstones) & {f.id for f in again.scope}


def test_what_the_person_decided_about_an_assumption_stays_until_it_says_something_else() -> None:
    package = example()
    brief = project(package, Brief())
    first, second = brief.assumptions[0], brief.assumptions[1]
    first.decision, second.decision = "accepted", "rejected"
    after = {a.id: a for a in project(package, brief).assumptions}
    assert after[first.id].decision == "accepted" and after[second.id].decision == "rejected"
    target, line = first.provenance[-1].ref.removeprefix("package:").split(":")
    place = place_at(package, target, line)
    assert place is not None
    setattr(place.item, place.attr, "Something else altogether")
    changed = {a.id: a for a in project(package, brief).assumptions}
    assert changed[first.id].decision == "proposed"


def test_look_ups_are_the_research_requests_with_the_same_ids() -> None:
    package = example()
    requests = project(package, Brief()).research_requests
    assert [(r.id, r.question) for r in requests] == [(q.id, q.question) for q in package.look_ups]


# ------------------------------------------------------------------------------------------- storing and undo


@pytest.mark.parametrize("start", ["empty", "rich"])
def test_storing_a_package_and_undoing_it_brings_back_the_same_content(start: str) -> None:
    before = Brief() if start == "empty" else rich_brief()
    if start == "rich":  # the patch engine keeps meta.locales in step; the hand-made Brief is not
        before.meta.locales = ["en", "hi"]
    done = apply_ops(before, [package_op(example())], load_catalog(), now=NOW, turn_id="evt_1")
    assert done.errors == [] and done.brief.package == example()
    assert done.brief.version == before.version + 1 and done.brief.screens
    back = apply_ops(done.brief, done.inverse_ops, load_catalog(), now=NOW, turn_id="evt_2")
    assert back.errors == [] and back.brief.package is None
    assert brief_hash(back.brief) == brief_hash(before)
    again = apply_ops(back.brief, back.inverse_ops, load_catalog(), now=NOW, turn_id="evt_3")
    assert again.errors == [] and brief_hash(again.brief) == brief_hash(done.brief)


def test_a_broken_package_is_refused_and_changes_nothing() -> None:
    op = package_op(example())
    assert isinstance(op.value, dict)
    op.value = {**op.value, "nonsense": 1}
    before = Brief()
    result = apply_ops(before, [op], load_catalog(), now=NOW)
    assert result.errors and result.brief is before


def test_the_diff_names_the_line_that_changed() -> None:
    a = project(example(), Brief())
    changed = example()
    changed.rules[0].text = "Another rule"
    b = project(changed, a)
    entries = diff_briefs(a, b, from_version=1, to_version=2).entries
    own = [e for e in entries if e.path.startswith("package.")]
    assert [e.path for e in own] == [f"package.{changed.rules[0].id}.text"]
    assert own[0].after == "Another rule"
