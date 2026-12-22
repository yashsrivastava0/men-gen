"""SCL-01: an app over its screen cap passes the check once the person said yes (everything in one release, or the
over-cap consent at G1.5); without that yes it still blocks. The yes given at G1.5 reaches a graph derived before it."""

from __future__ import annotations

from mde_spec_agent.derive.choices import consents_in_force, stamp_consents
from mde_spec_agent.derive.release import plan_release
from mde_spec_agent.derive.seed import seed
from mde_spec_core.validators.base import run_all
from mde_spec_core.validators.context import make_context

from .conftest import tiny_input
from .test_release import capped, plan_of

CAP = 3


def _v28(g, where: str):
    return [
        f for f in run_all(make_context(g, config=capped(CAP)), only={"V-28"}) if f.where == where
    ]


def test_without_consent_an_app_over_its_cap_blocks():
    si = tiny_input()
    _inv, pl = plan_of(si, cfg=capped(CAP))
    assert pl.per_app["APP-001"].over_cap and not pl.consented_over_cap
    g = seed(si, None, pl).graph
    assert g.apps["APP-001"].consent_id is None
    assert any(f.severity == "blocker" for f in _v28(g, "APP-001"))


def test_everything_in_one_release_is_the_persons_consent():
    si = tiny_input()
    _inv, pl = plan_of(si, cfg=capped(CAP), everything_in_one_release=True)
    assert pl.consented_over_cap == ["APP-001"]
    g = seed(si, None, pl).graph
    assert g.apps["APP-001"].consent_id == "consent:over_cap:APP-001"
    found = _v28(g, "APP-001")
    assert found and all(f.severity == "warning" for f in found)


def test_a_recorded_over_cap_consent_reaches_the_app():
    si = tiny_input()
    inv, _ = plan_of(si, cfg=capped(CAP))
    pl = plan_release(si, inv, capped(CAP), consented={"over_cap:APP-001"})
    g = seed(si, None, pl).graph
    assert g.apps["APP-001"].consent_id and not any(
        f.severity == "blocker" for f in _v28(g, "APP-001")
    )


def test_the_yes_at_g15_is_stamped_on_a_graph_derived_before_it():
    si = tiny_input()
    _inv, pl = plan_of(si, cfg=capped(CAP))
    g = seed(si, None, pl).graph
    rec = {
        "gates": {
            "g15": {
                "decision": "approved",
                "consents": [
                    {"kind": c.kind, "app": c.app, "features": list(c.feature_ids)}
                    for c in pl.needs_consent
                ],
            }
        }
    }
    assert "over_cap:APP-001" in consents_in_force(rec)
    assert stamp_consents(g, rec) >= 1
    assert not any(f.severity == "blocker" for f in _v28(g, "APP-001"))
    assert stamp_consents(g, rec) == 0  # a second time changes nothing


def test_no_gate_record_means_no_consent():
    assert consents_in_force({}) == ()
    assert consents_in_force({"gates": {"g15": None}}) == ()
    assert consents_in_force({"gates": {"g15": "approved (headless)"}}) == ()


def test_the_g15_stage_stamps_the_recorded_consents():
    import asyncio
    from types import SimpleNamespace

    from mde_spec_agent.run.pipeline import _noop

    si = tiny_input()
    _inv, pl = plan_of(si, cfg=capped(CAP))
    g = seed(si, None, pl).graph
    rec = {"gates": {"g15": {"consents": [{"kind": "over_cap", "app": "APP-001"}]}}}
    events: list[str] = []
    ctx = SimpleNamespace(
        run_id="run_x",
        graph=g,
        store=SimpleNamespace(get_run=lambda _rid: rec),
        emit=lambda kind, **_kw: events.append(kind),
    )
    asyncio.run(_noop(ctx))  # type: ignore[arg-type]
    assert g.apps["APP-001"].consent_id == "consent:over_cap:APP-001" and events == ["notice"]


def test_everything_in_one_release_writes_every_approved_screen(export):
    """SCL-02: the choice no longer leaves the screens outside Compass's core set waiting."""
    si = export("thorough")
    _inv, pl = plan_of(si, everything_in_one_release=True)
    assert set(pl.deferred_screens.values()) <= {"user", "template"}
    assert all(d.reason != "first_release" for d in pl.features.values())
    _inv2, plain = plan_of(si)
    assert len(pl.release_screens) > len(plain.release_screens)
