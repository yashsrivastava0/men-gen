"""RES-11: a lane is scored only against what it was asked for. A lane with items but 0 of 0 required slots is
``not_measured`` (never ``strong``); a lane with no items stays ``none``; everything else is scored as before."""

from __future__ import annotations

from support.testing import load_fixture, run_engine

from mde_research_agent.assemble.quality import TargetInfo, lane_quality
from mde_research_agent.domain.research import Item


def item(n: int, evidence: str = "official") -> Item:
    return Item(
        id=f"RI-{n:03d}",
        job="trust",
        spec_need="BN-01",
        kind="rule",
        label="A rule",
        claim="A rule applies.",
        evidence=evidence,  # type: ignore[arg-type]
    )


def one_lane(items: list[Item], required: int, filled: int) -> str:
    q = lane_quality(
        {"verify": items}, [TargetInfo("trust", "verify", "covered", required, filled)], ["verify"]
    )
    return q["verify"].quality


def test_a_lane_with_items_and_no_required_slot_is_not_measured() -> None:
    q = lane_quality(
        {"verify": [item(1), item(2)]},
        [TargetInfo("trust", "verify", "covered", 0, 0)],
        ["verify"],
    )["verify"]
    assert q.quality == "not_measured"
    assert (q.slots_required, q.slots_filled, q.items, q.strong_share) == (0, 0, 2, 1.0)


def test_a_lane_without_items_stays_none() -> None:
    assert one_lane([], 0, 0) == "none"
    assert one_lane([], 3, 0) == "none"
    assert lane_quality({}, [], ["verify"])["verify"].quality == "none"


def test_lanes_with_required_slots_are_scored_as_before() -> None:
    official = [item(i) for i in range(5)]
    assert one_lane(official, 5, 4) == "strong"  # 80% of the slots, all items official
    assert one_lane([item(i, "single_source") for i in range(5)], 5, 5) == "partial"  # weak items
    assert one_lane(official, 4, 2) == "partial"
    assert one_lane(official, 4, 1) == "thin"


async def test_a_real_run_never_scores_a_lane_strong_on_zero_required_slots() -> None:
    run = await run_engine(load_fixture("unit-converter-tiny"))
    lanes = run.research["lane_quality"]
    assert lanes["screens"]["quality"] == "not_measured"  # 7 items, 0 of 0 slots: was "strong"
    for q in lanes.values():
        if q["slots_required"] == 0:
            assert q["quality"] == ("none" if q["items"] == 0 else "not_measured")
