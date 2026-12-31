"""Write the complete package after the talk (D-285): an outline, its pieces side by side, one reading, one repair.

    (a) one outline call                       the skeleton: every number and name
    (b) one call per group, and the shared one  side by side; each record has exactly one writer
    (c) code joins them                         numbers, links in both directions, marks, nothing invented
    (d) checks by code
    (e) a second reading                        it sees only the printed package, like the one who builds from it
    (f) one repair                              side by side, each record again with one writer
    (g) code joins and checks again; what is left is asked ("Please check these") or stays in ``reading.left``

There is no loop of model calls: the number of calls is known after the outline. Every call may fail; then the floor
writes its piece, thin and marked as a guess, and the result says which ones that were.
"""

from __future__ import annotations

import asyncio
import logging
import re
from collections.abc import Awaitable, Callable, Sequence
from dataclasses import dataclass, field, replace
from typing import Any, cast

from pydantic import BaseModel

from mde_compass.domain.package import (
    Assumed,
    CheckAnswer,
    Finding,
    Line,
    LookUp,
    Package,
    PackageRecord,
    PleaseCheck,
    ReadingResult,
    ScreenAction,
    SizeName,
    UserWords,
)
from mde_compass.engine import package_floor as floor
from mde_compass.engine import package_join as join
from mde_compass.engine import package_marks as marks
from mde_compass.engine.package_base import WriteInput
from mde_compass.engine.package_checks import MAX_CHECKS, came_back, run_checks
from mde_compass.engine.package_details import (
    complete_details,
    detail_checks,
    link_basics,
    on_screen_text,
)
from mde_compass.engine.package_plan import (
    SPLIT_SHARED,
    Plan,
    app_rows,
    left_out_rows,
    look_rows,
    make_plan,
    outline_input,
    plan_rows,
    shared_plan,
    slices,
    word_rows,
)
from mde_compass.engine.package_repair import read_package, repair_package
from mde_compass.engine.package_text import content_words, fold, t
from mde_compass.engine.package_walk import models, numbers_in, replace_numbers, text_spots
from mde_compass.engine.package_wire import (
    AssumedOut,
    DoubtOut,
    SharedInput,
    SharedOutput,
    SharedPart,
    SharedPlan,
    SliceInput,
    SliceOutput,
    Todo,
    blocks,
    too_long,
)
from mde_compass.engine.ports import Ports, TurnContext, WireCall

log = logging.getLogger(__name__)

SMALL_SCREENS = 20
MEDIUM_SCREENS = 39  # one table with size_bands.yaml: up to 20, 21 to 39, 40 and more
MAX_ASSUMED = 40  # what the person reads through; every other guess keeps its mark in the document
MAX_LOOK_UPS = 8


@dataclass
class WriteResult:
    package: Package
    findings: list[Finding] = field(
        default_factory=list
    )  # what the checks still find: should be none
    calls: list[str] = field(default_factory=list)  # which calls ran, in order
    fallbacks: list[str] = field(default_factory=list)  # which of them the floor answered, and why
    notes: list[str] = field(
        default_factory=list
    )  # for the log and the tests, never for the person

    @property
    def used_fallback(self) -> bool:
        return bool(self.fallbacks)


@dataclass
class Run:
    """One writing run: the calls it made, and what came out of them besides records."""

    ports: Ports
    ctx: TurnContext
    calls: list[str] = field(default_factory=list)
    fallbacks: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)
    doubts: list[DoubtOut] = field(default_factory=list)
    assumed: list[AssumedOut] = field(default_factory=list)
    gaps: list[Finding] = field(default_factory=list)

    async def call[In: BaseModel, Out: BaseModel](
        self,
        name: str,
        port: WireCall[Any, Any] | None,
        request: In,
        otherwise: Callable[[In], Out],
    ) -> tuple[Out, bool]:
        """The answer of a call, and whether a model wrote it. Never raises for a failed call, never sends a request
        the gateway would cut."""
        self.calls.append(name)
        long = too_long(request)
        if port is None or long:
            why = "no such call" if port is None else f"too long: {'; '.join(long)}"
            log.warning("package call %s is written by the floor: %s", name, why)
            self.fallbacks.append(f"{name}: {why}")
            return otherwise(request), False
        result = await port.run(self.ctx, request)
        if result.used_fallback:
            self.fallbacks.append(f"{name}: {result.reason or 'fallback'}")
        return cast(Out, result.output), not result.used_fallback


async def write_package(inp: WriteInput, ports: Ports, ctx: TurnContext) -> WriteResult:
    """The whole package, checked. ``inp`` comes from ``package_base.write_input``."""
    pack = inp.package.model_copy(deep=True)
    inp = replace(inp, package=pack)
    numbers = join.Numbers(pack=pack, before=inp.before)
    run = Run(ports=ports, ctx=ctx)
    marks.settle_marks(pack)  # what the person decided is told to the calls with its true mark

    outline, _ = await run.call(
        "outline", ports.package_outliner, outline_input(inp), floor.floor_outline
    )
    plan = make_plan(inp, outline, numbers)
    todos = slices(plan)
    shared_rows = _shared_inputs(inp, plan)
    slice_jobs = [
        run.call("slice", ports.package_slicer, _slice_input(inp, plan, todo), floor.floor_slice)
        for todo in todos
    ]
    shared_jobs = [
        run.call("shared", ports.package_shared, row, floor.floor_shared) for row in shared_rows
    ]
    written, shared = await asyncio.gather(_all(slice_jobs), _all(shared_jobs))
    for todo, (out, _) in zip(todos, written, strict=True):
        _take_slice(plan, todo, out, numbers, run)
    for row, (more, _) in zip(shared_rows, shared, strict=True):
        _take_shared(plan, row, more, numbers, run)

    settle(pack, numbers)
    _give_place(pack)
    link_basics(pack)
    first = [*run_checks(pack, offered=inp.offered), *detail_checks(pack)]
    findings = [*first, *run.gaps]
    read, by_model = await read_package(pack, run)
    findings = _merge([*findings, *read.findings])
    run.doubts += read.doubts
    outcome = await repair_package(pack, findings, numbers, run, owners=_owners(plan, todos))
    settle(pack, numbers)
    strip_refused(pack, run)
    homeless = _no_place(pack)
    close_cards(pack)
    _finish(pack, plan, inp, numbers, run)
    settle(pack, numbers)
    _asked_once(pack)
    _name_missing(pack)
    complete_details(pack)

    last = [*run_checks(pack, offered=inp.offered), *detail_checks(pack)]
    still = {(f.code, tuple(f.ids)) for f in last}
    by_code = {(f.code, tuple(f.ids)) for f in first}  # these are looked at again, not remembered
    others = [f for f in outcome.left if (f.code, tuple(f.ids)) not in by_code]
    left = _merge([*others, *last, *homeless])
    pack.reading = ReadingResult(
        found=len(findings) + len(read.doubts),
        repaired=sum(1 for f in outcome.done if (f.code, tuple(f.ids)) not in still),
        left=left,
        by_model=by_model,
    )
    if pack.size_from != "user":
        pack.size = size_of(len(pack.screens))
    pack.written = True
    _count_numbers(pack)
    return WriteResult(
        package=pack,
        findings=last,
        calls=run.calls,
        fallbacks=run.fallbacks,
        notes=run.notes,
    )


async def _all[T](jobs: Sequence[Awaitable[T]]) -> list[T]:
    return list(await asyncio.gather(*jobs))


def size_of(screens: int) -> SizeName:
    if screens <= SMALL_SCREENS:
        return "small"
    return "medium" if screens <= MEDIUM_SCREENS else "large"


def _count_numbers(pack: Package) -> None:
    """The highest number of every kind, so that none is given twice, whoever adds the next one."""
    top = dict(pack.last)
    for rec in pack.records():
        top[rec.id[0]] = max(top.get(rec.id[0], 0), int(rec.id[1:]))
    pack.last = {k: v for k, v in sorted(top.items()) if v}


# ------------------------------------------------------------------------------------------- what the calls get
def _slice_input(inp: WriteInput, plan: Plan, todo: Todo) -> SliceInput:
    pack = plan.pack
    return SliceInput(
        language=pack.language,
        todo=todo,
        app=app_rows(pack),
        plan=plan_rows(pack, plan.to),
        left_out=left_out_rows(pack),
        known=blocks(inp.known),
        words=word_rows(pack),
    )


def _shared_inputs(inp: WriteInput, plan: Plan) -> list[SharedInput]:
    pack = plan.pack
    todo = shared_plan(pack)
    parts: list[list[SharedPart]] = (
        [["paths"], ["things"]] if len(pack.features) > SPLIT_SHARED else [["paths", "things"]]
    )
    return [
        SharedInput(
            language=pack.language,
            wanted=wanted,
            todo=SharedPlan(
                paths=todo.paths if "paths" in wanted else [],
                things=todo.things if "things" in wanted else [],
                messages=todo.messages if "paths" in wanted else [],
            ),
            app=app_rows(pack),
            plan=plan_rows(pack, plan.to),
            left_out=left_out_rows(pack),
            look=look_rows(pack),
            known=blocks(inp.known),
            words=word_rows(pack),
        )
        for wanted in parts
    ]


# --------------------------------------------------------------------------------------------- what comes back
def _take_slice(plan: Plan, todo: Todo, out: SliceOutput, numbers: join.Numbers, run: Run) -> None:
    pack = plan.pack
    refs = join.add_rules(pack, out.new_rules, numbers)
    out = join.renumber(out, {k: v for k, v in refs.items() if join.IS_NEW.match(k)})
    cards = {f.id: f for f in out.features}
    for f in todo.features:
        given = cards.get(f.id)
        if given is None:
            run.gaps.append(_gap("card_incomplete", f"{f.id} {f.name} was not written", [f.id]))
            given = floor.floor_feature(pack.language, f, todo.screens)
        card = pack.find(f.id)
        if card is not None:
            join.fill_feature(card, given)
    sheets = {s.id: s for s in out.screens}
    names = {s.id: s.name for s in pack.screens}
    for s in todo.screens:
        sheet = sheets.get(s.id)
        if sheet is None:
            run.gaps.append(_gap("screen_empty", f"{s.id} {s.name} was not written", [s.id]))
            sheet = floor.floor_screen(pack.language, s, names)
        at = next(i for i, x in enumerate(pack.screens) if x.id == s.id)
        old = pack.screens[at]
        new = join.screen(sheet, s.id, old)
        new.name, new.features = old.name, list(dict.fromkeys([*old.features, *new.features]))
        new.does += [  # the way on that the outline planned stays, also when the sheet forgets it
            ScreenAction(text=t(pack.language, "floor.open", name=names[to]), to=to)
            for to in s.to
            if to in names and to not in {a.to for a in new.does}
        ]
        pack.screens[at] = new
    run.doubts += out.doubts
    run.gaps += [_gap("gap", g.text, g.about) for g in out.gaps if g.text.strip()]


def _gap(code: str, text: str, ids: Sequence[str]) -> Finding:
    return Finding(code=code, text=text.strip(), ids=[i for i in ids if i])


def _take_shared(
    plan: Plan, row: SharedInput, out: SharedOutput, numbers: join.Numbers, run: Run
) -> None:
    pack = plan.pack
    fresh = {
        r.id: numbers.give(kind, key)
        for kind, rows, name in (("M", out.messages, "when"), ("V", out.services, "name"))
        for r in rows
        if (key := getattr(r, name).strip()) and r.id and pack.find(r.id) is None
    }
    out = join.renumber(out, fresh)
    for m in out.messages:
        if pack.find(m.id) is None and on_screen_text(m.when, m.text, m.channel):
            continue  # the screen says it
        _put(pack.messages, m, join.message, m.when)
    for v in out.services:
        _put(pack.services, v, join.service, v.name)
    paths = {p.id: p for p in out.paths}
    for p in row.todo.paths:
        given = paths.get(p.id)
        if given is None or not given.steps:
            run.gaps.append(_gap("gap", f"{p.id} {p.name} has no steps", [p.id]))
            given = floor.floor_path(pack.language, p)
        _put(pack.paths, given, join.path, p.name)
        path = pack.find(p.id)
        if path is not None:  # a planned screen the steps skip is still on this path
            path.screens = list(dict.fromkeys([*path.screens, *p.screens]))
    things = {x.id: x for x in out.things}
    for x in row.todo.things:
        told = things.get(x.id)
        if told is None:
            run.gaps.append(_gap("gap", f"{x.id} {x.name} was not written", [x.id]))
            told = floor.floor_thing(pack.language, x)
        _put(pack.things, told, join.thing, x.name)
    have = {fold(x.text) for x in pack.offline}
    pack.offline += [
        join.line(x) for x in out.offline if x.text.strip() and fold(x.text) not in have
    ]
    if out.pretend_world.text.strip() and pack.pretend_world.mark != "said":
        pack.pretend_world = join.line(out.pretend_world)
    for name in ("first_sight", "letters", "tone", "pictures"):
        if getattr(out, name).text.strip():
            setattr(pack.look, name, join.line(getattr(out, name), getattr(pack.look, name)))
    if out.avoid:
        pack.look.avoid = join.lines(out.avoid, pack.look.avoid)
    for name in ("effects", "motion"):
        if given := [x.strip() for x in getattr(out, name) if x.strip()]:
            setattr(pack.look, name, given)
    for o in out.open_points:
        if o.question.strip():
            marks.add_open(
                pack,
                o.question.strip(),
                o.stand_in.strip(),
                [i for i in o.about if i],
                numbers.give,
            )
    for look_up in out.look_ups[: MAX_LOOK_UPS - len(pack.look_ups)]:
        if look_up.question.strip():
            pack.look_ups.append(
                LookUp(
                    id=numbers.give("L", look_up.question),
                    question=look_up.question.strip(),
                    helps=list(look_up.helps),
                    here=look_up.here.strip(),
                )
            )
    run.assumed += out.assumed
    run.doubts += out.doubts


def _put(rows: list[Any], out: Any, build: Any, name: str) -> None:
    at = next((i for i, r in enumerate(rows) if r.id == out.id), None)
    if at is None:
        if name.strip():
            rows.append(build(out, out.id))
    elif not rows[at].edited:
        rows[at] = build(out, out.id, rows[at])


# ------------------------------------------------------------------------------------------------- code settles
def settle(pack: Package, numbers: join.Numbers) -> None:
    """Links, marks and invented facts, in place. Doing it again changes nothing."""
    _name_what_left(pack, numbers.before)
    join.mend_links(pack)
    marks.settle_marks(pack)
    marks.take_out_invented(pack, numbers.give)
    marks.drop_answered(pack)
    marks.open_lines(pack, numbers.give)
    join.mend_links(pack)
    _drop_short_names(pack)


_SHORT_NAME = re.compile(r"\bnew[FGSRMTVWPN]?\d+\b ?")


def _drop_short_names(pack: Package) -> None:
    """ "new1" is what a call named a record it never wrote: left in a sentence it means nothing."""
    for spot in text_spots(pack):
        if _SHORT_NAME.search(spot.value) and getattr(spot.holder, "mark", "") != "said":
            spot.put(_SHORT_NAME.sub("", spot.value).replace("( ", "(").replace(" )", ")").strip())


def _name_what_left(pack: Package, before: Package | None) -> None:
    """A sentence kept from the last writing may speak of a record that is not there any more ("from S05"). Its name
    says what was meant, its number would lead nowhere."""
    if before is None:
        return
    there = {r.id for r in pack.records()}
    gone = {
        r.id: f'"{name}"'
        for r in before.records()
        if r.id not in there and (name := getattr(r, "name", "") or getattr(r, "text", ""))
    }
    for spot in text_spots(pack):
        if gone.keys() & set(numbers_in(spot.value)) and getattr(spot.holder, "mark", "") != "said":
            spot.put(replace_numbers(spot.value, gone))


def _merge(findings: Sequence[Finding]) -> list[Finding]:
    """Each finding once: the same code on the same numbers with the same words is the same thing."""
    seen: set[tuple[str, tuple[str, ...], str]] = set()
    out: list[Finding] = []
    for f in findings:
        key = (f.code, tuple(f.ids), fold(f.text))
        if key not in seen:
            seen.add(key)
            out.append(f)
    return out


def _owners(plan: Plan, todos: Sequence[Todo]) -> dict[str, str]:
    """Which piece wrote a record: the repair goes by the same pieces."""
    pack = plan.pack
    owner: dict[str, str] = {}
    for i, todo in enumerate(todos):
        for rec in (*todo.features, *todo.screens):
            owner[rec.id] = f"slice {i + 1}"
    for r in pack.rules:
        first = next((owner[x] for x in (*r.features, *r.screens) if x in owner), "shared")
        owner[r.id] = first
    return owner


def close_cards(pack: Package) -> None:
    """After the repair an empty list of numbers means that there are none, and the card says so. An empty text is never
    closed like this: it stays a finding."""
    for f in pack.features:
        for name in ("rules", "remembers", "needs", "leads_to"):
            if not getattr(f, name) and name not in f.not_applicable:
                f.not_applicable.append(name)


def strip_refused(pack: Package, run: Run) -> None:
    """The last word on a refused thing: a line of a list that still brings it back after the repair is taken out."""
    for entry in pack.not_included:
        if entry.kind != "refused":
            continue
        for owner, sentence in came_back(pack, entry):
            rec = pack.find(owner)
            if rec is None or rec.edited:
                continue
            for name in ("what_if", "shows", "special", "does", "steps"):
                rows = getattr(rec, name, None)
                if not isinstance(rows, list):
                    continue
                # what the person said stays, whatever word is in it: the reading reports it
                kept = [
                    r for r in rows if sentence not in r.text or getattr(r, "mark", "") == "said"
                ]
                if len(kept) < len(rows):
                    setattr(rec, name, kept)
                    run.notes.append(f"taken out of {owner}: {sentence}")


def _uncited(pack: Package) -> list[UserWords]:
    numbers = set(join.uncited(pack))
    return [u for u in pack.words if u.id in numbers]


def _words_of(pack: Package, number: str) -> list[str]:
    rec = pack.find(number)
    return rec.words if rec is not None else []


def _give_place(pack: Package) -> None:
    """A sentence of the person nobody pointed to joins the record that speaks of the same thing."""
    open_words = _uncited(pack)
    if not open_words:
        return
    texts: dict[str, set[str]] = {}
    for spot in text_spots(pack):
        if spot.owner[1:].isdigit() and spot.owner[0] in "FRSPTMNW" and spot.field != "reason":
            texts.setdefault(spot.owner, set()).update(content_words(spot.value))
    for said in open_words:
        want = content_words(said.text)
        best = max(texts, key=lambda k: len(texts[k] & want), default="")
        shared = len(texts.get(best, set()) & want)
        if shared >= 2 or (shared and shared == len(want)):
            _words_of(pack, best).append(said.id)


def _no_place(pack: Package) -> list[Finding]:
    """What fits nowhere, also after the repair, says so in part 14 and in ``reading.left``: it is never lost."""
    _give_place(pack)
    out: list[Finding] = []
    for said in _uncited(pack):
        text = f'{said.id} "{said.text}" has no place yet'
        out.append(_gap("words_without_place", text, [said.id]))
        said.no_place = t(pack.language, "words.no_place_yet")
    return out


# ----------------------------------------------------------------------------- what the person is asked and shown
def _finish(pack: Package, plan: Plan, inp: WriteInput, numbers: join.Numbers, run: Run) -> None:
    rest = please_check(pack, run.doubts, inp.before, numbers)
    we_assumed(pack, plan, [*run.assumed, *rest], inp.before, numbers)


def please_check(
    pack: Package, doubts: Sequence[DoubtOut], before: Package | None, numbers: join.Numbers
) -> list[AssumedOut]:
    """At most five, the most expensive first. The rest is not dropped: its safe answer becomes an assumption."""
    kept = (
        [c.model_copy(deep=True) for c in before.please_check if c.answer or c.own_words]
        if before
        else []
    )
    pack.please_check = kept[:MAX_CHECKS]
    numbers.used |= {c.id for c in pack.please_check}
    known = {r.id for r in pack.records()}
    seen = {fold(c.question) for c in pack.please_check}
    rest: list[AssumedOut] = []
    for d in sorted(doubts, key=lambda d: -d.weight):
        answers = list(dict.fromkeys(a.strip() for a in d.answers if a.strip()))[:3]
        if not d.question.strip() or fold(d.question) in seen or not answers:
            continue
        asked = AssumedOut(text=d.question, about=list(d.about))
        if any(_same_question(d.question, c.question) for c in pack.please_check):
            continue  # asked twice in other words: two proposals would contradict each other
        if any(_same_thing(asked, c) for c in pack.please_check):
            continue  # two readers met the same open point
        seen.add(fold(d.question))
        proposal = d.proposal if 0 <= d.proposal < len(answers) else 0
        about = [i for i in dict.fromkeys(d.about) if i in known]
        if len(answers) < 2 or len(pack.please_check) >= MAX_CHECKS:
            text = f"{d.question.strip()} {answers[proposal]}"
            rest.append(AssumedOut(text=text, about=about, reason=d.why.strip()))
            continue
        pack.please_check.append(
            PleaseCheck(
                id=numbers.give("C", d.question),
                question=d.question.strip(),
                why=d.why.strip(),
                about=about,
                answers=[CheckAnswer(id=f"a{i}", text=a) for i, a in enumerate(answers, 1)],
                proposal=f"a{proposal + 1}",
            )
        )
    return rest


def _asked_once(pack: Package) -> None:
    """What stands under "please check", with a proposal, is not asked a second time as "only you can know"."""
    twice = [
        o
        for o in pack.open_points
        if any(_same_question(o.question, c.question) for c in pack.please_check)
    ]
    about = {i for o in twice for i in o.about}
    for owner, _, m in models(pack):
        if owner in about and isinstance(m, Line | PackageRecord) and m.mark == "open":
            m.mark = "guess"
    pack.open_points = [o for o in pack.open_points if o not in twice]


_MISSING_WORD = {"T": "that record", "M": "that message"}


def _name_missing(pack: Package) -> None:
    """A sentence that points to a thing or a message nobody wrote ("T11") says it in words instead."""
    there = {r.id for r in pack.records()}

    def plain(text: str) -> str:
        for number in dict.fromkeys(re.findall(r"\b[TM]\d{2,}\b", text)):
            if number in there:
                continue
            text = re.sub(rf" ?\({number}\)", "", text)
            text = re.sub(rf"\b(a|an|the) {number} record\b", r"\1 separate record", text)
            text = re.sub(rf"\b{number}\b", _MISSING_WORD[number[0]], text)
        return text

    for spot in text_spots(pack):
        if (new := plain(spot.value)) != spot.value:
            spot.put(new)
    for line in pack.assumed:
        line.text = plain(line.text)


def _same_question(a: str, b: str) -> bool:
    """Four or more of the words that carry meaning, and most of the shorter question."""
    x, y = content_words(a), content_words(b)
    shared = len(x & y)
    return shared >= 4 and shared * 5 >= min(len(x), len(y)) * 3


def _same_thing(a: AssumedOut, asked: PleaseCheck) -> bool:
    """An assumption that answers a question the person is asked anyway, in nearly the same words."""
    if not set(a.about) & set(asked.about):
        return False
    question = content_words(asked.question)
    if marks.numerals(asked.question) - marks.numerals(a.text):
        return False
    return len(question) >= 3 and len(content_words(a.text) & question) * 3 >= len(question) * 2


def we_assumed(
    pack: Package,
    plan: Plan,
    more: Sequence[AssumedOut],
    before: Package | None,
    numbers: join.Numbers,
) -> None:
    """Part 13, "We assumed this": the features we added, the rules we made up, what the calls name. Figures first."""
    lang = pack.language
    old = {fold(a.text): a for a in before.assumed} if before else {}
    known = {r.id for r in pack.records()}
    rows: list[AssumedOut] = []
    name = {f.id: f.name for f in pack.features}
    for f in pack.features:
        by = name.get(plan.added.get(f.id, ""), "")
        text = (
            t(lang, "assume.added_for", name=f.name, by=by)
            if by
            else t(lang, "assume.added", name=f.name)
        )
        again = next((a.text for a in old.values() if f.id in a.about and f.name in a.text), "")
        if f.id in plan.added:
            rows.append(AssumedOut(text=text, about=[f.id], reason=f.reason))
        elif (
            again and f.mark == "guess"
        ):  # we added it last time and the person did not say anything
            rows.append(AssumedOut(text=again, about=[f.id], reason=f.reason))
    rows += [
        AssumedOut(text=r.text, about=[r.id], reason=r.reason, figure=bool(r.figures))
        for r in pack.rules
        if r.mark == "guess"
    ]
    # a price or an opening time we chose stands with the figures, so that it is seen and can be changed
    rows += [
        AssumedOut(text=line, about=[owner], figure=True)
        for owner, line in marks.guessed_values(pack)
    ]
    # what is asked on the same page is not decided behind it
    rows += [a for a in more if not any(_same_thing(a, c) for c in pack.please_check)]
    taken: set[str] = set()
    kept = [a.model_copy(deep=True) for a in before.assumed if a.edited] if before else []
    pack.assumed = kept
    seen = {fold(a.text) for a in kept}
    numbers.used |= {a.id for a in kept}
    for a in sorted(rows, key=lambda a: not a.figure):
        about = [i for i in dict.fromkeys(a.about) if i in known]
        rule = next((i for i in about if i[0] == "R"), "")
        full = len(pack.assumed) >= MAX_ASSUMED and not a.figure and a not in more
        if not a.text.strip() or fold(a.text) in seen or (rule and rule in taken) or full:
            continue
        seen.add(fold(a.text))
        taken |= {rule} - {""}
        was = old.get(fold(a.text))
        pack.assumed.append(
            Assumed(
                id=numbers.give("A", a.text),
                text=a.text.strip(),
                about=about,
                figure=a.figure,
                reason=a.reason.strip(),
                state=was.state if was else "shown",
            )
        )


__all__ = ["Run", "WriteResult", "please_check", "settle", "size_of", "write_package"]
