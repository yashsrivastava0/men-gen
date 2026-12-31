"""Is the package complete, and does it fit together? All by code (AGENT-1-PACKAGE.md, section 7, and prompt 14, 3.6).

``run_checks`` reads a package and returns what is wrong, each with a code and the numbers it is about; nothing is changed.
The texts are written for the call that repairs it. What the person sees is written in the catalog.
"""

from __future__ import annotations

import re
from collections.abc import Iterator, Sequence

from mde_compass.catalog.fact_kinds import words_of
from mde_compass.domain.package import (
    FEATURE_LINES,
    Finding,
    NotIncluded,
    Package,
)
from mde_compass.engine.package_join import has, uncited
from mde_compass.engine.package_marks import GUESSABLE, NUMERAL, invented_facts
from mde_compass.engine.package_text import areas, content_words, fact_words, fold, has_phrase, stem
from mde_compass.engine.package_walk import (
    lines,
    models,
    numbers_in,
    ref_spots,
    text_spots,
)

MAX_CHECKS = 5  # "Please check these" never has more
MIN_CONSEQUENCES = 3


def run_checks(pack: Package, *, offered: Sequence[str] = ()) -> list[Finding]:
    """Everything that is wrong, in a stable order. ``offered`` are the options of the feature card, by their label."""
    out: list[Finding] = []
    for check in (
        _cards,
        _ways,
        _areas,
        _came_back,
        _needs,
        _words,
        _figures,
        _people,
        _niche,
        _numbers,
        _links,
        _screens,
        _told,
        _marks,
        _please_check,
    ):
        out.extend(check(pack))
    out.extend(_offered(pack, offered))
    return out


def _f(code: str, text: str, *ids: str, serious: bool = True) -> Finding:
    return Finding(code=code, text=text, ids=[i for i in ids if i], serious=serious)


# 1 ------------------------------------------------------------------------------------------ every card is complete
def _cards(pack: Package) -> Iterator[Finding]:
    for f in pack.features:
        empty = [n for n in FEATURE_LINES if not has(f, n) and n not in f.not_applicable]
        if empty:
            yield _f(
                "card_incomplete", f"{f.id} {f.name} says nothing about: {', '.join(empty)}", f.id
            )


# 2 ------------------------------------------------------------------------ a way in, a path and a screen for each one
def _ways(pack: Package) -> Iterator[Finding]:
    screens = {s.id for s in pack.screens}
    walked = {s for p in pack.paths for s in p.screens}
    for f in pack.features:
        mine = [s for s in f.screens if s in screens]
        if not mine:
            yield _f("feature_no_screen", f"{f.id} {f.name} has no screen", f.id)
        elif not walked & set(mine):
            yield _f("feature_no_path", f"{f.id} {f.name} is on no path", f.id)
        if not f.starts.filled():
            yield _f("feature_no_way_in", f"{f.id} {f.name} does not say where it starts", f.id)


# 3 ----------------------------------------------------------------------------------------------- the ten areas
def _areas(pack: Package) -> Iterator[Finding]:
    answered = {a.area for a in pack.areas}
    for area in areas():
        if area.id not in answered:
            yield _f("area_unanswered", f"nothing is said about the area {area.id}: {area.means}")


# 4 ------------------------------------------------------------------------------- a refused thing never comes back
def _denied(sentence: str) -> bool:
    return has_phrase(sentence, fact_words().negation)


def _names(entry: NotIncluded) -> list[str]:
    return [n for n in (entry.what, *entry.also_called) if n.strip()]


def names_it(sentence: str, name: str) -> bool:
    """Whether a sentence speaks of the thing: its words stand close together, in any order."""
    want = [stem(w) for w in words_of(name) if stem(w) in content_words(name)]
    if not want:
        return bool(fold(name)) and f" {fold(name)} " in f" {fold(sentence)} "
    have = [stem(w) for w in words_of(sentence)]
    if any(w not in have for w in want):
        return False
    if len(want) == 1:
        return True
    window = 2 * len(want) + 2
    return any(all(w in have[i : i + window] for w in want) for i in range(len(have)))


# where a refusal may honestly be named: "not part of it", and what somebody does not notice
_MAY_SAY_NO = re.compile(r"^(not_part|other_side|never_sees|reason)")
_BUILT = frozenset("FPSM")


def came_back(pack: Package, entry: NotIncluded) -> list[tuple[str, str]]:
    """``(number, sentence)`` wherever the thing is built after all."""
    # the person themselves chose something with the same word in its name: then the word alone proves nothing
    chosen = [f.name for f in pack.features if f.mark in ("said", "usual")]
    names = [n for n in _names(entry) if not any(names_it(c, n) for c in chosen)]
    hits: list[tuple[str, str]] = []
    for spot in text_spots(pack):
        if spot.owner[0] not in _BUILT or not spot.owner[1:].isdigit():
            continue
        if _MAY_SAY_NO.match(spot.path) or spot.field == "reason":
            continue
        for sentence in re.split(r"(?<=[.;!?।])\s+", spot.value):
            if not _denied(sentence) and any(names_it(sentence, n) for n in names):
                hits.append((spot.owner, sentence))
                break
    return hits


def _came_back(pack: Package) -> Iterator[Finding]:
    for entry in pack.not_included:
        if entry.kind != "refused":
            continue
        for owner, sentence in came_back(pack, entry):
            yield _f(
                "refused_came_back",
                f'{entry.id} "{entry.what}" was refused, but {owner} says: {sentence}',
                owner,
                entry.id,
            )


# 5 ------------------------------------------------------------------- nothing needs something that is not there
def _needs(pack: Package) -> Iterator[Finding]:
    left_out = {fold(n.what): n for n in pack.not_included}
    for f in pack.features:
        entry = left_out.get(fold(f.name))
        if entry is not None:
            yield _f("in_and_out", f"{f.name} is in the first version and left out", f.id, entry.id)
        for need in f.needs:
            if need.startswith("N"):
                yield _f("needs_left_out", f"{f.id} {f.name} needs {need}, which is left out", f.id)


# 6 ------------------------------------------------------------------------------- every option offered has an end
def _offered(pack: Package, offered: Sequence[str]) -> Iterator[Finding]:
    known = {fold(f.name) for f in pack.features} | {fold(n.what) for n in pack.not_included}
    for label in offered:
        if fold(label) not in known:
            yield _f(
                "option_without_end", f'"{label}" was offered and has no end: in, later or refused'
            )


# 7 --------------------------------------------------------------------------- every sentence of the user has a place
def _words(pack: Package) -> Iterator[Finding]:
    for number in uncited(pack):
        said = pack.find(number)
        yield _f(
            "words_without_place", f'{number} "{said.text if said else ""}" has no place', number
        )


# 8 -------------------------------------------------------------------------------------- figures have a unit
def _figures(pack: Package) -> Iterator[Finding]:
    for r in pack.rules:
        for fig in r.figures:
            if not fig.unit.strip() or not fig.value.strip():
                yield _f("figure_without_unit", f"{r.id} {r.text}: {fig.value} has no unit", r.id)
        if not r.figures and NUMERAL.search(re.sub(r"\b[A-Z]\d{2,3}\b|\[[^\]]*\]", "", r.text)):
            yield _f(
                "figure_missing", f"{r.id} {r.text}: its figure is not listed", r.id, serious=False
            )


# 9 ------------------------------------------------------------------------------------------- the people
def _people(pack: Package) -> Iterator[Finding]:
    if not pack.people:
        yield _f("nobody", "no kind of person is named")
    for w in pack.people:
        empty = [n for n in ("signs_in", "may_see", "may_change") if not getattr(w, n).filled()]
        if not w.first_screen:
            empty.append("first_screen")
        if empty:
            yield _f("person_incomplete", f"{w.id} {w.name} lacks: {', '.join(empty)}", w.id)


# 10 ------------------------------------------------------------------------------------------- the niche
def _niche(pack: Package) -> Iterator[Finding]:
    good = [c for c in pack.niche.consequences if c.filled() and c.points]
    want = min(MIN_CONSEQUENCES, len(pack.features))
    if len(good) < want:
        yield _f(
            "niche_thin",
            f"the niche has {len(good)} consequences that show in a feature or screen; {want} are needed",
        )


# ------------------------------------------------------------------------------------ no number leads nowhere
def _numbers(pack: Package) -> Iterator[Finding]:
    known = {r.id for r in pack.records()}
    seen: set[tuple[str, str]] = set()
    for spot in ref_spots(pack):
        if spot.value and spot.value not in known and (spot.owner, spot.value) not in seen:
            seen.add((spot.owner, spot.value))
            yield _f(
                "number_leads_nowhere",
                f"{spot.owner} names {spot.value}, which is not there",
                spot.owner,
            )
    for spot in text_spots(pack):
        for number in numbers_in(spot.value):
            if number not in known and (spot.owner, number) not in seen:
                seen.add((spot.owner, number))
                yield _f(
                    "number_leads_nowhere",
                    f"{spot.owner} speaks of {number}, which is not there",
                    spot.owner,
                )
    ids = [r.id for r in pack.records()]
    for number in sorted({i for i in ids if ids.count(i) > 1}):
        yield _f("number_twice", f"{number} is given twice", number)


# ------------------------------------------------------------------------------- they name each other, both ways
def _links(pack: Package) -> Iterator[Finding]:
    pairs = (
        ("rule_and_screen", "rules", "screens", "screens", "rules"),
        ("feature_and_screen", "features", "screens", "screens", "features"),
        ("rule_and_feature", "rules", "features", "features", "rules"),
    )
    for code, left, left_field, right, right_field in pairs:
        rights = {r.id: r for r in getattr(pack, right)}
        lefts = {x.id: x for x in getattr(pack, left)}
        for x in lefts.values():
            for rid in getattr(x, left_field):
                if rid in rights and x.id not in getattr(rights[rid], right_field):
                    yield _f(code, f"{x.id} names {rid}, {rid} does not name {x.id}", x.id, rid)
        for r in rights.values():
            for lid in getattr(r, right_field):
                if lid in lefts and r.id not in getattr(lefts[lid], left_field):
                    yield _f(code, f"{r.id} names {lid}, {lid} does not name {r.id}", r.id, lid)


# ------------------------------------------------------------------------------- every screen is met, and reached
def _screens(pack: Package) -> Iterator[Finding]:
    walked = {s for p in pack.paths for s in p.screens}
    first = {w.first_screen for w in pack.people}
    start = pack.screens[0].id if pack.screens else ""
    # a link in an email or a tapped notification leads there from outside
    linked = {m.opens for m in pack.messages if m.channel != "in the app"}
    for s in pack.screens:
        if s.id not in walked:
            yield _f("screen_on_no_path", f"{s.id} {s.name} is on no path", s.id)
        if not s.comes_from and not s.main_place and s.id not in first | linked | {start}:
            yield _f("screen_unreachable", f"nothing leads to {s.id} {s.name}", s.id)
        if not s.features:
            yield _f("screen_without_feature", f"{s.id} {s.name} serves no feature", s.id)
        if not s.purpose.filled() or not s.shows:
            yield _f("screen_empty", f"{s.id} {s.name} does not say what it is for and shows", s.id)


# --------------------------------------------------------------------- others are told: then there is a message
def _told(pack: Package) -> Iterator[Finding]:
    for th in pack.things:
        for st in th.states:
            if st.message or numbers_in(st.others):
                continue
            if any(
                has_phrase(x, fact_words().told) and not _denied(x)
                for x in re.split(r"(?<=[.;!?।])\s+", st.others)
            ):
                yield _f(
                    "state_without_message",
                    f'{th.id} {th.name}, state "{st.name}": the others are told, but no message is named',
                    th.id,
                )
    for m in pack.messages:
        if not m.text.strip() or not m.opens:
            yield _f(
                "message_incomplete", f"{m.id} ({m.when}) lacks its text or what it opens", m.id
            )


# --------------------------------------------------------------------------- nothing invented, nothing unmarked
def _marks(pack: Package) -> Iterator[Finding]:
    said = " ".join(f"{u.asked} {u.text}" for u in pack.words)
    for owner, _, line in lines(pack):
        if line.mark == "said" and not line.words:
            yield _f(
                "said_without_words", f'{owner} "{line.text}" is called said, by nobody', owner
            )
    for rec in pack.records():
        if getattr(rec, "mark", "") == "said" and not getattr(rec, "words", []):
            yield _f("said_without_words", f"{rec.id} is called said, by nobody", rec.id)
    held = {id(m) for o, _, m in models(pack) if getattr(pack.find(o), "edited", False)}
    for spot in text_spots(pack):
        if spot.owner in ("pretend_world", "look") or spot.field == "reason":
            continue
        if (spot.owner[0] in "NCOL" and spot.owner[1:].isdigit()) or id(spot.holder) in held:
            continue
        for kind, words in invented_facts(spot.value, said):
            if kind in GUESSABLE:
                continue
            yield _f("invented_fact", f'{spot.owner}: nobody said "{words}" ({kind})', spot.owner)


def _please_check(pack: Package) -> Iterator[Finding]:
    if len(pack.please_check) > MAX_CHECKS:
        yield _f(
            "too_many_checks", f"{len(pack.please_check)} points to check; at most {MAX_CHECKS}"
        )
    for c in pack.please_check:
        ids = [a.id for a in c.answers]
        if not 2 <= len(ids) <= 3 or c.proposal not in ids:
            yield _f("check_incomplete", f"{c.id} needs 2 or 3 answers and one proposal", c.id)


__all__ = ["MAX_CHECKS", "came_back", "names_it", "run_checks"]
