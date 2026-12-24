"""Document claims to Brief writes (pure; the service applies them). See ``document_map.yaml``.

Evidence rule: a written claim carries ``document`` provenance with ``ref = "SRC-001 <pointer>"`` and the
verbatim quote, so it may be Locked; a claim that needs confirming, conflicts, or is an open issue is NEVER
written: it becomes a question (open issues) or part of one summary question (needs confirming).

No twins (prompt 13 fix 4): a named item (a feature, a role) is compared with the list the way facts from the chat are
(``fact_projector._same_element``; kinds of people strictly), so "dispatcher" from a document is the "dispatchers" the
person named and "Load booking" is the feature "load booking and tracking". The element already there keeps its own
name and takes only what it was missing (``fact_projector._update``). Other shapes still compare whole names.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from pydantic import JsonValue

from mde_compass.domain.claims import Claim
from mde_compass.domain.common import Provenance
from mde_compass.engine.document_facts import claim_name
from mde_compass.engine.fact_projector import PEOPLE_LISTS, _same_element, _update


@lru_cache(maxsize=1)
def _map() -> dict[str, dict[str, Any]]:
    return yaml.safe_load((Path(__file__).parent / "document_map.yaml").read_text(encoding="utf-8"))


@dataclass
class DocumentWrite:
    slot_id: str
    value: JsonValue
    provenance: Provenance
    confidence: float
    claim_ids: list[str] = field(default_factory=list)


@dataclass
class DocumentPlan:
    writes: list[DocumentWrite] = field(default_factory=list)
    open_issues: list[str] = field(default_factory=list)  # "TBD" items: become questions
    needs_confirming: int = 0
    conflicts: int = 0


def _short(text: str, max_words: int) -> str:
    words = text.strip().split()
    return " ".join(words[:max_words]).rstrip(" ,;:.")


def _glossary(text: str) -> dict[str, JsonValue] | None:
    for sep in (" means ", " is defined as ", ": ", " = "):
        if sep in text:
            term = text.split(sep, 1)[0].strip().strip("\"'")
            if 0 < len(term.split()) <= 4:
                return {"term": term, "synonyms": [], "avoid": []}
    return None


def _join_named(write: DocumentWrite, item: JsonValue, claim_id: str, *, loose: bool) -> None:
    """Add a document's feature or role to the list, unless it names one already there: that one keeps its name (the
    person's words) and takes what it was missing; the claim is recorded only when it changed something."""
    assert isinstance(write.value, list)
    at = next((i for i, v in enumerate(write.value) if _same_element(v, item, loose=loose)), None)
    if at is None:
        write.value.append(item)
        write.claim_ids.append(claim_id)
        return
    joined = _update(write.value[at], item)
    if joined != write.value[at]:
        write.value[at] = joined
        write.claim_ids.append(claim_id)


def plan_from_claims(
    claims: list[Claim], existing: dict[str, JsonValue] | None = None, *, listed: bool = False
) -> DocumentPlan:
    """``existing`` maps slot id to its current value so list slots are extended, not overwritten. ``listed`` (the
    complete package): the document's list of features is the list. Two that sound alike ("see all kinds", "add and
    change kinds") stay two, and a requirement the reader gave no name (the languages, the look) is no feature."""
    plan = DocumentPlan()
    existing = existing or {}
    per_slot: dict[str, DocumentWrite] = {}
    for claim in claims:
        st = claim.statement
        if st.type == "open_issue":
            plan.open_issues.append(st.text.strip())
            continue
        if claim.status == "conflicting":
            plan.conflicts += 1
            continue
        if claim.status != "used":
            plan.needs_confirming += 1
            continue
        rule = _map().get(st.type)
        if rule is None:
            continue
        slot_id, shape = rule["slot"], rule["shape"]
        limit = int(rule.get("max_words", 0))
        prov = Provenance(
            type="document",
            ref=f"{claim.source_id} {st.pointer}".strip(),
            quote=st.quote[:300],
        )
        item: JsonValue
        if listed and shape == "named_item" and slot_id not in PEOPLE_LISTS and not st.name.strip():
            continue
        if shape == "named_item":
            # the model's short name when the claim has one, else the statement cut at a word boundary (ADR 0016)
            item = {"name": claim_name(st), "intent": st.text.strip()[:200]}
            if slot_id == "roles.list":
                item = {"name": claim_name(st)}
        elif shape == "glossary":
            gloss = _glossary(st.text)
            if gloss is None:
                continue
            item = gloss
        else:
            item = _short(st.text, limit)
        if not item or (isinstance(item, dict) and not item.get("name") and not item.get("term")):
            continue
        write = per_slot.get(slot_id)
        if write is None:
            current = existing.get(slot_id)
            if shape == "single_text":
                base: JsonValue = current if isinstance(current, str) and current else None
                if base is not None:
                    continue  # never overwrite what the user already said (chat beats documents)
                write = DocumentWrite(slot_id, item, prov, st.confidence, [claim.id])
            else:
                base_list = list(current) if isinstance(current, list) else []
                write = DocumentWrite(slot_id, base_list, prov, st.confidence, [])
            per_slot[slot_id] = write
        if shape == "single_text":
            continue  # the first statement wins
        assert isinstance(write.value, list)
        if shape == "named_item":
            loose = slot_id not in PEOPLE_LISTS
            if listed and loose:  # nearly the same name joins only what the person said in the talk
                talked = existing.get(slot_id)
                rows = talked if isinstance(talked, list) else []
                loose = any(_same_element(v, item, loose=True) for v in rows)
            _join_named(write, item, claim.id, loose=loose)
            continue
        key = lambda v: str(v.get("name") or v.get("term") if isinstance(v, dict) else v).lower()  # noqa: E731
        if key(item) not in {key(v) for v in write.value}:
            write.value.append(item)
            write.claim_ids.append(claim.id)
    plan.writes = [w for w in per_slot.values() if w.claim_ids]
    return plan
