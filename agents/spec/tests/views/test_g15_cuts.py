"""The structure check (G1.5) says what waits and why (PCK-11) and that the Brief is partly a placeholder template (SPC-18).

Every approved screen that is not built in the first release is named with its part and its reason; every journey that
loses steps says how many it keeps and why; a Brief that is partly Compass's failure template opens with a banner that
counts the placeholders. Plain words only: no bare id reaches the owner.
"""

from __future__ import annotations

import json

from mde_spec_agent import views as V
from mde_spec_agent.views.names import ID_RE


def test_thorough_lists_every_waiting_approved_screen_with_its_reason(thorough):
    v = V.g15(thorough.graph, thorough.derived)
    plan, inv = thorough.derived.plan, thorough.derived.inventory
    approved_waiting = [
        s for s in plan.deferred_screens if (p := inv.proposal(s)) is not None and p.compass_id
    ]
    assert len(v["waiting"]) == len(approved_waiting) > 0
    assert {w["reason"] for w in v["waiting"]} <= {"user", "capacity", "first_release", "template"}
    assert all(w["screen"] and w["why"] and w["part"] for w in v["waiting"])
    # "Request a quote" waits, and says so (it was named nowhere before)
    assert any(w["screen"] == "Request a quote" for w in v["waiting"])


def test_thorough_lists_the_journeys_that_lose_steps(thorough):
    v = V.g15(thorough.graph, thorough.derived)
    cuts = v["journeys_cut"]
    assert cuts and len(cuts) == len(thorough.derived.plan.journey_cuts)
    left_out = [c for c in cuts if c["left_out"]]
    assert len(left_out) == len(thorough.derived.seeded.flows_dropped)
    for c in cuts:
        assert (
            c["kept"] < c["total"]
            and c["waiting"]
            and c["plain"].startswith(("Left out", "Shortened"))
        )
        assert not ID_RE.search(c["plain"] + " ".join(c["waiting"]))


def test_a_part_template_brief_opens_with_a_banner_that_counts_the_placeholders(thorough, quick):
    v = V.g15(thorough.graph, thorough.derived)
    banner = next(b for b in v["banners"] if b["code"] == "structure_template")
    assert "68 of 132 screens" in banner["message"] and "13 of 22 data records" in banner["message"]
    assert banner["fix"]
    # the same note reaches the G2 page and the run's banners (derived notes)
    assert any(n.code == "structure_template" and n.banner for n in thorough.derived.notes.notes)
    q = V.g15(quick.graph, quick.derived)
    assert not [b for b in q["banners"] if b["code"] == "structure_template"]
    json.dumps(v)


def test_without_a_plan_the_new_lists_are_empty(quick):
    v = V.g15(quick.graph, None)
    assert v["waiting"] == [] and v["journeys_cut"] == [] and v["banners"] == []
