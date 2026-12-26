"""Real screens first, no borrowed cover, the journeys that lose steps are listed (SPC-08, PCK-11).

A screen Compass's failure template wrote (``origin: template``) is a placeholder: it is never built instead of the real
screens of its feature, and never next to them unless a role's core journey names it. A screen that serves no feature of
its own never makes a feature look covered. Every journey that loses steps is listed with the reasons of what it lost.
"""

from __future__ import annotations

import json
from collections import defaultdict
from functools import cache

from mde_compass_intake import read_export
from mde_compass_intake.spec_input import Screen
from mde_spec_agent.derive import derive_graph
from mde_spec_core.config import default_config

from .conftest import EXPORTS, THREE
from .test_release import plan_of, proposal_of


@cache
def freight_without_priority_facts():
    """The freight export as Compass wrote it before its priority fix: Compass's own core set, no deferral."""
    data = json.loads((EXPORTS / f"{THREE['thorough']}.json").read_text(encoding="utf-8"))
    for f in data["interview"]["facts"]:
        f["aspects"] = []
    return read_export(data)


def _template_written_while_real_waits(si, plan, inv) -> list[str]:
    rel = set(plan.release_screens)
    real, templ = defaultdict(set), defaultdict(set)
    for s in si.structure.screens:
        for f in s.serves:
            (templ if s.origin == "template" else real)[f].add(s.id)

    def kept(sid: str) -> bool:
        ids = inv.compass_instances.get(sid, [sid])
        return any(inv.screen_alias.get(i, i) in rel for i in ids)

    return sorted(
        f
        for f in templ
        if any(kept(t) for t in templ[f]) and any(not kept(r) for r in real.get(f, ()))
    )


def test_freight_never_writes_a_placeholder_while_a_real_screen_of_its_feature_waits(export):
    for si in (export("thorough"), freight_without_priority_facts()):
        inv, pl = plan_of(si)
        assert _template_written_while_real_waits(si, pl, inv) == []


def test_without_the_priority_facts_the_real_dispatch_screens_still_come_first():
    si = freight_without_priority_facts()
    inv, pl = plan_of(si)
    names = {proposal_of(inv, i).name for i in pl.release_screens}
    assert {"Dispatch Board", "Assign Truck Driver"} <= names
    placeholders = {s.id for s in si.structure.screens if s.origin == "template"}
    waiting = {i for i, why in pl.deferred_screens.items() if why == "template"}
    assert waiting and waiting <= placeholders
    assert any(x.rule == "real_first" for x in pl.pulled_in)


def test_a_feature_with_only_placeholder_screens_still_gets_them(export):
    si = export("thorough")
    inv, pl = plan_of(si)
    only = [
        f.id
        for f in si.in_scope_features()
        if (mine := [s for s in si.structure.screens if f.id in s.serves])
        and all(s.origin == "template" for s in mine)
        and pl.features.get(f.id)
        and pl.features[f.id].status == "in"
    ]
    assert only  # FTR-005 and FTR-011 in the freight export
    for fid in only:
        assert any(fid in proposal_of(inv, i).feature_ids for i in pl.release_screens), fid


def test_no_borrowed_cover(export):
    """A screen that serves no feature takes its flow's or module's features, but never makes one look covered."""
    si = export("thorough")
    inv, pl = plan_of(si)
    borrowed = [p for p in inv.screens if p.borrowed]
    assert borrowed and all(p.compass_id for p in borrowed)
    rel = set(pl.release_screens)
    for fid, d in pl.features.items():
        if d.status != "in":
            continue
        own = [p for p in inv.screens if fid in p.feature_ids and not p.borrowed]
        assert not own or any(p.id in rel for p in own), fid
    # "Quote requests" had only Sign in, Verify and Profile in the release: it waits with its own screen in the outline
    d = pl.features["FTR-008"]
    assert (d.status, d.reason) == ("later", "first_release")
    assert d.outline is not None and any("quote" in x.lower() for x in d.outline.screens)


# ---------------------------------------------------------------- PCK-11: the cuts are listed


def test_shortened_journeys_are_listed_with_their_reasons(export):
    si = export("thorough")
    _inv, pl = plan_of(si)
    assert pl.journey_cuts
    for cut in pl.journey_cuts:
        assert cut.missing and cut.kept < cut.total
        assert set(cut.reasons) <= {"user", "capacity", "first_release", "template"}
    dropped = [c for c in pl.journey_cuts if c.kept == 0]
    d = derive_graph(si)
    assert len(dropped) == len(d.seeded.flows_dropped)


def test_origin_reaches_the_inventory(export):
    si = export("thorough")
    inv, _ = plan_of(si)
    by_id = {s.id: s for s in si.structure.screens}
    for p in inv.screens:
        if p.compass_id and p.source == "compass":
            assert p.origin == by_id[p.compass_id].origin
    assert Screen.model_fields["origin"].default == "model"
    assert default_config().scope.scope_cap_per_app_phase == 60
