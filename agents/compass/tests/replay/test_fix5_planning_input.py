"""Fix 5 of prompt 13 (CMP-08, CMP-09): the planning calls see all the facts.

The saved real exports are the input; the real controller builds the planning input (``StructureController._input``) and
the real pipeline (``compute_structure``) sends it to the mock outline and module calls, whose inputs are captured here.

* The outline call reads every active fact once (id, kind, statement): before the fix the ledger was cut at 18,000
  characters in the middle of the text, and 80 of the 152 freight facts never reached it.
* Every module call also reads the cross-cutting constraint, compliance and nfr facts that no single module receives:
  before the fix "Many drivers have weak network on the road" (FCT-138) and "Data stays in India" (FCT-055) reached
  none of them. They are matched by id here, never by their words.
"""

from __future__ import annotations

import dataclasses
from collections.abc import Callable
from types import SimpleNamespace
from typing import Any, cast

import pytest

from mde_compass.calls.draft_module.spec import SPEC as MODULE_SPEC
from mde_compass.calls.draft_outline.spec import SPEC as OUTLINE_SPEC
from mde_compass.catalog.fact_kinds import kind_for
from mde_compass.compose import build_service
from mde_compass.config import DEFAULT_CONFIG, CompassConfig
from mde_compass.domain.brief import Brief
from mde_compass.domain.interview import Fact
from mde_compass.engine import structure_derive as derive
from mde_compass.engine import structure_draft as draft
from mde_compass.engine.brief_builder import slots_from_brief
from mde_compass.engine.context_pack import UNTRUSTED_FIELD_CHARS
from mde_compass.engine.ports import TurnContext
from mde_compass.engine.service import Service
from mde_compass.engine.slots import SlotStore
from mde_compass.engine.structure_wire import ModuleInput, OutlineInput
from mde_core.clock import FakeClock
from mde_llm_gateway.registry import AnySpec
from mde_llm_gateway.render import PromptRenderer
from mde_llm_gateway.untrusted import TRUNCATION_MARKER

FREIGHT = "thorough-freight-fleet-india"
RUNS = ("quick-yoga-studio-bengaluru", "standard-produce-marketplace-nashik", FREIGHT)
CTX = TurnContext(session_id="ses_fix5", tenant_id="t1")
WIDE_KINDS = ("constraint", "compliance", "nfr")
# freight: "Data stays in India" (constraint) and "Many drivers have weak network on the road" (nfr)
FREIGHT_WIDE = {"FCT-055": "constraint", "FCT-138": "nfr"}


def _config() -> CompassConfig:
    return dataclasses.replace(
        DEFAULT_CONFIG,
        interview=dataclasses.replace(
            DEFAULT_CONFIG.interview, engine="planner", structure_enabled=True
        ),
    )


def _service() -> Service:
    return build_service(memory=True, clock=FakeClock(), compass_config=_config())


def _facts(data: dict[str, Any]) -> list[Fact]:
    return [Fact.model_validate(f) for f in data["interview"]["facts"]]


def _unplanned(brief: Brief) -> Brief:
    """The approved Brief before its structure was drafted: the first draft plans every module from the facts."""
    brief.modules, brief.screens, brief.flows, brief.entities = [], [], [], []
    for key in [k for k in brief.meta.compile_digests if k.startswith("structure:")]:
        del brief.meta.compile_digests[key]
    return brief


def _turn(svc: Service, brief: Brief, facts: list[Fact], lang: str) -> Any:
    slots = SlotStore(svc.catalog, clock=svc.clock)
    slots.load(slots_from_brief(brief, svc.catalog, svc.clock))
    active = [f for f in facts if f.status == "active"]
    return SimpleNamespace(
        brief=brief,
        memory=SimpleNamespace(active_facts=lambda: active),
        session=SimpleNamespace(approved_version=None),
        lang=lang,
        slots=slots,
    )


def ids_in(text: str) -> list[str]:
    """The fact ids a planning input lists, one per line that starts with an id."""
    return [line.split(" ", 1)[0] for line in text.splitlines() if line.startswith("FCT-")]


class _Spy:
    """One structure port: the same call, and its input kept."""

    def __init__(self, inner: Any, sink: list[Any]) -> None:
        self._inner, self._sink = inner, sink

    async def outline(self, ctx: TurnContext, inp: OutlineInput) -> Any:
        self._sink.append(inp)
        return await self._inner.outline(ctx, inp)

    async def draft(self, ctx: TurnContext, inp: ModuleInput) -> Any:
        self._sink.append(inp)
        return await self._inner.draft(ctx, inp)


@dataclasses.dataclass
class Captured:
    facts: list[Fact]
    brief: Brief
    outlines: list[OutlineInput]
    modules: list[ModuleInput]
    result: draft.StructureResult


async def plan(name: str, export: Callable[[str], dict[str, Any]]) -> Captured:
    data = export(name)
    brief = _unplanned(
        Brief.model_validate({k: v for k, v in data["brief"].items() if not k.startswith("_")})
    )
    facts = _facts(data)
    svc = _service()
    assert svc.ports is not None
    inp = svc.structure._input(_turn(svc, brief, facts, str(data["session"].get("locale", "en"))))
    outlines: list[OutlineInput] = []
    modules: list[ModuleInput] = []
    ports = dataclasses.replace(
        svc.ports,
        structure_outliner=_Spy(svc.ports.structure_outliner, outlines),  # type: ignore[arg-type]
        structure_drafter=_Spy(svc.ports.structure_drafter, modules),  # type: ignore[arg-type]
    )
    result = await draft.compute_structure(inp, ports, CTX)
    return Captured(facts, brief, outlines, modules, result)


def wide_ids(brief: Brief) -> set[str]:
    """The cross-cutting facts that no single module receives (``route_facts`` puts them in ``general``)."""
    routing = derive.route_facts(brief)
    return {f.id for f in routing.general if (f.kind or kind_for(f.type, f.topics)) in WIDE_KINDS}


# ------------------------------------------------------------------------------------------- the outline call
@pytest.mark.parametrize("name", RUNS)
async def test_the_outline_call_reads_every_active_fact_once(
    name: str, export: Callable[[str], dict[str, Any]]
) -> None:
    got = await plan(name, export)
    assert got.outlines, "the first draft always runs the outline call"
    active = [f.id for f in got.facts if f.status == "active"]
    for outline in got.outlines:
        listed = ids_in(outline.fact_digest)
        assert sorted(listed) == sorted(active)  # every fact, each once, nothing left out
        assert len(outline.fact_digest) <= UNTRUSTED_FIELD_CHARS  # the gateway never cuts it
        assert "quote:" not in outline.fact_digest and "left out" not in outline.fact_digest


async def test_the_freight_outline_lists_all_152_facts_with_their_kind_and_without_quotes(
    export: Callable[[str], dict[str, Any]],
) -> None:
    got = await plan(FREIGHT, export)
    digest = got.outlines[0].fact_digest
    assert len(ids_in(digest)) == 152
    by_id = {line.split(" ", 1)[0]: line for line in digest.splitlines() if line.startswith("FCT-")}
    for fid, kind in FREIGHT_WIDE.items():
        assert by_id[fid].startswith(f"{fid} [{kind}] ")  # the Brief's own kind of the detail
    assert len(digest) < 15_000  # about 12,000 characters; the old ledger with quotes was 35,700


# -------------------------------------------------------------------------------------------- the module calls
@pytest.mark.parametrize("name", RUNS)
async def test_every_module_call_reads_the_cross_cutting_constraints(
    name: str, export: Callable[[str], dict[str, Any]]
) -> None:
    got = await plan(name, export)
    wanted = wide_ids(got.brief)
    assert wanted, "each saved run has at least one constraint, compliance or nfr fact"
    assert got.modules, "the first draft writes every module"
    for inp in got.modules:
        listed = ids_in(inp.facts)
        assert wanted <= set(listed), sorted(wanted - set(listed))
        assert len(listed) <= draft.MAX_FACT_LINES and len(listed) == len(set(listed))


async def test_weak_network_and_data_in_india_reach_every_freight_module_call(
    export: Callable[[str], dict[str, Any]],
) -> None:
    got = await plan(FREIGHT, export)
    kinds = {f.id: f.kind for f in got.brief.domain_facts}
    assert {fid: kinds[fid] for fid in FREIGHT_WIDE} == FREIGHT_WIDE
    drafted = {m.ref for inp in got.modules for m in inp.modules}
    assert drafted == {m.id for m in got.result.work.modules}  # every module was drafted
    for inp in got.modules:
        assert set(FREIGHT_WIDE) <= set(ids_in(inp.facts)), [m.ref for m in inp.modules]


async def test_the_gateway_cuts_none_of_the_freight_planning_inputs(
    export: Callable[[str], dict[str, Any]],
) -> None:
    got = await plan(FREIGHT, export)
    renderer = PromptRenderer()
    outline = renderer.render(cast("AnySpec", OUTLINE_SPEC.spec), got.outlines[0]).user
    assert TRUNCATION_MARKER.strip() not in outline
    assert all(f"{f.id} [" in outline for f in got.facts if f.status == "active")
    for inp in got.modules:
        assert (
            TRUNCATION_MARKER.strip()
            not in renderer.render(cast("AnySpec", MODULE_SPEC.spec), inp).user
        )
