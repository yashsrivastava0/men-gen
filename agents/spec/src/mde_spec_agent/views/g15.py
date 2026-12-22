"""The G1.5 structure view (``GET /api/runs/{id}/views/g15``): the app map, roles and access, entities in plain words,
the inventory and the phase split for the owner's yes (doc 15 9.5), the input banners (a Brief that is partly Compass's
placeholder template, SPC-18), and what the first release leaves out: every approved screen that waits and every journey
that loses steps, each with its reason (PCK-11). Pure: graph and derived plan in, plain dict out."""

from __future__ import annotations

from typing import Any

from mde_spec_core.config import default_config
from mde_spec_core.graph import SpecGraph

from ._data import words
from .common import app_map, entities_plain, inventory_rows, roles_plain
from .names import join_words, name_of, plain
from .phases import module_title, phase_split, screen_title


def _core_report(graph: SpecGraph, derived: Any) -> dict[str, Any] | None:
    plan = getattr(derived, "plan", None)
    if plan is None:
        return None
    r = plan.core_report
    w = words()["pull_in_rules"]
    pulled = [
        {
            "screen": screen_title(graph, derived, p.screen_id),
            "because": plain(w.get(p.rule, p.because), graph),
        }
        for p in r.extended_pulled_in
    ]
    total = r.compass_core + r.compass_extended
    text = (
        f"Compass marked {r.compass_core} of {total} screens as core. {r.core_in_release} of them are in the first release"
        + (f"; {len(r.core_not_in_release)} are not" if r.core_not_in_release else "")
        + f". {len(pulled)} screen{'s' if len(pulled) != 1 else ''} Compass left for later "
        + f"{'were' if len(pulled) != 1 else 'was'} pulled in because the first release needs "
        + f"{'them' if len(pulled) != 1 else 'it'}, and {r.spec_only_in_release} screens that Compass had no screen for "
        + "(sign-in, settings and similar) were added."
    )
    return {
        "compass_core": r.compass_core,
        "compass_extended": r.compass_extended,
        "core_in_release": r.core_in_release,
        "core_not_in_release": [screen_title(graph, derived, s) for s in r.core_not_in_release],
        "extended_pulled_in": pulled,
        "added_by_spec": r.spec_only_in_release,
        "plain": text,
        "by_part": [
            {"name": m.name, "core": m.core, "extended": m.extended, "in_release": m.in_release}
            for m in plan.modules
        ],
    }


def _consent(graph: SpecGraph, derived: Any) -> list[dict[str, Any]]:
    plan = getattr(derived, "plan", None)
    if plan is None:
        return []
    w = words()["consent_kinds"]
    out = []
    for c in plan.needs_consent:
        out.append(
            {
                "kind": c.kind,
                "app": graph.apps[c.app].name if c.app in graph.apps else "",
                "features": [name_of(graph, f) for f in c.feature_ids],
                "plain": w.get(c.kind, plain(c.why, graph)),
                "why": plain(c.why, graph),
            }
        )
    return out


def _waiting(graph: SpecGraph, derived: Any) -> list[dict[str, Any]]:
    """PCK-11: every approved (Compass) screen that waits, with its part, its features and why."""
    plan, inv = getattr(derived, "plan", None), getattr(derived, "inventory", None)
    if plan is None or inv is None:
        return []
    w = words()["waiting_reasons"]
    out = []
    for sid, reason in sorted(plan.deferred_screens.items()):
        p = inv.proposal(sid)
        if p is None or not p.compass_id:
            continue
        out.append(
            {
                "screen": screen_title(graph, derived, sid),
                "part": module_title(graph, derived, sid),
                "features": [name_of(graph, f) for f in p.feature_ids if not p.borrowed],
                "reason": reason,
                "why": w.get(reason, w["default"]),
            }
        )
    return out


def _journeys_cut(graph: SpecGraph, derived: Any) -> list[dict[str, Any]]:
    """PCK-11: every Compass journey that loses steps in the first release, what it lost and why."""
    plan = getattr(derived, "plan", None)
    if plan is None:
        return []
    w = words()
    reasons, jc = w["waiting_reasons"], w["journey_cut"]
    out = []
    for c in getattr(plan, "journey_cuts", None) or []:
        why = (
            join_words([reasons.get(r, reasons["default"]) for r in c.reasons])
            or reasons["default"]
        )
        text = jc["left_out" if c.kept == 0 else "shortened"].format(
            kept=c.kept, total=c.total, why=why
        )
        out.append(
            {
                "journey": c.name,
                "role": name_of(graph, c.role) if c.role else "",
                "kept": c.kept,
                "total": c.total,
                "left_out": c.kept == 0,
                "waiting": [screen_title(graph, derived, s) for s in c.missing],
                "reasons": list(c.reasons),
                "plain": text,
            }
        )
    return out


def _banners(graph: SpecGraph, derived: Any) -> list[dict[str, str]]:
    """The input-honesty banners (weak inputs, a part-template structure, ...) at the top of the G1.5 page too."""
    notes = getattr(derived, "notes", None)
    return [
        {"code": n.code, "message": plain(n.text, graph), "fix": n.fix}
        for n in (notes.banners() if notes is not None else [])
    ]


def g15(graph: SpecGraph, derived: Any = None) -> dict[str, Any]:
    cap = default_config().scope.scope_cap_per_app_phase
    plan = getattr(derived, "plan", None)
    if plan is not None:
        cap = plan.cap
    w = words()
    phases = phase_split(graph, derived, cap)
    notes = [plain(n, graph) for n in (getattr(plan, "notes", None) or [])]
    return {
        "app_map": app_map(graph, derived),
        "roles": roles_plain(graph, derived),
        "entities": entities_plain(graph),
        "inventory": inventory_rows(graph, derived),
        "phases": phases,
        "pull_in_rule": " ".join(str(w["pull_in_rule"]).split()),
        "compass_core": _core_report(graph, derived),
        "needs_consent": _consent(graph, derived),
        "consent_required": bool(getattr(plan, "needs_consent", None)),
        "everything_in_one_release": {
            "available": True,
            "warning": w["everything_in_one_release"],
            "chosen": bool(getattr(plan, "everything_in_one_release", False)),
        },
        "notes": notes,
        "banners": _banners(graph, derived),
        "waiting": _waiting(graph, derived),
        "journeys_cut": _journeys_cut(graph, derived),
        "limit_per_app": cap,
        "apps_over_limit": [
            graph.apps[a].name if a in graph.apps else a
            for a, c in (getattr(plan, "per_app", None) or {}).items()
            if c.over_cap
        ],
    }
