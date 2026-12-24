"""Two marks the reader puts on a Compass export: where a structure record comes from, and the priority the person gave.

**Origin** (``user`` | ``model`` | ``template``). When a structure call fails, Compass fills the gap from its failure
template (the "floor"): screens such as "<feature>: details" and entities with only ``name`` and ``details``. They look like
real ones. A record is ``template`` when its provenance carries Compass's floor ref, or, for an older export that has no
such mark, when the export's structure source says modules fell back (``mixed`` or ``fallback``) AND the record says
exactly what the floor writes. It is ``user`` when its provenance includes the person's own words, else ``model``.

**Priority from the person's words.** Compass tags a fact "ready on day one" (``scope.priority:must_have``) or "can follow
later" (``scope.priority:can_wait``) and the Brief's fact names the features in ``refs``; nothing joined the two. Here they
are joined in code: ``must_have`` gives ``priority: must``, ``can_wait`` gives ``priority: later`` with the scope still
``in``. The later statement wins; a priority the person set by hand always wins. An export where Compass already applied
them reads the same (the same values come out). The words live in ``data/structure_marks.yaml``.
"""

from __future__ import annotations

import re
from collections.abc import Mapping
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ConfigDict

from mde_compass_intake.formats import Normalised, fold
from mde_compass_intake.spec_input import Feature, Origin, Trust
from mde_compass_intake.tolerant import rows, s, strs

MARKS_FILE = Path(__file__).resolve().parent / "data" / "structure_marks.yaml"


class Marks(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    template_refs: tuple[str, ...]
    heuristic_sources: tuple[str, ...]
    screen_purposes: tuple[str, ...]
    entity_fields: tuple[str, ...]
    flow_acceptance: tuple[str, ...]
    priority_aspects: dict[str, str]
    priority_field: str


@lru_cache(maxsize=1)
def load_marks() -> Marks:
    return Marks(**(yaml.safe_load(MARKS_FILE.read_text(encoding="utf-8")) or {}))


def _pattern(template: str, slot: str) -> re.Pattern[str]:
    head, _, tail = fold(template).partition("{" + slot + "}")
    return re.compile(re.escape(head) + "(.+)" + re.escape(tail))


@lru_cache(maxsize=1)
def _screen_patterns() -> tuple[re.Pattern[str], ...]:
    return tuple(_pattern(t, "feature") for t in load_marks().screen_purposes)


@lru_cache(maxsize=1)
def _flow_patterns() -> tuple[re.Pattern[str], ...]:
    return tuple(_pattern(t, "goal") for t in load_marks().flow_acceptance)


# ---------------------------------------------------------------- origin


class OriginJudge:
    """Decides the origin of one structure record of an export."""

    def __init__(
        self, norm: Normalised, user_types: tuple[str, ...], feature_names: Mapping[str, str]
    ) -> None:
        marks = load_marks()
        self.refs = set(marks.template_refs)
        self.user_types = set(user_types)
        self.heuristic = norm.structure_source in marks.heuristic_sources
        self.feature_names = {k: fold(v) for k, v in feature_names.items() if v}
        self.entity_fields = set(marks.entity_fields)

    def _from_provenance(self, raw: Mapping[str, Any]) -> Origin | None:
        prov = raw.get("provenance")
        entries = [p for p in (prov if isinstance(prov, list) else []) if isinstance(p, Mapping)]
        if any(s(p.get("ref")) in self.refs for p in entries):
            return "template"
        if any(s(p.get("type")) in self.user_types for p in entries):
            return "user"
        return None

    def screen(self, raw: Mapping[str, Any]) -> Origin:
        found = self._from_provenance(raw)
        if found is not None:
            return found
        if self.heuristic:
            purpose = fold(s(raw.get("purpose")))
            served = {self.feature_names.get(f) for f in strs(raw.get("serves"))} - {None}
            for pat in _screen_patterns():
                hit = pat.fullmatch(purpose)
                if hit and hit.group(1) in served:
                    return "template"
        return "model"

    def entity(self, raw: Mapping[str, Any]) -> Origin:
        found = self._from_provenance(raw)
        if found is not None:
            return found
        keys = {s(f.get("key")) for f in rows(raw.get("fields"), "key")}
        if self.heuristic and keys and keys <= self.entity_fields:
            return "template"
        return "model"

    def flow(self, raw: Mapping[str, Any]) -> Origin:
        found = self._from_provenance(raw)
        if found is not None:
            return found
        goal = fold(s(raw.get("goal")))
        lines = [fold(a) for a in strs(raw.get("acceptance"))]
        if self.heuristic and goal and lines and not strs(raw.get("alternates")):
            for line in lines:
                for pat in _flow_patterns():
                    hit = pat.fullmatch(line)
                    if hit and hit.group(1) == goal:
                        return "template"
        return "model"


# ---------------------------------------------------------------- priority from the person's words


def _when(raw: Mapping[str, Any], norm: Normalised) -> str:
    """When a fact was stated: the interview's own time, else the latest date of its provenance."""
    mark = norm.fact_marks.get(str(raw["id"]))
    if mark and mark[0]:
        return mark[0]
    prov = raw.get("provenance")
    dates = [
        s(p.get("date"))
        for p in (prov if isinstance(prov, list) else [])
        if isinstance(p, Mapping) and s(p.get("date"))
    ]
    return max(dates, default="")


def apply_priorities(
    features: tuple[Feature, ...],
    brief: Mapping[str, Any],
    norm: Normalised,
    fact_trust: Mapping[str, Trust],
) -> tuple[tuple[Feature, ...], set[str]]:
    """Features with the priority the person's own words give them, and the ids whose priority changed.

    ``fact_trust`` is the reader's grade of each fact (a verified quote makes the priority the person's own: ``must`` then
    counts as user-evidenced, ``later`` as their own deferral). A feature that stands in the approved complete package is
    in the first version: an older "that can come later" no longer moves it out."""
    marks = load_marks()
    by_id = {f.id: f for f in features}
    stated: list[tuple[str, int, str, str]] = []  # (when, position, feature id, priority)
    for pos, raw in enumerate(rows(brief.get("domain_facts"), "id")):
        fid = str(raw["id"])
        aspects = strs(raw.get("aspects")) or (norm.fact_marks.get(fid, ("", ()))[1])
        wanted = [marks.priority_aspects[a] for a in aspects if a in marks.priority_aspects]
        if not wanted:
            continue
        priority = wanted[-1]
        when = _when(raw, norm)
        for ref in strs(raw.get("refs")):
            feat = by_id.get(ref)
            if feat is None:
                continue
            targets = [ref] + ([feat.duplicate_of] if feat.duplicate_of in by_id else [])
            for target in targets:
                stated.append((when, pos, target, f"{priority}\t{fid}"))
    last: dict[str, tuple[str, str]] = {}  # feature id -> (priority, fact id)
    for _, _, target, value in sorted(stated):
        priority, fid = value.split("\t")
        last[target] = (priority, fid)
    package = brief.get("package")
    approved = {
        str(x["id"])
        for x in (rows(package.get("features"), "id") if isinstance(package, Mapping) else [])
    }
    out: list[Feature] = []
    changed: set[str] = set()
    for f in features:
        hit = last.get(f.id)
        if hit is not None and f.id in approved and hit[0].startswith("later"):
            hit = None
        if hit is None or f"scope.{f.id}.{marks.priority_field}" in norm.hand_edits:
            out.append(f)
            continue
        priority, fid = hit
        trust = fact_trust.get(fid, Trust())
        own = trust.verified_quote
        quotes = tuple(dict.fromkeys((*f.quote_ids, *trust.quote_ids))) if own else f.quote_ids
        evidenced = f.user_evidenced or (own and priority == "must")
        deferred = priority == "later" and (own or f.user_evidenced)
        updated = f.model_copy(
            update={
                "priority": priority,
                "priority_from": fid,
                "user_evidenced": evidenced,
                "quote_ids": quotes,
                "deferred_by_user": deferred,
                "priority_trust": Trust(
                    grade="locked" if own else "default",
                    confidence=trust.confidence,
                    assumed=not own,
                    verified_quote=own,
                    quote_ids=trust.quote_ids if own else (),
                ),
            }
        )
        if updated.priority != f.priority:
            changed.add(f.id)
        out.append(updated)
    return tuple(out), changed


def phases_after(
    screens: list[Mapping[str, Any]],
    flows: list[Mapping[str, Any]],
    features: tuple[Feature, ...],
    changed: set[str],
) -> dict[str, str]:
    """Screen id -> phase, again, for the screens a changed priority touches (Compass's own rule, ``phase_of``): ``core``
    serves a ``must`` feature directly or through a flow of one, ``later`` serves only later features, else
    ``extended``. Screens no change touches keep the phase Compass wrote."""
    if not changed:
        return {}
    feature = {f.id: f for f in features}
    core = {f.id for f in features if f.priority == "must" and f.scope_status == "in"}
    through: dict[str, set[str]] = {}
    for fl in flows:
        for st in rows(fl.get("steps")):
            through.setdefault(s(st.get("screen")), set()).update(strs(fl.get("features")))
    out: dict[str, str] = {}
    for sc in screens:
        sid = str(sc["id"])
        served = set(strs(sc.get("serves"))) | through.get(sid, set())
        if not served & changed:
            continue
        known = [feature[x] for x in served if x in feature]
        if served & core:
            out[sid] = "core"
        elif known and all(f.scope_status == "later" or f.priority == "later" for f in known):
            out[sid] = "later"
        else:
            out[sid] = "extended"
    return out
