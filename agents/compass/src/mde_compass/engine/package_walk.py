"""Going through a package: every text a person or a builder reads, and every place where a number stands.

One table says which field of which record is text and which is a number (``F01``, ``S04`` ...). Everything that renumbers,
checks or marks a package uses it, so a new field is added in one place.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterator
from dataclasses import dataclass

from pydantic import BaseModel

from mde_compass.domain.package import (
    RECORD_LISTS,
    Assumed,
    CheckAnswer,
    Consequence,
    FeatureCard,
    FeatureGroupRecord,
    LifeState,
    Line,
    LookPart,
    LookUp,
    MessageRecord,
    NotIncluded,
    OpenPoint,
    Package,
    PathRecord,
    PathStep,
    PersonRecord,
    PleaseCheck,
    RuleRecord,
    ScreenAction,
    ScreenSheet,
    ServiceRecord,
    ThingRecord,
)

NUMBER = re.compile(r"\b([FSRMTPWGVNACOLU]\d{2,3})\b")

TEXT_FIELDS: dict[type[BaseModel], tuple[str, ...]] = {
    Line: ("text", "reason"),
    Consequence: ("text", "reason"),
    PersonRecord: ("name", "reason"),
    FeatureGroupRecord: ("name",),
    FeatureCard: ("name", "reason"),
    NotIncluded: ("what", "why", "instead", "falls_away", "reason"),
    PathStep: ("text",),
    PathRecord: ("name", "reason"),
    RuleRecord: ("text", "reason"),
    MessageRecord: ("when", "to", "text", "switch", "reason"),
    LifeState: ("name", "how", "others"),
    ThingRecord: ("name", "details", "reason"),
    ServiceRecord: ("name", "used_for", "in_preview", "reason"),
    ScreenAction: ("text", "follows"),
    ScreenSheet: ("name", "reason"),
    Assumed: ("text", "reason"),
    CheckAnswer: ("text",),
    PleaseCheck: ("question", "why", "reason"),
    OpenPoint: ("question", "stand_in", "reason"),
    LookUp: ("question", "here", "reason"),
}
REF_FIELDS: dict[type[BaseModel], tuple[str, ...]] = {
    Line: ("words",),
    Consequence: ("words", "points"),
    PersonRecord: ("words", "first_screen"),
    FeatureCard: (
        "words",
        "group",
        "people",
        "rules",
        "screens",
        "remembers",
        "needs",
        "leads_to",
    ),
    NotIncluded: ("words",),
    PathStep: ("screen",),
    PathRecord: ("words", "people", "screens"),
    RuleRecord: ("words", "applies_to", "features", "screens"),
    MessageRecord: ("words", "opens"),
    LifeState: ("message",),
    ThingRecord: ("words",),
    ServiceRecord: ("words", "features"),
    ScreenAction: ("to",),
    ScreenSheet: ("words", "group", "people", "comes_from", "features", "rules"),
    Assumed: ("words", "about"),
    PleaseCheck: ("words", "about"),
    OpenPoint: ("words", "about"),
    LookUp: ("words", "helps"),
}
PARTS: tuple[str, ...] = ("app", "niche", "pretend_world", "offline", "look")


@dataclass(frozen=True)
class Spot:
    """One field: ``owner`` is a number or a part (``app``), ``path`` says where in it."""

    owner: str
    path: str
    holder: BaseModel
    field: str
    index: int | None = None

    @property
    def value(self) -> str:
        v = getattr(self.holder, self.field)
        return str(v if self.index is None else v[self.index])

    def put(self, value: str) -> None:
        if self.index is None:
            setattr(self.holder, self.field, value)
        else:
            getattr(self.holder, self.field)[self.index] = value


def _models(node: BaseModel, path: str) -> Iterator[tuple[str, BaseModel]]:
    yield path, node
    for name in type(node).model_fields:
        value = getattr(node, name)
        here = f"{path}.{name}" if path else name
        if isinstance(value, BaseModel):
            yield from _models(value, here)
        elif isinstance(value, list):
            for i, item in enumerate(value):
                if isinstance(item, BaseModel):
                    yield from _models(item, f"{here}[{i}]")


def models(pack: Package) -> Iterator[tuple[str, str, BaseModel]]:
    """Every model of the package below the parts: ``(owner, path, model)``. The user's own words are left out."""
    for part in PARTS:
        value = getattr(pack, part)
        if isinstance(value, list):
            for i, item in enumerate(value):
                for path, m in _models(item, f"[{i}]"):
                    yield part, path, m
        else:
            for path, m in _models(value, ""):
                yield part, path.lstrip("."), m
    for kind, name in RECORD_LISTS.items():
        if kind == "U":
            continue
        for rec in getattr(pack, name):
            for path, m in _models(rec, ""):
                yield rec.id, path.lstrip("."), m


def _spots(owner: str, path: str, holder: BaseModel, names: tuple[str, ...]) -> Iterator[Spot]:
    for name in names:
        value = getattr(holder, name)
        where = f"{path}.{name}" if path else name
        if isinstance(value, list):
            for i in range(len(value)):
                yield Spot(owner, f"{where}[{i}]", holder, name, i)
        elif value:
            yield Spot(owner, where, holder, name)


def text_spots(pack: Package) -> Iterator[Spot]:
    for owner, path, m in models(pack):
        yield from _spots(owner, path, m, TEXT_FIELDS.get(type(m), ()))


def ref_spots(pack: Package) -> Iterator[Spot]:
    for owner, path, m in models(pack):
        yield from _spots(owner, path, m, REF_FIELDS.get(type(m), ()))


def lines(pack: Package) -> Iterator[tuple[str, str, Line]]:
    """Every line with a mark: ``(owner, path, line)``."""
    for owner, path, m in models(pack):
        if isinstance(m, Line) and m.filled():
            yield owner, path, m


def numbers_in(text: str) -> list[str]:
    return NUMBER.findall(text)


def replace_numbers(text: str, new: dict[str, str]) -> str:
    """Every number (or short name such as ``new1``) that stands in ``new``, exchanged in one pass."""
    if not new:
        return text
    pattern = "|".join(re.escape(k) for k in sorted(new, key=len, reverse=True))
    return re.sub(rf"\b(?:{pattern})\b", lambda m: new[m[0]], text)


def map_texts(pack: Package, change: Callable[[str], str]) -> None:
    for spot in list(text_spots(pack)):
        old = spot.value
        new = change(old)
        if new != old:
            spot.put(new)


def pointed_at(pack: Package) -> set[str]:
    """Every number something points to, from a field or from inside a sentence."""
    out = {s.value for s in ref_spots(pack) if s.value}
    for spot in text_spots(pack):
        out.update(numbers_in(spot.value))
    # the choices about the look carry their own U numbers
    out.update(look_words(pack.look))
    return out


def look_words(look: LookPart) -> set[str]:
    return {
        w
        for c in (look.style, look.colours, look.main_screen, look.liked_app)
        for w in c.words
        if w
    }


__all__ = [
    "NUMBER",
    "PARTS",
    "REF_FIELDS",
    "TEXT_FIELDS",
    "Spot",
    "lines",
    "look_words",
    "map_texts",
    "models",
    "numbers_in",
    "pointed_at",
    "ref_spots",
    "replace_numbers",
    "text_spots",
]
