"""The free typefaces of ``data/fonts/typefaces.yaml``: which ones can write the languages of an app, in which weights.

The facts come from ``scripts/build_typefaces.py``. The list says what a typeface is like, never for which kind of app it is
good. ``system`` stands for the phone's own typeface: it writes every language in every weight."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from functools import cache
from pathlib import Path
from typing import Literal

import yaml
from pydantic import Field

from .base import Rec
from .languages import language

PATH = Path(__file__).parents[1] / "data" / "fonts" / "typefaces.yaml"
SYSTEM = "system"
WESTERN = ("Latin", "Latin extended", "Vietnamese", "Greek", "Cyrillic")
WEIGHTS = tuple(range(100, 1000, 100))
SHIPPED_ENOUGH = 6  # with fewer of them writing the scripts, the whole list is offered


class Script(Rec):
    subset: str  # its name in the Google Fonts repository
    codes: list[str]  # ISO 15924


class Typeface(Rec):
    name: str
    kind: Literal["serif", "sans", "display", "handwriting", "mono"]
    weights: list[int]
    italic: bool = False
    licence: str
    used_very_often: bool
    scripts: list[str]
    character: str

    @property
    def package(self) -> str:
        return package_of(self.name)


class TypefaceList(Rec):
    version: int
    checked_on: str
    scripts: dict[str, Script]
    plain_latin: list[str]
    typefaces: dict[str, Typeface] = Field(default_factory=dict)


def package_of(name: str) -> str:
    """What an app installs: ``Young Serif`` is ``@expo-google-fonts/young-serif``."""
    return "@expo-google-fonts/" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


@cache
def typeface_list() -> TypefaceList:
    raw = yaml.safe_load(PATH.read_text(encoding="utf-8"))
    raw["typefaces"] = {name: {"name": name, **x} for name, x in raw["typefaces"].items()}
    return TypefaceList.model_validate(raw)


def typeface(name: str) -> Typeface | None:
    """The entry of this family, or None. Upper and lower case do not matter."""
    found = typeface_list().typefaces.get(name.strip())
    if found:
        return found
    wanted = name.strip().casefold()
    return next((x for n, x in typeface_list().typefaces.items() if n.casefold() == wanted), None)


# --------------------------------------------------------------------------------------------- what the languages need
def scripts_for(code: str) -> list[str]:
    """The scripts one language needs, by the names of the list: ``tr`` needs Latin and Latin extended."""
    base, iso = code.split("-")[0].lower(), language(code).script
    if iso == "Latn":
        more = ["Vietnamese"] if base == "vi" else []
        return [
            "Latin",
            *([] if base in typeface_list().plain_latin else ["Latin extended"]),
            *more,
        ]
    named = [name for name, x in typeface_list().scripts.items() if iso in x.codes]
    return named or [iso]  # a script no family has: only the phone's own typeface writes it


def scripts_of(languages: Iterable[str]) -> list[str]:
    return list(dict.fromkeys(s for code in languages for s in scripts_for(code)))


def missing_scripts(family: str, scripts: Iterable[str]) -> list[str]:
    """What this family cannot write. The phone's own typeface writes all."""
    if family == SYSTEM:
        return []
    known = typeface(family)
    return [s for s in scripts if known is None or s not in known.scripts]


@cache
def shipped() -> frozenset[str]:
    """The families the builder has the files of; a look that names another one is drawn in the phone's letters."""
    path = Path(__file__).parents[1] / "data" / "fonts" / "shipped.yaml"
    return frozenset(yaml.safe_load(path.read_text(encoding="utf-8"))["families"])


def families_for(scripts: Sequence[str]) -> list[Typeface]:
    """Every family that has all of these scripts, by name."""
    return [
        x
        for _, x in sorted(typeface_list().typefaces.items())
        if not missing_scripts(x.name, scripts)
    ]


def nearest_weight(family: str, wanted: int) -> int:
    """The weight of the family that is nearest to the wanted one, the bolder of two equally near ones."""
    known = typeface(family)
    choices = known.weights if known else list(WEIGHTS)
    return min(choices, key=lambda w: (abs(w - wanted), -w))


# -------------------------------------------------------------------------------- several languages, no family with all
def stand_ins(family: str, scripts: Sequence[str]) -> dict[str, str]:
    """For each script this family lacks, the family that writes it instead: the plainest one of the same kind."""
    known = typeface(family)
    out: dict[str, str] = {}
    for script in missing_scripts(family, scripts):
        have = families_for([script])
        same = [x for x in have if known and x.kind == known.kind] or have
        # Noto families are made to stand beside others; else the first by name
        same.sort(key=lambda x: (not x.name.startswith("Noto"), x.name))
        out[script] = same[0].name if same else SYSTEM
    return out


def stand_in_note(others: dict[str, str]) -> str:
    """How a font use says it: "Georgian in Noto Sans Georgian". ``named_stand_ins`` reads it back."""
    return ", ".join(f"{script} in {family}" for script, family in others.items())


def named_stand_ins(note: str) -> dict[str, str]:
    if " in " not in note:
        return {}
    out: dict[str, str] = {}
    scripts = "|".join(sorted(map(re.escape, typeface_list().scripts), key=len, reverse=True))
    names = sorted([*typeface_list().typefaces, SYSTEM], key=len, reverse=True)
    for m in re.finditer(rf"(?<!\w)({scripts}|[A-Z][a-z]{{3}}(?= in system)) in ", note):
        rest = note[m.end() :]
        family = next((x for x in names if re.match(rf"{re.escape(x)}(?!\w)", rest)), "")
        if family:
            out.setdefault(m[1], family)
    return out


def shown(scripts: Sequence[str], *, turn: int = 0) -> str:
    """The list as a writer reads it, only what can write these scripts. ``turn`` rotates the order: a reader tends to take
    what stands first, and each look should begin somewhere else."""
    rows = [x for x in families_for(scripts) if not _for_others(x, scripts)]
    sent = [x for x in rows if x.name in shipped()]
    rows = sent if len(sent) >= SHIPPED_ENOUGH else rows
    if not rows:
        return ""
    # neighbours in the alphabet are often sisters; a fixed stride mixes them without chance
    step = next(s for s in range(7, 7 + len(rows) + 1) if len(rows) == 1 or _coprime(s, len(rows)))
    mixed = [rows[(turn * 5 + i * step) % len(rows)] for i in range(len(rows))]
    return "\n".join(_line(x) for x in mixed)


def _for_others(x: Typeface, scripts: Sequence[str]) -> bool:
    """Noto Sans Hebrew writes Latin too, but nobody chooses it for an app without Hebrew."""
    own = [s for s in x.scripts if s not in WESTERN]
    return x.name.startswith("Noto ") and bool(own) and not set(own) & set(scripts)


def _coprime(a: int, b: int) -> bool:
    while b:
        a, b = b, a % b
    return a == 1


def _line(x: Typeface) -> str:
    often = "; seen in very many apps" if x.used_very_often else ""
    weights = (
        f"{x.weights[0]} to {x.weights[-1]}"
        if len(x.weights) > 3
        else ", ".join(map(str, x.weights))
    )
    return f"{x.name} ({x.kind}; {weights}{often}): {x.character}"
