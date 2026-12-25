"""``book why <number>``: from any line of the build book back to its origin: the user's words, the package line, the
research find with its page, or Spec's decision with its reason and the call that made it. ``book trace <run>``: the run as
a tree. Both only read files."""

from __future__ import annotations

import re
from collections.abc import Sequence
from typing import Any

from pydantic import BaseModel

from mde_spec_agent.lanes.book.research_in import ResearchIn
from mde_spec_core.book import Book, PackageLine, Sourced
from mde_spec_core.book.trace import TraceLine

_TEXT = (
    "text",
    "what",
    "does",
    "decision",
    "means",
    "happens",
    "case",
    "idea",
    "label",
    "name",
    "title",
    "job",
)
MATCHES = 10


def text_of(rec: BaseModel) -> str:
    """The sentence of a record, whatever its field is called."""
    if isinstance(rec, PackageLine) and rec.case:
        return f"{rec.case}: {rec.text}"
    for name in _TEXT:
        value = getattr(rec, name, "")
        if isinstance(value, str) and value:
            return value
    return ""


def find(book: Book, wanted: str) -> list[tuple[str, BaseModel]]:
    """The record of this number; else records whose number ends with it, or whose sentence holds the words."""
    ids = book.ids()
    wanted = wanted.strip()
    if wanted in ids:
        return [(wanted, ids[wanted])]
    ends = [(k, v) for k, v in ids.items() if k.endswith(f".{wanted}")]
    if ends:
        return ends[:MATCHES]
    low = wanted.lower()
    return [(k, v) for k, v in ids.items() if len(low) > 3 and low in text_of(v).lower()][:MATCHES]


def why(
    book: Book, wanted: str, *, trace: Sequence[TraceLine] = (), research: ResearchIn | None = None
) -> str:
    found = find(book, wanted)
    if not found:
        source = research.source_of(wanted) if research is not None else ""
        return source or f"{wanted}: no record of this book has that number or those words."
    return "\n\n".join(_one(book, k, rec, trace, research) for k, rec in found)


def _one(
    book: Book, number: str, rec: BaseModel, trace: Sequence[TraceLine], research: ResearchIn | None
) -> str:
    out = [f"{number}: {text_of(rec)}"]
    lines = {x.id: x for x in book.lines}
    if isinstance(rec, PackageLine):
        out += _package_line(rec, lines, "  ")
        out += [f"  used in: {', '.join(_used(book, rec.id)) or 'nothing'}"]
        return "\n".join(out)
    if isinstance(rec, Sourced):
        mark = f" (marked {rec.mark} by agent 1)" if rec.mark else ""
        out.append(f"  origin: {rec.origin}{mark}")
        if rec.reason:
            out.append(f"  reason: {rec.reason}")
        if rec.stand_in:
            out.append(f"  until somebody decides: {rec.stand_in}")
        own = book.ids()
        for source in rec.from_lines:
            if source in lines:
                out.append(f"  from the package {source}: {text_of(lines[source])}")
                out += _package_line(lines[source], lines, "    ")
            elif source in own:
                out.append(f"  from this book {source}: {text_of(own[source])}")
            else:
                got = research.source_of(source) if research is not None else ""
                out.append(f"  from research {got or source}")
    else:
        out.append("  origin: written by a call from the records named below")
    out += _made_by(number, trace)
    return "\n".join(out)


def _package_line(x: PackageLine, lines: dict[str, PackageLine], pad: str) -> list[str]:
    out = [f"{pad}agent 1 marked it {x.mark}" + (f": {x.reason}" if x.reason else "")]
    for w in x.words:
        if w in lines:
            out.append(f"{pad}the user said ({w}): “{lines[w].text}”")
    return out


def _used(book: Book, line: str) -> list[str]:
    return [k for k, v in book.ids().items() if isinstance(v, Sourced) and line in v.from_lines][
        :MATCHES
    ]


def _made_by(number: str, trace: Sequence[TraceLine]) -> list[str]:
    """The calls that wrote the record, first to last, or the record it is part of (``SCR-003.total`` is part of
    ``SCR-003``): a screen comes from its worker, and the call for the words may have touched it afterwards."""
    by_id = {x.id: x for x in trace}
    wanted = number
    while True:
        calls: dict[str, TraceLine] = {}  # one per call spec; what it said last counts
        for x in trace:
            if wanted in x.refs:
                call = by_id.get(x.parent, x)
                calls[call.name] = call
        if calls:
            return [f"  {'then changed by' if n else 'made by'}: {_call(c)}" for n, c in enumerate(calls.values())]  # fmt: skip
        if "." not in wanted:
            return ["  made by: code, from the package"] if trace else []
        wanted = wanted.rsplit(".", 1)[0]


def _call(call: TraceLine) -> str:
    about = f" for {', '.join(call.orders[:6])}" if call.orders else ""
    note = ", its fallback" if call.flagged else ""
    step = f", step {call.parent.removeprefix('step:')}" if call.kind == "call" else ""
    return f"{call.name} ({call.id}{step}, round {call.round}{note}){about}"


# -------------------------------------------------------------------------------------------------------------- trace
def _usd(micros: int) -> str:
    return f"USD {micros / 1_000_000:.4f}"


def _line(x: TraceLine) -> str:
    bits = [f"{x.kind} {x.id.removeprefix('step:')} {x.name if x.kind != 'step' else ''}".rstrip()]
    if x.orders:
        shown = ",".join(x.orders[:4]) + (f" +{len(x.orders) - 4}" if len(x.orders) > 4 else "")
        bits.append(f"[{shown}]")
    if x.round > 1:
        bits.append(f"round {x.round}")
    if x.came_out:
        bits.append(f"-> {x.came_out[:110]}")
    extra = [
        f"{x.ms / 1000:.1f}s" if x.ms else "",
        f"{x.tokens_in}/{x.tokens_out} tokens" if x.tokens_in or x.tokens_out else "",
        _usd(x.cost_micros) if x.cost_micros else "",
        "saved before" if x.cached else "",
        "asked again" if x.reask else "",
        "FLAGGED" if x.flagged else "",
    ]
    if any(extra):
        bits.append("(" + ", ".join(e for e in extra if e) + ")")
    if x.error:
        bits.append(f"ERROR {x.error}")
    return "  ".join(bits)


def tree(trace: Sequence[TraceLine]) -> str:
    """Steps in order, their lines under them, sums at the end."""
    children: dict[str, list[TraceLine]] = {}
    for x in trace:
        if x.kind != "step" and x.name != "made":
            children.setdefault(x.parent, []).append(x)
    ids = {x.id for x in trace}
    out: list[str] = []

    def show(x: TraceLine, depth: int) -> None:
        out.append("  " * depth + _line(x))
        for c in children.pop(x.id, []):
            show(c, depth + 1)

    for x in trace:
        if x.kind == "step":
            show(x, 0)
    for parent, group in list(children.items()):
        if parent not in ids:
            out.append(f"under {parent or 'run'}")
            for c in group:
                show(c, 1)
    calls = [x for x in trace if x.kind == "call"]
    paid = [x for x in calls if not x.cached]
    out.append(
        f"{len(calls)} calls, {len(calls) - len(paid)} saved before, {sum(x.reask for x in calls)} asked again, "
        f"{sum(x.flagged for x in calls)} flagged; {sum(x.tokens_in for x in paid)} tokens in, "
        f"{sum(x.tokens_out for x in paid)} out, {_usd(sum(x.cost_micros for x in paid))}"
    )
    return "\n".join(out)


def step_order(name: str) -> tuple[int, str]:
    """For a stable listing of numbers: SCR-003.t2 before SCR-003.t10."""
    m: Any = re.search(r"(\d+)$", name)
    return (int(m[1]) if m else 0, name)
