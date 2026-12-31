"""What is decided before anything is written: the features by name, the noes, the look, the person's words (D-285).

``base_package`` gives a package that holds only that. A package written before gives its decisions, its numbers and every
record the person changed by hand; the rest is written again. No call may change what stands in here.
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from dataclasses import dataclass

from mde_compass.domain.brief import Brief, FeatureRecord
from mde_compass.domain.common import ItemMeta
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.package import (
    RECORD_LISTS,
    FeatureCard,
    FeatureGroupRecord,
    Line,
    LookChoice,
    Mark,
    NotIncluded,
    NotIncludedKind,
    Package,
    UserWords,
)
from mde_compass.engine.feature_card import later_in, same_feature
from mde_compass.engine.package_text import content_words, fold, t
from mde_compass.engine.package_words import Talk, collect_words

LOOK_QUESTIONS = ("style", "colours", "main_screen", "liked_app")


@dataclass(frozen=True)
class WriteInput:
    """Everything the writer reads. Made by :func:`write_input`."""

    package: Package  # decisions and words, nothing else written
    before: Package | None = None  # the package as it was written last time
    known: tuple[str, ...] = ()  # what the talk settled, one line each
    offered: tuple[str, ...] = ()  # every option of the feature card, by its label


def write_input(brief: Brief, talk: Talk) -> WriteInput:
    """The input of ``write_package`` from the Brief and the talk."""
    before = brief.package if brief.package and brief.package.written else None
    words = collect_words(talk, brief.package)
    pack = base_package(brief, words, language=talk.language)
    offered = _offered(talk.qa)
    close_offers(pack, offered)
    look_words_from(pack, talk.qa)
    return WriteInput(
        package=pack, before=before, known=tuple(known_lines(brief)), offered=tuple(offered)
    )


def base_package(brief: Brief, words: Sequence[UserWords], *, language: str = "en") -> Package:
    old = brief.package
    pack = Package(language=language, words=[u.model_copy(deep=True) for u in words])
    if old is not None:  # what code decided about the app stands through every writing
        pack.app.platform, pack.app.payment = old.app.platform, old.app.payment
    if old is None or not (old.features or old.not_included):
        _from_scope(pack, brief)
        if old is not None:
            pack.look = old.look.model_copy(deep=True)
            pack.size, pack.size_from, pack.last = old.size, old.size_from, dict(old.last)
        return pack
    pack.size, pack.size_from = old.size, old.size_from
    pack.last = dict(old.last)
    for kind, name in RECORD_LISTS.items():  # no number is ever given twice
        top = [int(r.id[1:]) for r in getattr(old, name) if r.id[1:].isdigit()]
        if top:
            pack.last[kind] = max([pack.last.get(kind, 0), *top])
    known = {u.id for u in words}
    pack.look = old.look.model_copy(deep=True)
    pack.groups = [g.model_copy(deep=True) for g in old.groups]
    pack.not_included = [n.model_copy(deep=True) for n in old.not_included]
    for f in old.features:
        if f.edited:
            pack.features.append(f.model_copy(deep=True))
            continue
        # the thin sentence of the floor says nothing: it is written again
        thin = fold(t(language, "floor.sentence", name=f.name))
        keep = Line() if fold(f.sentence.text) == thin else f.sentence
        pack.features.append(
            FeatureCard(
                id=f.id,
                ref=f.ref,
                name=f.name,
                group=f.group,
                must=f.must,
                mark=f.mark,
                words=[w for w in f.words if w in known],
                reason=f.reason if not old.written or f.mark != "guess" else "",
                added=f.added,
                sentence=keep.model_copy(deep=True),
            )
        )
    _laters(pack)
    return pack


def _laters(pack: Package) -> None:
    """ "Voice later", said anywhere: it is kept like a no, and the next version finds it."""
    for u in pack.words:
        for name in later_in(u.text):
            there = [*(f.name for f in pack.features), *(n.what for n in pack.not_included)]
            if not any(same_feature(name, x) for x in there):
                pack.not_included.append(
                    NotIncluded(
                        id=pack.new_id("N"), what=name, kind="later", mark="said", words=[u.id]
                    )
                )


def _mark(meta: ItemMeta) -> Mark:
    if meta.tier == "Locked":
        return "said"
    return "usual" if meta.tier == "Default" else "guess"


def _cited(pack: Package, text: str) -> list[str]:
    """The person's sentences that speak of it."""
    want = content_words(text)
    hits = [u.id for u in pack.words if want and len(want & content_words(u.text)) * 2 >= len(want)]
    return hits[:3]


def _from_scope(pack: Package, brief: Brief) -> None:
    """A Brief without a package: its feature list, its refusals. The outline sorts them into groups."""
    group_of: dict[str, str] = {}
    for m in brief.modules:
        mine = [f for f in m.features if f not in group_of]
        if mine:
            g = FeatureGroupRecord(id=pack.new_id("G"), name=m.name)
            pack.groups.append(g)
            group_of.update(dict.fromkeys(mine, g.id))
    for f in brief.scope:
        cited = _cited(pack, f.name)
        if f.scope_status == "in":
            pack.features.append(
                FeatureCard(
                    id=pack.new_id("F"),
                    ref=f.id,
                    name=f.name,
                    group=group_of.get(f.id, ""),
                    must=f.priority == "must",
                    mark=_mark(f),
                    words=cited,
                    sentence=Line(text=f.intent, mark="usual") if f.intent else Line(),
                )
            )
        else:
            pack.not_included.append(_left_out(pack, f, cited))
    used = {g for f in pack.features if (g := f.group)}
    pack.groups = [g for g in pack.groups if g.id in used]
    there = {fold(n.what) for n in pack.not_included}
    for d in brief.declined:
        if fold(d.what) in there:
            continue
        pack.not_included.append(
            NotIncluded(
                id=pack.new_id("N"),
                what=d.what,
                kind="refused",
                why=d.reason,
                instead=d.alternative,
                mark=_mark(d),
                words=_cited(pack, d.what),
            )
        )


def _left_out(pack: Package, f: FeatureRecord, cited: list[str]) -> NotIncluded:
    kind: NotIncludedKind = (
        "later"
        if f.scope_status == "later"
        else "not_possible"
        if f.scope_status in ("unsupported", "needs-engineering")
        else "refused"
    )
    return NotIncluded(
        id=pack.new_id("N"), ref=f.id, what=f.name, kind=kind, mark=_mark(f), words=cited
    )


def _offered(qa: Sequence[QaRecord]) -> list[str]:
    cards = [q.card for q in qa if q.card.type == "features" and q.status != "superseded"]
    return list(dict.fromkeys(o.label for c in cards for o in c.options if o.label.strip()))


def close_offers(pack: Package, offered: Sequence[str]) -> None:
    """Every option that was offered has an end: what is neither in nor refused was simply not picked."""
    known = {fold(f.name) for f in pack.features} | {fold(n.what) for n in pack.not_included}
    for label in offered:
        if fold(label) in known:
            continue
        known.add(fold(label))
        pack.not_included.append(
            NotIncluded(
                id=pack.new_id("N"),
                what=label,
                kind="not_picked",
                why=t(pack.language, "words.not_picked_from"),
                mark="usual",
            )
        )


def look_words_from(pack: Package, qa: Sequence[QaRecord]) -> None:
    """The answers of the look batch point to their sentence in part 14."""
    by_card = {u.source: u.id for u in pack.words if u.origin == "answer"}
    for q in qa:
        name = q.card.look_question
        number = by_card.get(q.card_id)
        if name in LOOK_QUESTIONS and number:
            choice: LookChoice = getattr(pack.look, name)
            if number not in choice.words and (choice.label or choice.own_words):
                choice.words.append(number)


def known_lines(brief: Brief) -> list[str]:
    """What the talk settled so far, one line each: field, value, how sure."""
    out: list[str] = []
    for section in ("idea", "context", "audience", "experience", "access", "data", "constraints"):
        for name, item in getattr(brief, section).items():
            if item.has_value():
                value = item.value
                text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
                out.append(f"{section}.{name}: {text} ({_mark(item)})")
    written = {r.ref for r in brief.package.people} if brief.package else set[str]()
    out += [
        f"person: {r.name_in_user_words}: {r.goal} ({_mark(r)})"
        for r in brief.roles
        if r.id not in written  # what the package itself wrote there is no news
    ]
    out += [f"{g.term} is the person's word; not: {', '.join(g.avoid)}" for g in brief.glossary]
    out += [f"fact: {f.statement}" for f in brief.domain_facts]
    return list(dict.fromkeys(out))


__all__ = [
    "WriteInput",
    "base_package",
    "close_offers",
    "known_lines",
    "look_words_from",
    "write_input",
]
