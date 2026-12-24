"""The run as a tree: steps with their time and counts, and the searches that brought nothing."""

from __future__ import annotations

from collections import Counter, defaultdict
from collections.abc import Iterable
from pathlib import Path

from mde_research_agent.book.print_md import clean
from mde_research_agent.book.trail_notes import Notes, load_notes, load_trace
from mde_research_agent.domain.book_work import SearchNote, TraceLine

_PLURAL = {
    "search": "searches",
    "page": "pages",
    "picture": "pictures",
    "call": "calls",
    "step": "steps",
}


def _money(micros: int) -> str:
    return f"${micros / 1_000_000:.4f}"


def _totals(lines: Iterable[TraceLine]) -> str:
    """Counts of searches, pages, pictures, calls, tokens, cost, saved answers and errors."""
    lines = list(lines)
    kinds = Counter(x.kind for x in lines)
    bits = [
        f"{kinds[k]} {_PLURAL[k] if kinds[k] != 1 else k}"
        for k in ("search", "page", "picture", "call")
        if kinds[k]
    ]
    tokens = sum(x.tokens_in + x.tokens_out for x in lines)
    if tokens:
        bits.append(f"{tokens} tokens")
    cost = sum(x.cost_micros for x in lines)
    if cost:
        bits.append(_money(cost))
    saved = sum(x.saved for x in lines)
    if saved:
        bits.append(f"{saved} from the folder")
    errors = sum(bool(x.error) for x in lines)
    if errors:
        bits.append(f"{errors} errors")
    return ", ".join(bits)


def _below(children: dict[str, list[TraceLine]], line: TraceLine) -> list[TraceLine]:
    out: list[TraceLine] = []
    for child in children.get(line.id, []):
        out.append(child)
        out += _below(children, child)
    return out


def _render(children: dict[str, list[TraceLine]], line: TraceLine, depth: int) -> list[str]:
    pad = "  " * depth
    under = _below(children, line)
    totals = _totals(under)
    out = [
        f"{pad}{line.kind} {clean(line.name)} {line.ms / 1000:.1f}s"
        + (f" ({totals})" if totals else "")
    ]
    if line.error:
        out.append(f"{pad}  ERROR {clean(line.error)}")
    groups: Counter[tuple[str, str]] = Counter()
    for child in children.get(line.id, []):
        if child.kind in ("run", "step") or child.id in children:
            out += _render(children, child, depth + 1)
        elif child.kind == "note":
            out.append(f"{pad}  note {clean(child.name)}: {clean(child.gives)}")
        else:
            groups[(child.kind, child.name)] += 1
            if child.error:
                out.append(
                    f"{pad}  ERROR in {child.kind} {clean(child.name)}: {clean(child.error)}"
                )
    out += [f"{pad}  {kind} {clean(name)} x{n}" for (kind, name), n in groups.items()]
    return out


def waste(notes: Notes) -> dict[str, dict[str, int]]:
    """Per search family: searches, those of which no page was used, those that gave no find, repeats of the same pages."""
    used_by: defaultdict[str, int] = defaultdict(int)
    for f in notes.finds.values():
        used_by[f.search] += 1
    out: dict[str, dict[str, int]] = {}
    seen: set[str] = set()
    for s in sorted(notes.searches.values(), key=lambda s: s.id):
        row = out.setdefault(
            s.family, {"searches": 0, "no_page_used": 0, "no_find": 0, "same_pages": 0}
        )
        row["searches"] += 1
        if not any(h.used for h in s.hits):
            row["no_page_used"] += 1
        elif not (s.finds or used_by.get(s.id)):
            row["no_find"] += 1
        urls = {h.url for h in s.hits}
        if urls and urls <= seen:
            row["same_pages"] += 1
        seen |= urls
    return out


def _waste_text(searches: list[SearchNote], notes: Notes) -> list[str]:
    if not searches:
        return []
    out = ["", "Where searches were wasted, by family:"]
    for family, row in sorted(waste(notes).items()):
        out.append(
            f"  {clean(family)}: {row['searches']} searches, {row['no_page_used']} with no page used, "
            f"{row['no_find']} with pages but no find, {row['same_pages']} that only showed pages seen before"
        )
    return out


def tree(run: Path) -> str:
    """The run with times and counts, and where searches were wasted."""
    lines = load_trace(run)
    if not lines:
        return f"no trace in {run}"
    known = {x.id for x in lines}
    children: dict[str, list[TraceLine]] = defaultdict(list)
    for x in lines:
        children[x.parent if x.parent in known else ""].append(x)
    out = [f"Run {run.name}: {len(lines)} trace lines. All: {_totals(lines)}", ""]
    loose: Counter[tuple[str, str]] = Counter()
    for top in children[""]:
        if top.kind in ("run", "step") or top.id in children:
            out += _render(children, top, 0)
        elif top.kind == "note":
            out.append(f"note {clean(top.name)}: {clean(top.gives)}")
        else:
            loose[(top.kind, top.name)] += 1
            if top.error:
                out.append(f"ERROR in {top.kind} {clean(top.name)}: {clean(top.error)}")
    out += [f"{kind} {clean(name)} x{n}" for (kind, name), n in loose.items()]
    notes = load_notes(run)
    out += _waste_text(list(notes.searches.values()), notes)
    return "\n".join(out)
