"""Contract rules as data: who writes a field, the standard operations, provider callbacks (SPC-03, SPC-06, SPC-12).

Three dated-free data files in `data/contract/` hold the content; this module only loads, validates and applies them:

- `field-writers.yaml`: whether the client or the server writes a field (status of a lifecycle, totals, server times,
  owner and role). A field's own ``writer`` wins; the rules fill it when it is empty.
- `standard-operations.yaml`: sign-in per method, refresh, sign-out, current user, device token, account deletion and
  upload, with the predicate that adds each one, and which system-screen action calls which.
- `callbacks.yaml`: the provider-neutral signature requirement of a provider callback and how its events map to the
  status moves of an entity.

Nothing about one company, app type or provider lives in code. Pure functions, no model, no network.
"""

from __future__ import annotations

import re
from functools import cache
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field

from .config import DATA_DIR
from .graph import Entity, FieldDef, Integration, Operation, OpError, Prov, SpecGraph, Transition
from .vocab import evaluate_predicate

CONTRACT_DIR = DATA_DIR / "contract"

Writer = Literal["client", "server"]


class _M(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _load(name: str) -> dict[str, Any]:
    path = CONTRACT_DIR / name
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or data.get("version") != 1:
        raise ValueError(f"{path.name}: a mapping with `version: 1` is required")
    return data


# ---------------------------------------------------------------- who writes a field (SPC-03)


class WriterRule(_M):
    id: str
    what: str
    keys: list[str] = Field(default_factory=list)
    types: list[str] = Field(default_factory=list)
    lifecycle_status: bool = False
    state_times: bool = False
    derived: bool = False
    # only on an entity with one of these lifecycle states
    entity_states_any: list[str] = Field(default_factory=list)


class _WriterFile(_M):
    version: int
    rules: list[WriterRule]


@cache
def writer_rules() -> tuple[WriterRule, ...]:
    return tuple(_WriterFile.model_validate(_load("field-writers.yaml")).rules)


@cache
def _key_re(keys: tuple[str, ...]) -> re.Pattern[str] | None:
    if not keys:
        return None
    alt = "|".join(re.escape(k.lower()).replace(r"\*", "[a-z0-9_]+") for k in keys)
    return re.compile(rf"^(?:{alt})$")


_STATUS_KEYS = ("status", "state")


def _is_lifecycle_status(f: FieldDef, ent: Entity) -> bool:
    return f.key in _STATUS_KEYS and bool(ent.lifecycle.states) and f.type in ("enum", "choice")


def writer_rule(f: FieldDef, ent: Entity) -> WriterRule | None:
    """The first rule that makes the field server-written, or None (the client writes it)."""
    key = f.key.lower()
    states = {s.lower() for s in ent.lifecycle.states}
    for rule in writer_rules():
        if rule.types and f.type not in rule.types:
            continue
        if rule.entity_states_any and not states & {s.lower() for s in rule.entity_states_any}:
            continue
        if rule.lifecycle_status and _is_lifecycle_status(f, ent):
            return rule
        if rule.derived and f.derived is not None:
            return rule
        if rule.state_times and key.endswith("_at") and key[: -len("_at")] in states:
            return rule
        pat = _key_re(tuple(rule.keys))
        if pat is not None and pat.match(key):
            return rule
    return None


def field_writer(f: FieldDef, ent: Entity) -> Writer:
    """Who writes the field: its own ``writer`` when set, else the first matching rule, else the client."""
    if f.writer is not None:
        return f.writer
    if f.key == "id" or f.type == "id":
        return "server"
    return "server" if writer_rule(f, ent) is not None else "client"


def fill_writers(graph: SpecGraph) -> int:
    """Set ``writer`` on every entity field that has none (rules decide). Returns how many fields were filled."""
    n = 0
    for eid in sorted(graph.entities):
        ent = graph.entities[eid]
        for f in ent.fields:
            if f.writer is None:
                f.writer = field_writer(f, ent)
                n += 1
    return n


# ---------------------------------------------------------------- standard operations (SPC-06)


class StdField(_M):
    key: str
    type: str
    required: bool = False
    constraint: str = ""
    enum_values: list[str] = Field(default_factory=list)

    def field(self) -> FieldDef:
        return FieldDef(
            key=self.key,
            type=self.type,
            required=self.required,
            constraint=self.constraint,
            enum_values=list(self.enum_values),
        )


class StdError(_M):
    code: str
    recovery: str = "stay"


class StdOp(_M):
    key: str
    name: str
    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"]
    path: str
    when: Any = "always"
    public: bool = False
    needs_file_field: bool = False
    multipart: bool = False
    idempotent: bool = False
    request: list[StdField] = Field(default_factory=list)
    response: list[StdField] | Literal["session"] = Field(default_factory=list)
    errors: list[StdError] = Field(default_factory=list)


class StdCall(_M):
    op: str
    go: str | None = None


class _StdFile(_M):
    version: int
    operations: list[StdOp]
    session: list[StdField]
    screen_calls: dict[str, list[StdCall]] = Field(default_factory=dict)


@cache
def _standard() -> _StdFile:
    data = _StdFile.model_validate(_load("standard-operations.yaml"))
    keys = [o.key for o in data.operations]
    if len(keys) != len(set(keys)):
        raise ValueError("standard-operations.yaml: an operation key is used twice")
    routes = [(o.method, o.path) for o in data.operations]
    if len(routes) != len(set(routes)):
        raise ValueError("standard-operations.yaml: a method and path is used twice")
    for calls in data.screen_calls.values():
        for c in calls:
            if c.op not in keys:
                raise ValueError(f"standard-operations.yaml: screen call names unknown op {c.op}")
    return data


def standard_operations() -> tuple[StdOp, ...]:
    return tuple(_standard().operations)


def screen_calls() -> dict[str, list[StdCall]]:
    return dict(_standard().screen_calls)


def has_file_field(graph: SpecGraph) -> bool:
    """An entity of this release (not out, not later) has a field of type file."""
    return any(
        f.type == "file"
        for e in graph.entities.values()
        if e.status == "in" and not e.later
        for f in e.fields
    )


def standard_for(graph: SpecGraph) -> list[StdOp]:
    """The standard operations this graph needs, in the data file's order."""
    facts = set(graph.meta.facts)
    files = has_file_field(graph)
    return [
        o
        for o in standard_operations()
        if evaluate_predicate(o.when, facts) and (files or not o.needs_file_field)
    ]


def standard_by_route(method: str, path: str) -> StdOp | None:
    for o in standard_operations():
        if o.method == method and o.path == path:
            return o
    return None


def upload_route() -> str | None:
    """`POST /uploads`: what a file field points at (None when the data has no upload operation)."""
    for o in standard_operations():
        if o.multipart:
            return f"{o.method} {o.path}"
    return None


def std_fields(o: StdOp, side: Literal["request", "response"]) -> list[FieldDef]:
    rows = o.request if side == "request" else o.response
    if rows == "session":
        rows = _standard().session
    return [r.field() for r in rows]


def standard_operation(o: StdOp, op_id: str, roles: list[str], app_tags: list[str]) -> Operation:
    """The graph node of one standard operation (library provenance, Default tier)."""
    return Operation(
        id=op_id,
        name=o.name,
        entity=None,
        method=o.method,
        path=o.path,
        kind="standard",
        request=std_fields(o, "request"),
        response=std_fields(o, "response"),
        errors=[OpError(code=e.code, recovery=e.recovery) for e in o.errors],
        roles=sorted(roles),
        idempotent=o.idempotent,
        app_tags=sorted(app_tags),
        provenance=[Prov(kind="library", ref=f"standard_operations.{o.key}")],
    )


# ---------------------------------------------------------------- provider callbacks (SPC-12)


class Signature(_M):
    required: bool
    header: str
    scheme: str
    secret: str
    verify: str
    replay_window_seconds: int
    replay: str
    on_failure: str


class _CallbackFile(_M):
    version: int
    path_prefix: str
    signature: Signature
    event_states: dict[str, list[str]]
    need_entities: dict[str, list[str]] = Field(default_factory=dict)


@cache
def _callbacks() -> _CallbackFile:
    return _CallbackFile.model_validate(_load("callbacks.yaml"))


def callback_prefix() -> str:
    return "/" + _callbacks().path_prefix.strip("/")


def signature_rule() -> dict[str, Any]:
    return _callbacks().signature.model_dump()


def _words(text: str) -> set[str]:
    return {w for w in re.split(r"[^a-z0-9]+", text.lower()) if w}


def _names(word: str, name: str) -> bool:
    ws = _words(name)
    return word in ws or f"{word}s" in ws or f"{word}es" in ws


def callback_moves(graph: SpecGraph, i: Integration) -> list[tuple[str, str, Transition]]:
    """(event, entity id, transition) for each status move an event of the integration causes.

    The event's state words (`event_states`) pick the transitions INTO such a state; the integration need's entity words
    (`need_entities`, best first) pick the entity: the first word that names an entity with such a transition wins.
    An event with no matching transition moves nothing (it is still delivered and deduped)."""
    cb = _callbacks()
    need = re.sub(r"[\s\-]+", "_", (i.need_key or "").strip().lower())
    words = cb.need_entities.get(need, [])
    out: list[tuple[str, str, Transition]] = []
    for ev in sorted(set(i.events)):
        targets = {s.lower() for s in cb.event_states.get(ev, [])}
        if not targets:
            continue
        for w in words:
            hits = [
                (eid, t)
                for eid, e in sorted(graph.entities.items())
                if e.status != "out" and _names(w, e.name)
                for t in sorted(e.lifecycle.transitions, key=lambda x: (x.from_state, x.to_state))
                if t.to_state.lower() in targets
            ]
            if hits:
                out.extend((ev, eid, t) for eid, t in hits)
                break
    return out
