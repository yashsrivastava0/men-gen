"""One touch on the approval page, and everything that depends on it follows (D-285).

``plan_change`` works on a copy and gives back patch operations (``engine/package_patch`` applies them, so versions and
undo come for free), plain notices for the person, and the changed package. In three steps:

1. **Code does what code can.** The line itself, word for word; a feature that leaves takes along its card, the screens
   only it needed, the rules only it used, path steps, messages; a stand-in is replaced by the answer.
2. **One call writes the rest again**: only the records that speak of what changed, and the card and screen of a feature
   that comes in. It cannot touch anything else.
3. **Code joins and checks.** What does not fit together afterwards is told, never hidden.

The person's words become a new ``U`` record. A refused thing comes back only here, by the person's own touch.
"""

from __future__ import annotations

import asyncio
import re
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Any, cast

from pydantic import BaseModel

from mde_compass.domain.brief import Brief
from mde_compass.domain.changes import PatchOp
from mde_compass.domain.events import PackageAction
from mde_compass.domain.package import (
    PACKAGE_ID_RE,
    RECORD_LISTS,
    AreaAnswer,
    FeatureCard,
    FeatureGroupRecord,
    Figure,
    Finding,
    Line,
    NotIncluded,
    Package,
    PackageRecord,
    ReadingResult,
    RuleRecord,
    ScreenAction,
    ScreenSheet,
    SizeName,
    UserWords,
)
from mde_compass.engine import look_words
from mde_compass.engine import package_floor as floor
from mde_compass.engine import package_join as join
from mde_compass.engine.package_checks import came_back, names_it, run_checks
from mde_compass.engine.package_marks import NUMERAL, open_lines, settle_marks, take_out_invented
from mde_compass.engine.package_plan import (
    feature_in,
    left_out_rows,
    plan_rows,
    screen_in,
    word_rows,
)
from mde_compass.engine.package_repair import part_rows, put_part_lines, record_rows
from mde_compass.engine.package_text import areas, fold, t
from mde_compass.engine.package_walk import (
    Spot,
    map_texts,
    numbers_in,
    ref_spots,
    text_spots,
)
from mde_compass.engine.package_wire import ChangeInput, ChangeOutput, Todo, blocks
from mde_compass.engine.package_write import Run, close_cards, size_of, strip_refused
from mde_compass.engine.ports import Ports, TurnContext

MAX_RECORDS = 10  # what one call may write again
MAX_CALLS = 3
PARTS = (
    "app",
    "niche",
    "pretend_world",
    "offline",
    "look",
    "areas",
    "size",
    "size_from",
    "reading",
)
LOOKS = ("style", "colours", "main_screen", "liked_app")
REWRITTEN = frozenset("WFSRMTPV")


@dataclass
class ChangePlan:
    """What to apply. ``error`` is a plain sentence when the touch is not possible; then there are no ops."""

    ops: list[PatchOp] = field(default_factory=list)
    notices: list[str] = field(default_factory=list)
    package: Package | None = None  # how it will look: the ops give exactly this
    error: str = ""
    findings: list[Finding] = field(default_factory=list)  # new faults, also kept in reading.left
    used_fallback: bool = False


class _Refused(Exception):
    """The touch is not possible; the key of a sentence in the catalog."""


@dataclass
class _Work:
    pack: Package
    action: PackageAction
    turn_id: str = ""
    word: str = ""  # the U number of the person's words
    asked: list[str] = field(default_factory=list)  # for the call: what changed
    speak: list[str] = field(default_factory=list)  # records that speak of it and have to follow
    write: Todo = field(default_factory=Todo)
    notices: list[str] = field(default_factory=list)

    def t(self, key: str, **values: object) -> str:
        return t(self.pack.language, key, **values)

    def say(self, text: str, asked: str) -> str:
        """The person's words as a record of part 14."""
        number = self.pack.new_id("U")
        self.pack.words.append(
            UserWords(id=number, asked=asked, text=text, origin="change", source=self.turn_id)
        )
        self.word = number
        return number


async def plan_change(
    brief: Brief, action: PackageAction, ports: Ports, ctx: TurnContext, *, turn_id: str = ""
) -> ChangePlan:
    old = brief.package
    if old is None or not old.written:
        return ChangePlan(error=t(ctx.language, "error.no_package"))
    pack = old.model_copy(deep=True)
    work = _Work(pack=pack, action=action, turn_id=turn_id)
    try:
        _DO[action.action](work)
    except _Refused as exc:
        return ChangePlan(error=work.t(str(exc)))
    run = Run(ports=ports, ctx=ctx)
    await _follow(work, run)
    _join(old, pack)
    strip_refused(pack, run)
    if pack.size_from != "user":
        pack.size = size_of(len(pack.screens))
    findings = _new_faults(old, pack)
    if findings:
        pack.reading = pack.reading or ReadingResult()
        known = {(f.code, tuple(f.ids)) for f in pack.reading.left}
        pack.reading.left += [f for f in findings if (f.code, tuple(f.ids)) not in known]
        names = _names(pack, [i for f in findings for i in f.ids])
        if names:
            work.notices.append(work.t("notice.look_at", names=names))
    return ChangePlan(
        ops=diff(old, pack),
        notices=list(dict.fromkeys(work.notices)),
        package=pack,
        findings=findings,
        used_fallback=bool(run.fallbacks),
    )


# ------------------------------------------------------------------------------------------------ the touches
def _set_feature(w: _Work) -> None:
    target, value = w.action.target, w.action.value
    rec = w.pack.find(target)
    if rec is None or target[0] not in "FN":
        raise _Refused("error.no_target")
    if value not in ("first", "later", "no"):
        raise _Refused("error.no_value")
    name = rec.name if isinstance(rec, FeatureCard) else rec.what
    said = w.t(f"words.{value}", names=name)
    said = f"{said} {w.action.text.strip()}".strip()
    if isinstance(rec, FeatureCard):
        if value == "first":
            rec.mark, rec.words = "said", [*rec.words, w.say(said, name)]
            return
        if len(w.pack.features) == 1:
            raise _Refused("error.last_feature")
        _take_out(w, rec, value, w.say(said, name))
        return
    number = w.say(said, name)
    if value == "first":
        _bring_in(w, rec, number)
        return
    rec.kind = "later" if value == "later" else "refused"
    rec.why = w.action.text.strip() or w.t(f"words.{_WHY[value]}")
    rec.mark, rec.words, rec.edited = "said", [number], True
    w.notices.append(w.t("notice.later" if value == "later" else "notice.refused", name=name))


_WHY = {"later": "later_from", "no": "not_included_from"}


def _answer_check(w: _Work) -> None:
    check = next((c for c in w.pack.please_check if c.id == w.action.target), None)
    if check is None:
        raise _Refused("error.no_target")
    text = w.action.text.strip()
    ready = next((a for a in check.answers if a.id == w.action.value), None)
    if ready is None and not text:
        raise _Refused("error.no_text" if not w.action.value else "error.no_value")
    said = " ".join(x for x in (ready.text if ready else "", text) if x)
    check.answer = ready.id if ready else ""
    check.own_words, check.edited, check.mark = text, True, "said"
    check.words = [w.say(said, check.question)]
    if ready is not None and ready.id == check.proposal and not text:
        return  # the package already says so
    w.asked.append(w.t("change.answer", question=check.question, answer=said))
    w.speak += check.about


def _assumed(w: _Work) -> None:
    row = next((a for a in w.pack.assumed if a.id == w.action.target), None)
    if row is None:
        raise _Refused("error.no_target")
    text = w.action.text.strip()
    if not text:
        row.state = "accepted"
        return
    before = row.text
    number = w.say(text, before)
    row.text, row.state, row.mark, row.words, row.edited = text, "changed", "said", [number], True
    rule = next((r for r in w.pack.rules if r.id in row.about), None)
    new_rule = _same_change(rule.text, before, text) if rule is not None else ""
    if rule is not None and new_rule:
        _rule_text(rule, new_rule, number)
        w.speak += _dependants(w.pack, rule.id)
    w.speak += [i for i in row.about if not new_rule or rule is None or i != rule.id]
    w.asked.append(w.t("change.line", what=", ".join(row.about) or row.id, old=before, new=text))


def _same_change(rule: str, before: str, now: str) -> str:
    """The rule with the change that was made to the assumed line, where code can be sure of it: both said the same, or
    only the one figure is another. "" when somebody has to write the sentence."""
    if fold(rule) == fold(before):
        return now
    old, new = NUMERAL.findall(before), NUMERAL.findall(now)
    if len(old) != 1 or len(new) != 1 or NUMERAL.findall(rule).count(old[0]) != 1:
        return ""
    if fold(NUMERAL.sub("#", before)) != fold(NUMERAL.sub("#", now)):
        return ""
    return NUMERAL.sub(lambda m: new[0] if m[0] == old[0] else m[0], rule)


def _answer_open(w: _Work) -> None:
    point = next((o for o in w.pack.open_points if o.id == w.action.target), None)
    if point is None:
        raise _Refused("error.no_target")
    text = w.action.text.strip()
    if not text:
        raise _Refused("error.no_text")
    number = w.say(text, point.question)
    w.pack.open_points.remove(point)
    others = {a for o in w.pack.open_points if o.stand_in == point.stand_in for a in o.about}
    placed: set[str] = set()
    for spot in list(text_spots(w.pack)) if point.stand_in.strip() else []:
        if spot.owner in point.about and point.stand_in in spot.value and spot.owner[0] not in "OC":
            spot.put(spot.value.replace(point.stand_in, text))
            _said(w.pack, spot, number)
            placed.add(spot.owner)
    w.asked.append(w.t("change.answer", question=point.question, answer=text))
    # where no stand-in stood, or where another question is still open, somebody has to write the sentence
    w.speak += [i for i in point.about if i not in placed or i in others]


def _said(pack: Package, spot: Spot, number: str) -> None:
    holder: Any = spot.holder
    if not hasattr(holder, "mark"):
        holder = pack.find(spot.owner)
    if holder is not None and hasattr(holder, "words"):
        holder.mark, holder.words = "said", list(dict.fromkeys([*holder.words, number]))


def _change_line(w: _Work) -> None:
    text = w.action.text.strip()
    if not text:
        raise _Refused("error.no_text")
    m = re.fullmatch(r"(\w+)\.(\w+)(?:\[(\d+)\])?", w.action.target)
    if m is None:
        raise _Refused("error.no_target")
    head, name, at = m[1], m[2], m[3]
    numbered = PACKAGE_ID_RE.match(head) is not None
    if not numbered and head not in ("app", "niche", "look"):
        raise _Refused("error.no_target")
    owner: Any = w.pack.find(head) if numbered else getattr(w.pack, head)
    if owner is None or name not in type(owner).model_fields or name in _NOT_TEXT or head[0] == "U":
        raise _Refused("error.no_target")
    value = getattr(owner, name)
    if at is not None:
        value = value[int(at)] if isinstance(value, list) and int(at) < len(value) else None
    if not isinstance(value, str | Line):
        raise _Refused("error.no_target")
    before = value.text if isinstance(value, Line) else value
    if text == before:
        return
    number = w.say(text, before or w.t("change.asked_line", what=w.action.target))
    if isinstance(value, Line):
        value.text, value.mark, value.words, value.reason = text, "said", [number], ""
    elif at is not None:
        getattr(owner, name)[int(at)] = text
    elif isinstance(owner, RuleRecord) and name == "text":
        _rule_text(owner, text, number)
    else:
        setattr(owner, name, text)
    if isinstance(owner, PackageRecord):
        owner.edited = True
        if not isinstance(value, Line):
            owner.mark, owner.words = "said", list(dict.fromkeys([*owner.words, number]))
    for row in w.pack.assumed:  # what we assumed there is no guess any more
        if fold(row.text) == fold(before):
            row.text, row.state, row.mark, row.words = text, "changed", "said", [number]
    what = head if numbered else w.action.target
    w.asked.append(w.t("change.line", what=what, old=before, new=text))
    if numbered:
        w.speak += _dependants(w.pack, head, name=before if name in ("name", "what") else "")


_NOT_TEXT = frozenset(
    {"id", "ref", "group", "reason", "kind", "mark", "state", "first_screen", "opens"}
)


def _change_look(w: _Work) -> None:
    text = w.action.text.strip()
    if w.action.target not in LOOKS:
        raise _Refused("error.no_target")
    if not text:
        raise _Refused("error.no_text")
    look = w.pack.look
    choice = getattr(look, w.action.target)
    number = w.say(text, w.t(f"doc.look_{w.action.target}"))
    choice.own_words, choice.mark, choice.words, choice.reason = text, "said", [number], ""
    choice.strength = look_words.strength_of(text)
    if w.action.target == "liked_app":
        choice.label = choice.label or text[:80]
    elif w.action.target == "colours" and look.palette is not None:
        mine = look_words.palette_from_own(text, look.palette, name=look.palette.name)
        look.palette = mine or look.palette
    elif w.action.target == "style" and look.style_look is not None:
        part = look_words.style_from_words(text)
        look.style_look = look.style_look.model_copy(update=part)
    elif w.action.target == "main_screen" and (layout := look_words.layout_from_words(text)):
        look.main_layout = cast(Any, layout)
        if look.sketch is not None:
            look.sketch.layout = cast(Any, layout)


def _set_size(w: _Work) -> None:
    if w.action.value not in ("small", "medium", "large"):
        raise _Refused("error.no_value")
    w.pack.size, w.pack.size_from = cast(SizeName, w.action.value), "user"
    size = w.t(f"size.{w.action.value}")
    number = w.say(w.t("change.size", size=size), "")
    w.pack.words[-1].no_place = ""
    # the sentence stands where the size stands: with the number of apps, in part 1
    if number not in w.pack.app.apps.words:
        w.pack.app.apps.words.append(number)
    w.notices.append(w.t("notice.size", size=size))


_DO = {
    "set_feature": _set_feature,
    "answer_check": _answer_check,
    "assumed": _assumed,
    "answer_open": _answer_open,
    "change_line": _change_line,
    "change_look": _change_look,
    "set_size": _set_size,
}


def _rule_text(rule: RuleRecord, text: str, number: str) -> None:
    """A rule in the person's words. Its one figure follows the new number; several are written again by the call."""
    before = NUMERAL.findall(rule.text)
    now = NUMERAL.findall(text)
    if len(rule.figures) == 1 and len(now) == 1:
        rule.figures = [rule.figures[0].model_copy(update={"value": now[0]})]
    elif not now:
        rule.figures = []
    elif now != before:
        kept = {f.value: f for f in rule.figures}
        units = [f.unit for f in rule.figures]
        rule.figures = [
            kept.get(n)
            or Figure(value=n, unit=units[i] if i < len(units) else units[-1] if units else "")
            for i, n in enumerate(now)
        ]
        rule.figures = [f for f in rule.figures if f.unit]
    rule.text, rule.mark, rule.words, rule.reason, rule.edited = text, "said", [number], "", True


def _dependants(pack: Package, number: str, *, name: str = "") -> list[str]:
    """The records that speak of a changed one: first those that name it in a sentence, then those that point to it."""
    speaks: list[str] = []
    points: list[str] = []
    for spot in text_spots(pack):
        if spot.owner == number:
            continue
        if number in numbers_in(spot.value) or (name and names_it(spot.value, name)):
            speaks.append(spot.owner)
    for spot in ref_spots(pack):
        if spot.value == number and spot.owner != number:
            points.append(spot.owner)
    return list(dict.fromkeys([*speaks, *points]))


# ------------------------------------------------------------------------------------- a feature leaves, or comes
def _take_out(w: _Work, card: FeatureCard, value: str, number: str) -> None:
    pack = w.pack
    entry = NotIncluded(
        id=pack.new_id("N"),
        ref=card.ref,
        what=card.name,
        kind="later" if value == "later" else "refused",
        why=w.action.text.strip() or w.t(f"words.{_WHY[value]}"),
        mark="said",
        words=[number],
        edited=True,
    )
    needing = [f for f in pack.features if card.id in f.needs]
    pack.features.remove(card)
    gone = {card.id}
    lost: list[ScreenSheet] = []
    for s in list(pack.screens):
        if card.id in s.features:
            s.features.remove(card.id)
            if not s.features:
                lost.append(s)
                pack.screens.remove(s)
                gone.add(s.id)
    for r in list(pack.rules):
        r.features = [f for f in r.features if f not in gone]
        r.screens = [s for s in r.screens if s not in gone]
        if r.id in card.rules and not r.features and not r.screens:
            pack.rules.remove(r)
            gone.add(r.id)
    for m in list(pack.messages):
        if m.opens in gone:
            pack.messages.remove(m)
            gone.add(m.id)
    kept_things = {x for f in pack.features for x in f.remembers}
    for x in list(pack.things):
        if x.id in card.remembers and x.id not in kept_things:
            pack.things.remove(x)
            gone.add(x.id)
    entry.falls_away = [s.name for s in lost]
    pack.not_included.append(entry)
    _clean(pack, gone)
    # a sentence that speaks of it is written again; code takes it out where the call does not
    w.speak += [owner for owner, _ in came_back(pack, _as_refused(entry))]
    w.speak += [f.id for f in needing]
    w.asked.append(w.t("change.went_out", name=card.name))
    w.notices.append(w.t("notice.later" if value == "later" else "notice.refused", name=card.name))
    if lost:
        names = ", ".join(f'"{s.name}"' for s in lost)
        w.notices.append(w.t("notice.screens_gone", names=names))
    w.notices += [w.t("notice.needed_by", by=f.name) for f in needing]


def _as_refused(entry: NotIncluded) -> NotIncluded:
    return entry.model_copy(update={"kind": "refused"})


def _clean(pack: Package, gone: set[str]) -> None:
    """Take the numbers that left out of every record that pointed to them, and what is empty without them."""
    for s in pack.screens:
        s.does = [a for a in s.does if a.to not in gone]
    for p in list(pack.paths):
        p.steps = [st for st in p.steps if st.screen not in gone]
        p.screens = [s for s in p.screens if s not in gone]
        if not p.screens:
            pack.paths.remove(p)
            gone.add(p.id)
    for v in list(pack.services):
        had = bool(v.features)
        v.features = [f for f in v.features if f not in gone]
        if had and not v.features:
            pack.services.remove(v)
            gone.add(v.id)
    rows: tuple[tuple[Any, str], ...] = (
        (pack.assumed, "about"),
        (pack.please_check, "about"),
        (pack.open_points, "about"),
        (pack.look_ups, "helps"),
        (pack.niche.consequences, "points"),
    )
    for found, name in rows:
        records: Any = found
        for rec in list(records):
            had = getattr(rec, name)
            left = [x for x in had if x not in gone]
            setattr(rec, name, left)
            if had and not left:
                records.remove(rec)
    used = {f.group for f in pack.features}
    empty = {g.area for g in pack.groups if g.id not in used}
    pack.groups = [g for g in pack.groups if g.id in used]
    empty -= {g.area for g in pack.groups}
    for a in pack.areas:  # an area that lost its last group is answered with no, and why
        if a.area in empty and a.state == "in":
            a.state, a.reason = "not_needed", t(pack.language, "change.area_out")
    screens = [s.id for s in sorted(pack.screens, key=lambda s: s.main_place or 9)]
    for who in pack.people:
        if who.first_screen in gone:
            mine = [s.id for s in pack.screens if who.id in s.people]
            who.first_screen = next(
                (s for s in screens if s in mine), screens[0] if screens else ""
            )


def _bring_in(w: _Work, entry: NotIncluded, number: str) -> None:
    pack = w.pack
    pack.not_included.remove(entry)
    group = next((g for g in pack.groups if g.area == floor.DEFAULT_AREA), None)
    if group is None:
        label = next(a.name(pack.language) for a in areas() if a.id == floor.DEFAULT_AREA)
        group = FeatureGroupRecord(id=pack.new_id("G"), name=label, area=floor.DEFAULT_AREA)
        pack.groups.append(group)
        for a in pack.areas:
            if a.area == floor.DEFAULT_AREA:
                pack.areas[pack.areas.index(a)] = AreaAnswer(area=a.area, state="in")
    near = [f for f in pack.features if f.group == group.id] or pack.features
    people = list(near[0].people) if near else [x.id for x in pack.people[:1]]
    card = FeatureCard(
        id=pack.new_id("F"),
        ref=entry.ref,
        name=entry.what,
        group=group.id,
        mark="said",
        words=[number],
        people=people,
    )
    sheet = ScreenSheet(
        id=pack.new_id("S"),
        name=entry.what,
        group=group.id,
        people=people,
        features=[card.id],
        purpose=Line(text=w.t("floor.goal", name=entry.what)),
    )
    home = next((s for s in sorted(pack.screens, key=lambda s: s.main_place or 9)), None)
    if home is not None:  # there is a way to it from the first main place, also without a call
        home.does.append(ScreenAction(text=w.t("floor.open", name=entry.what), to=sheet.id))
        w.speak.append(home.id)
    pack.features.append(card)
    pack.screens.append(sheet)
    w.write = Todo(features=[feature_in(pack, card)], screens=[screen_in(sheet, [])])
    w.asked.append(w.t("change.came_in", name=entry.what))
    w.notices.append(w.t("notice.first", name=entry.what))


# --------------------------------------------------------------------------------- the call, and code after it
async def _follow(w: _Work, run: Run) -> None:
    """The records that speak of the change are written again, at most ten in a call, side by side."""
    pack = w.pack
    speak = [
        i
        for i in dict.fromkeys(w.speak)
        if i[:1] in REWRITTEN
        and (r := pack.find(i)) is not None
        and not getattr(r, "edited", False)
    ]
    parts = [i for i in dict.fromkeys(w.speak) if i in ("app", "niche", "pretend_world", "offline")]
    if not (speak or parts or w.write.features):
        return
    portions = [speak[i : i + MAX_RECORDS] for i in range(0, len(speak), MAX_RECORDS)] or [[]]
    rest = [i for p in portions[MAX_CALLS:] for i in p]
    portions = portions[:MAX_CALLS]
    requests = [
        ChangeInput(
            language=pack.language,
            asked=blocks(w.asked),
            write=w.write if n == 0 else Todo(),
            change=[*record_rows(pack, ids), *(part_rows(pack) if parts and n == 0 else [])],
            around=record_rows(pack, _around(pack, ids, w)),
            plan=plan_rows(pack),
            left_out=left_out_rows(pack),
            words=word_rows(pack),
        )
        for n, ids in enumerate(portions)
    ]
    answers = await asyncio.gather(
        *(run.call("change", run.ports.package_changer, r, floor.floor_change) for r in requests)
    )
    numbers = join.Numbers(pack=pack)
    new = {x.id for x in (*w.write.features, *w.write.screens)}
    silent: list[str] = list(rest)
    for ids, (out, by_model) in zip(portions, answers, strict=True):
        written: ChangeOutput = out
        join.apply_records(pack, written, numbers, allowed={*ids, *new})
        put_part_lines(pack, written.lines)
        w.notices += [n.strip() for n in written.notices[:3] if n.strip()]
        if not by_model:
            silent += ids
    if silent and not w.write.features and (names := _names(pack, silent)):
        w.notices.append(w.t("notice.not_rewritten", names=names))


def _around(pack: Package, ids: Sequence[str], w: _Work) -> list[str]:
    near: list[str] = []
    for i in ids:
        rec = pack.find(i)
        for name in ("rules", "screens", "features", "remembers"):
            near += getattr(rec, name, [])
    if w.action.target.split(".")[0] in {r.id for r in pack.records()}:
        near.append(w.action.target.split(".")[0])
    return [x for x in dict.fromkeys(near) if x not in ids and x[0] in REWRITTEN][:20]


def _names(pack: Package, ids: Sequence[str]) -> str:
    """Records by the name a person knows."""
    out: list[str] = []
    for i in dict.fromkeys(ids):
        rec = pack.find(i)
        name = getattr(rec, "name", "") or getattr(rec, "text", "") or getattr(rec, "when", "")
        if name:
            out.append(f'"{name}"')
    return ", ".join(dict.fromkeys(out[:6]))


def _join(old: Package, pack: Package) -> None:
    """Links, marks, invented facts; what still speaks of something that left is taken out of the sentence."""
    join.mend_links(pack)
    # only what left just now: "bus A12" in the person's own words is no number of ours
    left = {r.id for r in old.records()} - {r.id for r in pack.records()}
    gone = t(pack.language, "change.gone")

    def clean(text: str) -> str:
        if not left & set(numbers_in(text)):
            return text
        parts = re.split(r"(?<=[.;!?।])\s+", text)
        kept = [p for p in parts if not left & set(numbers_in(p))]
        if kept:
            return " ".join(kept)
        return re.sub(r"\b[A-Z]\d{2,3}\b", lambda m: gone if m[0] in left else m[0], text)

    map_texts(pack, clean)
    close_cards(pack)
    settle_marks(pack)
    take_out_invented(pack)
    open_lines(pack)
    join.mend_links(pack)


def _new_faults(old: Package, new: Package) -> list[Finding]:
    before = {(f.code, tuple(f.ids)) for f in run_checks(old)}
    return [f for f in run_checks(new) if (f.code, tuple(f.ids)) not in before]


# ---------------------------------------------------------------------------------------------- as patch operations
def diff(old: Package, new: Package) -> list[PatchOp]:
    """The operations that turn ``old`` into ``new``: whole records and whole parts, so undo is exact."""
    ops: list[PatchOp] = []

    def dump(value: Any) -> Any:
        if isinstance(value, BaseModel):
            return value.model_dump(mode="json")
        return [dump(v) for v in value] if isinstance(value, list) else value

    # ``package_patch`` keeps the old value of an op as JSON and cannot do that for a list without numbers yet
    if old.areas != new.areas or old.offline != new.offline:
        return [PatchOp(op="set", path="package", value=dump(new))]
    for name in RECORD_LISTS.values():
        was = {r.id: r for r in getattr(old, name)}
        now = {r.id: r for r in getattr(new, name)}
        ops += [PatchOp(op="remove", path=f"package.{i}") for i in was if i not in now]
        ops += [
            PatchOp(op="set", path=f"package.{i}", value=dump(r))
            for i, r in now.items()
            if i in was and was[i] != r
        ]
        ops += [
            PatchOp(op="add", path=f"package.{name}", value=dump(r), old_value=at)
            for at, (i, r) in enumerate(now.items())
            if i not in was
        ]
    for name in (*PARTS, "last"):
        if getattr(old, name) != getattr(new, name):
            ops.append(PatchOp(op="set", path=f"package.{name}", value=dump(getattr(new, name))))
    return ops


__all__ = ["ChangePlan", "diff", "plan_change"]
