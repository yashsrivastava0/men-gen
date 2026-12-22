"""A conflict with the Brief ("Your Brief says 4 (Locked); the web says 50") comes only from a fact about this app.

Audit RES-05: in the saved yoga run, railway ticket charges (a 50 % charge, a fee in rupees) were reported as
contradicting the studio's Locked "cancel up to 4 hours before the class". ``_against_locked`` now skips a fact flagged
as about another country or company, and compares a fact code could not tie to the Brief (``applies_to`` only ``NEW``,
as every item of a "Rules and limits" topic is) only like for like: its unit must be one the Locked statement uses.
"""

from __future__ import annotations

from typing import Any

import pytest
from support.testing import load_fixture

from mde_research_agent.assemble.items import BuiltItem
from mde_research_agent.assemble.norms import _against_locked, detect_conflicts
from mde_research_agent.catalog import load_catalog
from mde_research_agent.domain.input import ResearchInput
from mde_research_agent.domain.research import AppliesTo, Item
from mde_research_agent.intake import read_export

NEW = [AppliesTo(kind="NEW", id=None, relation="suggests")]


@pytest.fixture(scope="module")
def yoga() -> ResearchInput:
    """Locked: "A member can cancel up to 4 hours before the class and the credit goes back to their pack." """
    inp = read_export(load_fixture("quick-yoga-studio-bengaluru"), load_catalog())
    assert any("cancel up to 4 hours" in f.statement and f.tier == "locked" for f in inp.facts)
    return inp


@pytest.fixture(scope="module")
def market() -> ResearchInput:
    """Locked: "About 4% commission is paid by the farmer on each sale." """
    inp = read_export(load_fixture("standard-produce-marketplace-nashik"), load_catalog())
    assert any("4% commission" in f.statement and f.tier == "locked" for f in inp.facts)
    return inp


def rule(
    *,
    subject: str,
    label: str,
    value: str,
    unit: str | None,
    applies_to: list[AppliesTo] | None = None,
    flags: list[Any] | None = None,
) -> BuiltItem:
    item = Item(
        id="RI-001",
        job="data",
        spec_need="Entities, lifecycles and rules",
        kind="rule",
        label=label,
        claim=label,
        flags=flags or [],
        applies_to=applies_to if applies_to is not None else list(NEW),
        about_region="in",
        data={
            "statement": label,
            "subject": subject,
            "value": value,
            "unit": unit,
            "formula": None,
            "authority": None,
        },
    )
    return BuiltItem(item=item, atoms=[], group=())


# --- the saved yoga run's two conflicts (RI-073, RI-079), rebuilt as small fixtures ---------------------------


def railway_charge() -> BuiltItem:
    return rule(
        subject="cancellation of confirmed reserved tickets",
        label="50 percent charge between 12 and 4 hours",
        value="50",
        unit="%",
    )


def railway_fee() -> BuiltItem:
    return rule(
        subject="cancellation of confirmed reserved tickets",
        label="Minimum cancellation charge 48 hours before departure",
        value="240",
        unit="Rs",
    )


def test_another_businesss_charges_are_not_a_conflict_with_the_brief(yoga: ResearchInput) -> None:
    built = [railway_charge(), railway_fee()]
    assert _against_locked(built, yoga) == []
    assert all("conflict" not in b.item.flags and b.item.tier == "default" for b in built), (
        "untouched"
    )


def test_the_same_words_tied_to_the_brief_are_still_compared(yoga: ResearchInput) -> None:
    """The guard is what drops them: tied to a Brief entity, the railway charge is compared as before."""
    tied = railway_charge()
    tied.item = tied.item.model_copy(
        update={"applies_to": [AppliesTo(kind="ENT", id="ENT-001", relation="refines")]}
    )
    out = _against_locked([tied], yoga)
    assert len(out) == 1 and "conflict" in tied.item.flags


def test_a_cancellation_window_in_hours_from_a_rules_topic_is_still_a_conflict(
    yoga: ResearchInput,
) -> None:
    """A NEW-only fact about the same thing, like for like (hours with hours), keeps the warning."""
    studio = rule(
        subject="class cancellation notice",
        label="Members must cancel 12 hours before class",
        value="12",
        unit="hours",
    )
    out = _against_locked([studio], yoga)
    assert len(out) == 1
    assert out[0].note == "Your Brief says 4 (Locked); the web says 12. Locked wins."
    assert out[0].topic == "class cancellation notice (your Brief)"
    assert {"conflict", "needs-confirm"} <= set(studio.item.flags) and studio.item.tier == "open"


def test_a_percent_sign_and_the_word_percent_are_the_same_unit(market: ResearchInput) -> None:
    """The scenario RS-20 case at unit level: a marketplace's "9 percent" against the Brief's "4% commission"."""
    for unit in ("percent", "%", "% of the sale"):
        fact = rule(
            subject="commission on each sale",
            label="Typical marketplace commission is 9 percent",
            value="9",
            unit=unit,
        )
        out = _against_locked([fact], market)
        assert len(out) == 1 and "the web says 9" in out[0].note, unit


def test_a_new_only_fact_without_a_unit_is_not_compared(yoga: ResearchInput) -> None:
    bare = rule(
        subject="class cancellation notice",
        label="Members must cancel 12 hours before class",
        value="12",
        unit=None,
    )
    assert _against_locked([bare], yoga) == []


@pytest.mark.parametrize("flag", ["other_region", "other_entity"])
def test_a_fact_about_another_country_or_company_is_never_a_brief_conflict(
    yoga: ResearchInput, flag: str
) -> None:
    for applies in (
        list(NEW),
        [AppliesTo(kind="ENT", id="ENT-001", relation="refines")],
    ):  # even when tied to the Brief
        about_elsewhere = rule(
            subject="class cancellation notice",
            label="Members must cancel 12 hours before class",
            value="12",
            unit="hours",
            applies_to=applies,
            flags=[flag],
        )
        assert _against_locked([about_elsewhere], yoga) == []
        assert about_elsewhere.item.flags == [flag]


def test_detect_conflicts_keeps_the_rule_conflicts_between_sources(yoga: ResearchInput) -> None:
    """Only the Brief comparison changed: two sources giving different values for one rule still conflict."""
    a = railway_charge()
    b = rule(
        subject="cancellation of confirmed reserved tickets",
        label="25 percent charge between 48 and 12 hours",
        value="25",
        unit="%",
    )
    b.item = b.item.model_copy(update={"id": "RI-002"})
    out = detect_conflicts([a, b], yoga)
    assert [c.item_ids for c in out] == [["RI-001", "RI-002"]]
    assert not any(c.topic.endswith("(your Brief)") for c in out)
