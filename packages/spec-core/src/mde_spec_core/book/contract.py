"""``routes.json`` and ``contract.yaml`` (OpenAPI 3.1), printed from the records.

Both are read by programs: the app imports the route table as it is, and a server or a test client is made from the contract.
They also hold for a part of a book (a portion of the build gets only the calls it needs): a thing that is not there is
described in words instead of being pointed at.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from typing import Any

from mde_spec_core.contract import dump_yaml

from .book import Book
from .spelling import values_of
from .works import DataField, Operation, OpError, Thing, Value

Schema = dict[str, Any]
ERROR = "CallError"
_BODY = ("POST", "PUT", "PATCH")
_STATUS = {
    401: "Not signed in",
    403: "Not allowed",
    404: "Not found",
    409: "Not possible now",
    410: "Gone",
    422: "A value is missing or wrong",
    429: "Too many tries",
}
_PLAIN: dict[str, Schema] = {
    "id": {"type": "string"},
    "text": {"type": "string"},
    "whole_number": {"type": "integer"},
    "decimal": {"type": "number"},
    "money": {"type": "integer", "description": "in the smallest unit"},
    "yes_no": {"type": "boolean"},
    "choice": {"type": "string"},
    "date": {"type": "string", "format": "date"},
    "time": {"type": "string", "pattern": r"^([01]\d|2[0-3]):[0-5]\d$"},
    "moment": {"type": "string", "format": "date-time", "description": "with its time zone"},
    "phone_number": {"type": "string", "pattern": r"^\+[1-9]\d{6,14}$"},
    "email": {"type": "string", "format": "email"},
    "picture": {
        "type": "string",
        "description": "sent: the id its upload gave; in an answer: the address to load it from",
    },
    "file": {
        "type": "string",
        "description": "sent: the id its upload gave; in an answer: the address to load it from",
    },
    "place": {
        "type": "object",
        "required": ["latitude", "longitude"],
        "properties": {
            "latitude": {"type": "number", "minimum": -90, "maximum": 90},
            "longitude": {"type": "number", "minimum": -180, "maximum": 180},
            "address": {"type": "string"},
        },
    },
    "link": {"type": "string", "format": "uri"},
    "reference": {"type": "string"},
    "list": {},
}


# ------------------------------------------------------------------------------------------------------------- routes
def routes_json(book: Book) -> str:
    """The route table of the app, ready to import."""
    messages: dict[str, list[dict[str, Any]]] = {}
    for m in book.messages:
        if m.opens:
            pairs = (v.partition("=") for v in m.with_values)
            values = {name.strip(): source.strip() for name, _, source in pairs}
            messages.setdefault(m.opens, []).append({"message": m.id, "values": values})
    routes = [
        {
            "screen": r.id,
            "name": r.name,
            "path": r.path,
            "params": [p.model_dump(mode="json") for p in r.needs],
            "works_on": r.works_on,
            "who": r.who,
            "sign_in": r.sign_in,
            "not_allowed": r.not_allowed,
            "when_missing": r.when_missing,
            "back": r.back,
            "after_leaving": r.after_leaving,
            "opened_by_messages": messages.get(r.id, []),
        }
        for r in book.routes
    ]
    people = [
        {"id": p.id, "name": p.name, "first_screen": p.first_screen, "main_places": p.main_places}
        for p in book.people
    ]
    table = {"version": 1, "people": people, "routes": routes}
    return json.dumps(table, ensure_ascii=False, indent=1) + "\n"


# ------------------------------------------------------------------------------------------------------ server calls
def openapi_yaml(book: Book) -> str:
    return dump_yaml(openapi(book))


def openapi(book: Book) -> dict[str, Any]:
    """The contract of the server as one OpenAPI 3.1 document."""
    paths: dict[str, dict[str, Any]] = {}
    for o in book.operations:
        paths.setdefault(o.path, {}).setdefault(o.method.lower(), _call(book, o))
    codes = {e.code: e.when for o in book.operations for e in o.errors}
    components: dict[str, Any] = {"schemas": {**{t.name: _thing(book, t) for t in book.things}, ERROR: _error(codes)}}  # fmt: skip
    if any(o.sign_in for o in book.operations):
        components["securitySchemes"] = {"session": {"type": "http", "scheme": "bearer"}}
    return {
        "openapi": "3.1.0",
        "info": {"title": book.meta.name or "App", "version": "1"},
        "paths": paths,
        "components": components,
    }


def _said(schema: Schema, *more: str) -> Schema:
    """The schema with these sentences behind its own description."""
    texts = [schema.get("description", ""), *more]
    text = ". ".join(t.strip().rstrip(".") for t in texts if t and t.strip())
    return {**schema, "description": text} if text else dict(schema)


def _pointer(name: str) -> Schema:
    return {"$ref": f"#/components/schemas/{name}"}


# ---- things
def _field(book: Book, f: DataField) -> Schema:
    schema = dict(_PLAIN[f.type])
    known = f.refers_to in {t.name for t in book.things}
    if f.type == "choice" and f.choices:
        schema["enum"] = list(f.choices)
    if f.type == "reference" and f.refers_to:
        schema["x-refers-to"] = f.refers_to
        schema["description"] = f"number of a record of {f.refers_to}"
    if f.type == "list":
        inside = _pointer(f.refers_to) if known else {}
        schema = {"type": "array", "items": inside}
    elif f.many:
        schema = {"type": "array", "items": schema}
    worked = f"Worked out: {f.formula}" if f.formula else ""
    unit = f"In {f.unit}" if f.unit and f.type != "money" else ""
    schema = _said(schema, f.means, unit, f.limits, worked)
    if f.written_by.strip().lower().startswith("server") or f.formula:
        schema["readOnly"] = True
    return schema


def _thing(book: Book, t: Thing) -> Schema:
    out: Schema = {
        "type": "object",
        "description": t.means or t.label,
        "properties": {f.name: _field(book, f) for f in t.fields},
        "x-thing": t.id,
    }
    if required := [f.name for f in t.fields if f.required]:
        out["required"] = required
    return out


# ---- values of a call
def _value(book: Book, v: Value, rows: Sequence[Value]) -> Schema:
    """One value. ``Item.id`` on a value of type reference is the whole record; values inside it stand beside its fields."""
    head, _, last = v.ref.partition(".")
    thing = book.thing(head) if head else None
    field = next((f for f in thing.fields if f.name == last), None) if thing else None
    inside = [x for x in rows if x.of == v.name and x.name != v.name]
    if thing is not None and v.type in ("reference", "list") and last in ("", "id"):
        schema = _pointer(thing.name)
        if inside:
            schema = {"allOf": [schema, _record(book, inside, rows)]}
    elif inside:
        schema = _record(book, inside, rows)
    elif field is not None:
        schema = _field(book, field.model_copy(update={"many": False}))
        schema.pop("readOnly", None)  # whether it is written is said by the call, not by the thing
        if schema.get("type") == "array":
            return _said(schema, v.means)
    else:
        schema = dict(_PLAIN[v.type])
    if v.many or v.type == "list":
        schema = {"type": "array", "items": schema}
    return _said(schema, v.means)


def _record(book: Book, mine: Sequence[Value], rows: Sequence[Value]) -> Schema:
    out: Schema = {"type": "object", "properties": {v.name: _value(book, v, rows) for v in mine}}
    if required := [v.name for v in mine if v.required]:
        out["required"] = required
    return out


def _file(schema: Schema) -> Schema:
    return {**schema, "type": "string", "contentMediaType": "application/octet-stream"}


# ---- one call
def _call(book: Book, o: Operation) -> dict[str, Any]:
    in_path = values_of(o.path)
    top = [v for v in o.ins if not v.of and v.name not in in_path]
    by_name = {v.name: v for v in o.ins if not v.of}
    out: dict[str, Any] = {
        "operationId": o.name,
        "summary": o.does or o.name,
        "security": [{"session": []}] if o.sign_in else [],
        "x-screens": o.screens,
    }
    facts = [
        ("Who", ", ".join(p.name for p in book.people if p.id in o.who)),
        ("Whose records", o.whose),
        ("A second same call", o.second_call),
        ("All or nothing", o.all_or_nothing),
        ("Pages", o.paging),
        ("Live", o.live),
        ("Old afterwards", ", ".join(o.reloads)),
        ("Rules", ", ".join(r.id for r in book.rules if o.name in r.operations)),
    ]
    if text := "\n".join(f"{name}: {said}" for name, said in facts if said):
        out["description"] = text
    params = [
        {
            "name": n,
            "in": "path",
            "required": True,
            "schema": _value(book, by_name[n], []) if n in by_name else {"type": "string"},
        }
        for n in in_path
    ]
    if o.method not in _BODY:
        params += [
            {
                "name": v.name,
                "in": "query",
                "required": v.required,
                "schema": _value(book, v, o.ins),
            }  # fmt: skip
            for v in top
        ]
    elif top:
        files = {v.name for v in top if v.type == "file"}
        body = _record(book, top, o.ins)
        for name in files:
            body["properties"][name] = _file(body["properties"][name])
        media = "multipart/form-data" if files else "application/json"
        needed = any(v.required for v in top)
        out["requestBody"] = {"required": needed, "content": {media: {"schema": body}}}
    if params:
        out["parameters"] = params
    out["responses"] = _answers(book, o)
    return out


def _answers(book: Book, o: Operation) -> dict[str, Any]:
    rows = [v for v in o.outs if not v.of and not v.with_error]
    if rows:
        schema = _record(book, rows, o.outs)
        out: dict[str, Any] = {"200": {"description": o.does or "It worked", "content": {"application/json": {"schema": schema}}}}  # fmt: skip
    else:
        out = {"204": {"description": "It worked; nothing comes back"}}
    by_status: dict[int, list[OpError]] = {}
    for e in o.errors:
        by_status.setdefault(e.status, []).append(e)
    for status, errors in sorted(by_status.items()):
        said = "; ".join(f"{e.code}: {e.when}".rstrip(": ") for e in errors)
        own: dict[str, Any] = {"code": {"enum": [e.code for e in errors]}}
        if brings := [v for v in o.outs if not v.of and v.with_error in {e.code for e in errors}]:
            own["details"] = _record(book, brings, o.outs)
        schema = {"allOf": [_pointer(ERROR), {"properties": own}]}
        out[str(status)] = {
            "description": f"{_STATUS.get(status, 'It did not work')}. {said}",
            "content": {"application/json": {"schema": schema}},
        }
    return out


def _error(codes: dict[str, str]) -> Schema:
    """What every failure looks like. Which words the person reads is said by the screen, never by the server."""
    code: Schema = {"type": "string", "description": "one code means the same in every call"}
    if codes:
        code["enum"] = sorted(codes)
        code["x-meanings"] = codes
    return {
        "type": "object",
        "required": ["code"],
        "properties": {
            "code": code,
            "fields": {
                "type": "array",
                "items": {"type": "string"},
                "description": "names of the values that are missing or wrong",
            },
            "wait_seconds": {
                "type": "integer",
                "description": "how long to wait before trying again",
            },  # fmt: skip
        },
    }
