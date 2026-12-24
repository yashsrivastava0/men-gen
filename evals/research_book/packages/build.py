"""Turn a compact package (YAML) into the export agent 1 hands over: ``uv run python -m evals.research_book.packages.build``.

The compact form keeps the names of agent 1's own model (``mde_compass.domain.package.Package``) and saves the ceremony:

* a line may be a plain string: it is a guess; ``said: text`` and ``usual: text`` set the mark (``said`` gets word U01);
* a list of lines, steps or actions may be a list of strings (a step may be ``S02: text``, an action ``text -> what follows``,
  or ``text -> what follows -> S03``);
* everything left out takes the default of the model; ``last`` is counted.

The result is checked by agent 1's own model, so a mock package can never drift from what Compass really writes.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections.abc import Mapping
from pathlib import Path
from typing import Any, get_args, get_origin

import yaml
from pydantic import BaseModel

from mde_compass.domain import package as pk

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT: dict[str, Path] = {
    "tool-shed": ROOT / "agents/research/tests/fixtures/book/tool-shed.json",
    "choir": HERE / "choir.json",
}
_MARK = re.compile(r"^(said|usual|open): ")
_STEP = re.compile(r"^(S\d+): ")


def _line(value: str) -> dict[str, Any]:
    m = _MARK.match(value)
    mark = m[1] if m else "guess"
    text = value[m.end() :] if m else value
    return {"text": text, "mark": mark, "words": ["U01"] if mark == "said" else []}


def _expand(shape: Any, value: Any) -> Any:
    """Bring a compact value into the shape of a model field."""
    args = get_args(shape)
    if get_origin(shape) is list and isinstance(value, list):
        return [_expand(args[0], v) for v in value]
    if type(None) in args:
        return (
            None if value is None else _expand(next(a for a in args if a is not type(None)), value)
        )
    if not (isinstance(shape, type) and issubclass(shape, BaseModel)):
        return value
    if isinstance(value, str):
        if issubclass(shape, pk.PathStep):
            m = _STEP.match(value)
            return {"text": value[m.end() :] if m else value, "screen": m[1] if m else ""}
        if issubclass(shape, pk.ScreenAction):
            parts = [p.strip() for p in value.split(" -> ")]
            return dict(zip(("text", "follows", "to"), parts, strict=False))
        if issubclass(shape, pk.LookChoice):
            line = _line(value)
            return {"label": line.pop("text"), **line}
        if issubclass(shape, pk.Line):
            return _line(value)
        raise ValueError(f"{shape.__name__} cannot be written as a string: {value[:60]}")
    if isinstance(value, Mapping):
        fields = shape.model_fields
        unknown = set(value) - set(fields)
        if unknown:
            raise ValueError(f"{shape.__name__} has no {sorted(unknown)}")
        out = {k: _expand(fields[k].annotation, v) for k, v in value.items()}
        if "words" in fields and out.get("mark") == "said" and not out.get("words"):
            out["words"] = ["U01"]
        return out
    return value


def package(compact: Mapping[str, Any]) -> pk.Package:
    out = pk.Package.model_validate(_expand(pk.Package, {"written": True, **compact}))
    for record in out.records():
        m = pk.PACKAGE_ID_RE.match(record.id)
        if m:
            out.last[m["kind"]] = max(out.last.get(m["kind"], 0), int(m["n"]))
    return out


def export(name: str, compact: Mapping[str, Any]) -> dict[str, Any]:
    """The parts of a format-2 export the later agents read; the older sections of the Brief stay empty."""
    pack = package(compact)
    body = pack.model_dump(mode="json")
    raw = json.dumps(body, sort_keys=True, ensure_ascii=False).encode("utf-8")
    digest = hashlib.sha256(raw).hexdigest()
    session = f"ses_mock_{name.replace('-', '_')}"
    return {
        "export": {
            "format": "compass-full-output",
            "format_version": 2,
            "exported_at": "2026-12-01T09:00:00+00:00",
            "session_id": session,
            "brief_version": 1,
            "brief_hash": digest,
        },
        "session": {"id": session, "tenant_id": "mock", "user_id": "mock", "state": "APPROVED"},
        "brief": {
            "version": 1,
            "meta": {"language": pack.language},
            "idea": {"summary": pack.app.sentence.text, "problem": pack.app.problem.text},
            "package": body,
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=(__doc__ or "").splitlines()[0])
    parser.add_argument("name", nargs="*", help=f"default: every package ({', '.join(OUT)})")
    names = [n for n in parser.parse_args().name if n in OUT] or list(OUT)
    for name in names:
        source = HERE / f"{name}.yaml"
        if not source.is_file():
            continue
        data = export(name, yaml.safe_load(source.read_text(encoding="utf-8")))
        text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
        OUT[name].parent.mkdir(parents=True, exist_ok=True)
        OUT[name].write_text(text, encoding="utf-8")
        sys.stdout.write(f"{name}: {OUT[name].relative_to(ROOT)}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
