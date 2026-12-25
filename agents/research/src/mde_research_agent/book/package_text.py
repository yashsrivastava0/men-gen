"""Everything the package says, as one text: what stands there needs no find. The user's own sentences are left out, and so
are the numbers of the records, which are names and no figures."""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from dataclasses import fields, is_dataclass
from typing import Any

from mde_research_agent.intake.pack import Pack

_SKIP = frozenset(
    {"words", "digest", "id", "ref", "mark", "palette", "first_screen", "opens", "to"}
)


def _strings(node: Any, name: str = "") -> Iterator[str]:
    if isinstance(node, str):
        yield node
    elif is_dataclass(node) and not isinstance(node, type):
        for f in fields(node):
            if f.name not in _SKIP or (f.name == "to" and hasattr(node, "when")):
                yield from _strings(getattr(node, f.name), f.name)
    elif isinstance(node, Mapping):
        for value in node.values():
            yield from _strings(value, name)
    elif isinstance(node, (tuple, list)):
        if name == "figures":  # ("3", "days", "a loan") is one saying
            for row in node:
                yield " ".join(x for x in row if x)
            return
        for item in node:
            yield from _strings(item, name)


def package_text(pack: Pack) -> str:
    numbers = set(pack.index())
    return "\n".join(dict.fromkeys(t for t in _strings(pack) if t.strip() and t not in numbers))
