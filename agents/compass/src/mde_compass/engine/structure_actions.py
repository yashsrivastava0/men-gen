"""What still happens to the structure of the app (modules, screens, flows, entities; ADR 0017) outside the package.

The complete package prints these records (``engine/package_project``). Briefs saved before it hold records that a model
drafted. Pure functions, no turn, no model:

* ``accept_all_ops``: what "Approve all" accepts on a Brief without a package. Each op carries a provenance entry that is
  NOT evidence, so an accepted record is confirmed but stays ``Default`` (only the person's own typed words lock). What a
  failed draft wrote (``domain.structure.FLOOR_REF``) is left for the person.
* ``clear``: a changed idea takes the old records with it.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from pydantic import JsonValue

from mde_compass.domain.brief import Brief
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.common import Provenance
from mde_compass.domain.structure import FLOOR_REF, STRUCTURE_SECTIONS

SECTION_ROOTS = tuple(STRUCTURE_SECTIONS)


def not_evidence(ref: str) -> list[Provenance]:
    """Provenance that records WHO looked at a record without claiming the person said it."""
    return [Provenance(type="assumed", ref=ref)]


def _unsettled_floor(record: Any) -> bool:
    """Written by a fallback because its call failed, and the person has neither accepted it nor backed it with their
    own words."""
    pinned = record.decision == "accepted" or record.tier == "Locked"
    return not pinned and any(p.ref == FLOOR_REF for p in record.provenance)


# ------------------------------------------------------------------------------------------------- accept


def _set(path: str, value: JsonValue, prov: Sequence[Provenance]) -> PatchOp:
    return PatchOp(op="set", path=path, value=value, provenance=list(prov))


def records_in_module(brief: Brief, module_id: str) -> dict[str, list[str]]:
    """The ids that belong to a module: its screens, the entities it owns and the flows that stay inside it."""
    screens = [s.id for s in brief.screens if s.module == module_id]
    inside = set(screens)
    flows = [f.id for f in brief.flows if f.steps and all(st.screen in inside for st in f.steps)]
    entities = [e.id for e in brief.entities if e.module == module_id]
    return {"screens": screens, "flows": flows, "entities": entities}


def undrafted_modules(brief: Brief) -> list[str]:
    """Modules whose draft failed (CMP-01): the module record, or a screen, entity or flow inside it, was written by the
    floor and nobody has accepted it or backed it with their own words. "Approve all" leaves them for the person."""
    out: list[str] = []
    for m in brief.modules:
        inside = {i for ids in records_in_module(brief, m.id).values() for i in ids}
        records = [
            m,
            *(r for sec in SECTION_ROOTS for r in getattr(brief, sec) if r.id in inside),
        ]
        if any(_unsettled_floor(r) for r in records):
            out.append(m.id)
    return out


def accept_all_ops(brief: Brief, prov: Sequence[Provenance]) -> list[PatchOp]:
    """Everything in the structure that is still proposed (what Approve All adds to its change set), except what a failed
    draft left (CMP-01): a module holding floor records and everything in it, a flow that runs through such a module,
    and any other floor record nobody accepted."""
    skip: set[str] = set()
    for mid in undrafted_modules(brief):
        inside = records_in_module(brief, mid)
        skip.add(mid)
        for ids in inside.values():
            skip.update(ids)
        screens = set(inside["screens"])
        skip.update(f.id for f in brief.flows if any(st.screen in screens for st in f.steps))
    ops: list[PatchOp] = []
    for sec in SECTION_ROOTS:
        for rec in getattr(brief, sec):
            if rec.id in skip or _unsettled_floor(rec):
                continue
            if rec.decision != "accepted":
                ops.append(_set(f"{sec}.{rec.id}.decision", "accepted", prov))
    return ops


# -------------------------------------------------------------------------------------------------- clear


def clear(brief: Brief) -> bool:
    """A pivot ("actually it is for a clinic"): the idea changed, so the old records go with everything the person had
    accepted in them. Ids are tombstoned, so they are never reused; the size band is kept. In place. Returns whether
    anything was cleared."""
    if not any(getattr(brief, section) for section in SECTION_ROOTS):
        return False
    for section in SECTION_ROOTS:
        for rec in getattr(brief, section):
            brief.ids.tombstone(rec.id)
        setattr(brief, section, [])
    for key in [k for k in brief.meta.compile_digests if k.startswith("structure:")]:
        del brief.meta.compile_digests[key]  # kept by Briefs from before the package
    block = brief.meta.interview
    if block is not None:
        brief.meta.interview = block.model_copy(
            update={
                "structure_modules": 0,
                "structure_screens": 0,
                "structure_flows": 0,
                "structure_entities": 0,
                "structure_issues": 0,
                "size_suggested": "",
            }
        )
    return True


__all__ = [
    "SECTION_ROOTS",
    "accept_all_ops",
    "clear",
    "not_evidence",
    "records_in_module",
    "undrafted_modules",
]
