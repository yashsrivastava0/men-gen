"""What the person chose at the structure check (G1.5), read from a run record.

One place, so every re-derivation of a run (the run itself, a restart, the views) uses the same choices and so
the same release plan: ``everything_in_one_release`` and the moves of features between the first release and later.
"""

from __future__ import annotations

from typing import Any

Move = tuple[str, str]

MOVE_TARGETS = ("in", "later")


def moves_in_force(rec: dict[str, Any]) -> tuple[Move, ...]:
    """The moves that apply to this run, in the order they were asked. After approval the gate record holds them all;
    before it (the person asked to change the split and the gate is open again) they are the recorded change requests."""
    g15 = (rec.get("gates") or {}).get("g15") or {}
    raw = g15.get("moves") if isinstance(g15, dict) else None
    if raw is None:
        raw = [m for ch in rec.get("g15_changes", []) for m in ch.get("moves", [])]
    out: list[Move] = []
    for m in raw:
        if isinstance(m, dict) and "item" in m and "to" in m:
            out.append((str(m["item"]), str(m["to"])))
    return tuple(out)


def everything_in_one_release(rec: dict[str, Any]) -> bool:
    g15 = (rec.get("gates") or {}).get("g15") or {}
    return bool(g15.get("everything_in_one_release")) if isinstance(g15, dict) else False


def consents_in_force(rec: dict[str, Any]) -> tuple[str, ...]:
    """What the person consented to when they approved the structure (the consents the G1.5 page showed them):
    ``over_cap:<app id>`` for an app whose first release stays over its cap, and the feature ids of a capacity or
    must deferral. Empty before the gate is approved."""
    g15 = (rec.get("gates") or {}).get("g15") or {}
    raw = g15.get("consents") if isinstance(g15, dict) else None
    out: list[str] = []
    for c in raw if isinstance(raw, list) else []:
        if not isinstance(c, dict):
            continue
        if c.get("kind") == "over_cap" and c.get("app"):
            out.append(f"over_cap:{c['app']}")
        elif c.get("kind") in ("capacity", "user_must"):
            out += [str(f) for f in c.get("features") or []]
    return tuple(dict.fromkeys(out))


def stamp_consents(graph: Any, rec: dict[str, Any]) -> int:
    """Write the consents given at G1.5 into the graph (V-28 reads them there): an app over its cap, a feature deferred
    for capacity. The graph was derived before the gate, so the yes arrives here. Returns how many nodes changed."""
    given = set(consents_in_force(rec))
    n = 0
    for a in graph.apps.values():
        if f"over_cap:{a.id}" in given and not a.consent_id:
            a.consent_id = f"consent:over_cap:{a.id}"
            n += 1
    for f in graph.features.values():
        if f.id in given and f.status == "later" and not f.consent_id:
            f.consent_id = f"consent:{f.id}"
            n += 1
    return n
