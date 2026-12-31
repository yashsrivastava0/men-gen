"""From what a call wrote to the records of the package (D-285): numbers, what may change, and links in both directions.

* :class:`Numbers` gives something new its number, and gives a record that existed before (same kind, same name) its old
  one, so a package written twice from the same talk is the same package.
* :func:`apply_records` takes over whole records. A record the person changed by hand stays; a line the person said stays.
* :func:`mend_links` makes everything name each other: rule and screen, feature and screen, feature and rule, a screen
  and where one comes from. What points to nothing is dropped.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from pydantic import BaseModel

from mde_compass.domain.package import (
    FEATURE_LINES,
    PACKAGE_ID_RE,
    RECORD_LISTS,
    Figure,
    LifeState,
    Line,
    MessageRecord,
    Package,
    PathRecord,
    PathStep,
    PersonRecord,
    Picture,
    RuleRecord,
    ScreenAction,
    ScreenSheet,
    ServiceRecord,
    ThingRecord,
)
from mde_compass.engine.package_details import channel, picture_source
from mde_compass.engine.package_text import content_words, fold
from mde_compass.engine.package_walk import (
    look_words,
    map_texts,
    numbers_in,
    ref_spots,
    replace_numbers,
    text_spots,
)
from mde_compass.engine.package_wire import (
    FeatureOut,
    LineOut,
    MessageOut,
    PathOut,
    PersonOut,
    RecordsOut,
    RuleOut,
    ScreenOut,
    ServiceOut,
    ThingOut,
)

# what a record is recognised by when a package is written again
KEY_FIELD = {
    "W": "name",
    "G": "name",
    "F": "name",
    "N": "what",
    "P": "name",
    "R": "text",
    "M": "when",
    "T": "name",
    "V": "name",
    "S": "name",
    "A": "text",
    "C": "question",
    "O": "question",
    "L": "question",
    "U": "text",
}


@dataclass
class Numbers:
    """The numbers of one writing run. ``before`` is the package as it was written last time, or None."""

    pack: Package
    before: Package | None = None
    used: set[str] = field(default_factory=set)
    refs: dict[str, str] = field(default_factory=dict)  # what the call named it -> its number

    def give(self, kind: str, key: str, ref: str = "") -> str:
        number = ""
        for old in getattr(self.before, RECORD_LISTS[kind], []) if self.before else []:
            taken = old.id in self.used or self.pack.find(old.id) is not None
            if not taken and fold(str(getattr(old, KEY_FIELD[kind]))) == fold(key):
                number = old.id
                break
        number = number or self.pack.new_id(kind)
        self.used.add(number)
        if ref:
            self.refs[ref] = number
        return number

    def old(self, number: str) -> Any | None:
        return self.before.find(number) if self.before else None


def u_numbers(words: str) -> list[str]:
    return list(dict.fromkeys(re.findall(r"\bU\d{2,}\b", words)))


def line(out: LineOut, old: Line | None = None, **more: Any) -> Line:
    """A line as the call wrote it. What the person said before stays word for word."""
    if old is not None and old.filled() and old.mark == "said":
        return old
    data = {
        "text": " ".join(out.text.split()),
        "mark": out.mark,
        "words": u_numbers(out.words),
        "reason": out.reason.strip(),
    }
    return (type(old) if old is not None and not more else Line)(**data, **more)


def lines(out: Sequence[LineOut], old: Sequence[Line] = ()) -> list[Line]:
    """A list of lines written again. A line the person said stays word for word, once, in the place where the call put
    it; when the call left it out, where it stood before."""
    rows = [line(x) for x in out if x.text.strip()]
    kept: set[int] = set()
    for at, own in enumerate(old):
        if own.mark != "said" or not own.filled():
            continue
        free = [i for i in range(len(rows)) if i not in kept]
        same = next((i for i in free if fold(rows[i].text) == fold(own.text)), None)
        if same is None:  # the same sentence in slightly other words
            same = next((i for i in free if _retold(rows[i], own)), None)
        if same is None:
            same = min(at, len(rows))
            rows.insert(same, own)
            kept = {i + 1 if i >= same else i for i in kept}
        rows[same] = own
        kept.add(same)
    return rows


def _retold(new: Line, own: Line) -> bool:
    """The call gave a line of the person back changed: it cites the same sentences and says mostly the same."""
    a, b = content_words(new.text), content_words(own.text)
    cites = new.mark == "said" and bool(set(new.words) & set(own.words))
    return cites and len(a & b) * 2 > max(len(a), len(b), 1)


def _meta(out: Any, old: Any | None) -> dict[str, Any]:
    if old is not None and old.mark == "said":
        return {"mark": old.mark, "words": old.words, "reason": old.reason, "ref": old.ref}
    return {
        "mark": out.mark,
        "words": u_numbers(out.words) or list(getattr(old, "words", [])),
        "reason": out.reason.strip(),
        "ref": old.ref if old is not None else "",
    }


def _l(out: Any, old: Any, *names: str) -> dict[str, Any]:
    return {
        n: line(getattr(out, n), getattr(old, n) if old is not None else None)
        if getattr(out, n).text.strip() or old is None
        else getattr(old, n)
        for n in names
    }


def person(out: PersonOut, number: str, old: PersonRecord | None = None) -> PersonRecord:
    return PersonRecord(
        id=number,
        name=out.name.strip() or (old.name if old else number),
        first_screen=out.first_screen or (old.first_screen if old else ""),
        **_meta(out, old),
        **_l(out, old, "who", "wants", "signs_in", "may_see", "may_change", "never_sees"),
    )


def fill_feature(card: Any, out: FeatureOut) -> None:
    """The card of a chosen feature, filled. Its name, its group and what the person decided are not touched."""
    single = _l(
        out, card, "sentence", "why", "starts", "does", "follows", "other_side", "done_when"
    )
    for name, value in single.items():
        setattr(card, name, value)
    card.must = out.must
    card.what_if = lines(out.what_if, card.what_if)
    card.not_part = lines(out.not_part, card.not_part)
    for name in ("people", "rules", "screens", "remembers", "needs", "leads_to"):
        given = [x for x in getattr(out, name) if x]
        setattr(card, name, list(dict.fromkeys(given or getattr(card, name))))
    # links are added from the other side later, so a line that has something is never "does not apply"
    card.not_applicable = [  # every "what if" has an answer, so it is never "does not apply"
        n for n in out.not_applicable if n in FEATURE_LINES and n != "what_if" and not has(card, n)
    ]
    for w in u_numbers(out.words):
        if w not in card.words:
            card.words.append(w)
    card.reason = card.reason or out.reason.strip()


def has(card: Any, name: str) -> bool:
    value = getattr(card, name)
    return value.filled() if isinstance(value, Line) else bool(value)


def screen(out: ScreenOut, number: str, old: ScreenSheet | None = None) -> ScreenSheet:
    return ScreenSheet(
        id=number,
        name=out.name.strip() or (old.name if old else number),
        group=old.group if old else "",
        main_place=old.main_place if old else 0,
        people=out.people or (old.people if old else []),
        comes_from=old.comes_from if old else [],
        features=list(dict.fromkeys(out.features or (old.features if old else []))),
        rules=list(dict.fromkeys(out.rules or (old.rules if old else []))),
        shows=lines(out.shows, old.shows if old else ()) or (old.shows if old else []),
        does=[
            ScreenAction(text=a.text.strip(), follows=a.follows.strip(), to=a.to.strip())
            for a in out.does
            if a.text.strip()
        ]
        or (old.does if old else []),
        special=lines(out.special, old.special if old else ()),
        loading=out.loading.strip() or (old.loading if old else ""),
        empty=out.empty.strip() or (old.empty if old else ""),
        error=out.error.strip() or (old.error if old else ""),
        retry=out.retry.strip() or (old.retry if old else ""),
        picture=_picture(out, old),
        **_meta(out, old),
        **_l(out, old, "purpose"),
    )


def _picture(out: ScreenOut, old: ScreenSheet | None) -> Picture | None:
    if not out.picture.strip():
        return old.picture if old else None
    return Picture(
        subject=out.picture.strip(),
        mood=out.picture_mood.strip(),
        shape=out.picture_shape.strip(),
        source=picture_source(out.picture_source),
    )


def rule(out: RuleOut, number: str, old: RuleRecord | None = None) -> RuleRecord:
    said = old is not None and old.mark == "said"
    return RuleRecord(
        id=number,
        text=old.text if said and old else " ".join(out.text.split()) or (old.text if old else ""),
        applies_to=out.applies_to or (old.applies_to if old else []),
        figures=old.figures
        if said and old
        else [
            Figure(value=f.value.strip(), unit=f.unit.strip(), of=f.of.strip())
            for f in out.figures
            if f.value.strip()
        ],
        features=list(dict.fromkeys([*(old.features if old else []), *out.features])),
        screens=list(dict.fromkeys([*(old.screens if old else []), *out.screens])),
        **_meta(out, old),
    )


def message(out: MessageOut, number: str, old: MessageRecord | None = None) -> MessageRecord:
    return MessageRecord(
        id=number,
        when=out.when.strip() or (old.when if old else ""),
        to=out.to.strip() or (old.to if old else ""),
        text=out.text.strip() or (old.text if old else ""),
        opens=out.opens.strip() or (old.opens if old else ""),
        switch=out.switch.strip(),
        channel=channel(out.channel) or (old.channel if old else ""),
        if_refused=out.if_refused.strip() or (old.if_refused if old else ""),
        **_meta(out, old),
    )


def thing(out: ThingOut, number: str, old: ThingRecord | None = None) -> ThingRecord:
    return ThingRecord(
        id=number,
        name=out.name.strip() or (old.name if old else number),
        details=[d.strip() for d in out.details if d.strip()] or (old.details if old else []),
        states=[
            LifeState(
                name=s.name.strip(),
                how=s.how.strip(),
                others=s.others.strip(),
                message=s.message.strip(),
                mark=s.mark,
            )
            for s in out.states
            if s.name.strip()
        ]
        or (old.states if old else []),
        **_meta(out, old),
        **_l(out, old, "how_many"),
    )


def path(out: PathOut, number: str, old: PathRecord | None = None) -> PathRecord:
    steps = [PathStep(text=s.text.strip(), screen=s.screen.strip()) for s in out.steps if s.text]
    steps = steps or (old.steps if old else [])
    planned = old.screens if old else []
    return PathRecord(
        id=number,
        name=out.name.strip() or (old.name if old else number),
        people=out.people or (old.people if old else []),
        steps=steps,
        screens=list(dict.fromkeys([s.screen for s in steps if s.screen] or planned)),
        what_if=lines(out.what_if, old.what_if if old else ()),
        **_meta(out, old),
        **_l(out, old, "done_when"),
    )


def service(out: ServiceOut, number: str, old: ServiceRecord | None = None) -> ServiceRecord:
    return ServiceRecord(
        id=number,
        name=out.name.strip() or (old.name if old else number),
        used_for=out.used_for.strip() or (old.used_for if old else ""),
        features=out.features or (old.features if old else []),
        in_preview=out.in_preview.strip() or (old.in_preview if old else ""),
        **_meta(out, old),
    )


BUILD: dict[str, tuple[str, Any]] = {
    "people": ("W", person),
    "screens": ("S", screen),
    "rules": ("R", rule),
    "messages": ("M", message),
    "things": ("T", thing),
    "paths": ("P", path),
    "services": ("V", service),
}
IS_NEW = re.compile(r"^new[\w-]*$", re.I)


def renumber(value: BaseModel, refs: Mapping[str, str]) -> Any:
    """What a call wrote with its own short names, with the real numbers in every field and sentence."""
    if not refs:
        return value

    def walk(node: Any) -> Any:
        if isinstance(node, str):
            return replace_numbers(node, dict(refs))
        if isinstance(node, list):
            return [walk(x) for x in node]
        if isinstance(node, dict):
            return {k: walk(v) for k, v in node.items()}
        return node

    return type(value).model_validate(walk(value.model_dump(mode="json")))


def apply_records(
    pack: Package,
    out: RecordsOut,
    numbers: Numbers,
    *,
    allowed: set[str] | None = None,
) -> set[str]:
    """Take over the records a call wrote again; returns the numbers that changed or are new. ``allowed`` names what it
    may write; features are only filled, never added, and nothing the person changed by hand is touched."""
    fresh: dict[str, str] = {}
    for name, (kind, _) in BUILD.items():
        for rec in getattr(out, name):
            if IS_NEW.match(rec.id) and rec.id not in fresh:
                key = str(getattr(rec, KEY_FIELD[kind], "")).strip()
                if key:
                    fresh[rec.id] = numbers.give(kind, key)
    out = renumber(out, fresh)
    changed: set[str] = set()
    for rec in out.features:
        card = pack.find(rec.id) if rec.id.startswith("F") else None
        if card is None or card.edited or (allowed is not None and rec.id not in allowed):
            continue
        before = card.model_dump_json()
        fill_feature(card, rec)
        if card.model_dump_json() != before:
            changed.add(rec.id)
    for name, (kind, build) in BUILD.items():
        rows: list[Any] = getattr(pack, name)
        for rec in getattr(out, name):
            if not PACKAGE_ID_RE.match(rec.id) or not rec.id.startswith(kind):
                continue
            at = next((i for i, r in enumerate(rows) if r.id == rec.id), None)
            is_new = rec.id in fresh.values()
            if at is None and not is_new:
                continue
            if at is None:
                rows.append(build(rec, rec.id))
                changed.add(rec.id)
                continue
            old = rows[at]
            if old.edited or (allowed is not None and rec.id not in allowed and not is_new):
                continue
            new = build(rec, rec.id, old)
            if new != old:
                rows[at] = new
                changed.add(rec.id)
    return changed


def add_rules(pack: Package, found: Sequence[RuleOut], numbers: Numbers) -> dict[str, str]:
    """New rules out of one group. A rule that is already there (same words) is not told twice."""
    refs: dict[str, str] = {}
    for r in found:
        if not r.text.strip():
            continue
        same = next((x for x in pack.rules if fold(x.text) == fold(r.text)), None)
        if same is None:
            number = numbers.give("R", r.text)
            pack.rules.append(rule(r, number))
        else:
            number = same.id
            same.features = list(dict.fromkeys([*same.features, *r.features]))
            same.screens = list(dict.fromkeys([*same.screens, *r.screens]))
        if r.id:
            refs[r.id] = number
    return refs


# ------------------------------------------------------------------------------------------- both directions
def _both(left: Iterable[Any], left_field: str, right: Iterable[Any], right_field: str) -> None:
    rights = {r.id: r for r in right}
    lefts = {x.id: x for x in left}
    for x in lefts.values():
        for rid in getattr(x, left_field):
            other = rights.get(rid)
            if other is not None and x.id not in getattr(other, right_field):
                getattr(other, right_field).append(x.id)
    for r in rights.values():
        for lid in getattr(r, right_field):
            one = lefts.get(lid)
            if one is not None and r.id not in getattr(one, left_field):
                getattr(one, left_field).append(r.id)


KIND_OF_FIELD: dict[str, str] = {
    "group": "G",
    "people": "W",
    "applies_to": "W",
    "rules": "R",
    "screens": "S",
    "remembers": "T",
    "needs": "F",
    "leads_to": "F",
    "features": "F",
    "screen": "S",
    "first_screen": "S",
    "opens": "S",
    "message": "M",
    "to": "S",
    "comes_from": "SM",
    "words": "U",
}


def drop_dangling(pack: Package) -> None:
    """Take out every number in a field that leads nowhere or to the wrong kind of record."""
    known = {r.id for r in pack.records()}
    for spot in ref_spots(pack):
        value = spot.value.strip()
        kinds = KIND_OF_FIELD.get(spot.field, "")
        if value in known and (not kinds or value[0] in kinds):
            continue
        if spot.index is None:
            setattr(spot.holder, spot.field, "")
        else:
            spot.put("")
    for spot in ref_spots(pack):
        if spot.index == 0:
            values = getattr(spot.holder, spot.field)
            setattr(spot.holder, spot.field, list(dict.fromkeys(v for v in values if v)))


def drop_dangling_mentions(pack: Package) -> None:
    """A number in brackets that leads nowhere leaves the sentence; one inside the sentence stays for the check."""
    known = {r.id for r in pack.records()}

    def clean(text: str) -> str:
        if not any(n not in known for n in numbers_in(text)):
            return text

        def bracket(m: re.Match[str]) -> str:
            parts = [p.strip() for p in m[1].split(",")]
            if not all(PACKAGE_ID_RE.match(p) for p in parts):
                return m[0]
            left = [p for p in parts if p in known]
            return f" ({', '.join(left)})" if left else ""

        return re.sub(r"\s*\(([^()]*)\)", bracket, text)

    map_texts(pack, clean)


def mend_links(pack: Package) -> None:
    """Everything names each other, in place. Running it again changes nothing."""
    drop_dangling(pack)
    _both(pack.features, "screens", pack.screens, "features")
    _both(pack.rules, "screens", pack.screens, "rules")
    _both(pack.features, "rules", pack.rules, "features")
    screens = {s.id: s for s in pack.screens}
    for s in pack.screens:
        for a in s.does:
            target = screens.get(a.to)
            if target is not None and target is not s and s.id not in target.comes_from:
                target.comes_from.append(s.id)
    for m in pack.messages:
        target = screens.get(m.opens)
        if target is not None and m.id not in target.comes_from:
            target.comes_from.append(m.id)
    for p in pack.paths:
        walked = [s.screen for s in p.steps if s.screen]
        p.screens = list(dict.fromkeys([*p.screens, *walked]))
    for card in pack.features:
        card.not_applicable = [n for n in card.not_applicable if not has(card, n)]
        card.people = card.people or _people_of(pack, card.screens)
    for s in pack.screens:
        s.people = s.people or list(
            dict.fromkeys(w for f in pack.features if f.id in s.features for w in f.people)
        )
        if not s.group:
            s.group = next((f.group for f in pack.features if f.id in s.features), "")
    drop_dangling_mentions(pack)
    _on_a_path(pack)


def _people_of(pack: Package, screens: Sequence[str]) -> list[str]:
    return list(dict.fromkeys(w for s in pack.screens if s.id in screens for w in s.people))


def _on_a_path(pack: Package) -> None:
    """A screen that a written step does not name joins the path of the screen that leads to it, with the words of the
    button that opens it. Only what the sheets already say; nothing is made up."""
    if not all(p.steps for p in pack.paths):
        return  # the paths are not written yet
    changed = True
    while changed:
        changed = False
        there = {s for p in pack.paths for s in p.screens}
        for s in pack.screens:
            if s.id in there:
                continue
            for frm in pack.screens:
                act = next((a for a in frm.does if a.to == s.id), None)
                p = next((p for p in pack.paths if frm.id in p.screens and not p.edited), None)
                if act is None or p is None:
                    continue
                last = max(
                    (i for i, st in enumerate(p.steps) if st.screen == frm.id),
                    default=len(p.steps) - 1,
                )
                p.steps.insert(last + 1, PathStep(text=act.text, screen=s.id))
                p.screens = list(dict.fromkeys([st.screen for st in p.steps if st.screen]))
                changed = True
                break


def uncited(pack: Package) -> list[str]:
    """The user's sentences nothing points to and that have no reason for it."""
    used = {s.value for s in ref_spots(pack) if s.field == "words"} | look_words(pack.look)
    for spot in text_spots(pack):
        used.update(numbers_in(spot.value))
    return [u.id for u in pack.words if u.id not in used and not u.no_place]


__all__ = [
    "Numbers",
    "add_rules",
    "apply_records",
    "drop_dangling",
    "fill_feature",
    "has",
    "line",
    "lines",
    "mend_links",
    "message",
    "path",
    "person",
    "renumber",
    "rule",
    "screen",
    "service",
    "thing",
    "u_numbers",
    "uncited",
]
