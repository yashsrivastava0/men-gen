"""A part of a package: a cheaper book for some features, paths and screens.

The run works on the part alone, but it knows the rest of the app by its names and words. Otherwise a table would call a
feature missing that the user has ordered, and the first page would offer it.
"""

from __future__ import annotations

import copy
from collections.abc import Collection, Mapping, Sequence
from typing import Any

from mde_research_agent.book.orders import read_work
from mde_research_agent.domain.book_work import WorkList

SLICED = ("features", "paths", "screens")
ONLY = "Only a part of the package was researched: {ids}. The rest of the app is known by its words, and has no sheets."


def _ids(rows: Any) -> set[str]:
    return {str(r.get("id")) for r in rows or () if isinstance(r, Mapping)}


def _points_at(record: Mapping[str, Any], fields: Sequence[str], numbers: Collection[str]) -> bool:
    return any(set(record.get(f) or ()) & set(numbers) for f in fields)


def _without(value: Any, gone: Collection[str]) -> Any:
    """Take removed numbers out of every list; a single pointer to one becomes empty."""
    if isinstance(value, Mapping):
        return {k: v if k == "id" else _without(v, gone) for k, v in value.items()}
    if isinstance(value, list):
        return [_without(v, gone) for v in value if not (isinstance(v, str) and v in gone)]
    return "" if isinstance(value, str) and value in gone else value


def slice_package(package: Mapping[str, Any], only: Collection[str]) -> dict[str, Any]:
    """The package with only these features, paths and screens, and with what belongs to them."""
    out = copy.deepcopy(dict(package))
    have = set().union(*(_ids(out.get(part)) for part in SLICED))
    unknown = sorted(set(only) - have)
    if unknown:
        raise ValueError(f"--only names no feature, path or screen: {', '.join(unknown)}")
    gone = have - set(only)
    for part in SLICED:
        out[part] = [r for r in out.get(part) or () if r.get("id") in only]
    kept = set(only)
    features = out.get("features") or []
    out["rules"] = [
        r
        for r in out.get("rules") or ()
        if _points_at(r, ("features", "screens"), kept)
        or not (r.get("features") or r.get("screens"))
    ]
    kept |= _ids(out["rules"])
    remembered = {t for f in features for t in f.get("remembers") or ()}
    out["things"] = [t for t in out.get("things") or () if t.get("id") in remembered]
    out["services"] = [s for s in out.get("services") or () if _points_at(s, ("features",), kept)]
    out["look_ups"] = [x for x in out.get("look_ups") or () if _points_at(x, ("helps",), kept)]
    out["assumed"] = [a for a in out.get("assumed") or () if _points_at(a, ("about",), kept)]
    return _without(out, gone)


def part_of(brief: Mapping[str, Any], only: Collection[str]) -> tuple[dict[str, Any], WorkList]:
    """The Brief with that part of its package, and its work list with the rest of the app in ``outside``."""
    part = copy.deepcopy(dict(brief))
    part["package"] = slice_package(brief.get("package") or {}, only)
    work, whole = read_work(part), read_work(brief)
    work.package_text = whole.package_text
    work.package_numbers = whole.package_numbers | work.package_numbers
    work.outside = {
        o.id: o.text for o in whole.of("feature", "path", "screen") if o.id not in set(only)
    }
    return part, work
