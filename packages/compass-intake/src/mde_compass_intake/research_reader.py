"""Read a Research output (``research.v5``, the ``research.json`` file) into a small typed :class:`ResearchView`.

Spec reads Research through this view and through ``pack(research, need_card)`` (re-exported here). Research may be
complete, partial, skipped or failed (doc 15 section 3.5): a missing, partial or broken file is never an exception, it is
a view with ``thin=True`` and the reasons. A ``partial`` run with items is still ``usable()``: its verified items may be
read, its gaps named (RES-02). Use rules R21 to R28 bind the caller, not this reader: it does not interpret evidence, it
carries it, the item's typed ``data`` and its sources' class and link included (RES-01), so that a view rebuilt into a
mapping packs exactly like the file. Reading is tolerant: an unknown value or an extra key is carried or ignored, never
an error (``evidence_basis`` and newer values are carried when present, RES-06).
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from pydantic import SerializerFunctionWrapHandler, model_serializer

from mde_compass_intake.models import Frozen
from mde_compass_intake.pack import pack
from mde_compass_intake.research_book import is_book, sheet_numbers
from mde_compass_intake.tolerant import m, rows, s, strs

__all__ = [
    "AppliesTo",
    "ConfirmEntry",
    "Conflict",
    "Dossier",
    "DossierField",
    "LaneDecision",
    "Norm",
    "PlatformConstraint",
    "ResearchItem",
    "ResearchSource",
    "ResearchView",
    "pack",
    "read_research",
]

PARTIAL = "partial"  # the research.v5 status of a run that stopped early: its items are kept and may be read


class AppliesTo(Frozen):
    kind: str
    id: str | None = None
    relation: str = ""


class ResearchSource(Frozen):
    """One source of an item, as Research wrote it: the class (``official``, ``blog``, ...) and the link."""

    id: str
    domain: str | None = None
    source_class: str | None = None
    url: str | None = None
    published_on: str | None = None
    retrieved_on: str | None = None


class ResearchItem(Frozen):
    id: str
    job: str = ""
    kind: str = ""
    label: str = ""
    claim: str = ""
    evidence: str = "unverified"  # official | corroborated | single_source | unverified
    tier: str = "default"
    flags: tuple[str, ...] = ()
    applies_to: tuple[AppliesTo, ...] = ()
    rank: int | None = None
    store: str = "main"  # main | appendix
    source_ids: tuple[str, ...] = ()
    # carried whole for the calls (RES-01): what ``pack`` shows of an item, so a rebuilt mapping packs like the file
    use_note: str = ""
    # the typed payload by kind (steps, exceptions, fields, states, ...), as written
    data: dict[str, Any] = {}
    sources: tuple[ResearchSource, ...] = ()
    impact: str | None = None
    confidence: str | float | None = None
    independent_domains: int | None = None
    prevalence: dict[str, Any] = {}  # {seen_in, of, level} or empty
    newest_source: str | None = None
    about_region: str | None = None
    evidence_basis: str | None = None  # optional, newer Research (RES-06): why the label was given


class LaneDecision(Frozen):
    id: str
    lane: str = ""
    text: str = ""
    item_ids: tuple[str, ...] = ()
    unverified_item_ids: tuple[str, ...] = ()
    best_evidence: str = ""
    # the gap as text (its note, else its reason), set exactly when the decision has one; ``gap_detail`` is the
    # object as written (``{reason, note}``), empty when the file held plain text
    gap: str | None = None
    gap_detail: dict[str, str] = {}


class DossierField(Frozen):
    value: Any = None
    null_reason: str | None = None  # an explicit unknown: "not stated", never a guess
    evidence: str | None = None
    item_ids: tuple[str, ...] = ()
    typed: Any = None  # the typed value (money, limits), as written
    # every value with its item, kept when there are several or a conflict
    values: tuple[dict[str, Any], ...] = ()


class Dossier(Frozen):
    id: str
    provider: str = ""
    capability: str = ""
    integrations: tuple[str, ...] = ()
    needs: tuple[str, ...] = ()
    item_ids: tuple[str, ...] = ()
    fields: dict[str, DossierField] = {}
    official_url: str | None = None
    required: tuple[str, ...] = ()  # the fields the contract asks for
    completeness: dict[str, Any] = {}  # {filled, required, share, ...} as written
    official_share: float | None = None
    service_option_ids: tuple[str, ...] = ()


class PlatformConstraint(Frozen):
    item_id: str
    capability: str = ""
    platform: str = ""
    rule: str = ""
    effect_on_build: str | None = None
    status: str | None = None
    evidence: str = ""
    domain: str = ""


class ConfirmEntry(Frozen):
    item_id: str
    why: str = ""
    rank: int | None = None
    group: str = ""
    kind: str = ""  # the entry's ``class`` (money, legal, ...)
    top: bool = False


class Conflict(Frozen):
    topic: str = ""
    item_ids: tuple[str, ...] = ()
    note: str = ""


class Norm(Frozen):
    area: str = ""
    key: str = ""
    label: str = ""
    item_ids: tuple[str, ...] = ()
    matches_brief: str | None = None
    prevalence: dict[str, Any] = {}
    recency: dict[str, Any] = {}


class ResearchView(Frozen):
    thin: bool = True
    thin_reasons: tuple[str, ...] = ()
    thin_lanes: tuple[str, ...] = ()  # slices with no item, lanes whose decision carries a gap
    schema_name: str = ""
    status: str = ""
    program_id: str = ""
    brief_hash: str = ""
    profile: dict[str, Any] = {}
    lane_decisions: tuple[LaneDecision, ...] = ()
    dossiers: tuple[Dossier, ...] = ()
    platform_constraints: tuple[PlatformConstraint, ...] = ()
    compliance_register: tuple[
        dict[str, Any], ...
    ] = ()  # [{country, regimes: [{regime, entries: [...]}]}], as written
    confirm: tuple[ConfirmEntry, ...] = ()
    conflicts: tuple[Conflict, ...] = ()
    items: tuple[ResearchItem, ...] = ()
    norms: tuple[Norm, ...] = ()
    slices: dict[str, tuple[str, ...]] = {}
    # the whole file when it is a research book (``research_book.py`` reads it); absent otherwise, also in a dump
    book: dict[str, Any] | None = None

    @model_serializer(mode="wrap")
    def _without_an_empty_book(self, handler: SerializerFunctionWrapHandler) -> dict[str, Any]:
        out: dict[str, Any] = handler(self)
        if out.get("book") is None:
            out.pop("book", None)
        return out

    def is_for(self, brief_hash: str) -> bool:
        """Was this research made for that Brief (``brief_hash``)? A view with no hash is not."""
        return bool(self.brief_hash) and self.brief_hash == brief_hash

    @property
    def partial(self) -> bool:
        """A run that stopped early but holds items: thin as a whole, yet its verified items may be read (RES-02)."""
        return self.status == PARTIAL and bool(self.items)

    def usable(self) -> bool:
        """May a call read this view's items? A complete view, or a partial one (its gaps named, unverified items left out)."""
        return not self.thin or self.partial

    def gaps(self) -> tuple[LaneDecision, ...]:
        """The lane decisions that carry a gap: nothing usable informs them (RES-04)."""
        return tuple(d for d in self.lane_decisions if d.gap)


def _int(value: Any) -> int | None:
    return value if isinstance(value, int) and not isinstance(value, bool) else None


def _opt(value: Any) -> str | None:
    return s(value) or None


def _confidence(value: Any) -> str | float | None:
    if isinstance(value, str):
        return value.strip() or None
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value)
    return None


def _prevalence(value: Any) -> dict[str, Any]:
    """``{seen_in, of, level}`` as written, or empty when a part is missing (``pack`` reads all three)."""
    p = m(value)
    return dict(p) if all(p.get(k) is not None for k in ("seen_in", "of", "level")) else {}


def _source(r: Mapping[str, Any]) -> ResearchSource:
    return ResearchSource(
        id=s(r.get("id")),
        domain=_opt(r.get("domain")),
        source_class=_opt(r.get("source_class")),
        url=_opt(r.get("url")),
        published_on=_opt(r.get("published_on")),
        retrieved_on=_opt(r.get("retrieved_on")),
    )


def _gap(value: Any) -> tuple[str | None, dict[str, str]]:
    """A decision's gap: an object ``{reason, note}`` (research.v5) or plain text (older files and tests)."""
    if isinstance(value, Mapping):
        detail = {str(k): s(v) for k, v in value.items() if s(v)}
        text = detail.get("note") or detail.get("reason") or next(iter(detail.values()), "")
        return (text or None), detail
    return (s(value) or None), {}


def _item(r: Mapping[str, Any]) -> ResearchItem:
    sources = tuple(_source(x) for x in rows(r.get("sources"), "id"))
    return ResearchItem(
        id=str(r["id"]),
        job=s(r.get("job")),
        kind=s(r.get("kind")),
        label=s(r.get("label")),
        claim=s(r.get("claim")),
        evidence=s(r.get("evidence")) or "unverified",
        tier=s(r.get("tier")) or "default",
        flags=strs(r.get("flags")),
        applies_to=tuple(
            AppliesTo(
                kind=s(a.get("kind")), id=s(a.get("id")) or None, relation=s(a.get("relation"))
            )
            for a in rows(r.get("applies_to"), "kind")
        ),
        rank=_int(r.get("rank")),
        store="appendix" if r.get("store") == "appendix" else "main",
        source_ids=tuple(x.id for x in sources),
        use_note=s(r.get("use_note")),
        data=dict(m(r.get("data"))),
        sources=sources,
        impact=_opt(r.get("impact")),
        confidence=_confidence(r.get("confidence")),
        independent_domains=_int(r.get("independent_domains")),
        prevalence=_prevalence(r.get("prevalence")),
        newest_source=_opt(m(r.get("recency")).get("newest_source")),
        about_region=_opt(r.get("about_region")),
        evidence_basis=_opt(r.get("evidence_basis")),
    )


def _decision(r: Mapping[str, Any]) -> LaneDecision:
    gap, detail = _gap(r.get("gap"))
    return LaneDecision(
        id=str(r["id"]),
        lane=s(r.get("lane")),
        text=s(r.get("text")),
        item_ids=strs(r.get("item_ids")),
        unverified_item_ids=strs(r.get("unverified_item_ids")),
        best_evidence=s(r.get("best_evidence")),
        gap=gap,
        gap_detail=detail,
    )


def _dossier(r: Mapping[str, Any]) -> Dossier:
    fields: dict[str, DossierField] = {}
    for key, f in m(r.get("fields")).items():
        fm = m(f)
        fields[str(key)] = DossierField(
            value=fm.get("value"),
            null_reason=s(fm.get("null_reason")) or None,
            evidence=s(fm.get("evidence")) or None,
            item_ids=strs(fm.get("item_ids")),
            typed=fm.get("typed"),
            values=tuple(dict(v) for v in rows(fm.get("values"))),
        )
    share = r.get("official_share")
    return Dossier(
        id=str(r["id"]),
        provider=s(r.get("provider")),
        capability=s(r.get("capability")),
        integrations=strs(r.get("integrations")),
        needs=strs(r.get("needs")),
        item_ids=strs(r.get("item_ids")),
        fields=fields,
        official_url=_opt(r.get("official_url")),
        required=strs(r.get("required")),
        completeness=dict(m(r.get("completeness"))),
        official_share=float(share)
        if isinstance(share, (int, float)) and not isinstance(share, bool)
        else None,
        service_option_ids=strs(r.get("service_option_ids")),
    )


def _book_view(book: Mapping[str, Any]) -> ResearchView:
    status = s(book.get("status"))
    reasons: list[str] = []
    if status != "complete":
        reasons.append(f"research status is {status or 'missing'}, not complete")
    if not sheet_numbers(book):
        reasons.append("the research book has no sheet")
    return ResearchView(
        thin=bool(reasons),
        thin_reasons=tuple(reasons),
        schema_name=s(book.get("schema")),
        status=status,
        program_id=s(book.get("program_id")),
        brief_hash=s(book.get("brief_hash")),
        book=dict(book),
    )


def read_research(research: Any) -> ResearchView:
    """A typed view of a research file. Never raises: anything that is not a usable research file is a thin view."""
    if not isinstance(research, Mapping):
        return ResearchView(thin=True, thin_reasons=("research is missing or not an object",))
    if is_book(research):
        return _book_view(research)
    items = tuple(_item(r) for r in rows(research.get("items"), "id"))
    decisions = tuple(_decision(r) for r in rows(research.get("lane_decisions"), "id"))
    slices = {
        str(lane): strs(m(body).get("item_ids")) for lane, body in m(research.get("slices")).items()
    }
    status = s(research.get("status"))
    reasons: list[str] = []
    if status != "complete":
        reasons.append(f"research status is {status or 'missing'}, not complete")
    if not items:
        reasons.append("research has no items")
    thin_lanes = sorted(
        {lane for lane, ids in slices.items() if not ids}
        | {d.lane for d in decisions if d.gap and d.lane}
    )
    return ResearchView(
        thin=bool(reasons),
        thin_reasons=tuple(reasons),
        thin_lanes=tuple(thin_lanes),
        schema_name=s(research.get("schema")),
        status=status,
        program_id=s(research.get("program_id")),
        brief_hash=s(research.get("brief_hash")),
        profile=dict(m(research.get("profile"))),
        lane_decisions=decisions,
        dossiers=tuple(_dossier(r) for r in rows(research.get("dossiers"), "id")),
        platform_constraints=tuple(
            PlatformConstraint(
                item_id=str(r["item_id"]),
                capability=s(r.get("capability")),
                platform=s(r.get("platform")),
                rule=s(r.get("rule")),
                effect_on_build=s(r.get("effect_on_build")) or None,
                status=s(r.get("status")) or None,
                evidence=s(r.get("evidence")),
                domain=s(r.get("domain")),
            )
            for r in rows(research.get("platform_constraints"), "item_id")
        ),
        compliance_register=tuple(dict(r) for r in rows(research.get("compliance_register"))),
        confirm=tuple(
            ConfirmEntry(
                item_id=str(r["item_id"]),
                why=s(r.get("why")),
                rank=_int(r.get("rank")),
                group=s(r.get("group")),
                kind=s(r.get("class")),
                top=bool(r.get("top")),
            )
            for r in rows(research.get("confirm"), "item_id")
        ),
        conflicts=tuple(
            Conflict(
                topic=s(r.get("topic")), item_ids=strs(r.get("item_ids")), note=s(r.get("note"))
            )
            for r in rows(research.get("conflicts"))
        ),
        items=items,
        norms=tuple(
            Norm(
                area=s(r.get("area")),
                key=s(r.get("key")),
                label=s(r.get("label")),
                item_ids=strs(r.get("item_ids")),
                matches_brief=s(r.get("matches_brief")) or None,
                prevalence=dict(m(r.get("prevalence"))),
                recency=dict(m(r.get("recency"))),
            )
            for r in rows(research.get("norms"))
        ),
        slices=slices,
    )
