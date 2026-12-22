"""What the person said must be ready on day one, or can follow later, set on the features (prompt 13, fix 3).

The interview already tags such answers: a fact saying a feature must be in the first version carries the aspect
``scope.priority:must_have``, one saying it can wait ``scope.priority:can_wait``, and the compile step links each fact to
the features it is about (the ``refs`` of its ``domain_facts`` row). Nothing joined the two, so a feature kept whatever
priority the compile or the closing question gave it. This module joins them in plain code:

* ``must_have`` sets the feature's ``priority`` to ``must``; ``can_wait`` sets it to ``later``. ``scope_status`` is never
  touched (``in`` stays ``in``), so the feature's screens are still planned, in the later phase;
* the later statement wins: facts are read in the order they were said (their ids are allocated in that order);
* a priority the person set by hand in the review always wins (a patch of ``scope.<id>.priority`` leaves a history
  entry on the feature, see ``engine/patch.py``);
* only active facts in the person's own words count (an assumption is not a statement), and a fact tagged both ways
  cannot say which feature is which, so it is ignored.

``apply`` writes the result into the Brief AND into the ``scope.features`` slot (only the value: the slot's status,
provenance and history are kept). The Brief is rebuilt from the slots (``_seed`` does so before the structure is
drafted), so a change made only in the Brief would be undone there.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping

from pydantic import JsonValue

from mde_compass.domain.brief import Brief, FeatureRecord, Priority
from mde_compass.domain.interview import Fact
from mde_compass.engine.flows.priorities import FEATURES_SLOT
from mde_compass.engine.flows.priorities import SLOT as PRIORITY_NEED
from mde_compass.engine.slots import SlotStore, item_name

LEVEL_OF_ASPECT: Mapping[str, Priority] = {
    f"{PRIORITY_NEED}:must_have": "must",
    f"{PRIORITY_NEED}:can_wait": "later",
}
# the history reason a review edit of the field leaves ("priority edited", "priority edited (was Locked)")
HAND_EDIT_REASON = "priority edited"


def _said_at(fact: Fact) -> int:
    """The position of a fact in the conversation: fact ids are allocated in the order things were said."""
    return int(fact.id.rsplit("-", 1)[1])


def stated_level(fact: Fact) -> Priority | None:
    """The priority a fact states (``must`` or ``later``), or None when it states none or both."""
    levels: set[Priority] = {LEVEL_OF_ASPECT[a] for a in fact.aspects if a in LEVEL_OF_ASPECT}
    return levels.pop() if len(levels) == 1 else None


def stated_priorities(brief: Brief, facts: Iterable[Fact]) -> dict[str, Priority]:
    """Feature id -> the priority the person last stated for it, from the facts the Brief links to its features."""
    refs = {row.id: row.refs for row in brief.domain_facts}
    features = {f.id for f in brief.scope}
    said = [f for f in facts if f.status == "active" and f.origin != "assumption"]
    out: dict[str, Priority] = {}
    for fact in sorted(said, key=_said_at):
        level = stated_level(fact)
        if level is None:
            continue
        for ref in refs.get(fact.id, ()):
            if ref in features:
                out[ref] = level
    return out


def set_by_hand(feature: FeatureRecord) -> bool:
    """The person edited this feature's priority in the review: that is their last word on it."""
    return any(h.reason.startswith(HAND_EDIT_REASON) for h in feature.history)


def priority_changes(brief: Brief, facts: Iterable[Fact]) -> dict[str, Priority]:
    """Feature id -> new priority, for each feature whose stated priority differs from the one it has (features whose
    priority the person set by hand are left alone)."""
    by_id = {f.id: f for f in brief.scope}
    return {
        fid: level
        for fid, level in stated_priorities(brief, facts).items()
        if by_id[fid].priority != level and not set_by_hand(by_id[fid])
    }


def with_priorities(value: JsonValue, by_name: Mapping[str, Priority]) -> JsonValue:
    """A ``scope.features`` slot value with ``priority`` set on the elements named in ``by_name`` (keys casefolded, as
    the Brief matches a record to its element by name); every other element is kept as it is."""
    if not isinstance(value, list):
        return value
    out: list[JsonValue] = []
    for item in value:
        level = by_name.get(item_name(item)) if isinstance(item, dict | str) else None
        if level is None:
            out.append(item)
        elif isinstance(item, dict):
            out.append({**item, "priority": level})
        else:
            out.append({"name": str(item).strip(), "priority": level})
    return out


def apply(brief: Brief, slots: SlotStore, facts: Iterable[Fact]) -> dict[str, Priority]:
    """Set the stated priorities on the features of ``brief`` (in place) and in the features slot, so a rebuild of the
    Brief from the slots keeps them. Returns what changed (feature id -> priority); nothing changes when nothing was
    stated."""
    changes = priority_changes(brief, facts)
    if not changes:
        return {}
    by_name: dict[str, Priority] = {}
    for feature in brief.scope:
        if feature.id in changes:
            feature.priority = changes[feature.id]
            by_name[feature.name.strip().casefold()] = changes[feature.id]
    rec = slots.get(FEATURES_SLOT)
    if rec is not None:
        value = with_priorities(rec.value, by_name)
        if value != rec.value:
            fresh = rec.model_copy(update={"value": value})
            slots.load([fresh if r.slot_id == FEATURES_SLOT else r for r in slots.dump()])
    return changes


__all__ = [
    "HAND_EDIT_REASON",
    "LEVEL_OF_ASPECT",
    "apply",
    "priority_changes",
    "set_by_hand",
    "stated_level",
    "stated_priorities",
    "with_priorities",
]
