"""The package written into the sections of the Brief that agents 2, 3 and 4 already read (prompt 14, section 4): scope,
roles, modules, screens, flows, entities, declined, assumptions, open questions, research requests and the look, with
the same ids. The package stays the source; these sections are a copy of it in the older shape, written again after
every change. What the interview had guessed on its own (a kind of app, a way to earn money, a sensitive kind of data) is
no longer in the Brief once there is a package: only what rests on the person's words, and the package, remain. Pure: the
same package on the same Brief gives the same Brief, and doing it twice, or after the Brief was rebuilt from its slots,
changes nothing."""

from __future__ import annotations

from collections.abc import Iterable
from typing import Any, Literal

from pydantic import JsonValue

from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.package_words import package_words
from mde_compass.catalog.structure_patterns import load_structure_patterns, words_of
from mde_compass.domain.brief import (
    DICT_SECTIONS,
    ID_FIELD_BY_SECTION,
    AppRecord,
    AssumptionRecord,
    Brief,
    DeclinedRecord,
    FeatureRecord,
    IntegrationRecord,
    OpenQuestion,
    RoleRecord,
    Theme,
)
from mde_compass.domain.common import BriefItem, HistoryEntry, ItemMeta, Provenance
from mde_compass.domain.package import AppPackage, Marked, ScreenSheet, Thing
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
from mde_compass.engine.brief_builder import locales_of
from mde_compass.engine.package_links import (
    APP,
    LOOK,
    NICHE,
    home_screen,
    lines_of,
    links_of,
    places,
)
from mde_compass.engine.package_words import fold
from mde_compass.engine.structure_checks import slug_key

OWNED = "package:"  # the ref of a provenance entry that says: this item is a copy of the package
PROJECTED_SECTIONS: tuple[str, ...] = (
    "idea",
    "context",
    "audience",
    "access",
    "data",
    "constraints",
    "integrations",
    "apps",
    "roles",
    "scope",
    "modules",
    "screens",
    "flows",
    "entities",
    "experience",
    "assumptions",
    "open_questions",
    "research_requests",
    "declined",
)
FIRST_APP = "APP-001"
_DENSITY = {"calm": "roomy", "balanced": "balanced", "full": "compact"}
_SCOPE: dict[str, Literal["later", "out", "unsupported"]] = {
    "refused": "out",
    "offered": "out",
    "later": "later",
    "not_possible": "unsupported",
}
# The guesses worth an entry of their own; the small ones stay in the package, which every agent gets as well.
_GUESSES = (
    "rule", "message", "how_many", "state", "what_if", "problem", "goal", "measure", "place",
    "languages", "money", "devices", "who", "situation", "wrong_today", "follows", "signs_in",
    "may_see", "may_change", "never_sees", "offline",
)  # fmt: skip
_THEMES: dict[str, Theme] = {
    APP: "Business",
    NICHE: "Users",
    "ROL": "Users",
    LOOK: "Look",
    "services": "Integrations",
}


def _from_person(item: ItemMeta) -> bool:
    return item.tier == "Locked"


def _owned(item: ItemMeta | None) -> bool:
    return item is not None and any(p.ref.startswith(OWNED) for p in item.provenance)


class _Project:
    def __init__(self, package: AppPackage, brief: Brief) -> None:
        self.p = package
        self.old = brief
        self.b = brief.model_copy(deep=True)
        for item_id in _ids(self.b):  # a ledger that is behind never gives a number out twice
            self.b.ids.note_existing(item_id)
        self.words = {w.id: w for w in package.user_words}
        self.at = links_of(package)
        self.t = load_catalog().t
        self.groups = package_groups().ids

    # ----------------------------------------------------------------------------------- where it comes from
    def meta(self, item: Marked, ref: str, old: ItemMeta | None = None) -> dict[str, Any]:
        """Tier, provenance and status of a copy. Said means Locked, with the person's sentence as evidence. What the
        person fixed elsewhere is never lowered by a guess of ours."""
        said = [self.words[w] for w in item.words if w in self.words] if item.mark == "said" else []
        own = Provenance(type="pattern" if item.mark == "usual" else "assumed", ref=OWNED + ref)
        history = list(old.history) if old is not None else []
        if said:
            evidence = [
                Provenance(type="user_text", ref=w.ref or w.id, quote=w.answer[:300]) for w in said
            ]
            return {
                "tier": "Locked",
                "provenance": [*evidence, own],
                "confidence": 1.0,
                "status": "confirmed",
                "history": history,
            }
        if old is not None and old.tier == "Locked" and not _owned(old):
            return {k: getattr(old, k) for k in ItemMeta.model_fields}
        return {
            "tier": "Default",
            "provenance": [own],
            "confidence": 0.5,
            "status": "assumed",
            "history": history,
        }

    def run(self) -> Brief:
        self._drop_defaults()
        self._apps_and_roles()
        self._scope()
        self._modules()
        self._screens()
        self._flows()
        self._entities()
        self._declined()
        self._assumptions()
        self._questions()
        self._look_ups()
        self._services()
        self._items()
        self._size()
        self.b.package = self.p.model_copy(deep=True)
        self._ledger()
        return self.b

    def _drop_defaults(self) -> None:
        """The guesses the interview filled its slots with. Our own copies stay until they are written again."""
        for section in DICT_SECTIONS:
            items: dict[str, BriefItem] = getattr(self.b, section)
            for key in [k for k, item in items.items() if not _from_person(item)]:
                if not _owned(items[key]):
                    del items[key]
        for section in ("integrations", "declined", "open_questions"):
            setattr(self.b, section, [r for r in getattr(self.b, section) if _from_person(r)])
        self.b.assumptions = [
            a for a in self.b.assumptions if _owned(a) or a.decision != "proposed"
        ]

    # ------------------------------------------------------------------------------------------- the lists
    def _apps_and_roles(self) -> None:
        old = {r.id: r for r in self.old.roles}
        roles: list[RoleRecord] = []
        for person in self.p.people:
            before = old.get(person.id)
            wants = [x.text for x in lines_of(person, "wants")]
            may = [x.text for x in lines_of(person, "may_change")]
            roles.append(
                RoleRecord(
                    id=person.id,
                    name_in_user_words=person.name,
                    goal=next(iter(wants), before.goal if before else ""),
                    rough_permissions=may or (before.rough_permissions if before else []),
                    **self.meta(person, person.id, before),
                )
            )
        self.b.roles = roles
        ids = [r.id for r in roles]
        apps = [a for a in self.b.apps if _from_person(a) and not _owned(a)]
        if (
            not apps
        ):  # always the same number, also when the slots come back with a guessed app of their own
            name = Marked(mark=self.p.app.name_mark, words=self.p.app.name_words)
            title = self.p.app.name or self.t("package.no_name", self.p.language)
            apps = [AppRecord(id=FIRST_APP, name=title, **self.meta(name, APP))]
            self.b.ids.note_existing(FIRST_APP)
        self.b.apps = apps
        for n, app in enumerate(self.b.apps):
            app.roles = list(ids) if n == 0 else [r for r in app.roles if r in ids]
        first = self.b.apps[0]
        self.app = first.id

    def _scope(self) -> None:
        old = {f.id: f for f in self.old.scope}
        apps = {a.id for a in self.b.apps}
        out: list[FeatureRecord] = []
        for f in self.p.features:
            before = old.get(f.id)
            must = f.group == "main_thing" or f.mark == "said"
            sentence = next((x.text for x in lines_of(f, "sentence")), f.name)
            keep: dict[str, Any] = {}
            if before is not None:
                kept = ("family", "source", "size", "capability_tier", "custom")
                keep = {k: getattr(before, k) for k in kept}
                keep["apps"] = [a for a in before.apps if a in apps]
            keep["apps"] = keep.get("apps") or [self.app]
            tier_c = keep.get("capability_tier") == "C"
            out.append(
                FeatureRecord(
                    id=f.id,
                    name=f.name,
                    intent=sentence,
                    scope_status="unsupported" if tier_c else "in",
                    priority="must" if must else "nice",
                    **keep,
                    **self.meta(f, f.id, before),
                )
            )
        have = {f.id for f in out}
        for n in self.p.not_included:
            if not n.feature or n.feature in have:
                continue
            before = old.get(n.feature)
            have.add(n.feature)
            out.append(
                FeatureRecord(
                    id=n.feature,
                    name=n.what,
                    intent=before.intent if before else "",
                    apps=[a for a in before.apps if a in apps] if before else [self.app],
                    family=before.family if before else None,
                    capability_tier=before.capability_tier if before else "A",
                    custom=before.custom if before else False,
                    scope_status=_SCOPE[n.kind],
                    priority="later",
                    **self.meta(n, n.feature, before),
                )
            )
        # what the talk had already ruled out stays on record; everything else is what the package says
        ruled_out = [f for f in self.b.scope if f.id not in have and f.scope_status != "in"]
        self.b.scope = [*out, *(f for f in ruled_out if _from_person(f) and not _owned(f))]

    def _modules(self) -> None:
        """One module per group that has screens; a feature of a group without screens goes where its screen is."""
        words = package_words()
        old = {fold(m.name): m for m in self.old.modules}
        self.module_of: dict[str, str] = {}  # group -> MOD id
        self.b.modules = []
        everything = [*self.groups, *sorted({s.group for s in self.p.screens} - set(self.groups))]
        for group in everything:
            screens = [s for s in self.p.screens if s.group == group]
            if not screens:
                continue
            title = group if group in self.groups else "other"
            name = self.t(f"package.group.{title}", self.p.language)
            before = old.get(fold(name))
            mid = before.id if before else self.b.ids.allocate("MOD")
            self.module_of[group] = mid
            entry = next((s for s in screens if s.main_place), screens[0])
            roles = [r for r in self._people() if any(r in s.people for s in screens)]
            self.b.modules.append(
                ModuleRecord(
                    id=mid,
                    name=name,
                    kind=f"support:{group}" if group in words.standard_groups else "",
                    apps=[self.app],
                    roles=roles,
                    entry=entry.id,
                    **self.meta(Marked(mark="usual"), f"group.{group}", before),
                )
            )
        at = {m.id: m for m in self.b.modules}
        for f in self.p.features:
            screens = self.at.screens_of_feature.get(f.id, [])
            group = f.group
            if group not in self.module_of:
                group = next((s.group for s in self.p.screens if s.id in screens), "")
            if group in self.module_of:
                at[self.module_of[group]].features.append(f.id)

    def _people(self) -> list[str]:
        return [p.id for p in self.p.people]

    def _things_of(self, screen: ScreenSheet) -> list[str]:
        return [t.id for t in self.p.things if set(t.features) & set(screen.features)]

    def _uses(self) -> dict[str, list[ScreenEntityUse]]:
        """What a screen does with a thing: the pages of one entry and the forms change it, the lists show it."""
        out: dict[str, list[ScreenEntityUse]] = {}
        for s in self.p.screens:
            changes = self.patterns[s.id] in ("detail", "form", "profile", "settings", "auth")
            use: Literal["edit", "view"] = "edit" if changes else "view"
            out[s.id] = [ScreenEntityUse(entity=e, use=use) for e in self._things_of(s)]
        used = {u.entity for uses in out.values() for u in uses}
        home = home_screen(self.p)
        for t in self.p.things:
            if t.id not in used and home is not None:
                out[home.id].append(ScreenEntityUse(entity=t.id, use="view"))
        return out

    def _screens(self) -> None:
        words = package_words()
        self.patterns: dict[str, str] = {}
        seen: set[str] = set()
        for s in self.p.screens:
            first, rest = words.patterns.get(s.group, ("list", "detail"))
            self.patterns[s.id] = rest if s.group in seen else first
            seen.add(s.group)
        self.uses = self._uses()
        old = {s.id: s for s in self.old.screens}
        self.b.screens = [
            ScreenRecord(
                id=s.id,
                name=s.name,
                purpose=next((x.text for x in lines_of(s, "purpose")), ""),
                module=self.module_of[s.group],
                apps=[self.app],
                roles=list(s.people),
                serves=list(s.features),
                entities=self.uses[s.id],
                pattern=self.patterns[s.id],
                **self.meta(s, s.id, old.get(s.id)),
            )
            for s in self.p.screens
        ]

    def _flows(self) -> None:
        old = {f.id: f for f in self.old.flows}
        self.b.flows = [
            FlowRecord(
                id=p.id,
                name=p.name,
                goal=next((x.text for x in lines_of(p, "done_when")), p.name),
                role=next(iter(p.people), ""),
                steps=[FlowStep(screen=s.screen, action=s.action) for s in p.steps],
                features=list(p.features),
                alternates=[
                    f"{x.case}: {x.text}" if x.case else x.text for x in lines_of(p, "what_if")
                ],
                acceptance=[x.text for x in lines_of(p, "done_when")],
                **self.meta(p, p.id, old.get(p.id)),
            )
            for p in self.p.paths
        ]

    def _entities(self) -> None:
        old = {e.id: e for e in self.old.entities}
        self.b.entities = []
        keys: set[str] = set()
        groups = {f.id: f.group for f in self.p.features}
        for n, t in enumerate(self.p.things, 1):
            before = old.get(t.id)
            key = before.key if before and before.key else _key(t.name, f"thing_{n}", keys)
            keys.add(key)
            modules = [self.module_of.get(groups.get(f, ""), "") for f in t.features]
            module = next((m for m in modules if m), next(iter(self.module_of.values()), ""))
            self.b.entities.append(
                EntityRecord(
                    id=t.id,
                    key=key,
                    name=t.name,
                    purpose=t.how_many,
                    module=module,
                    fields=self._fields(t),
                    states=[s.name for s in t.states],
                    access=self._access(t.id),
                    **self.meta(t, t.id, before),
                )
            )

    def _fields(self, t: Thing) -> list[EntityField]:
        hints = load_structure_patterns().field_hints
        keys: set[str] = set()
        out: list[EntityField] = []
        for n, detail in enumerate(t.details or [t.name], 1):
            key = _key(detail, f"detail_{n}", keys)
            keys.add(key)
            words = set(words_of(f"{key} {detail}"))
            kind = next((h.type for h in hints if words & h.words), "text")
            out.append(EntityField(key=key, name=detail, type=kind))
        if t.states:
            out = [x for x in out if x.key not in ("state", "status")]
            name = self.t("package.head.state", self.p.language)
            values = [s.name for s in t.states]
            out.append(
                EntityField(key="state", name=name, type="enum", required=True, values=values)
            )
        return out

    def _access(self, thing: str) -> dict[str, AccessLevel]:
        """What a person's own screens let them do; nobody gets more than a screen they may open needs."""
        out: dict[str, AccessLevel] = {}
        for person in self._people():
            uses = [
                u.use
                for s in self.p.screens
                if person in s.people
                for u in self.uses[s.id]
                if u.entity == thing
            ]
            out[person] = "edit" if "edit" in uses else ("view" if uses else "none")
        return out

    def _declined(self) -> None:
        first = {fold(f.name) for f in self.p.features}
        out: list[DeclinedRecord] = []
        for n in self.p.not_included:
            if n.kind in ("refused", "not_possible"):
                out.append(
                    DeclinedRecord(
                        what=n.what,
                        reason=n.quote or n.reason,
                        alternative=n.instead,
                        **self.meta(n, n.id),
                    )
                )
        names = {fold(d.what) for d in out} | first
        kept = [d for d in self.b.declined if not _owned(d) and fold(d.what) not in names]
        self.b.declined = [*out, *kept]

    def _assumptions(self) -> None:
        """Our guesses. A decision the person already made about one stays as long as the guess says the same."""
        old = {a.provenance[-1].ref: a for a in self.old.assumptions if _owned(a) and a.provenance}
        out: list[AssumptionRecord] = []
        for place in places(self.p):
            if place.mark != "guess" or place.kind not in _GUESSES:
                continue
            ref = f"{place.target}:{place.line}"
            about = ": ".join(x for x in (place.about, getattr(place.item, "case", "")) if x)
            claim = f"{about}: {place.text}" if about else place.text
            before = old.get(OWNED + ref)
            same = before is not None and before.claim == claim
            theme = _THEMES.get(place.target) or _THEMES.get(place.target[:3]) or "Features"
            out.append(
                AssumptionRecord(
                    id=before.id if before else self.b.ids.allocate("ASM"),
                    claim=claim,
                    reason=place.reason,
                    basis="typical",
                    impact="low",
                    theme=theme,
                    decision=before.decision if same and before else "proposed",
                    **self.meta(Marked(mark="guess"), ref),
                )
            )
        self.b.assumptions = [*(a for a in self.b.assumptions if not _owned(a)), *out]

    def _questions(self) -> None:
        kept = [q for q in self.b.open_questions if not q.id.startswith("CHK-")]
        self.b.open_questions = [
            *kept,
            *(
                OpenQuestion(
                    id=o.id, text=o.question, blocking=False, owner="user", **self.meta(o, o.id)
                )
                for o in self.p.open_points
                if not o.answer
            ),
        ]

    def _look_ups(self) -> None:
        before = self.old.package.look_ups if self.old.package is not None else []
        gone = {q.id for q in (*before, *self.p.look_ups)}
        kept = [r for r in self.b.research_requests if r.id not in gone]
        features = {f.id: f.name for f in self.p.features} | {s.id: s.name for s in self.p.screens}
        refused = [n.what for n in self.p.not_included if n.kind == "refused"]
        named = self.p.app.name or self.t("package.no_name", self.p.language)
        out: list[ResearchRequest] = []
        for q in self.p.look_ups:
            helps = [features[i] for i in q.helps if i in features]
            terms = list(dict.fromkeys(w for w in words_of(q.question) if len(w) > 3))[:8]
            out.append(
                ResearchRequest(
                    id=q.id,
                    topic=q.question[:120],
                    question=q.question,
                    decision_unlocked=", ".join(helps),
                    entity=helps[0] if helps else named,
                    geography=self._place(),
                    source_languages=[self.p.language],
                    terms=terms or [q.question],
                    avoid=refused,
                    shown_to_user_as=q.question,
                )
            )
        self.b.research_requests = [*kept, *out]

    def _place(self) -> str:
        geo = self.b.context.get("geo")
        value = geo.value if geo is not None else None
        if isinstance(value, dict):
            value = next((v for v in value.values() if isinstance(v, str) and v.strip()), None)
        if isinstance(value, str) and value.strip():
            return value.strip()
        place = next((x for x in lines_of(self.p.app, "place") if x.mark != "open"), None)
        return place.text if place else "global"

    def _services(self) -> None:
        old = {fold(i.name): i for i in self.old.integrations}
        names = {fold(x.name) for x in self.p.services}
        kept = [i for i in self.b.integrations if not _owned(i) and fold(i.name) not in names]
        self.b.integrations = kept
        for x in self.p.services:
            before = old.get(fold(x.name))
            theirs = before is not None and _from_person(before) and not _owned(before)
            self.b.integrations.append(
                IntegrationRecord(
                    name=x.name,
                    preference=before.preference if before and theirs else "undecided",
                    notes=" ".join(t for t in (x.used_for, x.preview) if t),
                    **self.meta(x, f"service.{fold(x.name)}", before),
                )
            )

    # ------------------------------------------------------------------------------------ the single items
    def _item(self, section: str, key: str, value: JsonValue, mark: Marked) -> None:
        items: dict[str, BriefItem] = getattr(self.b, section)
        before = items.get(key)
        if value in (None, "", []) or mark.mark == "open":
            if _owned(before):
                del items[key]
            return
        theirs = before is not None and _from_person(before) and not _owned(before)
        if theirs and mark.mark != "said":
            return  # the person's own answer: a guess of ours never replaces it
        meta = self.meta(mark, f"{section}.{key}", before if _owned(before) else None)
        if before is not None and theirs and before.value != value:
            entry = HistoryEntry(value=before.value, status=before.status, reason="package")
            meta["history"] = [*before.history, entry]
        elif before is not None and _owned(before):
            meta["history"] = list(before.history)
        items[key] = BriefItem(value=value, **meta)

    def _items(self) -> None:
        app = {x.kind: x for x in self.p.app.lines if x.applies}
        for key, kind in (
            ("summary", "sentence"),
            ("problem_value", "problem"),
            ("business_model", "money"),
        ):
            if kind in app:
                self._item("idea", key, app[kind].text, app[kind])
        people: list[JsonValue] = [p.name for p in self.p.people]
        self._item("audience", "segments", people, Marked(mark="usual"))
        name = Marked(mark=self.p.app.name_mark, words=self.p.app.name_words)
        self._item("experience", "brand.name", self.p.app.name, name)
        look = self.p.look
        self._item(
            "experience", "tone_words", [look.style.name] if look.style.name else [], look.style
        )
        self._item(
            "experience",
            "density_mode",
            _DENSITY[look.density] if look.style.name else "",
            look.style,
        )
        liked = ": ".join(x for x in (look.liked_app.name, look.liked_app.description) if x)
        self._item("experience", "visual_references", [liked] if liked else [], look.liked_app)
        colours: list[JsonValue] = []
        if look.palette is not None:
            colours = [
                f"{role.replace('_', ' ')} {value}"
                for role, value in look.palette.model_dump().items()
                if role != "name"
            ]
        self._item("experience", "brand.assets", colours, look.colours)
        self._item("experience", "locales", [self.p.language], Marked(mark="usual"))
        self.b.meta.locales = locales_of(self.b.experience["locales"].value)
        if "sentence" in app:
            self.b.summary = app["sentence"].text
            self.b.pitch = " ".join(app[k].text for k in ("sentence", "problem") if k in app)

    def _size(self) -> None:
        """The older agents read how big the app is from the interview tier."""
        plan = self.b.meta.plan or DiscoveryPlan()
        tier = package_groups().tier_of(self.p.size.band)
        self.b.meta.plan = plan.model_copy(update={"interview_budget": tier})
        if self.b.meta.interview is not None:
            self.b.meta.interview.size_band = self.p.size.band
            self.b.meta.interview.size_source = "user" if self.p.size.set_by == "user" else "tier"

    def _ledger(self) -> None:
        """Ids that live again (undo, bringing something back) leave the tombstones, ids that are gone enter them."""
        settle_ledger(self.old, self.b)


def _ids(brief: Brief) -> list[str]:
    return [r.id for section in ID_FIELD_BY_SECTION for r in getattr(brief, section)]


def settle_ledger(before: Brief, after: Brief) -> None:
    alive = _ids(after)
    for item_id in alive:
        after.ids.note_existing(item_id)
    living = set(alive)
    after.ids.tombstones = [x for x in after.ids.tombstones if x not in living]
    for item_id in _ids(before):
        if item_id not in living:
            after.ids.tombstone(item_id)
    if after.package is not None:
        for name in ("rules", "messages", "user_words", "not_included", "open_points"):
            for record in getattr(after.package, name):
                after.ids.note_existing(record.id)


def _key(text: str, fallback: str, taken: Iterable[str]) -> str:
    """An ascii name for code, unique among ``taken``."""
    used = set(taken)
    base = slug_key(text, fallback)
    key, n = base, 1
    while key in used:
        n += 1
        key = f"{base}_{n}"
    return key


def project(package: AppPackage, brief: Brief) -> Brief:
    """A new Brief that holds ``package`` and its copy in the older sections. ``brief`` is not changed; when it already
    holds a package, that one is taken for the state before."""
    return _Project(package, brief).run()


__all__ = ["PROJECTED_SECTIONS", "project", "settle_ledger"]
