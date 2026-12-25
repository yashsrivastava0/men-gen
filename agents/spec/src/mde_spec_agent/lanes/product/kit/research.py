"""Reading Research for a call: `pack(research, need_card)` for a need, as plain text lines (untrusted data).

`ctx.research` may be the raw `research.json` mapping, a typed `ResearchView` (compass-intake) or an object that carries
one as `.view` (what `derive.research_adapter` builds). A view is rebuilt into the mapping `pack` reads with everything
`pack` shows (an item's typed `data`, use note and sources; the dossiers whole), so a view and the raw file give the same
lines (RES-01).

A thin or missing Research reads as an empty pack and the call says so, so every research-like claim is marked assumed
(doc 15 3.5). A PARTIAL run is read (RES-02): its unverified items are left out, the lanes it did not cover are named in
GAP and status lines, and the call is told so in a fixed note. A call reads its packs in order, not only the first
(RES-03), as whole lines until its research share of the input cap is used: the least relevant lines (the end of the
order, see `_by_relevance`) are left out first, counted in `ResearchRead.dropped`, and named by title in INDEX lines
where room is left.
"""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from mde_compass_intake import (
    ResearchView,
    is_book,
    numbers_for,
    pack,
    read_research,
    sheet_for,
    short_line,
)
from mde_spec_core.callkit.fusion import input_cap
from mde_spec_core.callkit.prompt import chars_per_token
from mde_spec_core.config import SpecConfig
from mde_spec_core.profiles import ConsumerProfile

from .common import clip
from .slices import CHUNK_CHARS, chunk_lines

RESEARCH_SHARE_OF_INPUT = (
    0.25  # of the call input cap: what the research lines of one call may take
)
PACK_UNIT_CHARS = 4  # `pack` counts characters over four for its token budget
DIGEST_CLAIM_CHARS = 160  # of a digest item's claim
DIGEST_DATA_CHARS = 240  # of a digest item's typed data, rendered as "key: a; b | key: c"
LEFT_OUT_RESERVE = 200  # characters kept free for the line that counts what was left out
BUCKETS = ("lane_decisions", "items", "dossiers", "platform_constraints", "confirm", "conflicts")
# A lane whose own summary rows come before its items (research spec-contract: the integrations lane writes from the
# dossiers; the provider facts behind them follow).
LEAD_BUCKETS = {"integrations": ("dossiers",)}
UNUSABLE = "unverified"  # the evidence label that is never used (R21)
PARTIAL = "partial"
# A fixed note: it goes into the system prompt, so it never holds text from the research file (rule 5).
NOTE_PARTIAL = (
    "Research stopped early (partial): only its verified and single-source findings are below, and what it did not "
    "cover is marked GAP; a single-source finding is never stated as fact, and anything on a gap is marked assumed."
)
# A research book (``research.book.v1``) is read sheet by sheet, not item by item.
NOTE_BOOK = (
    "The research lines are sheets of a research book: how other apps solve this, to take as ideas. They carry no "
    "research id to cite, and what is taken from them is marked assumed."
)


@dataclass
class ResearchRead:
    lines: list[str] = field(default_factory=list)
    ids: list[str] = field(default_factory=list)
    labels: list[str] = field(default_factory=list)  # "RI-1=official"
    thin: bool = True
    note: str = ""
    dropped: int = (
        0  # research lines left out to stay within the call's research share (least relevant first)
    )


def research_view(research: Any) -> ResearchView | None:
    if research is None:
        return None
    if isinstance(research, ResearchView):
        return research
    view = getattr(research, "view", None)
    if isinstance(view, ResearchView):
        return view
    return None


def book_of(research: Any) -> Mapping[str, Any] | None:
    """The research book in whatever ``ctx.research`` holds, or ``None`` for the older research file and for none."""
    view = research_view(research)
    if view is not None:
        return view.book
    return research if isinstance(research, Mapping) and is_book(research) else None


def as_view(research: Any) -> ResearchView | None:
    """A typed view of whatever `ctx.research` holds (a view, an adapter around one, or the raw file)."""
    v = research_view(research)
    if v is None and isinstance(research, Mapping):
        v = read_research(research)
    return v


def _item_row(i: Any) -> dict[str, Any]:
    """One item as the file holds it, for `pack` (which keeps what it shows and drops the empty parts)."""
    return {
        "id": i.id,
        "job": i.job,
        "kind": i.kind,
        "label": i.label,
        "claim": i.claim,
        "use_note": i.use_note,
        "impact": i.impact,
        "confidence": i.confidence,
        "tier": i.tier,
        "flags": list(i.flags),
        "applies_to": [{"kind": a.kind, "id": a.id, "relation": a.relation} for a in i.applies_to],
        "sources": [
            {
                "id": src.id,
                "domain": src.domain,
                "source_class": src.source_class,
                "url": src.url,
                "retrieved_on": src.retrieved_on,
                "published_on": src.published_on,
            }
            for src in i.sources
        ]
        or [{"id": x} for x in i.source_ids],
        "independent_domains": i.independent_domains,
        "evidence": i.evidence,
        "about_region": i.about_region,
        "prevalence": dict(i.prevalence) or None,
        "recency": {"newest_source": i.newest_source} if i.newest_source else {},
        "data": dict(i.data),
        "store": i.store,
        "rank": i.rank,
        **({"evidence_basis": i.evidence_basis} if i.evidence_basis else {}),
    }


def _dossier_row(d: Any) -> dict[str, Any]:
    return {
        "id": d.id,
        "provider": d.provider,
        "capability": d.capability,
        "needs": list(d.needs),
        "official_url": d.official_url,
        "fields": {
            k: {
                "value": f.value,
                "typed": f.typed,
                "values": [dict(v) for v in f.values],
                "item_ids": list(f.item_ids),
                "evidence": f.evidence,
                "null_reason": f.null_reason,
            }
            for k, f in d.fields.items()
        },
        "required": list(d.required),
        "completeness": dict(d.completeness),
        "official_share": d.official_share,
        "item_ids": list(d.item_ids),
        "service_option_ids": list(d.service_option_ids),
        "integrations": list(d.integrations),
    }


def research_mapping(research: Any) -> Mapping[str, Any] | None:
    """The research file as a plain mapping (what `pack` reads), rebuilt from a typed view when that is all we have."""
    if research is None:
        return None
    if isinstance(research, Mapping):
        return research
    raw = getattr(research, "raw", None)
    if isinstance(raw, Mapping):
        return raw
    v = research_view(research)
    if v is None:
        return None
    return {
        "schema": v.schema_name,
        "program_id": v.program_id,
        "brief_hash": v.brief_hash,
        "status": v.status,
        "items": [_item_row(i) for i in v.items],
        "lane_decisions": [
            {
                "id": d.id,
                "lane": d.lane,
                "text": d.text,
                "item_ids": list(d.item_ids),
                "unverified_item_ids": list(d.unverified_item_ids),
                "best_evidence": d.best_evidence or None,
                "gap": dict(d.gap_detail) if d.gap_detail else d.gap,
            }
            for d in v.lane_decisions
        ],
        "dossiers": [_dossier_row(d) for d in v.dossiers],
        "platform_constraints": [
            {
                "item_id": p.item_id,
                "capability": p.capability,
                "platform": p.platform,
                "rule": p.rule,
                "effect_on_build": p.effect_on_build,
                "status": p.status,
                "evidence": p.evidence,
                "domain": p.domain,
            }
            for p in v.platform_constraints
        ],
        "confirm": [
            {
                "item_id": c.item_id,
                "why": c.why,
                "rank": c.rank,
                "group": c.group,
                "class": c.kind,
                "top": c.top,
            }
            for c in v.confirm
        ],
        "conflicts": [
            {"topic": c.topic, "item_ids": list(c.item_ids), "note": c.note} for c in v.conflicts
        ],
        "slices": {lane: {"item_ids": list(ids)} for lane, ids in v.slices.items()},
    }


def is_thin(research: Any) -> bool:
    v = research_view(research)
    if v is not None:
        return v.thin
    return not (isinstance(research, Mapping) and research.get("items"))


def _readable(research: Any) -> tuple[Mapping[str, Any] | None, int | None]:
    """`(mapping a call may read, unverified items left out)`: the mapping is None when there is nothing to read, the
    count is None unless the run is partial. A partial run is read without its unverified items (RES-02); a raw file
    is read when it has items, as before."""
    mapping = research_mapping(research)
    if mapping is None:
        return None, None
    v = research_view(research)
    if not (v.usable() if v is not None else bool(mapping.get("items"))):
        return None, None
    if str(mapping.get("status") or "") != PARTIAL:
        return mapping, None
    every = list(mapping.get("items", []))
    items = [i for i in every if isinstance(i, Mapping) and i.get("evidence") != UNUSABLE]
    return {**mapping, "items": items}, len(every) - len(items)


def _thin_read(research: Any) -> ResearchRead:
    why = (
        "no research was available"
        if research_mapping(research) is None
        else "research is thin or incomplete"
    )
    return ResearchRead(
        note=f"{why}: use the libraries and the Brief only, mark every research-like claim assumed"
    )


def pack_budget(profile: ConsumerProfile, config: SpecConfig) -> int:
    """The `pack` token budget (characters over four): a quarter of the call input cap, converted with the profile's
    characters-per-token factor so a script that costs more tokens per character is not undercounted."""
    tokens = int(input_cap(profile, config) * RESEARCH_SHARE_OF_INPUT)
    return max(500, int(tokens * chars_per_token(profile) / PACK_UNIT_CHARS))


def research_chars(profile: ConsumerProfile, config: SpecConfig) -> int:
    """The research share of one call's input in characters: the most all its research lines together may take."""
    return pack_budget(profile, config) * PACK_UNIT_CHARS


class _Filler:
    """Whole lines in order until the budget is used. The first line that does not fit ends the filling, so what is
    left out is always the least relevant end; a line too long to show whole (over a chunk) is skipped, never cut."""

    def __init__(self, budget: int) -> None:
        self.budget = max(0, budget)
        self.used = 0
        self.lines: list[str] = []
        self.full = False

    def add(self, line: str) -> bool:
        cost = len(line) + 1
        if self.full or len(line) > CHUNK_CHARS:
            return False
        if self.used + cost > self.budget:
            self.full = True
            return False
        self.lines.append(line)
        self.used += cost
        return True


def _row_line(bucket: str, row: Mapping[str, Any]) -> str:
    return f"{bucket.upper()}: " + json.dumps(row, ensure_ascii=False, separators=(",", ":"))


def _index_line(row: Mapping[str, Any]) -> str:
    return f"INDEX {row.get('id')} [{row.get('kind')}, {row.get('evidence')}] {row.get('label')}"


def _left_out_line(n: int) -> str:
    return (
        f"LEFT OUT {n} less relevant research line(s) to stay within this call's input budget; "
        "the titles of left-out items are in INDEX lines where room was left"
    )


def _gap_text(gap: Any) -> str:
    if isinstance(gap, Mapping):
        reason, note = str(gap.get("reason") or ""), str(gap.get("note") or "")
        return f"{reason}: {note}" if reason and note else reason or note
    return str(gap or "")


def _status_line(mapping: Mapping[str, Any], left_out: int) -> str:
    gaps = sorted(
        {
            str(d.get("lane"))
            for d in mapping.get("lane_decisions", [])
            if isinstance(d, Mapping) and d.get("gap") and d.get("lane")
        }
    )
    return (
        f"RESEARCH STATUS partial: {left_out} unverified item(s) left out; "
        f"lanes with a gap: {', '.join(gaps) or '-'}"
    )


def _basis_of(mapping: Mapping[str, Any]) -> dict[str, str]:
    """`evidence_basis` by item id, when a newer Research wrote one (RES-06): shown with the item, never required."""
    return {
        str(i["id"]): str(i["evidence_basis"])
        for i in mapping.get("items", [])
        if isinstance(i, Mapping) and i.get("id") and isinstance(i.get("evidence_basis"), str)
    }


def _by_relevance(
    packs: Sequence[Mapping[str, Any]], lane: str
) -> list[tuple[str, Mapping[str, Any]]]:
    """Every row of every pack (RES-03), most relevant first: the lane's decisions, the lane's own summary rows (the
    dossiers for the integrations lane), the items about the call's own Brief ids, the other aggregates built from the
    selected items (dossiers, platform constraints, confirm entries, conflicts), then the items one hop away and the
    lane's essentials. The end of this order is what a full budget leaves out."""
    rows = {b: [r for p in packs for r in p.get(b, [])] for b in BUCKETS}
    items = rows["items"]
    lead = LEAD_BUCKETS.get(lane, ())
    return [
        *(("lane_decisions", r) for r in rows["lane_decisions"]),
        *((b, r) for b in lead for r in rows[b]),
        *(("items", r) for r in items if r.get("why") == "direct"),
        *((b, r) for b in BUCKETS[2:] if b not in lead for r in rows[b]),
        *(("items", r) for r in items if r.get("why") == "hop"),
        *(("items", r) for r in items if r.get("why") not in ("direct", "hop")),
    ]


def _done(fill: _Filler, dropped: int) -> list[str]:
    if dropped:
        fill.lines.append(_left_out_line(dropped))  # inside the reserve kept free for it
    return fill.lines


def _sheet_index(book: Mapping[str, Any]) -> list[str]:
    """The five things that matter most, then one line for every sheet."""
    summary = book.get("summary")
    lines = [
        f"RESEARCH SUMMARY: {x['text']}"
        for x in (summary if isinstance(summary, list) else [])
        if isinstance(x, Mapping) and x.get("text")
    ]
    parts = [book.get(part) for part in ("features", "journeys", "screens")]
    every = [
        x
        for sheets in parts
        if isinstance(sheets, list)
        for x in sheets
        if isinstance(x, Mapping) and x.get("number")
    ]
    return [*lines, *(f"SHEET {short_line(book, str(x['number']))}" for x in every)]


def _read_book(lines: Sequence[str], budget: int) -> ResearchRead:
    """Whole lines of the book within the research share, the end left out first. Nothing to cite, so no ids."""
    fill = _Filler(budget - LEFT_OUT_RESERVE)
    dropped = sum(1 for line in lines if not fill.add(line))
    shown = _done(fill, dropped)
    if not shown:
        note = "research has nothing for this need: mark every research-like claim assumed"
    else:
        note = NOTE_BOOK
    return ResearchRead(lines=shown, thin=not shown, note=note, dropped=dropped)


def read_for(
    research: Any,
    brief_ids: Sequence[str],
    *,
    lane: str,
    profile: ConsumerProfile,
    config: SpecConfig,
    max_index: int = 60,
) -> ResearchRead:
    """The research for one need, as whole lines within the call's research share. Never raises; thin research is an
    empty read with a note. A research book gives the sheets of the need's numbers, else its summary and sheet list."""
    if (book := book_of(research)) is not None:
        sheets = [sheet_for(book, n) for n in numbers_for(book, sorted(set(brief_ids)))]
        lines = (
            [line for text in sheets for line in text.split("\n")] if sheets else _sheet_index(book)
        )
        return _read_book(lines, research_chars(profile, config))
    mapping, left_out = _readable(research)
    if mapping is None:
        return _thin_read(research)
    partial = left_out is not None
    card = {
        "brief_ids": sorted(set(brief_ids)),
        "lane": lane,
        "token_budget": pack_budget(profile, config),
    }
    result = pack(mapping, card)
    basis = _basis_of(mapping)
    label_of = {
        str(i["id"]): str(i.get("evidence") or UNUSABLE)
        for i in mapping.get("items", [])
        if isinstance(i, Mapping) and i.get("id")
    }
    fill = _Filler(research_chars(profile, config) - LEFT_OUT_RESERVE)
    if left_out is not None:
        fill.add(_status_line(mapping, left_out))
    # citable item ids in the order they are shown: an item, or the items behind a shown dossier's values
    shown: list[str] = []
    left_items: list[Mapping[str, Any]] = []
    dropped = 0
    for bucket, row in _by_relevance(result.get("packs", []), lane):
        if bucket == "items" and str(row.get("id")) in basis:
            row = {**row, "basis": basis[str(row["id"])]}
        if not fill.add(_row_line(bucket, row)):
            dropped += 1
            if bucket == "items":
                left_items.append(row)
            continue
        if bucket == "items" and row.get("id"):
            shown.append(str(row["id"]))
        elif bucket == "dossiers":
            shown += [x for f in row.get("fields", {}).values() for x in f.get("item_ids") or []]
    ids = [x for x in dict.fromkeys(shown) if x in label_of]
    labels = [f"{x}={label_of[x]}" for x in ids]
    fill.full = False  # a title still fits where the content did not
    for row in [*left_items, *result.get("index", [])][:max_index]:
        if not fill.add(_index_line(row)):
            break
    lines = _done(fill, dropped)
    if not lines:
        note = "research has nothing for this need: mark every research-like claim assumed"
    else:
        note = NOTE_PARTIAL if partial else ""
    return ResearchRead(
        lines=lines, ids=ids, labels=labels, thin=not ids, note=note, dropped=dropped
    )


def dossiers_of(research: Any) -> list[Mapping[str, Any]]:
    """Dossier rows (id, provider, capability, needs, integrations) for provider names and the closed list."""
    mapping = research_mapping(research)
    if mapping is None:
        return []
    return [d for d in mapping.get("dossiers", []) if isinstance(d, Mapping)]


def chunks(lines: Sequence[str]) -> list[str]:
    return chunk_lines(lines)


def _flat(value: Any) -> str:
    """A typed-data value as short text: a list joins with "; ", a record joins its non-empty values with "/"."""
    if isinstance(value, Mapping):
        return "/".join(t for t in (_flat(v) for v in value.values()) if t)
    if isinstance(value, (list, tuple)):
        return "; ".join(t for t in (_flat(v) for v in value) if t)
    if value is None or isinstance(value, bool):
        return ""
    return " ".join(str(value).split())


def data_text(data: Mapping[str, Any], limit: int = DIGEST_DATA_CHARS) -> str:
    """An item's typed data as one compact clause, `steps: a; b | exceptions: c`, empty parts skipped (RES-02)."""
    parts = [f"{k}: {t}" for k, v in data.items() if (t := _flat(v))]
    return clip(" | ".join(parts), limit) if parts else ""


def digest(research: Any, *, max_items: int, budget_chars: int | None = None) -> ResearchRead:
    """A short digest of the whole Research for the plan: the lane decisions (gaps named) and the best items by rank,
    each with its typed data in one compact clause; whole lines within `budget_chars` when given, the last ones left
    out first. A research book gives its summary and one line per sheet."""
    if (book := book_of(research)) is not None:
        return _read_book(_sheet_index(book), 10**9 if budget_chars is None else budget_chars)
    mapping, left_out = _readable(research)
    if mapping is None:
        return _thin_read(research)
    partial = left_out is not None
    fill = _Filler((10**9 if budget_chars is None else budget_chars) - LEFT_OUT_RESERVE)
    if left_out is not None:
        fill.add(_status_line(mapping, left_out))
    rows: list[tuple[str, Mapping[str, Any] | None]] = []
    for d in mapping.get("lane_decisions", []):
        if isinstance(d, Mapping):
            gap = f" GAP: {_gap_text(d.get('gap'))}" if d.get("gap") else ""
            rows.append(
                (
                    f"DECISION {d.get('lane')}: {d.get('text')} [{d.get('best_evidence') or '-'}]{gap}",
                    None,
                )
            )
    items = sorted(
        (i for i in mapping.get("items", []) if isinstance(i, Mapping) and i.get("id")),
        key=lambda i: (int(i.get("rank") or 10**9), str(i.get("id"))),
    )[:max_items]
    for i in items:
        extra = data_text(i["data"]) if isinstance(i.get("data"), Mapping) else ""
        rows.append(
            (
                f"ITEM {i['id']} [{i.get('kind')}, {i.get('evidence')}] {i.get('label')}: "
                f"{str(i.get('claim'))[:DIGEST_CLAIM_CHARS]}" + (f" | {extra}" if extra else ""),
                i,
            )
        )
    ids: list[str] = []
    labels: list[str] = []
    dropped = 0
    for line, item in rows:
        if not fill.add(line):
            dropped += 1
            continue
        if item is not None:
            ids.append(str(item["id"]))
            labels.append(f"{item['id']}={item.get('evidence') or 'unverified'}")
    lines = _done(fill, dropped)
    if not lines:
        note = "research has nothing to digest"
    else:
        note = NOTE_PARTIAL if partial else ""
    return ResearchRead(
        lines=lines, ids=ids, labels=labels, thin=not ids, note=note, dropped=dropped
    )
