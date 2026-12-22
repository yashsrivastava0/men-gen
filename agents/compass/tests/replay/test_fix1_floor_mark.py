"""Fix 1 replayed on the saved real exports: a failed draft must not pass as the plan (CMP-01).

The freight run is the broken one: six of its eleven areas came back from the floor (68 of 132 screens match the
failure template, 15 of 22 entities hold only ``name`` and ``details``; ``recheck.md``), and "Approve all" accepted
them. The export predates the mark, so its Brief is replayed: the structure is set back to what it was before
"Approve all", the stored digests are those of the current code (so a run with nothing failing is a no-op), and those
six areas are drafted again with a call that fails for them, then once more with a call that works.

The saved files are never written; an old Brief still loads and hashes as it did (``test_exports_load``)."""

from __future__ import annotations

import dataclasses
import logging
import re
from collections.abc import Callable
from datetime import UTC, datetime
from typing import Any

import pytest

from mde_compass.calls.base import CallRunner
from mde_compass.calls.registry import all_specs, build_ports
from mde_compass.calls.testing import make_client
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.size_bands import get_band
from mde_compass.domain.brief import Brief
from mde_compass.domain.interview import Fact
from mde_compass.engine import structure_actions as act
from mde_compass.engine import structure_draft as sd
from mde_compass.engine import structure_merge as merge
from mde_compass.engine.patch import apply_ops
from mde_compass.engine.ports import Ports, TurnContext

NOW = datetime(2026, 12, 23, 12, 0, tzinfo=UTC)
LATER = datetime(2026, 12, 24, 12, 0, tzinfo=UTC)
CTX = TurnContext(session_id="ses_replay", tenant_id="t1")
CAT = load_catalog()
SECTIONS = ("modules", "screens", "flows", "entities")
FREIGHT = "thorough-freight-fleet-india"
RUNS = ("quick-yoga-studio-bengaluru", "standard-produce-marketplace-nashik", FREIGHT)
# the failure template's screen purposes and the stub entity, as ``recheck.md`` counts them
TEMPLATE = re.compile(
    r"^(Browse and pick from |See one item of .+ in full\.|Create or change an item of |See where .+ stands\.)"
)


@pytest.fixture(autouse=True)
def _quiet() -> None:
    logging.getLogger().setLevel(logging.ERROR)


def ports(drafter: Any = None) -> Ports:
    real = build_ports(CallRunner(make_client(all_specs())), CAT)
    return real if drafter is None else dataclasses.replace(real, structure_drafter=drafter)


class FailsFor:
    """The module call fails for the named areas (alone or in a group) while ``failing`` is set."""

    def __init__(self, inner: Any, names: set[str]) -> None:
        self.inner, self.names, self.failing = inner, names, True

    async def draft(self, ctx: TurnContext, inp: Any) -> Any:
        res = await self.inner.draft(ctx, inp)
        if self.failing and any(m.name in self.names for m in inp.modules):
            return res.model_copy(update={"used_fallback": True, "reason": "timed out"})
        return res


def brief_of(data: dict[str, Any]) -> Brief:
    return Brief.model_validate({k: v for k, v in data["brief"].items() if not k.startswith("_")})


def facts_of(data: dict[str, Any]) -> list[Fact]:
    return [
        Fact.model_validate({k: v for k, v in f.items() if not k.startswith("_")})
        for f in data["interview"]["facts"]
    ]


def make_input(brief: Brief, facts: list[Fact], band: str, **kw: Any) -> sd.StructureInput:
    return sd.StructureInput(
        brief=brief,
        facts=facts,
        language="en",
        band=get_band(band),
        project_card="",
        org="",
        fact_digest="",
        now=kw.pop("now", NOW),
        **kw,
    )


def before_approve_all(data: dict[str, Any]) -> tuple[Brief, list[Fact], str]:
    """The export's Brief with its structure as it was before "Approve all" (proposed), and the stored structure digests
    of the current code, so a run in which nothing fails is a no-op."""
    brief = brief_of(data)
    for sec in SECTIONS:
        setattr(
            brief,
            sec,
            [
                r.model_copy(update={"decision": "proposed"}) if r.decision == "accepted" else r
                for r in getattr(brief, sec)
            ],
        )
    facts = facts_of(data)
    band = data["structure"]["band"]
    inp = make_input(brief, facts, band)
    digests = brief.meta.compile_digests
    for key in [k for k in digests if k.startswith("structure:")]:
        del digests[key]
    digests[sd.OUTLINE_KEY] = sd.outline_digest(inp)
    for m in brief.modules:
        digests[sd.MODULE_KEY + m.id] = sd.module_digest(inp, m.id)
    return brief, facts, band


def settled(res: sd.StructureResult) -> Brief:
    out = res.work.model_copy(deep=True)
    for key in [k for k in out.meta.compile_digests if k.startswith("structure:")]:
        if key not in res.digests:
            del out.meta.compile_digests[key]
    out.meta.compile_digests.update(res.digests)
    return out


def marked(brief: Brief) -> dict[str, list[str]]:
    return {sec: [r.id for r in getattr(brief, sec) if merge.is_floor(r)] for sec in SECTIONS}


def template_areas(data: dict[str, Any]) -> list[str]:
    """The areas of the saved run that came back from the floor: a screen with the template's purpose or an entity with
    only ``name`` and ``details`` (``recheck.md``)."""
    b = data["brief"]
    out = []
    for m in b["modules"]:
        screens = [s for s in b["screens"] if s["module"] == m["id"]]
        ents = [e for e in b["entities"] if e["module"] == m["id"]]
        if any(TEMPLATE.match(s["purpose"]) for s in screens) or any(
            {f["key"] for f in e["fields"]} <= {"name", "details"} for e in ents
        ):
            out.append(m["name"])
    return out


# ----------------------------------------------------------------------------------------------------- tests


def test_the_saved_exports_predate_the_mark(export: Callable[[str], dict[str, Any]]) -> None:
    for name in RUNS:
        brief = brief_of(export(name))
        assert not any(marked(brief).values()), name


@pytest.mark.parametrize("name", RUNS)
async def test_a_mock_run_over_a_real_brief_marks_only_what_a_failed_call_wrote(
    name: str, export: Callable[[str], dict[str, Any]]
) -> None:
    brief, facts, band = before_approve_all(export(name))
    noop = await sd.compute_structure(
        make_input(brief.model_copy(deep=True), facts, band), ports(), CTX
    )
    assert noop.calls == 0 and noop.changed is False, "the replay starts from a settled draft"
    # every area drafted again by the mock: a mark exactly when a call fell back, and only in the area it was for.
    # (Yoga and freight: none. Marketplace: the mock is the floor itself, and it cannot draft an area that delivers no
    # feature, so the validator refuses its answer and that one call counts as a fallback, as it always has.)
    for m in brief.modules:
        del brief.meta.compile_digests[sd.MODULE_KEY + m.id]
    res = await sd.compute_structure(make_input(brief, facts, band), ports(), CTX)
    got = marked(res.work)
    assert bool(any(got.values())) == bool(res.fallbacks), (res.fallbacks, got)
    held = set(act.undrafted_modules(res.work))
    assert held == set(merge.floor_held_modules(res.work))
    assert {sd.MODULE_KEY + m.id for m in res.work.modules if m.id not in held} <= set(res.digests)
    assert {sd.MODULE_KEY + m for m in held}.isdisjoint(res.digests)
    if name != "standard-produce-marketplace-nashik":
        assert res.fallbacks == 0 and not held


async def test_freight_areas_that_fail_are_marked_left_by_approve_all_and_replaced_next_run(
    export: Callable[[str], dict[str, Any]],
) -> None:
    data = export(FREIGHT)
    names = template_areas(data)
    assert len(names) == 6, names  # the six areas of the saved run that hold template records
    brief, facts, band = before_approve_all(data)
    failing = [m for m in brief.modules if m.name in names]
    for m in failing:  # these areas are drafted again, and their call fails again
        del brief.meta.compile_digests[sd.MODULE_KEY + m.id]
    port = FailsFor(ports().structure_drafter, set(names))
    first = await sd.compute_structure(make_input(brief, facts, band), ports(port), CTX)
    assert first.fallbacks >= len(failing)
    got = marked(first.work)
    ids = {m.id for m in failing}
    # every unpinned screen and entity of a failed area carries the mark; nothing in a working area does
    for sec in ("screens", "entities"):
        for r in getattr(first.work, sec):
            if r.module in ids and not merge.is_pinned(r):
                assert r.id in got[sec], r.id
            if r.module not in ids:
                assert r.id not in got[sec], r.id
    assert not got["modules"], "the outline did not fail"
    assert {sd.MODULE_KEY + i for i in ids}.isdisjoint(first.digests)

    # Approve all accepts the working areas and leaves the failed ones and everything in them
    work = settled(first)
    assert sorted(act.undrafted_modules(work)) == sorted(ids)
    accepted = apply_ops(
        work, act.accept_all_ops(work, act.not_evidence("evt_aa")), CAT, now=NOW, turn_id="evt_aa"
    )
    assert accepted.errors == []
    after = accepted.brief
    for sec in SECTIONS:
        for r in getattr(after, sec):
            if merge.unsettled_floor(r) or getattr(r, "module", r.id) in ids:
                assert r.decision == "proposed" or r.tier == "Locked", r.id
    assert all(m.decision == "accepted" for m in after.modules if m.id not in ids)

    # the next run drafts exactly the failed areas again with a call that works, and the mark is gone
    port.failing = False
    again = await sd.compute_structure(
        make_input(after.model_copy(deep=True), facts, band, now=LATER), ports(port), CTX
    )
    assert set(again.drafted) >= ids and again.fallbacks == 0
    assert not any(marked(again.work).values())
    assert {sd.MODULE_KEY + i for i in ids} <= set(again.digests)
    assert act.undrafted_modules(again.work) == []
