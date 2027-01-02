"""Step 2 (prompt 16, section 4): loosen every screen, then settle what is open, by groups of features."""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Any

from mde_spec_agent.lanes.book.backbone_keep import give_ids, merged, number
from mde_spec_agent.lanes.book.backbone_links import (
    Links,
    even,
    feature_text,
    plain_lines,
    ruled_out,
    screens_text,
    things_lines,
)
from mde_spec_agent.lanes.book.backbone_once import gone, settle_once
from mde_spec_agent.lanes.book.backbone_text import figures
from mde_spec_agent.lanes.book.blocks import (
    line_text,
    lines_text,
    refused_text,
    rules_text,
    words_text,
    yaml_text,
)
from mde_spec_agent.lanes.book.deciding import decide, decided, earlier
from mde_spec_agent.lanes.book.engine import Answer, BookRun, side_by_side
from mde_spec_agent.lanes.book.loosen.mock import TOPICS
from mde_spec_agent.lanes.book.loosen.schema import DropRow, LoosenIn, LoosenOut
from mde_spec_agent.lanes.book.loosen.spec import CALL as LOOSEN
from mde_spec_agent.lanes.book.loosen.spec import lost_lines
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.research_in import short_number
from mde_spec_agent.lanes.book.settle.schema import SettleIn, SettleOut
from mde_spec_agent.lanes.book.settle.spec import CALL as SETTLE
from mde_spec_core.book import Finding, NotNeeded, PackageLine, Sourced
from mde_spec_core.book.builder import added_rule
from mde_spec_core.book.screens import Fact, Form, ScreenBrief
from mde_spec_core.book.works import Decision, Rule, RuleExample
from mde_spec_core.vocab import screen_types

REPAIR_ROUND = 2
SPEC_RULES = 901  # rules Spec writes itself are RUL-901 ...: the package never counts that far
ADDED = "f.a"  # SCR-003.f.a1: a fact that comes from a feature, not from a line of the screen


def drop(run: BookRun, rows: Iterable[DropRow], *, only: Iterable[str] | None = None) -> None:
    """``not needed, because`` for lines of the package; what somebody has already said about a line stays."""
    book = run.book
    known = {x.id for x in book.lines} if only is None else set(only)
    done = {n.what for n in book.not_needed}
    for row in rows:
        for n in row.lines:
            what = n.strip()
            if what in known and what not in done and row.because.strip():
                done.add(what)
                book.not_needed.append(NotNeeded(what=what, because=row.because.strip()))


# ------------------------------------------------------------------------------------------------------------- loosen
def kinds_text() -> str:
    return "\n".join(f"- {k.name}: {k.what}" for k in screen_types().values())


def _own_lines(run: BookRun, b: ScreenBrief) -> list[PackageLine]:
    offers = [x for x in run.book.lines if x.kind == "offer" and x.id in b.lines]
    return [*plain_lines(run.book, b.id), *offers]


def _loosen_in(run: BookRun, briefs: Sequence[ScreenBrief], faults: list[str]) -> LoosenIn:
    parts: list[str] = []
    for b in briefs:
        lines = _own_lines(run, b)
        parts.append(f"== {b.id} {b.name}")
        parts += [line_text(x) for x in lines]
        said = words_text(run.book, [w for x in lines for w in x.words])
        parts.append(f"The user's own sentences behind it:\n{said}\n" if said else "")
    now = [
        f"{f.id} ({f.topic}): {f.text}"
        for b in briefs
        for f in (*b.facts, *b.forms)
        if not _added(f)
    ]
    return LoosenIn(
        screens="\n".join(parts).strip(),
        kinds=kinds_text(),
        faults=faults,
        now="\n".join(now) if faults else "",
    )


async def loosen(run: BookRun, screens: Sequence[str] = (), *, faults: dict[str, list[str]] | None = None, round: int = 1) -> None:  # fmt: skip
    """The facts, forms and the kind of each screen. With ``screens`` only of these."""
    briefs = [b for b in run.book.briefs if not screens or b.id in screens]
    faults = faults or {}
    size = even(len(briefs), run.limits.portions.loosen_screens)

    def given(part: list[ScreenBrief]) -> LoosenIn:
        return _loosen_in(run, part, [t for b in part for t in faults.get(b.id, [])])

    for part, got in await run.ask_all(
        LOOSEN, briefs, given, size=size, name=lambda b: b.id, round=round
    ):
        lost = lost_lines(given(part), got.output)
        for b in part:
            if not faults and _kept_brief(run, b):
                continue
            _fill_brief(run, b, got, lost)
        lines = {x.id for b in part for x in _own_lines(run, b)}
        drop(run, got.output.not_needed, only=lines - set(lost))
        run.made(got, [b.id for b in part])


def _kept_brief(run: BookRun, b: ScreenBrief) -> bool:
    """The earlier facts and forms of a screen whose lines are word for word the same."""
    before = next((x for x in run.previous.briefs if x.id == b.id), None) if run.previous else None
    stays = run.stays([b.id, *b.lines], call=LOOSEN.id, wide=False)
    if before is None or not stays or set(before.lines) != set(b.lines):
        return False
    facts = [f.model_copy(deep=True) for f in before.facts if not _added(f)]
    if not facts:
        return False
    b.facts = [*facts, *filter(_added, b.facts)]
    b.forms = [f.model_copy(deep=True) for f in before.forms]
    b.kind, b.kind_because, b.family = before.kind, before.kind_because, before.kind
    return True


def _added(f: Fact | Form) -> bool:
    return f".{ADDED}" in f.id


def _fill_brief(run: BookRun, b: ScreenBrief, got: Answer[LoosenOut], lost: dict[str, str]) -> None:
    out = got.output
    rows = [f for f in out.facts if f.screen == b.id and f.text.strip()]
    rows.sort(key=lambda f: f.topic != "job")  # the job first, then the writer's own order
    facts = [
        Fact(id=f"{b.id}.f.{n}", text=f.text.strip(), topic=f.topic, **sourced(run, f.from_lines))
        for n, f in enumerate(rows, 1)
    ]
    for x in _own_lines(
        run, b
    ):  # a line that got lost goes in whole: rather a form too many than a fact too few
        if x.id in lost:
            text = f"{x.case}: {x.text}" if x.case else x.text
            n = len(facts) + 1
            facts.append(Fact(id=f"{b.id}.f.{n}", text=text, topic=TOPICS.get(x.kind, "rule"), **sourced(run, [x.id, *x.words])))  # fmt: skip
            run.note("loosen", f"{x.id} was lost and stands whole as a fact", [b.id])
    b.facts = [*facts, *filter(_added, b.facts)]
    forms = [f for f in out.forms if f.screen == b.id and f.text.strip()]
    b.forms = [
        Form(id=f"{b.id}.o.{n}", text=f.text.strip(), topic="form", **sourced(run, f.from_lines))
        for n, f in enumerate(forms, 1)
    ]
    kind = next((k for k in out.kinds if k.screen == b.id), None)
    b.kind = kind.kind if kind and kind.kind in screen_types() else "detail"
    b.kind_because = kind.because if kind else ""
    b.family = b.kind


async def repair_loosen(run: BookRun, findings: list[Finding]) -> None:
    from_features = [f for f in findings if f".{ADDED}" in f.where]
    if from_features:
        await repair_settle(run, from_features)
    by: dict[str, list[str]] = {}
    for f in findings:
        if f not in from_features:
            by.setdefault(f.where.partition(".")[0], []).append(said(f))
    known = [b.id for b in run.book.briefs if b.id in by]
    if known:
        await loosen(run, known, faults=by, round=REPAIR_ROUND)


def said(f: Finding) -> str:
    """A finding as the writer reads it."""
    return f"{f.where}: {f.what} {f.fix}".strip()


# ------------------------------------------------------------------------------------------------------------- settle
def _by_feature(run: BookRun, links: Links) -> dict[str, list[str]]:
    """Which open points, look-ups and lonely sentences of the user each feature's order settles: each one exactly once."""
    book = run.book
    out: dict[str, list[str]] = {}
    for p in book.open_points:
        out.setdefault(links.owner(p.about), []).append(p.id)
    for x in book.lines:
        if x.kind in ("look_up", "offer"):
            out.setdefault(links.owner(x.about), []).append(x.id)
    carried = {w for x in book.lines if x.kind != "words" for w in x.words}
    alone = [x.id for x in book.lines if x.record.startswith("WRD-") and x.id not in carried]
    if alone:
        out.setdefault(links.owner([]), []).extend(alone)
    return out


def _bare(n: str) -> str:
    """``L01`` and ``L1`` are one number."""
    return re.sub(r"^([A-Z]+)0+(?=\d)", r"\1", n)


def _points(run: BookRun, ids: Sequence[str]) -> str:
    """One line for each, with what is known; the possible answers of an open point stand below it."""
    out: list[str] = []
    found = {_bare(x["from"]): x for x in run.research.look_ups()}
    points = {p.id: p for p in run.book.open_points}
    for i in ids:
        x = run.book.line(i)
        if p := points.get(i):
            now = (
                f"The user answered: {p.answer}" if p.answer else f"Open; until then: {p.stand_in}"
            )
            out.append(f"{i} {p.question} {now}")
            ways = "; ".join(o.text + (f" ({o.changes})" if o.changes else "") for o in p.options)
            more = [f"possible answers: {ways}" if ways else "", f"about {', '.join(p.about)}" if p.about else ""]  # fmt: skip
            out += [f"  {t}" for t in more if t]
        elif x.kind == "look_up":
            got = found.get(_bare(short_number(i))) or found.get(i)
            answer = " ".join(got["answer"].split()) if got else ""
            out.append(f"{i} {x.text}" + (f" Research answers in {got['from']}: {answer}" if got and answer else ""))  # fmt: skip
        elif x.kind == "offer":
            out.append(f"{i} {x.text}")
            out.append(f"  about {', '.join(x.about)}")
        else:
            out.append(f"{i} the user said, and no line carries it: “{x.text}”")
    return "\n".join(out)


def _research(run: BookRun, features: Sequence[str], near: set[str]) -> str:
    """The sheets of these features, what speaks against the package here, and where pages disagree."""
    parts = [t for f in features if (t := run.research.sheet(f))]
    short = {short_number(n) for n in near} | near
    against = [
        f"against {x['number']}: {x['text']} [{x['finds']}]"
        for x in run.research.against()
        if x["number"] in short
    ]
    against += [
        f"pages disagree, {x['text']}. The newer page counts, unless the user or the package says it"
        for x in run.research.disagree()
        if short & set(x["numbers"])
    ]
    if run.research.mode == "facts":
        parts += [f"{x['from']} {x['question']} {x['answer']}" for x in run.research.look_ups()]
    return "\n\n".join([*parts, *against])


def _settle_in(run: BookRun, links: Links, features: list[str], owned: dict[str, list[str]], faults: list[str]) -> SettleIn:  # fmt: skip
    book = run.book
    screens = [s for s in links.screens if set(features) & set(links.screen_features[s])]
    things = [t for t in links.things if set(features) & set(links.thing_features[t])]
    rules = links.rules_of_features(features)
    rules = [r for r in rules if number(r) < SPEC_RULES]  # not what this very call wrote before
    points = [i for f in features for i in owned.get(f, [])]
    # each screen and rule is settled once, by the order of its first feature: two orders would word it in two ways
    mine = [s for s in screens if links.feature_of(s) in features]
    own = [r for r in rules if links.feature_of(r) in features]
    near = [rules_text(book, [r for r in rules if r not in own])]
    near.append(screens_text(book, [s for s in screens if s not in mine]))
    others = [x.record for x in book.lines if x.kind == "rule" and x.record not in rules]
    records = {*features, *screens, *rules, *things, *points}
    said = [w for x in book.lines if x.record in records for w in x.words]
    return SettleIn(
        features=feature_text(book, features),
        screens=screens_text(book, mine),
        rules=rules_text(book, own),
        beside="\n\n".join(x for x in near if x),
        other_rules=lines_text(book, records=others),
        things=things_lines(book, things),
        points=_points(run, points),
        offline=lines_text(book, records=["OFFLINE"]),
        words=words_text(book, said),
        refused=refused_text(book),
        research=_research(run, features, records),
        faults=faults,
    )


async def settle(run: BookRun) -> None:
    """Decisions, rules nobody wrote down, facts a screen's own lines do not say; and every line of a feature has a place."""
    links = Links(run)
    owned = _by_feature(run, links)
    size = even(len(links.features), run.limits.portions.settle_features)
    parts = await run.ask_all(
        SETTLE,
        links.features,
        lambda part: _settle_in(run, links, part, owned, []),
        size=size,
        about=lambda f: [f, *owned.get(f, [])],
    )
    made: list[tuple[Answer[SettleOut], list[Decision], list[Rule], list[Fact]]] = []
    for _, got in parts:
        made.append((got, *_read(run, got.output)))
    once = await settle_once(run, [[*d, *r] for _, d, r, _ in made])
    before = run.previous
    # what an earlier order had settled stays with that order: another one that was asked anew says nothing about it
    old = _Settled(
        earlier(run, "settle") if before else [],
        _without_examples(before.rules if before else []),
        [f for b in before.briefs for f in b.facts if _added(f)] if before else [],
    )
    decisions, rules, facts = _kept_and_new(run, made, old)
    for p in run.book.open_points:  # an open point nobody spoke about is built with its stand-in
        if not any(p.id in d.from_lines for d in decisions):
            decisions.append(_as_it_stands(run, p.id, p.question, p.answer or p.stand_in))
    _write(run, decisions, rules, facts)
    for got, d, r, f in made:
        run.made(got, [x.id for x in (*d, *r, *f) if x.id])
        drop(run, got.output.not_needed)
    if once:
        run.made(once, [])


@dataclass
class _Settled:
    decisions: list[Decision]
    rules: list[Rule]
    facts: list[Fact]


def _kept_and_new(
    run: BookRun,
    made: Sequence[tuple[Answer[SettleOut], list[Decision], list[Rule], list[Fact]]],
    old: _Settled,
) -> tuple[list[Decision], list[Rule], list[Fact]]:
    anew = next((got for got, *_ in made if not got.earlier), None)
    got = anew or (made[0][0] if made else None)

    def both(before: Sequence[Any], new: Iterable[Any]) -> list[Any]:
        rows = [x for x in new if not (isinstance(x, Decision | Rule) and gone(x))]
        return merged(run, before, rows, got, call=SETTLE.id, wide=False)

    return (
        both(old.decisions, (x for _, d, _, _ in made for x in d)),
        both(old.rules, (x for _, _, r, _ in made for x in r)),
        both(old.facts, (x for _, _, _, f in made for x in f)),
    )


def _spec_rules(rules: Sequence[Rule]) -> list[Rule]:
    """The rules this step wrote: not those code adds for the builder, whose numbers stand as high."""
    return [r for r in rules if number(r.id) >= SPEC_RULES and not added_rule(r)]


def _without_examples(rules: Sequence[Rule]) -> list[Rule]:
    """The examples are written later, together with the things. If they stood here already, the calls in between would read
    something else than the first time and would be asked again although nothing changed."""
    return [r.model_copy(update={"example": RuleExample()}, deep=True) for r in _spec_rules(rules)]


def _as_it_stands(run: BookRun, point: str, question: str, answer: str) -> Decision:
    return Decision(
        id="", kind="open", question=question, decision=answer, about=list(run.book.line(point).about),
        **sourced(run, [point], stand_in=answer),
    )  # fmt: skip


def _read(run: BookRun, out: SettleOut) -> tuple[list[Decision], list[Rule], list[Fact]]:
    """The answer as records without numbers. ``Fact.id`` holds its screen until it gets a number."""
    known = {x.record for x in run.book.lines}
    screens = {b.id for b in run.book.briefs}
    decisions: list[Decision] = []
    for d in out.decisions:
        if not d.decision.strip():
            continue
        source = sourced(run, d.from_lines, origin=d.origin, reason=d.reason, stand_in=d.stand_in)
        heads = [n.partition(".")[0] for n in source["from_lines"]]
        heads += [a for h in heads if h[:3] == "CHK" for a in run.book.line(h).about]
        about = [n.strip().partition(".")[0] for n in d.about]
        decisions.append(
            Decision(
                id="",
                kind=d.kind,
                question=d.question.strip(),
                decision=d.decision.strip(),
                about=[n for n in dict.fromkeys([*about, *heads]) if n in known and n[:3] != "WRD"],
                was=d.was.strip(),
                show=d.show or d.kind == "cannot_work",
                **source,
            )
        )
    rules = [
        Rule(
            id="",
            text=r.text.strip(),
            exceptions=r.exceptions.strip(),
            figures=figures(f"{r.text} {r.exceptions}"),
            screens=[s for s in dict.fromkeys(r.screens) if s in screens],
            **sourced(run, r.from_lines, origin=r.origin, reason=r.reason, stand_in=r.stand_in),
        )
        for r in out.rules
        if r.text.strip()
    ]
    facts = [
        Fact(id=f"{f.screen}.{ADDED}", text=f.text.strip(), topic=f.topic, **sourced(run, f.from_lines, origin=f.origin, reason=f.reason, stand_in=f.stand_in))
        for f in out.facts
        if f.text.strip() and f.screen in screens
    ]  # fmt: skip
    return decisions, rules, facts


def _same_lines(a: Sourced, b: Sourced) -> bool:
    return bool(a.from_lines) and a.from_lines == b.from_lines


def _write(run: BookRun, decisions: list[Decision], rules: list[Rule], facts: list[Fact]) -> None:
    book, before = run.book, run.final
    added = [r for r in book.rules if added_rule(r)]
    decide(run, "settle", decisions, same=lambda a, b: a.question == b.question or _same_lines(a, b), instead=True)  # fmt: skip
    own = give_ids(
        rules,
        _spec_rules(before.rules) if before else [],
        lambda n: f"RUL-{n:03d}",
        first=max([SPEC_RULES, *(number(r.id) + 1 for r in added)]),
        same=lambda a, b: a.text == b.text or _same_lines(a, b),
    )
    book.rules = [*(r for r in book.rules if number(r.id) < SPEC_RULES), *own, *added]
    for b in book.briefs:
        mine = [f for f in facts if f.id.partition(".")[0] == b.id]
        b.facts = [f for f in b.facts if not _added(f)]
        for n, f in enumerate(mine, 1):
            f.id = f"{b.id}.{ADDED}{n}"
            b.facts.append(f)
        b.rules = [r for r in b.rules if number(r) < SPEC_RULES]
        b.rules += [r.id for r in own if b.id in r.screens]


async def repair_settle(run: BookRun, findings: list[Finding]) -> None:
    """Settles exactly what a check found: lines nobody used, a decision, rule or fact that is wrong. The rest stays."""
    links, book = Links(run), run.book
    owned = _by_feature(run, links)
    # a sentence of the user that some line carries is used as soon as that line is
    carried = {w for x in book.lines if x.kind != "words" for w in x.words}
    findings = [f for f in findings if f.where not in carried]
    wrong = {f.where for f in findings}
    facts = [f for b in book.briefs for f in b.facts if _added(f)]
    mine = {x.id: x for x in (*decided(run, "settle"), *_spec_rules(book.rules), *facts)}
    bad = {k: v for k, v in mine.items() if k in wrong}
    lines = {x.id for x in book.lines if x.id in wrong} | {n for x in bad.values() for n in x.from_lines}  # fmt: skip
    texts: dict[str, list[str]] = {}
    for f in findings:
        rests = bad[f.where].from_lines if f.where in bad else [f.where]
        owner = next((k for k, v in owned.items() if set(rests) & set(v)), "")
        owner = owner or links.owner(n.partition(".")[0] for n in rests)
        stands = yaml_text(bad[f.where], drop=("mark",)) if f.where in bad else ""
        texts.setdefault(owner, []).append("\n".join([said(f), *([f"It stands so now:\n{stands}"] if stands else [])]))  # fmt: skip
    parts = await run.ask_all(
        SETTLE,
        [f for f in links.features if f in texts],
        lambda part: _settle_in(run, links, part, owned, [t for f in part for t in texts[f]]),
        size=run.limits.portions.settle_features,
        round=REPAIR_ROUND,
    )
    d = [x for x in decided(run, "settle") if x.id not in bad]
    r = [x for x in _spec_rules(book.rules) if x.id not in bad]
    f = [x for x in facts if x.id not in bad]
    given = {x.id for x in (*d, *r)}
    for _, got in parts:
        new_d, new_r, new_f = _read(run, got.output)
        for x in (*new_d, *new_r):  # the one that takes the place of a wrong one gets its number
            again = (k for k, b in bad.items() if k not in given and _same_lines(b, x))
            x.id = next(again, "")
            given.add(x.id)
        d += [x for x in new_d if lines & set(x.from_lines)]
        r += [x for x in new_r if lines & set(x.from_lines)]
        f += [x for x in new_f if lines & set(x.from_lines)]
        drop(run, got.output.not_needed, only=lines)
    _write(run, d, r, f)
    for _, got in parts:
        run.made(got, [x.id for x in (*book.decisions, *book.rules) if lines & set(x.from_lines)])


def mark_ruled_out(run: BookRun) -> None:
    for x in run.book.lines:
        if x.kind == "why" and x.record[:3] == "FTR":  # carried by the screens that build it
            screens = ", ".join(b.id for b in run.book.briefs if x.record in b.features)
            because = "It says why the feature is there; nothing is built for it."
            if screens:
                because = f"It says why the feature is there; {screens} build it."
            drop(run, [DropRow(lines=[x.id], because=because)])
    drop(run, [DropRow(lines=[x.id], because="Agent 1 says it does not apply here.") for x in ruled_out(run.book)])  # fmt: skip


async def both(run: BookRun) -> None:
    """Loosening reads only the screens, settling only the lines of the package: they run side by side, and what the
    features add to a screen is written behind the facts of the screen."""
    mark_ruled_out(run)
    await side_by_side([loosen(run), settle(run)])
    place = {x.id: n for n, x in enumerate(run.book.lines)}
    run.book.not_needed.sort(key=lambda n: place.get(n.what, len(place)))
