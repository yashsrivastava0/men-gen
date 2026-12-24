"""A feature the person took out comes back as it was: with its screens, rules, messages and things.

The version before it left still has all of it, so nothing is written again and nothing is guessed. What was changed since
then stays as it is now.
"""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from mde_compass.domain.package import RECORD_LISTS, NotIncluded, Package
from mde_compass.engine.package_walk import numbers_in, ref_spots, text_spots

Versions = tuple[Package, Package]  # right before a feature left, and right after
Earlier = Mapping[str, Versions]  # by the N number it got when it left
_PARTS = ("app", "niche", "pretend_world", "offline", "areas")


def bring_back(pack: Package, entry: NotIncluded, versions: Versions, number: str) -> bool:
    """False when this version does not know the feature: then it is made new."""
    was, then = versions
    card = next((f for f in was.features if f.name == entry.what and not then.find(f.id)), None)
    if card is None or pack.find(card.id) is not None:
        return False
    left = {r.id for r in was.records()} - {r.id for r in then.records()}
    others = {i for i in left if i[0] == "F" and i != card.id and pack.find(i) is None}
    # what hangs on another feature that is still out stays out
    hangs = {s.owner for s in ref_spots(was) if s.value in others} | others
    back = {i for i in left - hangs if pack.find(i) is None}
    pack.not_included = [n for n in pack.not_included if n is not entry]
    for name in RECORD_LISTS.values():
        if name in ("words", "not_included"):
            continue
        before: list[Any] = getattr(was, name)
        now: list[Any] = getattr(pack, name)
        order = {r.id: at for at, r in enumerate(before)}
        rows = [*now, *(r.model_copy(deep=True) for r in before if r.id in back)]
        if len(rows) > len(now):
            rows.sort(key=lambda r: order.get(r.id, len(order)))
            setattr(pack, name, rows)
        for at, rec in enumerate(rows):  # what lost a line when it left, and was not touched since
            old, lost = was.find(rec.id), then.find(rec.id)
            if lost is not None and old is not None and rec == lost and old != lost:
                rows[at] = old.model_copy(deep=True)
                setattr(pack, name, rows)
    for name in _PARTS:
        if getattr(pack, name) == getattr(then, name):
            setattr(pack, name, _copy(getattr(was, name)))
    _ways_in(pack, was, back)
    _only_what_is_there(pack, then)
    found = pack.find(card.id)
    assert found is not None
    found.mark, found.words = "said", list(dict.fromkeys([*found.words, number]))
    return True


def _copy(value: Any) -> Any:
    if isinstance(value, list):
        return [v.model_copy(deep=True) for v in value]
    return value.model_copy(deep=True)


def _ways_in(pack: Package, was: Package, back: set[str]) -> None:
    """The buttons that led to the screens that are back, also on a screen that was changed since."""
    for sheet in pack.screens:
        old = next((s for s in was.screens if s.id == sheet.id), None)
        there = {a.to for a in sheet.does}
        for action in old.does if old else ():
            if action.to in back and action.to not in there:
                sheet.does.append(action.model_copy(deep=True))


def _only_what_is_there(pack: Package, then: Package) -> None:
    """A line that came back and names something that left in the meantime: as it was without it."""
    known = {r.id for r in pack.records()}
    owners = {s.owner for s in text_spots(pack) if any(n not in known for n in numbers_in(s.value))}
    for name in RECORD_LISTS.values():
        rows: list[Any] = getattr(pack, name)
        for at, rec in enumerate(rows):
            lost = then.find(rec.id) if rec.id in owners else None
            if lost is not None:
                rows[at] = lost.model_copy(deep=True)


__all__ = ["Earlier", "Versions", "bring_back"]
