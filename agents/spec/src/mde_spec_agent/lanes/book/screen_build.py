"""Flat rows into sheets. The first writing makes a sheet; the second one only changes, adds or drops rows, and everything
it does not mention stays byte for byte."""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Sequence
from typing import Any, TypeVar

from pydantic import BaseModel

from mde_spec_agent.lanes.book.backbone_text import snake
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.screen_works.schema import ScreenWorksOut
from mde_spec_agent.lanes.book.screen_works.spec import key_of
from mde_spec_core.book import Line, NotNeeded
from mde_spec_core.book.questions import screen_questions
from mde_spec_core.book.screens import (
    Action,
    Answered,
    Check,
    Failure,
    Input,
    Mode,
    Moment,
    OtherWay,
    Part,
    ScreenBrief,
    ScreenWorks,
    Send,
    Test,
)

R = TypeVar("R", bound=BaseModel)
_SOURCE = ("from_lines", "origin", "reason", "stand_in")
_PLAIN = ("route", "everywhere")
HANDOVER, EVERYBODY = "h", "e"


def _source(run: BookRun, row: Any, old: Any | None = None) -> dict[str, Any]:
    """Where a row comes from. A changed row keeps the package lines it already rested on."""
    if old is not None and not (row.from_lines or row.origin):
        return {k: getattr(old, k) for k in (*_SOURCE, "mark")}
    numbers = [*(old.from_lines if old is not None else []), *row.from_lines]
    return sourced(run, numbers, origin=row.origin, reason=row.reason, stand_in=row.stand_in)


def _over(old: R | None, new: R, fields: Iterable[str]) -> R:
    """The new row over the old one: what the new row leaves empty stays as it was, a single hyphen empties it."""
    if old is None:
        return new
    keep: dict[str, Any] = {}
    for f in fields:
        given = getattr(new, f)
        if given in ("", []):
            keep[f] = getattr(old, f)
        elif given in ("-", ["-"]):
            keep[f] = type(given)()
    return new.model_copy(update=keep)


def _put(items: list[R], new: R, key: Callable[[R], Any]) -> None:
    for n, x in enumerate(items):
        if key(x) == key(new):
            items[n] = new
            return
    items.append(new)


def _find(items: Sequence[R], number: str) -> R | None:
    return next((x for x in items if getattr(x, "id", "") == number), None)


def _one_place(works: ScreenWorks) -> None:
    """Parts of which only one is there at a time name the one that has the place; a name that leads nowhere goes."""
    to = {p.id: p.in_place_of for p in works.parts}
    for p in works.parts:
        seen = [p.id]
        while to.get(seen[-1]):
            seen.append(to[seen[-1]])
            if seen[-1] in seen[:-1] or seen[-1] not in to:
                seen = [""]
        p.in_place_of = seen[-1] if len(seen) > 1 else ""


def build(run: BookRun, brief: ScreenBrief, out: ScreenWorksOut, base: ScreenWorks | None = None) -> ScreenWorks:  # fmt: skip
    """The sheet of one screen from the rows that name it; ``base`` is the sheet a second writing works on."""
    s = brief.id
    works = base.model_copy(deep=True) if base else ScreenWorks(id=s, job="", first_question="")
    works.kind, works.main, works.rules = brief.kind, brief.main, list(brief.rules)

    def mine(rows: Sequence[R]) -> list[R]:
        return [r for r in rows if getattr(r, "screen", "") == s]

    _drop(works, [d.strip() for d in out.drop])
    for r in mine(out.modes):
        _put(works.modes, Mode(name=snake(r.name) or r.name, when=r.when), lambda m: m.name)
    rules = {r.id for r in run.book.rules}
    for r in mine(out.parts):
        number = f"{s}.{key_of(r.key)}"
        old = _find(works.parts, number)
        new = Part(
            id=number,
            what=r.what,
            says=r.says,
            sources=[x.strip() for x in r.sources if x.strip()],
            format=r.format,
            missing=r.missing,
            longest=r.longest,
            modes=[snake(m) or m for m in r.modes],
            in_place_of=f"{s}.{key_of(r.in_place_of)}"
            if r.in_place_of.strip(" -")
            else r.in_place_of.strip(),
            rules=[x for x in r.rules if x in rules],
            **_source(run, r, old),
        )
        fields = ("what", "says", "sources", "format", "missing", "longest", "modes", "in_place_of", "rules")  # fmt: skip
        _put(works.parts, _over(old, new, fields), lambda p: p.id)
    _one_place(works)
    for r in mine(out.inputs):
        number = f"{s}.{key_of(r.key)}"
        old = _find(works.inputs, number)
        new = Input(
            id=number,
            label=r.label,
            what=r.what,
            type=r.type,
            required=r.required,
            limits=r.limits,
            starts_as=r.starts_as,
            when_wrong=r.when_wrong,
            kept=r.kept,
            writes=r.writes,
            **_source(run, r, old),
        )
        fields = ("label", "what", "limits", "starts_as", "when_wrong", "kept", "writes")
        _put(works.inputs, _over(old, new, fields), lambda i: i.id)
    _actions(run, works, out, mine)
    for r in mine(out.moments):
        number = f"{s}.m.{key_of(r.key).removeprefix('m.')}"
        old = _find(works.moments, number)
        new = Moment(
            id=number,
            moment=r.moment,
            happens=r.happens,
            says=r.says,
            can_do=r.can_do,
            question=r.question.strip(),
            leads_to="" if r.leads_to.strip() == s else r.leads_to.strip(),
            **_source(run, r, old),
        )
        fields = ("moment", "happens", "says", "can_do", "question", "leads_to")
        _put(works.moments, _over(old, new, fields), lambda m: m.id)
    for r in mine(out.screens):  # after the rows it names
        works.job = r.job.strip() or works.job
        works.first_question = r.first_question.strip() or works.first_question
        works.reader_order = [_number(works, x) for x in r.reader_order] or works.reader_order
    _lines(run, works, mine(out.lines))
    told = {(t.given, t.when, t.then) for t in works.tests}
    for r in mine(out.tests):
        if (r.given, r.when, r.then) not in told:
            n = _next(t.id for t in works.tests)
            works.tests.append(Test(id=f"{s}.t{n}", given=r.given, when=r.when, then=r.then, rules=[x for x in r.rules if x in rules]))  # fmt: skip
    _answers(run, works, mine(out.answers), mine(out.not_needed))
    return works


def _next(ids: Iterable[str]) -> int:
    found = [int(m[1]) for i in ids if (m := re.search(r"(\d+)$", i))]
    return max(found, default=0) + 1


# ----------------------------------------------------------------------------------------------------------- buttons
_ACTION = ("label", "does", "stands", "operation", "never", "second_press", "locked", "danger", "changes", "says", "leads_to", "hands_over", "back_from_there", "reloads", "empties", "no_internet", "answer_lost", "others_see")  # fmt: skip


def _actions(run: BookRun, works: ScreenWorks, out: ScreenWorksOut, mine: Callable[..., Any]) -> None:  # fmt: skip
    s = works.id
    for r in mine(out.actions):
        number = f"{s}.{key_of(r.key)}"
        old = _find(works.actions, number)
        lead = "" if r.leads_to == s else r.leads_to
        new = Action(id=number, **{f: getattr(r, f) for f in _ACTION if f != "leads_to"}, leads_to=lead, **_source(run, r, old))  # fmt: skip
        new = _over(old, new, _ACTION)
        if old is not None:
            children = ("works_when", "sends", "failures", "not_needed", "other_ways")
            new = new.model_copy(update={f: getattr(old, f) for f in children})
        _put(works.actions, new, lambda a: a.id)
    by_id = {a.id: a for a in works.actions}

    def button(r: Any) -> Action | None:
        return by_id.get(f"{s}.{key_of(r.action)}")

    for r in mine(out.checks):
        if a := button(r):
            _put(a.works_when, Check(condition=r.condition, says_otherwise=r.says_otherwise), lambda c: c.condition)  # fmt: skip
    for r in mine(out.sends):
        if a := button(r):
            _put(a.sends, Send(name=r.name, comes_from=r.comes_from), lambda x: x.name)
    for r in mine(out.other_ways):
        if a := button(r):
            _put(a.other_ways, OtherWay(leads_to=r.leads_to, when=r.when, hands_over=r.hands_over), lambda x: x.leads_to)  # fmt: skip
    for r in mine(out.failures):
        if a := button(r):
            mode = snake(r.mode)
            number = f"{a.id}.{r.code.strip()}" + (f"_{mode}" if mode else "")
            old = _find(a.failures, number)
            new = Failure(
                id=number,
                code=r.code.strip(),
                mode=mode,
                kept=r.kept,
                says=r.says,
                next=r.next,
                leads_to=r.leads_to,
                **_source(run, r, old),
            )
            _put(a.failures, _over(old, new, ("kept", "says", "next", "leads_to")), lambda f: f.id)


# ---------------------------------------------------------------------------------------- lines, answers, what is dropped
def _lines(run: BookRun, works: ScreenWorks, rows: Sequence[Any]) -> None:
    for r in rows:
        here = works.handover if r.topic.strip().startswith("hand") else works.for_everybody
        letter = HANDOVER if here is works.handover else EVERYBODY
        if any(x.text == r.text for x in here):
            continue
        n = _next(x.id for x in here)
        topic = "handover" if letter == HANDOVER else "everybody"
        here.append(Line(id=f"{works.id}.{letter}.{n}", text=r.text, topic=topic, **_source(run, r)))  # fmt: skip


def _number(works: ScreenWorks, name: str) -> str:
    """The full number of a row of this sheet, named by its key; other words stay as they are."""
    key = key_of(name)
    for x in (*works.parts, *works.inputs, *works.actions, *works.moments):
        if x.id in (f"{works.id}.{key}", f"{works.id}.m.{key}"):
            return x.id
    return name.strip()


def _answers(run: BookRun, works: ScreenWorks, rows: Sequence[Any], reasons: Sequence[Any]) -> None:  # fmt: skip
    lines = {x.id for x in run.book.lines}
    done = {n.what for n in run.book.not_needed}
    asked = [q.key for q in screen_questions(works.kind)]
    found, now = {a.question: a for a in works.answered}, set[str]()
    for r in rows:
        if r.question in asked and (r.answer.strip() or r.where):
            where = [w if w in _PLAIN else _number(works, w) for w in r.where]
            found[r.question] = Answered(question=r.question, answer=r.answer.strip(), where=where)
            now.add(r.question)
    for r in reasons:
        what, because = r.what.strip(), r.because.strip()
        if not because:
            continue
        if what in lines:
            if what not in done:
                done.add(what)
                run.book.not_needed.append(NotNeeded(what=what, because=because))
            continue
        head, _, rest = key_of(what).partition(".")
        if what in asked:
            if what not in now:  # the last word counts, also over an earlier reason
                found[what] = Answered(question=what, not_needed=because)
        elif rest and (action := _find(works.actions, f"{works.id}.{head}")):
            _put(action.not_needed, NotNeeded(what=rest, because=because), lambda n: n.what)
    for m in works.moments:  # a moment that names its question answers it
        if m.question in asked:
            row = found.get(m.question) or Answered(question=m.question)
            where = list(dict.fromkeys([*row.where, m.id]))
            found[m.question] = row.model_copy(update={"where": where, "not_needed": ""})
    if works.first_question:
        found.setdefault("first_question", Answered(question="first_question", answer=works.first_question))  # fmt: skip
    works.answered = [found[k] for k in asked if k in found]


def _drop(works: ScreenWorks, wanted: Sequence[str]) -> None:
    """Rows the second writing takes away: ``SCR-003.note``, ``SCR-003.m.empty``, ``SCR-003.t2``,
    ``SCR-003.send_order.works_when`` (all conditions of a button before the new ones come; so with ``sends``,
    ``other_ways`` and ``failures``)."""
    for number in wanted:
        if not number.startswith(f"{works.id}."):
            continue
        works.parts = [x for x in works.parts if x.id != number]
        works.inputs = [x for x in works.inputs if x.id != number]
        works.actions = [x for x in works.actions if x.id != number]
        works.moments = [x for x in works.moments if x.id != number]
        works.tests = [x for x in works.tests if x.id != number]
        works.handover = [x for x in works.handover if x.id != number]
        works.for_everybody = [x for x in works.for_everybody if x.id != number]
        for a in works.actions:
            a.failures = [f for f in a.failures if f.id != number]
            for rows in ("works_when", "sends", "other_ways", "failures"):
                if number == f"{a.id}.{rows}":
                    setattr(a, rows, [])
        works.reader_order = [x for x in works.reader_order if x != number]
        for row in works.answered:
            row.where = [w for w in row.where if w != number]
    works.answered = [a for a in works.answered if a.answer or a.where or a.not_needed]


def changed_ids(before: ScreenWorks | None, after: ScreenWorks) -> list[str]:
    """The numbers of the rows a writing made or changed; the first time the sheet and all its rows."""

    def rows(w: ScreenWorks) -> dict[str, BaseModel]:
        out: dict[str, BaseModel] = {}
        for x in (*w.parts, *w.inputs, *w.actions, *w.moments, *w.tests, *w.handover, *w.for_everybody):  # fmt: skip
            out[x.id] = x
            for f in getattr(x, "failures", []):
                out[f.id] = f
        return out

    if before is None:
        return [after.id, *rows(after)]
    old = rows(before)
    changed = [k for k, x in rows(after).items() if old.get(k) != x]
    return changed or ([after.id] if before != after else [])
