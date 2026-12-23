"""Fix 6 replayed on the saved real exports: "Approve all" must not accept a contradiction (CMP-05).

Compass's review finds that two things do not fit together (an assumption with basis ``review``); "Approve all" then
stored it as accepted. In the saved runs that happened to every one of them: three in the marketplace run and three in
the freight run. Replayed: the assumptions are set back to what they were before "Approve all" (undecided), and the
real selection and the real gate reading (``assumptions.review``) run on them. The saved files are never written."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.engine.assumptions import approve_all_assumptions, review

YOGA = "quick-yoga-studio-bengaluru"
MARKETPLACE = "standard-produce-marketplace-nashik"
FREIGHT = "thorough-freight-fleet-india"

# per export: review findings (all accepted in the saved file), and of them the high-impact ones that block the gate
SAVED = {YOGA: (0, 0), MARKETPLACE: (3, 3), FREIGHT: (3, 2)}


def undecided(brief: Brief) -> Brief:
    """The Brief as it was before "Approve all": every assumption it accepted is undecided again."""
    out = brief.model_copy(deep=True)
    out.assumptions = [
        a.model_copy(update={"decision": "proposed"}) if a.decision == "accepted" else a
        for a in out.assumptions
    ]
    return out


def approve_all(brief: Brief) -> Brief:
    """What "Approve all" does to the assumptions: it accepts the ones ``approve_all_assumptions`` selects."""
    chosen = {a.id for a in approve_all_assumptions(brief)}
    out = brief.model_copy(deep=True)
    out.assumptions = [
        a.model_copy(update={"decision": "accepted"}) if a.id in chosen else a
        for a in out.assumptions
    ]
    return out


@pytest.mark.parametrize("name", list(SAVED))
def test_the_saved_runs_accepted_every_contradiction(
    name: str, export_brief: Callable[[str], Brief]
) -> None:
    found = [a for a in export_brief(name).assumptions if a.basis == "review"]
    assert len(found) == SAVED[name][0]
    assert all(a.decision == "accepted" for a in found), "the fault: Approve all accepted them"


@pytest.mark.parametrize("name", list(SAVED))
def test_approve_all_leaves_every_contradiction_open_and_the_high_ones_block_the_gate(
    name: str, export_brief: Callable[[str], Brief]
) -> None:
    before = undecided(export_brief(name))
    after = approve_all(before)
    found = [a for a in after.assumptions if a.basis == "review"]
    high = [a.id for a in found if a.impact == "high"]
    assert len(found) == SAVED[name][0] and len(high) == SAVED[name][1]
    assert all(a.decision == "proposed" for a in found), "never accepted by Approve all"
    # everything else is accepted as before
    assert all(a.decision == "accepted" for a in after.assumptions if a.basis != "review")
    # the gate reads the open high-impact ones: approval waits for the person (none in the yoga run)
    assert review(after).unreviewed_high_ids == high


def test_once_the_person_decides_the_contradictions_nothing_else_blocks(
    export_brief: Callable[[str], Brief],
) -> None:
    after = approve_all(undecided(export_brief(FREIGHT)))
    decided = after.model_copy(deep=True)
    decided.assumptions = [
        a.model_copy(update={"decision": "changed"})
        if a.basis == "review" and a.impact == "high"
        else a
        for a in decided.assumptions
    ]
    assert review(decided).unreviewed_high_ids == []
    # and a second Approve all still never touches the open low-impact one
    again = approve_all(decided)
    low = [a for a in again.assumptions if a.basis == "review" and a.impact == "low"]
    assert low and all(a.decision == "proposed" for a in low)


def test_the_selection_skips_decided_ones_and_only_review_findings(
    export: Callable[[str], dict[str, Any]],
) -> None:
    data = export(MARKETPLACE)
    brief = Brief.model_validate({k: v for k, v in data["brief"].items() if not k.startswith("_")})
    assert approve_all_assumptions(brief) == []  # all decided in the saved run
    before = undecided(brief)
    chosen = approve_all_assumptions(before)
    assert {a.basis for a in chosen} == {a.basis for a in before.assumptions} - {"review"}
