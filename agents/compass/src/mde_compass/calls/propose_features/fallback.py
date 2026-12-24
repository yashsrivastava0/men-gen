"""The floor of ``cmp.propose_features`` (hard rule 4): what the person named, in their own words, plus what nearly every
app needs (``usual.yaml``). It never guesses what is special about the app, and says so by offering nothing for it."""

from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Literal, cast

import yaml

from mde_compass.calls.propose_features.schema import FeatureRow, FeaturesInput, FeaturesOutput
from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.engine.question_lines import (
    is_refused,
    is_vague,
    refused_things,
    short_idea,
    with_others,
)
from mde_compass.engine.terms import extract_terms, stem, tokenize

PATH = Path(__file__).with_name("usual.yaml")
MAX_OWN = 6
OWN_NAME_WORDS = 10  # their words are cut late: a name that stops in the middle says nothing
_PIECES = re.compile(r"[.;:,!?\n।()]+|\s+(?:and|also|then|और|तथा|aur)\s+", re.IGNORECASE)
_LEAD = re.compile(
    r"^(?:(?:and|also|then|so|that|which|where|who|to|can|could|should|must|may|will|always|they|people|users?|it|i|we|"
    r"you|want|need|like|be|able|there|is|are)\s+)+",
    re.IGNORECASE,
)

_APP_END = re.compile(r"\s+(?:app|application|ऐप|एप)$", re.IGNORECASE)


@dataclass(frozen=True)
class Usual:
    group: str
    others: bool
    decision: Literal["first", "later"]
    name: dict[str, str]
    sentence: dict[str, str]


@lru_cache(maxsize=1)
def usual_features() -> tuple[Usual, ...]:
    raw = yaml.safe_load(PATH.read_text(encoding="utf-8"))["features"]
    out = tuple(
        Usual(
            group=str(r["group"]),
            others=r["when"] == "others",
            decision=cast('Literal["first", "later"]', r["decision"]),
            name=dict(r["name"]),
            sentence=dict(r["sentence"]),
        )
        for r in raw
    )
    unknown = {u.group for u in out} - set(package_groups().ids)
    if unknown:
        raise ValueError(f"usual.yaml: unknown groups {sorted(unknown)}")
    return out


def _lang(language: str) -> str:
    return language if language in ("en", "hi") else "en"


def _key(text: str) -> frozenset[str]:
    return frozenset(stem(w) for w in tokenize(text) if len(w) > 2)


def _name(piece: str) -> str:
    words = _LEAD.sub("", piece.strip()).split()[:OWN_NAME_WORDS]
    text = _APP_END.sub("", " ".join(words)).strip(" -–\"'“”")
    return text[:1].upper() + text[1:]


def own_rows(inp: FeaturesInput) -> list[FeatureRow]:
    """The pieces of the person's sentences that say what happens in the app: cut out, never reworded. The words that
    only name the app ("a ... app") come first, so there is always one main thing when they said anything at all."""
    refused = [*inp.refused, *refused_things([inp.idea])]
    # one message per paragraph; one that only says "an app" names nothing
    said = [p for p in inp.idea.split("\n\n") if not is_vague([p])]
    main = short_idea(said, words=OWN_NAME_WORDS)
    pieces = [main] if main else []
    pieces += [p.strip() for text in said for p in _PIECES.split(text)]
    seen: set[frozenset[str]] = set()
    out: list[FeatureRow] = []
    decide = [p for p in checklist().decide_all if " " in p]
    for piece in pieces:
        name = _name(piece)
        terms = frozenset(extract_terms(name))
        if (
            (len(name.split()) < 2 and piece != main)
            or not terms
            or refused_things([piece])
            or is_refused(name, refused)
        ):
            continue
        if any(p in piece.casefold() for p in decide) or any(
            terms <= s or s <= terms for s in seen
        ):
            continue
        seen.add(terms)
        out.append(
            FeatureRow(group="main_thing", name=name, from_user=True, quote=piece, decision="first")
        )
        if len(out) >= MAX_OWN:
            break
    return out


def floor(inp: FeaturesInput) -> FeaturesOutput:
    lang = _lang(inp.language)
    t = load_catalog().t
    several = with_others([inp.idea])
    refused = [*inp.refused, *refused_things([inp.idea])]
    usual = [u for u in usual_features() if several or not u.others]
    own = own_rows(inp)
    # what they named and every app has is one row, and it is theirs
    known = {_key(u.name[lang]): u for u in usual}
    named = {_key(r.name): r.quote for r in own if _key(r.name) in known}
    rows = [r for r in own if _key(r.name) not in named]
    rows += [
        FeatureRow(
            group=u.group,
            name=u.name[lang],
            sentence=u.sentence[lang],
            decision="first" if _key(u.name[lang]) in named else u.decision,
            from_user=_key(u.name[lang]) in named,
            quote=named.get(_key(u.name[lang]), ""),
        )
        for u in usual
        if not is_refused(f"{u.name['en']} {u.sentence['en']}", refused)
        and not is_refused(u.name[lang], refused)
    ]
    order = {g: i for i, g in enumerate(package_groups().ids)}
    rows.sort(key=lambda r: order[r.group])
    return FeaturesOutput(
        question=t("features.question", lang), why=t("features.why", lang), features=rows
    )


def wire_fallback(inp: FeaturesInput) -> FeaturesOutput:
    return floor(inp)
