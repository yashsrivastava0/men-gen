"""The older sections of the Brief, written from the complete package (D-285).

Research and Spec of today read ``scope``, ``roles``, ``modules``, ``screens``, ``flows``, ``entities``, ``assumptions``,
``open_questions``, ``declined``, ``research_requests`` and the interview budget. The package is the source of truth;
``project`` writes these sections from it, by code. Nothing here decides anything.

* A record keeps its old id: first by ``ref``, then by its name. What the package does not hold any more leaves and its id
  is never given again.
* ``Locked`` needs the person's own words: only a record marked said, with a sentence behind it, is Locked.
* Twice is the same as once.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from typing import Any, Literal

from mde_compass.catalog.fact_kinds import overlap_stopwords, words_of
from mde_compass.domain.brief import (
    ID_FIELD_BY_SECTION,
    AppRecord,
    AssumptionRecord,
    Brief,
    DeclinedRecord,
    FeatureRecord,
    OpenQuestion,
    RoleRecord,
)
from mde_compass.domain.common import Provenance, ProvenanceType, max_tier
from mde_compass.domain.package import (
    FeatureCard,
    Line,
    NotIncludedKind,
    Package,
    PackageRecord,
    ScreenSheet,
    SizeName,
    ThingRecord,
)
from mde_compass.domain.research import ResearchRequest
from mde_compass.domain.situation import DiscoveryPlan
from mde_compass.domain.structure import (
    AccessLevel,
    EntityField,
    EntityRecord,
    FlowRecord,
    FlowStep,
    ModuleRecord,
    ScreenEntityUse,
    ScreenRecord,
)
from mde_compass.engine.package_text import fold, has_phrase, t
from mde_compass.engine.structure_checks import slug_key
from mde_compass.engine.structure_merge import DRAFT_REF, FLOOR_REF

PACKAGE_REF = "package"
BUDGET: dict[SizeName, Literal["quick", "standard", "thorough"]] = {
    "small": "quick",
    "medium": "standard",
    "large": "thorough",
}
STATUS_OF: dict[NotIncludedKind, Literal["later", "out", "unsupported"]] = {
    "later": "later",
    "refused": "out",
    "not_picked": "out",
    "not_possible": "unsupported",
}
PATTERN_OF_AREA = {"getting_in": "auth", "settings": "settings", "own_profile": "profile"}
PATTERN_OF_LAYOUT = {
    "map": "map",
    "calendar": "calendar",
    "timeline": "calendar",
    "chart": "dashboard",
    "form": "form",
    "one_large": "detail",
}
SHORT = 80
MAX_TERMS = 8


def project(brief: Brief) -> Brief:
    """A copy of the Brief whose older sections say what the package says. Without a written package: an equal copy."""
    out = brief.model_copy(deep=True)
    pack = out.package
    if pack is None or not pack.written:
        return out
    ids = _Ids(out)
    said = {u.id: u for u in pack.words}
    _roles(out, pack, ids, said)
    _apps(out, pack, ids)
    _scope(out, pack, ids, said)
    _structure(out, pack, ids, said)
    _rest(out, pack, ids, said)
    plan = out.meta.plan or DiscoveryPlan()
    out.meta.plan = plan.model_copy(update={"interview_budget": BUDGET[pack.size]})
    return out


# --------------------------------------------------------------------------------------------------- ids and tiers
class _Ids:
    """Which old id a record of the package gets."""

    def __init__(self, brief: Brief) -> None:
        self.ledger = brief.ids
        self.taken: set[str] = set()
        for section in ID_FIELD_BY_SECTION:
            for rec in getattr(brief, section):
                self.ledger.note_existing(rec.id)

    def give(
        self, prefix: str, ref: str, name: str, old: Sequence[Any], key: Callable[[Any], str]
    ) -> str:
        live = {r.id: r for r in old if r.id not in self.taken}
        # a record that left and came back (undo, "first version" again) is the same record: it gets its old id
        back = ref in self.ledger.tombstones and ref not in self.taken
        if back:
            self.ledger.tombstones.remove(ref)
        found = ref if ref in live or back else ""
        if not found:
            found = next((i for i, r in live.items() if fold(key(r)) == fold(name)), "")
        if found:
            self.ledger.note_existing(found)
        else:
            found = self.ledger.allocate(prefix)
        self.taken.add(found)
        return found

    def close(self, old: Sequence[Any], new: Sequence[Any]) -> None:
        there = {r.id for r in new}
        for r in old:
            if r.id not in there:
                self.ledger.note_existing(r.id)
                self.ledger.tombstone(r.id)


def _meta(
    rec: Any, said: dict[str, Any], old: Any | None, ref: str = PACKAGE_REF
) -> dict[str, Any]:
    """Tier and evidence of a record: the sentences it cites, and what was already known about it."""
    evidence = [
        Provenance(type=_kind(said[w].origin), ref=said[w].source or w, quote=said[w].text[:400])
        for w in rec.words
        if w in said
    ]
    said_so = rec.mark == "said" and bool(evidence)
    kept = [p for p in (old.provenance if old else []) if p.is_evidence()]
    new = evidence if said_so else []
    new += [
        p for p in kept if (p.type, p.ref, p.quote) not in {(e.type, e.ref, e.quote) for e in new}
    ]
    if not said_so:
        new = [Provenance(type="model_knowledge", ref=ref), *new]
    tier = max_tier(has_value=True, provenance=new) if said_so else "Default"
    return {
        "tier": tier,
        "provenance": new,
        "confidence": 0.9 if said_so else 0.5,
        "status": "confirmed" if said_so else "assumed",
        "history": list(old.history) if old else [],
    }


def _kind(origin: str) -> ProvenanceType:
    return "document" if origin == "document" else "user_text"


def _origin(rec: PackageRecord, lang: str) -> str:
    """The mark Spec reads to tell a draft from the floor's thin text."""
    return FLOOR_REF if rec.reason == t(lang, "floor.reason") else DRAFT_REF


def _by_id(rows: Sequence[Any], number: str) -> Any | None:
    return next((r for r in rows if r.id == number), None)


def _short(text: str, limit: int = SHORT) -> str:
    text = " ".join(text.split())
    first = text.split(". ")[0].rstrip(".")
    return first if len(first) <= limit else first[:limit].rsplit(" ", 1)[0]


# ------------------------------------------------------------------------------------------- people, apps, scope
def _roles(out: Brief, pack: Package, ids: _Ids, said: dict[str, Any]) -> None:
    old, new = out.roles, list[RoleRecord]()
    for w in pack.people:
        w.ref = ids.give("ROL", w.ref, w.name, old, lambda r: r.name_in_user_words)
        new.append(
            RoleRecord(
                id=w.ref,
                name_in_user_words=w.name,
                goal=w.wants.text,
                rough_permissions=[x.text for x in (w.may_see, w.may_change) if x.filled()],
                **_meta(w, said, _by_id(old, w.ref)),
            )
        )
    ids.close(old, new)
    out.roles = new


def _apps(out: Brief, pack: Package, ids: _Ids) -> None:
    live = {r.id for r in out.roles}
    if not out.apps:
        out.apps = [
            AppRecord(
                id=out.ids.allocate("APP"),
                name=pack.app.name.text or t(pack.language, "doc.no_name"),
                purpose=pack.app.sentence.text,
                tier="Default",
                status="assumed",
                confidence=0.5,
                provenance=[Provenance(type="model_knowledge", ref=PACKAGE_REF)],
            )
        ]
    placed: set[str] = set()
    for a in out.apps:
        a.roles = [r for r in a.roles if r in live]
        placed |= set(a.roles)
    # somebody new uses the first app: the package describes one app unless it says otherwise
    out.apps[0].roles += [r.id for r in out.roles if r.id not in placed]


def _scope(out: Brief, pack: Package, ids: _Ids, said: dict[str, Any]) -> None:
    old, new = out.scope, list[FeatureRecord]()
    apps = [a.id for a in out.apps]

    def common(rec: Any, name: str) -> tuple[dict[str, Any], FeatureRecord | None]:
        rec.ref = ids.give("FTR", rec.ref, name, old, lambda r: r.name)
        was = _by_id(old, rec.ref)
        base: dict[str, Any] = {}
        if was is not None:
            base = {
                k: getattr(was, k)
                for k in ("family", "source", "size", "capability_tier", "custom")
            }
            base["apps"] = [a for a in was.apps if a in apps] or apps[:1]
        else:
            base["apps"] = apps if len(apps) == 1 else apps[:1]
        return base, was

    for f in pack.features:
        base, was = common(f, f.name)
        tier_c = base.get("capability_tier") == "C"
        if was is None or f.screens:
            size = was.size.model_copy() if was else None
            size = size or FeatureRecord(id="FTR-000", name="").size
            size.screens = len(f.screens)
            base["size"] = size
        new.append(
            FeatureRecord(
                id=f.ref,
                name=f.name,
                intent=f.sentence.text,
                scope_status="needs-engineering" if tier_c else "in",
                priority="must" if f.must else "nice",
                **base,
                **_meta(f, said, was),
            )
        )
    for n in pack.not_included:
        base, was = common(n, n.what)
        new.append(
            FeatureRecord(
                id=n.ref,
                name=n.what,
                intent=was.intent if was else n.why,
                scope_status=STATUS_OF[n.kind],
                priority="later" if n.kind == "later" else "nice",
                **base,
                **_meta(n, said, was),
            )
        )
    ids.close(old, new)
    out.scope = new


# ----------------------------------------------------------------------------------------------- the structure
def _structure(out: Brief, pack: Package, ids: _Ids, said: dict[str, Any]) -> None:
    apps = [a.id for a in out.apps][:1]
    role = {w.id: w.ref for w in pack.people}
    feature = {f.id: f.ref for f in pack.features}
    lang = pack.language
    old_m, old_s, old_f, old_e = out.modules, out.screens, out.flows, out.entities
    module = {
        g.id: ids.give("MOD", _ref_of(old_m, g.name), g.name, old_m, lambda r: r.name)
        for g in pack.groups
    }
    for s in pack.screens:
        s.ref = ids.give("SCR", s.ref, s.name, old_s, lambda r: r.name)
    for x in pack.things:
        x.ref = ids.give("ENT", x.ref, x.name, old_e, lambda r: r.name)
    for p in pack.paths:
        p.ref = ids.give("FLW", p.ref, p.name, old_f, lambda r: r.name)
    screen = {s.id: s.ref for s in pack.screens}
    entity = {x.id: x.ref for x in pack.things}

    out.modules = []
    for g in pack.groups:
        cards = [f for f in pack.features if f.group == g.id]
        sheets = [s for s in pack.screens if s.group == g.id]
        sheets.sort(key=lambda s: s.main_place or 9)
        was = _by_id(old_m, module[g.id])
        mine = next((f for f in cards if f.mark == "said"), None) or next(iter(cards), None)
        out.modules.append(
            ModuleRecord(
                id=module[g.id],
                name=g.name,
                kind=was.kind if was else "",
                purpose="; ".join(f.name for f in cards),
                apps=apps,
                features=[f.ref for f in cards],
                roles=_uniq(role.get(w, "") for x in (*cards, *sheets) for w in x.people),
                entry=sheets[0].ref if sheets else "",
                decision=was.decision if was else "proposed",
                **(_meta(mine, said, was, _origin(mine, lang)) if mine else {}),
            )
        )
    remembers = {f.id: f.remembers for f in pack.features}
    out.screens = []
    for s in pack.screens:
        was = _by_id(old_s, s.ref)
        used = _uniq(entity.get(x, "") for f in s.features for x in remembers.get(f, []))
        out.screens.append(
            ScreenRecord(
                id=s.ref,
                name=s.name,
                purpose=s.purpose.text,
                module=module.get(s.group, ""),
                apps=apps,
                roles=_uniq(role.get(w, "") for w in s.people) or [r.id for r in out.roles],
                serves=[feature[f] for f in s.features if f in feature],
                entities=[ScreenEntityUse(entity=e, use="view") for e in used],
                pattern=_pattern(pack, s),
                decision=was.decision if was else "proposed",
                **_meta(s, said, was, _origin(s, lang)),
            )
        )
    out.flows = []
    for p in pack.paths:
        was = _by_id(old_f, p.ref)
        steps = [
            FlowStep(screen=screen[st.screen], action=st.text)
            for st in p.steps
            if st.screen in screen
        ]
        met = [s for s in pack.screens if s.id in p.screens]
        out.flows.append(
            FlowRecord(
                id=p.ref,
                name=p.name,
                goal=p.done_when.text,
                role=next(
                    (role[w] for w in p.people if w in role), out.roles[0].id if out.roles else ""
                ),
                steps=steps,
                features=_uniq(feature.get(f, "") for s in met for f in s.features),
                alternates=[x.text for x in p.what_if if x.filled()],
                acceptance=[p.done_when.text] if p.done_when.filled() else [],
                decision=was.decision if was else "proposed",
                **_meta(p, said, was, _origin(p, lang)),
            )
        )
    out.entities = [
        _entity(out, pack, x, _by_id(old_e, x.ref), module, role, said) for x in pack.things
    ]
    ids.close(old_m, out.modules)
    ids.close(old_s, out.screens)
    ids.close(old_f, out.flows)
    ids.close(old_e, out.entities)


def _ref_of(old: Sequence[Any], name: str) -> str:
    return next((r.id for r in old if fold(r.name) == fold(name)), "")


def _uniq(values: Any) -> list[str]:
    return [v for v in dict.fromkeys(values) if v]


def _pattern(pack: Package, s: ScreenSheet) -> str:
    """The closest word of the older list of screen kinds. It is a hint: the sheet says what the screen really is."""
    area = next((g.area for g in pack.groups if g.id == s.group), "")
    if area in PATTERN_OF_AREA:
        return PATTERN_OF_AREA[area]
    if s.main_place == 1 and pack.look.main_layout in PATTERN_OF_LAYOUT:
        return PATTERN_OF_LAYOUT[pack.look.main_layout]
    return "list" if s.main_place else "detail"


def _module_of(
    pack: Package, x: ThingRecord, keepers: Sequence[FeatureCard], module: dict[str, str]
) -> str:
    """The area a thing belongs to. One no feature says it remembers ("the house") belongs to the first that speaks
    of it, else to the first area: a thing without an area has no owner, and Spec cannot plan it."""
    speaks = [f for f in pack.features if has_phrase(f"{f.name}. {f.sentence.text}", (x.name,))]
    for f in (*keepers, *speaks):
        if f.group in module:
            return module[f.group]
    return next(iter(module.values()), "")


def _entity(
    out: Brief,
    pack: Package,
    x: ThingRecord,
    was: EntityRecord | None,
    module: dict[str, str],
    role: dict[str, str],
    said: dict[str, Any],
) -> EntityRecord:
    keepers = [f for f in pack.features if x.id in f.remembers]
    team = {g.id for g in pack.groups if g.area == "behind_the_scenes"}
    access: dict[str, AccessLevel] = {}
    for r in out.screens:  # who opens a page that shows it may at least see it
        if any(u.entity == x.ref for u in r.entities):
            access.update({w: "view" for w in r.roles if w not in access})
    for f in keepers:
        for w in f.people:
            if w in role and access.get(role[w]) != "manage":
                access[role[w]] = "manage" if f.group in team else "edit"
    fields: list[EntityField] = []
    keys: set[str] = set()
    for i, detail in enumerate(x.details, 1):
        name = detail.split("(")[0].strip(" .,:") or detail.strip()
        key = slug_key(name, f"field_{i}")
        key = key if key not in keys else f"{key}_{i}"
        keys.add(key)
        fields.append(EntityField(key=key, name=name))
    return EntityRecord(
        id=x.ref,
        key=was.key if was and was.key else slug_key(x.name, f"thing_{int(x.id[1:])}"),
        name=x.name,
        purpose=x.how_many.text,
        module=_module_of(pack, x, keepers, module),
        fields=fields,
        states=[s.name for s in x.states],
        access=dict(sorted(access.items())),
        decision=was.decision if was else "proposed",
        **_meta(x, said, was, _origin(x, pack.language)),
    )


# ---------------------------------------------------------------------- assumptions, questions, noes, look-ups
def _rest(out: Brief, pack: Package, ids: _Ids, said: dict[str, Any]) -> None:
    old_a = out.assumptions
    state: dict[str, Literal["proposed", "accepted", "changed"]] = {
        "shown": "proposed",
        "accepted": "accepted",
        "changed": "changed",
    }
    rows: list[AssumptionRecord] = []
    for a in pack.assumed:
        a.ref = ids.give("ASM", a.ref, a.text, old_a, lambda r: r.claim)
        was = _by_id(old_a, a.ref)
        rows.append(
            AssumptionRecord(
                id=a.ref,
                claim=a.text,
                reason=a.reason,
                basis="assumed",
                impact="high" if a.figure else "low",
                theme="Features",
                slot_id=was.slot_id if was else None,
                decision=state[a.state],
                **_meta(a, said, was),
            )
        )
    # one that stands in for a field of the Brief, or that the person already looked at, is not the package's to drop
    there = {r.id for r in rows}
    rows += [r for r in old_a if r.id not in there and (r.slot_id or r.decision != "proposed")]
    ids.close(old_a, rows)
    out.assumptions = rows

    old_q = out.open_questions
    questions: list[OpenQuestion] = []
    for o in pack.open_points:
        o.ref = ids.give("Q", o.ref, o.question, old_q, lambda r: r.text)
        questions.append(OpenQuestion(id=o.ref, text=o.question, tier="Open", status="empty"))
    there = {r.id for r in questions}
    questions += [r for r in old_q if r.id not in there and r.slot_id]
    ids.close(old_q, questions)
    out.open_questions = questions

    noes = [n for n in pack.not_included if n.kind in ("refused", "not_possible")]
    old_d = {fold(d.what): d for d in out.declined}
    names = {fold(f.name) for f in pack.features} | {fold(n.what) for n in pack.not_included}
    out.declined = [
        DeclinedRecord(
            what=n.what,
            reason="; ".join(x for x in (n.why, *_quotes(n, said)) if x),
            alternative=n.instead,
            **_meta(n, said, old_d.get(fold(n.what))),
        )
        for n in noes
    ]
    out.declined += [d for key, d in old_d.items() if key not in names]
    _research(out, pack, ids)


def _quotes(n: PackageRecord, said: dict[str, Any]) -> list[str]:
    return [f'"{said[w].text}"' for w in n.words if w in said and len(said[w].text) <= 200]


def _research(out: Brief, pack: Package, ids: _Ids) -> None:
    old = out.research_requests
    geo = out.context.get("geo")
    place = str(geo.value) if geo is not None and isinstance(geo.value, str) and geo.value else ""
    place = place or _known(pack.app.place)
    category = out.idea.get("category")
    kind = str(category.value) if category is not None and isinstance(category.value, str) else ""
    refused = [n.what for n in pack.not_included if n.kind == "refused"]
    rows: list[ResearchRequest] = []
    for x in pack.look_ups:
        terms = _terms(x.question)
        if not terms:
            continue
        names = [r.name for i in x.helps if (r := pack.find(i)) is not None and hasattr(r, "name")]
        x.ref = ids.give("RR", x.ref, x.question, old, lambda r: r.question)
        rows.append(
            ResearchRequest(
                id=x.ref,
                topic=_short(x.question),
                question=x.question,
                decision_unlocked=", ".join(names[:3]) or _short(x.question),
                entity=_short(
                    kind or (names[0] if names else pack.app.sentence.text or x.question)
                ),
                geography=_short(x.here or place) or "global",
                terms=terms,
                avoid=refused,
                shown_to_user_as=x.question,
            )
        )
    there = {r.id for r in rows}
    rows += [r for r in old if r.id not in there and r.user_added]
    ids.close(old, rows)
    out.research_requests = rows


def _known(line: Line) -> str:
    return line.text if line.filled() and line.mark != "open" else ""


def _terms(question: str) -> list[str]:
    stop = overlap_stopwords()
    words = [w for w in words_of(question) if w not in stop and (len(w) > 3 or not w.isascii())]
    return list(dict.fromkeys(words))[:MAX_TERMS]


__all__ = ["BUDGET", "project"]
