"""What somebody changed on the approval page, taken along when the package is built anew (a document that comes late). The
page's own sentences are the ones that came neither from a message, nor from a card, nor from
a document; every line and rule that rests on one of them says in the new package what it said in the old one.

Pure code. The decisions about features travel another way: they are part of ``PackageInputs`` (``package_flow``)."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import AppPackage, Line, Rule
from mde_compass.engine.package_links import (
    APP,
    GROUPS,
    LOOK,
    NICHE,
    OFFLINE,
    Place,
    places,
    records,
)
from mde_compass.engine.package_words import fold

_LISTS = ("features", "screens", "people", "paths", "things")
_LINES = {APP: "app", NICHE: "niche", LOOK: "look"}


def _alike(old: Any, among: list[Any]) -> Any | None:
    """The same record in the new package: by its number, by its name, or by what it is there for."""
    for record in among:
        if record.id == old.id:
            return record
    for record in among:
        if fold(record.name) == fold(old.name):
            return record
    mine = set(getattr(old, "features", ()))
    best = max(among, key=lambda r: len(mine & set(getattr(r, "features", ()))), default=None)
    return best if best is not None and mine & set(getattr(best, "features", ())) else None


def _matches(page: AppPackage, new: AppPackage) -> dict[str, str]:
    """The old number of a record and the number it has now."""
    out = {name: name for name in (APP, NICHE, LOOK, OFFLINE, GROUPS, "services")}
    for part in _LISTS:
        for record in getattr(page, part):
            twin = _alike(record, getattr(new, part))
            if twin is not None:
                out[record.id] = twin.id
    return out


def _lines_of(package: AppPackage, target: str) -> list[Line] | None:
    if target == OFFLINE:
        return package.offline
    holder = getattr(package, _LINES[target]) if target in _LINES else records(package).get(target)
    return getattr(holder, "lines", None)


def _place_for(old: Place, target: str, new: AppPackage) -> Place | None:
    """The line of the new package that answers the same: the same kind, and the same "what if" where it has one."""
    here = [p for p in places(new) if p.target == target and p.kind == old.kind]
    case = fold(getattr(old.item, "case", ""))
    if case:
        return next((p for p in here if fold(getattr(p.item, "case", "")) == case), None)
    if old.kind == "state":
        return next((p for p in here if fold(p.about) == fold(old.about)), None)
    if old.kind in (
        "shows",
        "action",
        "follows",
        "service",
    ):  # a list: no entry stands for another one
        return next((p for p in here if fold(p.text) == fold(old.text)), None)
    return here[0] if here else None


def _from_page(package: AppPackage, own: set[str]) -> Iterator[Place]:
    for place in places(package):
        if place.text and place.mark == "said" and own & set(place.words):
            yield place


def carry_page(page: AppPackage, new: AppPackage, own: set[str], ids: IdLedger) -> None:
    """Changes ``new`` in place. ``own`` are the numbers of the sentences written on the page."""
    twins = _matches(page, new)
    known = {w.id for w in new.user_words}
    new.user_words += [w.model_copy() for w in page.user_words if w.id in own - known]
    known |= own
    placed: set[str] = set()
    for old in _from_page(page, own):
        words = [w for w in old.words if w in known]
        if isinstance(old.item, Rule) or old.kind in ("refused", "later", "offered"):
            continue
        target = twins.get(old.target)
        if target is None:
            continue
        there = _place_for(old, target, new)
        lines = _lines_of(new, target)
        if there is not None:
            setattr(there.item, there.words_attr, [])
            there.write(old.text, words)
        elif lines is not None and isinstance(old.item, Line):
            to = twins.get(old.item.to, "")
            lines.append(old.item.model_copy(update={"words": words, "to": to}, deep=True))
        else:
            continue
        placed |= set(words)
    kept = [r for r in page.rules if r.mark == "said" and own & set(r.words)]
    ruled = {w for r in kept for w in r.words}
    elsewhere = {w for p in places(page) if not own & set(p.words) for w in p.words}
    # what the new package made of these sentences by itself gives way to the line and the rule as they stood, and so
    # does the earlier sentence that they took the place of
    settled = (placed | ruled) - (elsewhere - own)
    new.rules = [r for r in new.rules if not r.words or not set(r.words) <= settled]
    here = records(new)
    for old_rule in kept:
        new.rules.append(
            old_rule.model_copy(
                update={
                    "id": old_rule.id if old_rule.id not in here else ids.allocate("RUL"),
                    "words": [w for w in old_rule.words if w in known],
                    "features": [twins[f] for f in old_rule.features if f in twins],
                    "screens": [twins[s] for s in old_rule.screens if s in twins],
                },
                deep=True,
            )
        )


__all__ = ["carry_page"]
