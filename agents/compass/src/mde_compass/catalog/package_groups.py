"""The one reader of ``package_groups.yaml``: the ten groups every app has, the four questions per feature and the sizes
(hard rule 8: data, not logic). A typo raises ``CatalogError`` when the file is first read."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any, cast

import yaml

from mde_compass.catalog.loader import CatalogError
from mde_compass.domain.package import SizeBand

PATH = Path(__file__).with_name("package_groups.yaml")
TIERS = ("quick", "standard", "thorough")


@dataclass(frozen=True)
class Group:
    id: str
    asks: str


@dataclass(frozen=True)
class Size:
    id: SizeBand
    screens_max: int | None  # None: no upper end
    tier: str


@dataclass(frozen=True)
class PackageGroups:
    groups: tuple[Group, ...]
    feature_questions: tuple[str, ...]
    sizes: tuple[Size, ...]

    @property
    def ids(self) -> tuple[str, ...]:
        return tuple(g.id for g in self.groups)

    def size_for(self, screens: int) -> Size:
        for size in self.sizes:
            if size.screens_max is None or screens <= size.screens_max:
                return size
        return self.sizes[-1]

    def tier_of(self, band: SizeBand) -> str:
        return next(s.tier for s in self.sizes if s.id == band)


def _fail(where: str, why: str) -> CatalogError:
    return CatalogError(f"package_groups.yaml {where}: {why}")


def _text(raw: Any, where: str) -> str:
    if not isinstance(raw, str) or not raw.strip():
        raise _fail(where, "must be a text")
    return raw.strip()


def parse(raw: Any) -> PackageGroups:
    if not isinstance(raw, dict):
        raise _fail("file", "must be a map")
    groups = tuple(
        Group(_text(g.get("id"), "groups.id"), _text(g.get("asks"), "groups.asks"))
        for g in raw.get("groups") or []
    )
    if len(groups) != 10 or len({g.id for g in groups}) != 10:
        raise _fail("groups", "must be ten different groups")
    sizes: list[Size] = []
    for row in raw.get("sizes") or []:
        band, top, tier = row.get("id"), row.get("screens_max"), row.get("tier")
        if band not in ("small", "medium", "large") or tier not in TIERS:
            raise _fail("sizes", f"unknown id {band!r} or tier {tier!r}")
        if top is not None and (not isinstance(top, int) or top < 1):
            raise _fail("sizes", "screens_max must be a whole number or null")
        sizes.append(Size(cast("SizeBand", band), top, tier))
    if [s.id for s in sizes] != ["small", "medium", "large"] or sizes[-1].screens_max is not None:
        raise _fail("sizes", "must be small, medium, large, the last one without an upper end")
    questions = tuple(_text(q, "feature_questions") for q in raw.get("feature_questions") or [])
    if not questions:
        raise _fail("feature_questions", "must not be empty")
    return PackageGroups(groups, questions, tuple(sizes))


@lru_cache(maxsize=1)
def package_groups() -> PackageGroups:
    return parse(yaml.safe_load(PATH.read_text(encoding="utf-8")))
