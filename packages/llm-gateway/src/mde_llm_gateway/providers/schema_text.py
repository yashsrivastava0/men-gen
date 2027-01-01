"""A strict schema for a model whose host takes fewer schema keywords, or none at all (used by several providers)."""

from __future__ import annotations

import json
import re
from collections.abc import Mapping
from typing import cast

# Schema keywords some vendors reject (a 400 would lose the whole call). They are removed from the
# PROVIDER schema only and written into the field's description instead, so the model still sees the
# constraint; the gateway re-validates every output locally with the Pydantic model.
_DROPPED_KEYWORDS = (
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "multipleOf",
    "minLength",
    "maxLength",
    "maxItems",
    "uniqueItems",
    "pattern",
)
_FORMATS = {"date-time", "time", "date", "duration", "email", "hostname", "ipv4", "ipv6", "uuid"}
SCHEMA_LISTS = ("anyOf", "oneOf", "allOf")
SCHEMA_MAPS = ("properties", "$defs", "definitions")


def relaxed(node: Mapping[str, object]) -> dict[str, object]:
    """``node`` without bounds, patterns and a ``minItems`` above 1: they are said in the description instead.

    Property NAMES are never touched (a field called ``pattern`` is a field).
    """
    out: dict[str, object] = {}
    hints: list[str] = []
    for key, value in node.items():
        if key in _DROPPED_KEYWORDS:
            hints.append(f"{key} {value}")
        elif key == "minItems":
            if value in (0, 1):
                out[key] = value
            else:
                hints.append(f"minItems {value}")
        elif key == "format":
            if value in _FORMATS:
                out[key] = value
        elif key in SCHEMA_MAPS and isinstance(value, dict):
            out[key] = {
                str(name): _relaxed_value(sub)
                for name, sub in cast("dict[str, object]", value).items()
            }
        elif key in SCHEMA_LISTS and isinstance(value, list):
            out[key] = [_relaxed_value(sub) for sub in cast("list[object]", value)]
        elif key == "items":
            out[key] = _relaxed_value(value)
        else:
            out[key] = value
    if hints:
        note = "Constraints: " + "; ".join(hints) + "."
        description = out.get("description")
        out["description"] = f"{description} {note}" if isinstance(description, str) else note
    return out


def _relaxed_value(value: object) -> object:
    return relaxed(cast("dict[str, object]", value)) if isinstance(value, dict) else value


_PROMPTED_JSON = (
    "Answer with ONE JSON document and nothing else: no prose, no markdown fence. It must be valid for this "
    "JSON Schema, with every property present (use null where the schema allows null and you have no value):\n"
    "{schema}"
)
_FENCE = re.compile(r"^\s*```(?:json)?\s*(.*?)\s*```\s*$", re.DOTALL | re.IGNORECASE)


def with_schema(system: str, schema: Mapping[str, object]) -> str:
    """The instructions, and after them the schema in words."""
    text = json.dumps(schema, ensure_ascii=False, separators=(",", ":"))
    return (system + "\n\n" if system else "") + _PROMPTED_JSON.format(schema=text)


def unfence_json(text: str) -> str:
    """A JSON document out of a reply that may be wrapped in a markdown fence or in a sentence (no change if it already
    parses, or if no document can be found)."""
    try:
        json.loads(text)
        return text
    except ValueError:
        pass
    fenced = _FENCE.match(text)
    candidate = fenced.group(1) if fenced else text
    start, end = candidate.find("{"), candidate.rfind("}")
    if start != -1 and end > start:
        candidate = candidate[start : end + 1]
    try:
        json.loads(candidate)
    except ValueError:
        return text
    return candidate
