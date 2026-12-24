"""Edits of the complete package through the ordinary patch path, so versions, undo and history come for free.

``package.<number>`` replaces a record, ``package.<number>.<field>`` one field of it, ``package.<part>[.<field>]`` a part
without numbers (``app``, ``niche``, ``look``, ``size`` ...), ``package.<list>`` with ``add`` appends a record and
``package`` alone sets everything. The inverse of an op always restores the whole record or part it touched, so undo is
exact. A text given for a :class:`Line` keeps the line's shape. Nothing here decides what else has to follow from a
change: that is ``engine/package_change.py``.
"""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, ValidationError

from mde_compass.domain.brief import Brief
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.package import PACKAGE_ID_RE, RECORD_LISTS, Line, Package, PackageRecord


class PackagePatchError(ValueError):
    """One op on the package cannot be applied."""


def _dump(value: Any) -> Any:
    """The JSON of a value: a model, a list of models or a plain value."""
    if isinstance(value, list):
        return [_dump(v) for v in value]  # pyright: ignore[reportUnknownVariableType]
    return value.model_dump(mode="json") if isinstance(value, BaseModel) else value


def _set_field(owner: BaseModel, name: str, value: Any, *, by_person: bool, where: str) -> Any:
    """A validated copy of ``owner`` with one field replaced."""
    if name not in type(owner).model_fields or name == "id":
        raise PackagePatchError(f"{where}: no such field")
    old = getattr(owner, name)
    data = owner.model_dump(mode="json")
    if isinstance(old, Line) and isinstance(value, str):
        value = {
            **old.model_dump(mode="json"),
            "text": value,
            "mark": "said" if by_person else old.mark,
        }
    data[name] = value
    if by_person and isinstance(owner, PackageRecord):
        data["edited"] = True
    try:
        return type(owner).model_validate(data)
    except ValidationError as exc:
        raise PackagePatchError(f"{where}: {exc.errors()[0]['msg']}") from exc


def _done(op: PatchOp, path: str, old: Any, value: Any) -> PatchOp:
    return PatchOp(op=op.op, path=path, value=value, old_value=old, provenance=list(op.provenance))


def apply_package_op(
    brief: Brief, rest: str, op: PatchOp, *, by_person: bool
) -> tuple[PatchOp, PatchOp]:
    """Apply one op in place on ``brief`` (the patch engine's working copy); returns (applied, inverse)."""
    path = f"package.{rest}" if rest else "package"
    if not rest:
        before = _dump(brief.package)
        if op.op == "clear" or (op.op == "set" and op.value is None):
            brief.package = None
        elif op.op in ("set", "add"):
            try:
                brief.package = Package.model_validate(op.value)
            except ValidationError as exc:
                raise PackagePatchError(f"package: {exc.errors()[0]['msg']}") from exc
        else:
            raise PackagePatchError(f"package: {op.op} is not possible")
        return _done(op, path, None, _dump(brief.package)), PatchOp(
            op="set", path=path, value=before
        )
    pack = brief.package
    if pack is None:
        raise PackagePatchError(f"{path}: there is no package yet")
    head, _, name = rest.partition(".")
    if op.op == "add" and head in RECORD_LISTS.values():
        return _add(pack, head, op)
    if PACKAGE_ID_RE.match(head):
        return _record(pack, head, name, op, by_person=by_person)
    if head not in Package.model_fields or head in RECORD_LISTS.values() or op.op != "set":
        raise PackagePatchError(f"{path}: cannot be changed like this")
    before = _dump(getattr(pack, head))
    if name:
        owner = getattr(pack, head)
        if not isinstance(owner, BaseModel):
            raise PackagePatchError(f"{path}: no such field")
        setattr(pack, head, _set_field(owner, name, op.value, by_person=by_person, where=path))
    else:
        changed = _set_field(pack, head, op.value, by_person=by_person, where=path)
        setattr(pack, head, getattr(changed, head))
    return (
        _done(op, path, before if not name else None, op.value),
        PatchOp(op="set", path=f"package.{head}", value=before),
    )


def _add(pack: Package, list_name: str, op: PatchOp) -> tuple[PatchOp, PatchOp]:
    kind = next(k for k, v in RECORD_LISTS.items() if v == list_name)
    if not isinstance(op.value, dict):
        raise PackagePatchError(f"package.{list_name}: add needs a record")
    data: dict[str, Any] = dict(op.value)
    given = str(data.get("id") or "")
    if given and (not given.startswith(kind) or pack.find(given) is not None):
        raise PackagePatchError(f"package.{list_name}: bad number {given!r}")
    data["id"] = given or pack.new_id(kind)
    records: list[Any] = getattr(pack, list_name)
    probe = pack.model_dump(mode="json")
    at = op.old_value if isinstance(op.old_value, int) else len(records)
    probe[list_name].insert(at, data)
    try:
        checked = Package.model_validate(probe)
    except ValidationError as exc:
        raise PackagePatchError(f"package.{list_name}: {exc.errors()[0]['msg']}") from exc
    setattr(pack, list_name, getattr(checked, list_name))
    return (
        PatchOp(op="add", path=f"package.{list_name}", value=data, old_value=at),
        PatchOp(op="remove", path=f"package.{data['id']}"),
    )


def _record(
    pack: Package, number: str, name: str, op: PatchOp, *, by_person: bool
) -> tuple[PatchOp, PatchOp]:
    path = f"package.{number}" + (f".{name}" if name else "")
    list_name = RECORD_LISTS[number[0]]
    records: list[Any] = getattr(pack, list_name)
    at = next((i for i, r in enumerate(records) if r.id == number), None)
    if at is None:
        raise PackagePatchError(f"{path}: no such record")
    before = _dump(records[at])
    if op.op == "remove" and not name:
        pack.last[number[0]] = max(pack.last.get(number[0], 0), int(number[1:]))
        del records[at]
        return (
            PatchOp(op="remove", path=path, old_value=before),
            PatchOp(op="add", path=f"package.{list_name}", value=before, old_value=at),
        )
    if op.op != "set":
        raise PackagePatchError(f"{path}: {op.op} is not possible")
    if name:
        records[at] = _set_field(records[at], name, op.value, by_person=by_person, where=path)
    else:
        if not isinstance(op.value, dict):
            raise PackagePatchError(f"{path}: a record is needed")
        try:
            records[at] = type(records[at]).model_validate({**op.value, "id": number})
        except ValidationError as exc:
            raise PackagePatchError(f"{path}: {exc.errors()[0]['msg']}") from exc
    return (
        _done(op, path, before.get(name) if name else before, op.value),
        PatchOp(op="set", path=f"package.{number}", value=before),
    )
