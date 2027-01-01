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
    PersonRecord,
    ReadingResult,
    RuleRecord,
    ScreenAction,
    ScreenSheet,
    SizeName,
    UserWords,
)
from mde_compass.engine import fixed_cards, look_words
from mde_compass.engine import package_floor as floor
from mde_compass.engine import package_join as join
from mde_compass.engine.package_back import Earlier, bring_back
from mde_compass.engine.package_checks import came_back, names_it, run_checks
from mde_compass.engine.package_details import complete_details, detail_checks
from mde_compass.engine.package_marks import NUMERAL, open_lines, settle_marks, take_out_invented
from mde_compass.engine.package_plan import (
    feature_in,
    left_out_rows,
    plan_rows,
    screen_in,
    word_rows,
)
from mde_compass.engine.package_repair import part_rows, put_part_lines, record_rows
from mde_compass.engine.package_text import (
    areas,
    content_words,
    fact_words,
    fold,
    has_phrase,
    t,
)
from mde_compass.engine.package_walk import (
    Spot,
    map_texts,
    models,
    numbers_in,
    ref_spots,
    text_spots,
)
from mde_compass.engine.package_wire import ChangeInput, ChangeOutput, LineOut, Todo, blocks
from mde_compass.engine.package_write import Run, close_cards, size_of, strip_refused
from mde_compass.engine.ports import Ports, TurnContext
from mde_compass.engine.router import route, route_help
from mde_compass.views.package_view import plain

MAX_REPLY = 500  # letters
PART_NAMES = frozenset(
    {"app", "niche", "pretend_world", "offline"}
)  # parts whose lines have no number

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
MAX_NAME = 80
MAX_LABEL = 60


@dataclass
class ChangePlan:
    """What to apply. ``error`` is a plain sentence when the touch is not possible; then there are no ops."""

    ops: list[PatchOp] = field(default_factory=list)
    notices: list[str] = field(default_factory=list)
    package: Package | None = None  # how it will look: the ops give exactly this
    error: str = ""
    findings: list[Finding] = field(default_factory=list)  # new faults, also kept in reading.left
    used_fallback: bool = False
    reply: str = ""  # the answer to a question that was typed (engine/package_text_change)


class Refused(Exception):
    """The touch is not possible; the key of a sentence in the catalog, and what stands in it."""

    def __init__(self, key: str, **values: object) -> None:
        super().__init__(key)
        self.key, self.values = key, values


@dataclass
class Work:
    pack: Package
    action: PackageAction
    turn_id: str = ""
    word: str = ""  # the U number of the person's words
    asked: list[str] = field(default_factory=list)  # for the call: what changed
    speak: list[str] = field(default_factory=list)  # records that speak of it and have to follow
    write: Todo = field(default_factory=Todo)
    notices: list[str] = field(default_factory=list)
    sentence: str = ""  # typed freely: one sentence, one U record, however many things it changes
    sentence_about: str = ""
    again: set[str] = field(default_factory=set)  # may be written again although changed by hand
    touched: list[str] = field(default_factory=list)  # what the touches were about
    changed: set[str] = field(default_factory=set)  # what the call wrote again
    earlier: Earlier = field(default_factory=dict)  # how a feature was when the person took it out

    def t(self, key: str, **values: object) -> str:
        return t(self.pack.language, key, **values)

    def say(self, text: str, asked: str) -> str:
        """The person's words as a record of part 14."""
        if self.sentence:
            if self.word:
                return self.word
            text, asked = self.sentence, self.sentence_about
        number = self.pack.new_id("U")
        self.pack.words.append(
            UserWords(id=number, asked=asked, text=text, origin="change", source=self.turn_id)
        )
        self.word = number
        return number


async def plan_change(
    brief: Brief,
    action: PackageAction,
    ports: Ports,
    ctx: TurnContext,
    *,
    turn_id: str = "",
    earlier: Earlier | None = None,
) -> ChangePlan:
    old = brief.package
    if old is None or not old.written:
        return ChangePlan(error=t(ctx.language, "error.no_package"))
    work = Work(
        pack=old.model_copy(deep=True), action=action, turn_id=turn_id, earlier=earlier or {}
    )
    try:
        touch(work)
    except Refused as exc:
        return ChangePlan(error=work.t(exc.key, **exc.values))
    return await finish(old, work, Run(ports=ports, ctx=ctx))


def touch(work: Work) -> None:
    """Carry out ``work.action`` on the copy. Raises :class:`Refused` before anything is changed."""
    TOUCHES[work.action.action](work)
    work.touched.append(work.action.target.split(".")[0])


async def finish(old: Package, work: Work, run: Run) -> ChangePlan:
    """What depends on the touches follows, the checks run, and the difference becomes one set of operations."""
    pack = work.pack
    await _follow(work, run)
    _join(old, pack)
    strip_refused(pack, run)
    _cite(work)
    _replaced(old, pack, work)
    if pack.size_from != "user":
        pack.size = size_of(len(pack.screens))
    findings = [*_new_faults(old, pack), *_not_followed(old, work)]
    _settled(old, pack, work)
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


def _settled(old: Package, pack: Package, w: Work) -> None:
    """A fault that is mended, or whose line is gone or was just changed by the person, leaves the page."""
    if pack.reading is None:
        return
    before = {(f.code, tuple(f.ids)) for f in [*run_checks(old), *detail_checks(old)]}
    now = {(f.code, tuple(f.ids)) for f in [*run_checks(pack), *detail_checks(pack)]}
    pack.reading.left = [
        f
        for f in pack.reading.left
        if ((key := (f.code, tuple(f.ids))) not in before or key in now)
        and all(pack.find(i) is not None for i in f.ids if PACKAGE_ID_RE.match(i))
        and (key in now or not set(f.ids) & set(w.touched))
    ]


def _not_followed(old: Package, w: Work) -> list[Finding]:
    """The person corrected something we assumed, and the rule it was about still says another figure."""
    out: list[Finding] = []
    for row in w.pack.assumed:
        if row.id not in w.touched or row.state != "changed":
            continue
        said = set(NUMERAL.findall(row.text))
        for rule in w.pack.rules:
            figures = set(NUMERAL.findall(rule.text))
            same = rule.id in row.about and rule == old.find(rule.id)
            if same and said and figures and not said & figures:
                text = w.t("change.not_followed", rule=rule.text, said=row.text)
                out.append(Finding(code="not_followed", text=text, ids=[rule.id, row.id]))
    return out


def _cite(w: Work) -> None:
    """The sentence stands with a record that was written again because of it. Where nothing was, the check says that it
    has no place yet."""
    if not w.word or w.word not in join.uncited(w.pack):
        return
    rec = next((r for i in w.speak if i in w.changed and (r := w.pack.find(i)) is not None), None)
    if rec is not None:
        rec.words = [*rec.words, w.word]


def _replaced(old: Package, pack: Package, w: Work) -> None:
    """An older sentence that lost its place because of this one stays in part 14, with that reason."""
    before = {*join.uncited(old), w.word}
    for number in join.uncited(pack):
        said = pack.find(number)
        if number not in before and old.find(number) is not None and said is not None:
            said.no_place = w.t("words.replaced")


def _give_way(w: Work, written: ChangeOutput) -> None:
    """A line the person said is never written over, except by what they say now: an answer that cites the new sentence
    takes the place of one old line of a record they asked to change."""
    for name in join.BUILD.keys() | {"features"}:
        for out in getattr(written, name):
            rec = w.pack.find(out.id) if out.id in w.again else None
            if rec is None:
                continue
            if isinstance(rec, RuleRecord) and w.word in join.u_numbers(out.words):
                rec.mark = "usual"
            for key in type(out).model_fields:
                was, now = getattr(rec, key, None), getattr(out, key)
                if isinstance(was, Line) and isinstance(now, LineOut):
                    if now.text.strip() and w.word in join.u_numbers(now.words):
                        was.mark = "usual"
                elif isinstance(was, list) and isinstance(now, list):
                    _one_gives_way(cast("list[Any]", was), cast("list[Any]", now), w.word)


def _one_gives_way(was: list[Any], now: list[Any], word: str) -> None:
    kept = {fold(x.text) for x in now if isinstance(x, LineOut)}
    old = [x for x in was if isinstance(x, Line) and x.mark == "said" and fold(x.text) not in kept]
    for new in now:
        if not (old and isinstance(new, LineOut) and word in join.u_numbers(new.words)):
            continue
        want = content_words(new.text)
        best = max(old, key=lambda x: len(want & content_words(x.text)))
        if want & content_words(best.text):
            best.mark = "usual"
            old.remove(best)


# ------------------------------------------------------------------------------------------------ the touches
def _set_feature(w: Work) -> None:
    target, value = w.action.target, w.action.value
    rec = w.pack.find(target)
    if rec is None or target[0] not in "FN":
        raise Refused("error.no_target")
    if value not in ("first", "later", "no"):
        raise Refused("error.no_value")
    name = rec.name if isinstance(rec, FeatureCard) else rec.what
    said = w.t(f"words.{value}", names=name)
    said = f"{said} {w.action.text.strip()}".strip()
    if isinstance(rec, FeatureCard):
        if value == "first":
            rec.mark, rec.words = "said", [*rec.words, w.say(said, name)]
            return
        if len(w.pack.features) == 1:
            raise Refused("error.last_feature")
        _take_out(w, rec, value, w.say(said, name))
        return
    number = w.say(said, name)
    if value == "first":
        bring_in(w, rec, number)
        return
    rec.kind = "later" if value == "later" else "refused"
    rec.why = w.action.text.strip() or w.t(f"words.{_WHY[value]}")
    rec.mark, rec.words, rec.edited = "said", [number], True
    w.notices.append(w.t("notice.later" if value == "later" else "notice.refused", name=name))


_WHY = {"later": "later_from", "no": "not_included_from"}


def _left_to_us(text: str) -> bool:
    """ "I do not know", "you decide": an answer without content."""
    found = route(text, has_pending_card=True)
    return route_help(text) == "dont_know" or (found is not None and found.kind == "you_decide")


def _answer_check(w: Work) -> None:
    check = next((c for c in w.pack.please_check if c.id == w.action.target), None)
    if check is None:
        raise Refused("error.no_target")
    text = w.action.text.strip()
    ready = next((a for a in check.answers if a.id == w.action.value), None)
    if ready is None and not text:
        raise Refused("error.no_text" if not w.action.value else "error.no_value")
    if ready is None and _left_to_us(text):
        raise Refused("error.stays_assumed")
    said = " ".join(x for x in (ready.text if ready else "", text) if x)
    check.answer = ready.id if ready else ""
    check.own_words, check.edited, check.mark = text, True, "said"
    check.words = [w.say(said, check.question)]
    _part_line(w, check.question, said, check.words[0])
    if ready is not None and ready.id == check.proposal and not text:
        return  # the package already says so
    w.asked.append(w.t("change.answer", question=check.question, answer=said))
    w.speak += check.about


def _assumed(w: Work) -> None:
    row = next((a for a in w.pack.assumed if a.id == w.action.target), None)
    if row is None:
        raise Refused("error.no_target")
    text = w.action.text.strip()
    if not text:
        row.state = "accepted"
        return
    if _left_to_us(text):  # "I do not know" is no new text: our guess stays, and stays a guess
        raise Refused("error.stays_assumed")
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


def _answer_open(w: Work) -> None:
    point = next((o for o in w.pack.open_points if o.id == w.action.target), None)
    if point is None:
        raise Refused("error.no_target")
    text = w.action.text.strip()
    if not text:
        raise Refused("error.no_text")
    if _left_to_us(text):  # nobody else can know it
        raise Refused("error.stays_open")
    number = w.say(text, point.question)
    w.pack.open_points.remove(point)
    others = {a for o in w.pack.open_points if o.stand_in == point.stand_in for a in o.about}
    placed: set[str] = set()
    for spot in list(text_spots(w.pack)) if point.stand_in.strip() else []:
        # the parts (app, niche, ...) have no number, so an open point seldom names them: the stand-in does
        mine = spot.owner in point.about or spot.owner in PART_NAMES
        if mine and point.stand_in in spot.value and spot.owner[0] not in "OC":
            before = spot.value
            spot.put(spot.value.replace(point.stand_in, text))
            _said(w.pack, spot, number)
            placed.add(spot.owner)
            _no_longer_asked(w.pack, before)
    if not placed & PART_NAMES:
        placed |= _part_line(w, point.question, text, number)
    w.asked.append(w.t("change.answer", question=point.question, answer=text))
    # where no stand-in stood, or where another question is still open, somebody has to write the sentence
    w.speak += [i for i in point.about if i not in placed or i in others]


def _part_line(w: Work, question: str, text: str, number: str) -> set[str]:
    """An open line of a part that this very question asks for: "Only you can know this: ...", or the one about the
    place when the question asks for a country or a town. The answer is the line now."""
    where = has_phrase(question, fact_words().place_words)
    for owner, _, m in list(models(w.pack)):
        if owner not in PART_NAMES or not isinstance(m, Line) or m.mark != "open":
            continue
        asked = question == w.t("ask.line", line=m.text)
        if not asked and not (where and m is w.pack.app.place):
            continue
        before = m.text
        gaps = [o for o in w.pack.open_points if o.stand_in.strip() and o.stand_in in m.text]
        if asked and len(gaps) == 1:  # the answer fills the gap that another point asks for
            m.text = m.text.replace(gaps[0].stand_in, text)
            w.pack.open_points.remove(gaps[0])
        else:  # a gap that is about something else stays, and stays asked
            m.text = f"{text}. {m.text}" if gaps else text
        m.mark, m.words, m.reason = "said", [number], ""
        _no_longer_asked(w.pack, before)
        return {owner}
    return set()


def _no_longer_asked(pack: Package, line: str) -> None:
    """The point "Only you can know this: ..." goes with the open line it was made from."""
    question = t(pack.language, "ask.line", line=line)
    pack.open_points = [o for o in pack.open_points if o.question != question]


def _said(pack: Package, spot: Spot, number: str) -> None:
    holder: Any = spot.holder
    if not hasattr(holder, "mark"):
        holder = pack.find(spot.owner)
    if holder is not None and hasattr(holder, "words"):
        holder.mark, holder.words = "said", list(dict.fromkeys([*holder.words, number]))


def line_at(pack: Package, target: str) -> tuple[Any, str, int | None, str | Line]:
    """``F03.does``, ``app.name``, ``S05.shows[0]``: whose field it is, which one, which row of it, what stands there."""
    m = re.fullmatch(r"(\w+)\.(\w+)(?:\[(\d+)\])?", target)
    if m is None:
        raise Refused("error.no_target")
    head, name, at = m[1], m[2], int(m[3]) if m[3] else None
    numbered = PACKAGE_ID_RE.match(head) is not None
    if not numbered and head not in ("app", "niche", "look"):
        raise Refused("error.no_target")
    owner: Any = pack.find(head) if numbered else getattr(pack, head)
    if owner is None or name not in type(owner).model_fields or name in _NOT_TEXT or head[0] == "U":
        raise Refused("error.no_target")
    value = getattr(owner, name)
    if at is not None:
        value = value[at] if isinstance(value, list) and at < len(value) else None
    if not isinstance(value, str | Line):
        raise Refused("error.no_target")
    return owner, name, at, value


def _change_line(w: Work) -> None:
    text = w.action.text.strip()
    if not text:
        raise Refused("error.no_text")
    owner, name, at, value = line_at(w.pack, w.action.target)
    head = w.action.target.split(".")[0]
    numbered = isinstance(owner, PackageRecord)
    before = value.text if isinstance(value, Line) else value
    if name in ("name", "what"):  # a name is one line
        text = " ".join(text.split())
        if len(text) > MAX_NAME:
            raise Refused("error.name_too_long")
    if text == before:
        return
    fixed = {"app.platform": fixed_cards.PLATFORM, "app.payment": fixed_cards.MONEY}
    if kind := fixed.get(
        w.action.target
    ):  # a choice, not a sentence: only one of the choices will do
        lang = w.pack.language
        code = fixed_cards.read_choice(kind, text)
        if not code:
            raise Refused("error.not_a_choice", choices=" · ".join(fixed_cards.labels(kind, lang)))
        if code == before:
            return
        was, now = (fixed_cards.label(kind, x, lang) for x in (before, code))
        w.say(now, was or w.t("change.asked_line", what=w.action.target))
        setattr(owner, name, code)
        if kind == fixed_cards.PLATFORM:
            w.pack.app.devices = Line(text=now, mark="said", words=[w.pack.words[-1].id])
        else:
            fixed_cards.agree(w.pack)
        w.asked.append(w.t("change.line", what=w.action.target, old=was, new=now))
        return
    number = w.say(text, before or w.t("change.asked_line", what=w.action.target))
    if isinstance(value, Line):
        value.text, value.mark, value.words, value.reason = text, "said", [number], ""
    elif at is not None:
        getattr(owner, name)[at] = text
    elif isinstance(owner, RuleRecord) and name == "text":
        _rule_text(owner, text, number)
    else:
        setattr(owner, name, text)
    if isinstance(owner, PackageRecord):
        owner.edited = True
        if not isinstance(value, Line):
            owner.mark, owner.words = "said", list(dict.fromkeys([*owner.words, number]))
    for row in w.pack.assumed:  # what we assumed there is no guess any more
        same = fold(row.text) == fold(before)
        now = text if same else _same_change(row.text, before, text) if head in row.about else ""
        if now:
            row.text, row.state, row.mark, row.words = now, "changed", "said", [number]
    what = head if numbered else w.action.target
    w.asked.append(w.t("change.line", what=what, old=before, new=text))
    if numbered:
        w.speak += _dependants(w.pack, head, name=before if name in ("name", "what") else "")


_NOT_TEXT = frozenset(
    {"id", "ref", "group", "reason", "kind", "mark", "state", "first_screen", "opens"}
)


def _change_look(w: Work) -> None:
    text = w.action.text.strip()
    if w.action.target not in LOOKS:
        raise Refused("error.no_target")
    if not text:
        raise Refused("error.no_text")
    look = w.pack.look
    choice = getattr(look, w.action.target)
    number = w.say(text, w.t(f"doc.look_{w.action.target}"))
    choice.own_words, choice.mark, choice.words, choice.reason = text, "said", [number], ""
    choice.strength = look_words.strength_of(text)
    if w.action.target == "liked_app":
        choice.label = choice.label or text[:80]
    elif w.action.target == "colours" and look.palette is not None:
        mine = look_words.palette_from_own(text, look.palette, name=_label(text))
        if mine is not None:
            look.palette, choice.label = mine, mine.name
    elif w.action.target == "style" and look.style_look is not None:
        part = look_words.style_from_words(text)
        look.style_look = look.style_look.model_copy(update=part)
        if part:
            choice.label = _label(text)
        if "dark" in part and look.palette is not None:
            look.palette = look_words.with_ground(look.palette, dark=bool(part["dark"]))
    elif w.action.target == "main_screen" and (layout := look_words.layout_from_words(text)):
        look.main_layout = cast(Any, layout)
        if look.sketch is not None:
            look.sketch.layout = cast(Any, layout)


def _label(text: str) -> str:
    text = " ".join(text.split())
    return text if len(text) <= MAX_LABEL else text[:MAX_LABEL].rsplit(" ", 1)[0] + " ..."


def _set_size(w: Work) -> None:
    if w.action.value not in ("small", "medium", "large"):
        raise Refused("error.no_value")
    w.pack.size, w.pack.size_from = cast(SizeName, w.action.value), "user"
    size = w.t(f"size.{w.action.value}")
    number = w.say(w.t("change.size", size=size), "")
    w.pack.words[-1].no_place = ""
    # the sentence stands where the size stands: with the number of apps, in part 1
    if number not in w.pack.app.apps.words:
        w.pack.app.apps.words.append(number)
    w.notices.append(w.t("notice.size", size=size))


def _remove_person(w: Work) -> None:
    """A kind of person goes: with them what only they used. What others use too just stops naming them.

    The first kind of person is who the app is for, and stays."""
    pack = w.pack
    who = pack.find(w.action.target)
    if not isinstance(who, PersonRecord):
        raise Refused("error.no_target")
    theirs = [who.id]
    features = [f for f in pack.features if f.people == theirs]
    if who.id == pack.people[0].id or len(features) == len(pack.features):
        raise Refused("error.main_person", name=who.name)
    speaks = _dependants(pack, who.id, name=who.name)
    number = w.say(w.t("change.person_out", name=who.name), who.name)
    for card in features:
        _take_out(w, card, "no", number)
    for f in pack.features:
        f.people = [x for x in f.people if x != who.id]
    gone = {who.id}
    lost = [s for s in pack.screens if s.people == theirs]
    for s in lost:
        pack.screens.remove(s)
        gone.add(s.id)
    for s in pack.screens:
        s.people = [x for x in s.people if x != who.id]
    for r in list(pack.rules):
        if r.applies_to == theirs:  # left empty it would mean everybody
            pack.rules.remove(r)
            gone.add(r.id)
        else:
            r.applies_to = [x for x in r.applies_to if x != who.id]
    for m in list(pack.messages):
        if who.id in numbers_in(m.to) or fold(m.to) == fold(who.name) or m.opens in gone:
            pack.messages.remove(m)
            gone.add(m.id)
    for p in list(pack.paths):
        if p.people == theirs:
            pack.paths.remove(p)
            gone.add(p.id)
        else:
            p.people = [x for x in p.people if x != who.id]
    pack.people.remove(who)
    _clean(pack, gone)
    w.speak += [x for x in (*speaks, "app") if x not in gone]
    w.asked.append(w.t("change.person_out", name=who.name))
    w.notices.append(w.t("notice.person_gone", name=who.name))
    if lost:
        names = ", ".join(f'"{s.name}"' for s in lost)
        w.notices.append(w.t("notice.screens_gone", names=names))


TOUCHES = {
    "remove_person": _remove_person,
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
def _take_out(w: Work, card: FeatureCard, value: str, number: str) -> None:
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
    # what somebody gets, and what the app is about, may rest on it without saying its name
    w.speak += [*card.people, "app"]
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


def bring_in(
    w: Work, entry: NotIncluded, number: str, *, group_id: str = "", sentence: str = ""
) -> None:
    """Something left out, or something new, gets its card and a first screen; the call fills them."""
    pack = w.pack
    if entry.id in w.earlier and bring_back(pack, entry, w.earlier[entry.id], number):
        w.asked.append(w.t("change.came_in", name=entry.what))
        w.notices.append(w.t("notice.first", name=entry.what))
        return
    pack.not_included = [n for n in pack.not_included if n is not entry]
    group = next((g for g in pack.groups if g.id == group_id), None) or next(
        (g for g in pack.groups if g.area == floor.DEFAULT_AREA), None
    )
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
        sentence=Line(text=sentence, mark="said", words=[number]) if sentence else Line(),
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
    w.write.features.append(feature_in(pack, card))
    w.write.screens.append(screen_in(sheet, []))
    w.asked.append(w.t("change.came_in", name=entry.what))
    w.notices.append(w.t("notice.first", name=entry.what))


# --------------------------------------------------------------------------------- the call, and code after it
async def _follow(w: Work, run: Run) -> None:
    """The records that speak of the change are written again, at most ten in a call, side by side."""
    pack = w.pack
    speak = [
        i
        for i in dict.fromkeys(w.speak)
        if i[:1] in REWRITTEN
        and (r := pack.find(i)) is not None
        and (i in w.again or not getattr(r, "edited", False))
    ]
    # a later touch of the same sentence may have taken it out again
    w.write.features = [f for f in w.write.features if pack.find(f.id) is not None]
    w.write.screens = [s for s in w.write.screens if pack.find(s.id) is not None]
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
    by_hand = [
        r for i in w.again if (r := pack.find(i)) is not None and getattr(r, "edited", False)
    ]
    for rec in by_hand:  # the person asks for it again, so what they changed before is not closed
        rec.edited = False
    for ids, (out, by_model) in zip(portions, answers, strict=True):
        written: ChangeOutput = out
        if w.again and w.word:
            _give_way(w, written)
        w.changed |= join.apply_records(pack, written, numbers, allowed={*ids, *new})
        put_part_lines(pack, written.lines)
        w.notices += [short for n in written.notices[:3] if (short := short_plain(pack, n))]
        if not by_model:
            silent += ids
    for rec in by_hand:
        if (now := pack.find(rec.id)) is not None:
            now.edited = True
    if silent and not w.write.features and (names := _names(pack, silent)):
        w.notices.append(w.t("notice.not_rewritten", names=names))


def short_plain(pack: Package, text: str) -> str:
    """A sentence of a model for the person: without our numbers, and not longer than a short answer is."""
    text = " ".join(plain(pack, text).split())
    if len(text) <= MAX_REPLY:
        return text
    cut = text[:MAX_REPLY]
    end = max(cut.rfind(x) for x in ".!?।")
    return cut[: end + 1] if end > 0 else cut.rsplit(" ", 1)[0] + " ..."


def _around(pack: Package, ids: Sequence[str], w: Work) -> list[str]:
    near: list[str] = []
    for i in ids:
        rec = pack.find(i)
        for name in ("rules", "screens", "features", "remembers"):
            near += getattr(rec, name, [])
    near += [i for i in w.touched if pack.find(i) is not None]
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

    def called(number: str) -> str:
        rec = old.find(number)
        return next((f'"{v}"' for k in ("name", "what") if (v := getattr(rec, k, ""))), "")

    def clean(text: str) -> str:
        if not left & set(numbers_in(text)):
            return text
        parts = re.split(r"(?<=[.;!?।])\s+", text)
        kept = [p for p in parts if not left & set(numbers_in(p))]
        if kept:
            return " ".join(kept)
        return re.sub(r"\b[A-Z]\d{2,3}\b", lambda m: called(m[0]) if m[0] in left else m[0], text)

    map_texts(pack, clean)
    close_cards(pack)
    settle_marks(pack)
    take_out_invented(pack)
    open_lines(pack)
    join.mend_links(pack)
    complete_details(pack, old)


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


__all__ = [
    "LOOKS",
    "REWRITTEN",
    "ChangePlan",
    "Refused",
    "Work",
    "bring_in",
    "diff",
    "finish",
    "line_at",
    "plan_change",
    "touch",
]
