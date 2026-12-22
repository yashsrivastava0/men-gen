"""Plain words for a structure issue the person reads (CMP-13, audit D11).

``structure_checks.Issue.detail`` is English machine text built from record ids ("ROL-002 can open SCR-005, which views
ENT-001, but may only none it"). It feeds the repair and critic calls, so it is never changed. Where an issue becomes
something the person reads (an assumption of ``StructureController._assumptions``, a line of the structure page),
``plain_claim`` says the same thing in the person's language (``catalog/strings``, keys ``brief.structure.plain.*``),
naming every record by its name from the Brief, quoted, and never by its id.

Pure and deterministic: the same issue and Brief always give the same words (assumptions are matched by claim text, so a
re-run that finds the same problem keeps the person's decision). An issue code this module does not know, or a record
it cannot find in the Brief, keeps today's text (``detail``, else the code).
"""

from __future__ import annotations

import re
from collections.abc import Callable, Sequence

from mde_compass.catalog.structure_patterns import load_structure_patterns, words_of
from mde_compass.domain.brief import Brief
from mde_compass.domain.structure import EntityField, EntityRecord
from mde_compass.engine.structure_checks import Issue
from mde_compass.engine.structure_wire import FINDING_CODES

Translate = Callable[..., str]  # ``t(key, **values)``: a UI string in the person's language
KEY = "brief.structure.plain."
FACT_CHARS = 120  # as much of a detail's statement as the check itself quotes
RECORD_ID = re.compile(r"\b(?:APP|ROL|FTR|MOD|SCR|FLW|ENT|FCT)-\d{3,}\b")
CRITIC_CODE = re.compile(rf"^(?:{'|'.join(FINDING_CODES)}): ")
CRITIC_FACT = re.compile(r"\s*\(fact FCT-\d{3,}\)$")


class _Missing(LookupError):
    """A record the issue names is not in the Brief, or has no name: the issue keeps today's text."""


def quoted(name: str) -> str:
    return f"“{name}”"


class _Words:
    """The names of a Brief's records and the strings of one language, for one issue."""

    def __init__(self, brief: Brief, t: Translate, band: str) -> None:
        self.brief = brief
        self.t = t
        self.band = band or (brief.meta.interview.size_band if brief.meta.interview else "")
        names: dict[str, str] = {}
        for a in brief.apps:
            names[a.id] = a.name
        for r in brief.roles:
            names[r.id] = r.name_in_user_words
        for f in brief.scope:
            names[f.id] = f.name
        for m in brief.modules:
            names[m.id] = m.name
        for s in brief.screens:
            names[s.id] = s.name
        for fl in brief.flows:
            names[fl.id] = fl.name
        for e in brief.entities:
            names[e.id] = e.name
        # a detail (``FCT-###``) is named by its statement, clipped as the check clips it
        for fact in brief.domain_facts:
            names[fact.id] = " ".join(fact.statement.split())[:FACT_CHARS]
        self.names = names

    def name(self, ident: str) -> str:
        text = " ".join(self.names.get(ident, "").split())
        if not text:
            raise _Missing(ident)
        return quoted(text)

    def names_of(self, idents: Sequence[str]) -> str:
        """Names joined as a list: “A”, “B” and “C”."""
        named = [self.name(i) for i in idents]
        if not named:
            raise _Missing("no record")
        if len(named) == 1:
            return named[0]
        return self.say("join_last", rest=", ".join(named[:-1]), last=named[-1])

    def say(self, key: str, **values: str) -> str:
        full = KEY + key
        text = self.t(full, **values)
        if text == full:  # no such string: never show a key
            raise _Missing(full)
        return text

    def entity(self, ident: str) -> EntityRecord:
        found = next((e for e in self.brief.entities if e.id == ident), None)
        if found is None:
            raise _Missing(ident)
        return found

    def field(self, entity_id: str, key: str) -> EntityField:
        found = next((f for f in self.entity(entity_id).fields if f.key == key), None)
        if found is None:
            raise _Missing(f"{entity_id}.{key}")
        return found

    def field_name(self, entity_id: str, key: str) -> str:
        fld = self.field(entity_id, key)
        return quoted(" ".join((fld.name or fld.key).split()))


# ------------------------------------------------------------------------------------------- one per code

_ONE_RECORD: dict[str, str] = {  # code -> the placeholder its only (first) id fills
    "dangling_ref": "owner",
    "screen_without_module": "screen",
    "module_without_screens": "module",
    "module_entry_missing": "module",
    "screen_duplicate_name": "screen",
    "unknown_pattern": "screen",
    "screen_without_roles": "screen",
    "screen_unreachable": "screen",
    "screen_for_excluded_feature": "screen",
    "flow_too_short": "flow",
    "entity_without_fields": "entity",
    "entity_unused": "entity",
    "entity_access_missing": "entity",
    "entity_key_invalid": "entity",
    "role_without_access": "role",
    "role_without_home": "role",
    "app_without_screens": "app",
    "feature_without_screen": "feature",
    "must_feature_without_flow": "feature",
}
_FIELD_CODES = ("field_key_invalid", "field_type_money", "unknown_field_type")


def _access_conflict(issue: Issue, w: _Words) -> str:
    """Who can open a screen that shows, adds to or changes data they may not: the use and every role's level are read
    from the Brief (the issue names the screen, the entity and the roles)."""
    screen_id, entity_id, *roles = issue.ids
    screen = next((s for s in w.brief.screens if s.id == screen_id), None)
    use = next((u.use for u in screen.entities if u.entity == entity_id), None) if screen else None
    if use is None or not roles:
        raise _Missing(f"{screen_id} {entity_id}")
    entity = w.entity(entity_id)
    levels = {entity.access.get(r, "none") for r in roles}
    level = next(iter(levels)) if len(levels) == 1 else "mixed"
    if level not in ("none", "view", "create"):
        level = "mixed"  # a level that would allow the use never blocks; say only that it is not allowed
    return w.say(
        "screen_entity_access_conflict",
        roles=w.names_of(roles),
        screen=w.name(screen_id),
        use=w.say(f"use.{use}"),
        entity=w.name(entity_id),
        level=w.say(f"level.{level}"),
    )


def _hint_type(fld: EntityField) -> str:
    """The type a field's own words call for, as ``structure_checks`` finds it (``field_type_hint``)."""
    wanted = set(words_of(f"{fld.key} {fld.name}"))
    for hint in load_structure_patterns().field_hints:
        if fld.type != hint.type and wanted & hint.words:
            return hint.type
    raise _Missing(fld.key)


def _critic(issue: Issue, w: _Words) -> str:
    """The critic's own note (one plain sentence in the person's language), without the finding code and the fact id,
    with every record id it names replaced by the record's name."""
    note = CRITIC_FACT.sub("", CRITIC_CODE.sub("", issue.detail.strip()))

    def named(m: re.Match[str]) -> str:
        try:
            return w.name(m.group(0))
        except _Missing:
            return m.group(0)

    text = RECORD_ID.sub(named, note).strip()
    if not text:
        raise _Missing("note")
    return text


def _render(issue: Issue, w: _Words) -> str | None:
    code, ids = issue.code, issue.ids
    if code in _ONE_RECORD:
        return w.say(code, **{_ONE_RECORD[code]: w.name(ids[0])})
    if code == "screen_entity_access_conflict":
        return _access_conflict(issue, w)
    if code == "screen_near_duplicate":
        return w.say(code, screen=w.name(ids[0]), other=w.name(ids[1]))
    if code == "flow_role_cannot_access_step":
        return w.say(code, role=w.name(ids[2]), flow=w.name(ids[0]), screen=w.name(ids[1]))
    if code in _FIELD_CODES:
        return w.say(code, field=w.field_name(ids[0], ids[1]), entity=w.name(ids[0]))
    if code == "field_type_hint":
        kind = w.say(f"kind.{_hint_type(w.field(ids[0], ids[1]))}")
        return w.say(code, field=w.field_name(ids[0], ids[1]), entity=w.name(ids[0]), kind=kind)
    if code in ("module_too_big", "module_thin"):
        n = sum(1 for s in w.brief.screens if s.module == ids[0])
        return w.say(code, module=w.name(ids[0]), n=str(n))
    if code == "feature_thin":
        n = sum(1 for s in w.brief.screens if ids[0] in s.serves)
        return w.say(code, feature=w.name(ids[0]), n=str(n))
    if code in ("thin_draft", "over_band"):
        if w.band not in ("small", "medium", "large"):
            raise _Missing("band")
        return w.say(code, n=str(len(w.brief.screens)), band=w.t(f"size.{w.band}"))
    if code == "fact_orphan":
        return w.say(code, fact=w.name(ids[0]))
    if code == "rule_unmet":
        return (
            issue.detail or None
        )  # already plain words in the person's language (``structure_rules.yaml``)
    if code == "critic_finding":
        return _critic(issue, w)
    return None


def plain_claim(issue: Issue, brief: Brief, t: Translate, *, band: str = "") -> str:
    """What the person reads for ``issue``: records named by their names from ``brief``, in the language of ``t``.
    ``band`` is the size band the checks ran for (default: the one the Brief recorded). Today's text when the code is
    not known here or a record it names is not in the Brief."""
    fallback = issue.detail or issue.code
    try:
        text = _render(issue, _Words(brief, t, band))
    except (_Missing, IndexError, ValueError):
        return fallback
    return " ".join(text.split()) if text and text.strip() else fallback


__all__ = ["plain_claim", "quoted"]
