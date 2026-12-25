"""Patterns and the family of components as records, and how the looks refer to them."""

from __future__ import annotations

from collections.abc import Sequence

from mde_spec_agent.lanes.book.character.text import character_text
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.look.schema import PART_NAMES
from mde_spec_agent.lanes.book.patterns.schema import OptionRow, PatternsIn, PatternsOut
from mde_spec_agent.lanes.book.patterns.spec import CALL
from mde_spec_agent.lanes.book.screen_given import places_text
from mde_spec_core.book import Book
from mde_spec_core.book.looks import PATTERN_TOPICS, Component, LookPart, PatternOption

WHOLE = "whole app"
# what a family of components is made from, when all facts of a very large app do not fit into one input
NEEDED = ("job", "shows", "action", "actions", "input", "inputs", "special")


def facts_text(run: BookRun) -> str:
    """What every screen must show and do. When that is too long for one input, first the facts that call for no component
    go, then all but the names and jobs; the trail says so."""
    book, cap = run.book, run.limits.field_chars_max

    def text(topics: Sequence[str] | None) -> str:
        out = []
        for b in book.briefs:
            rows = [f"{f.topic}: {f.text}" for f in b.facts if topics is None or f.topic in topics]
            if not b.facts:
                rows = [f"{x.kind}: {x.case + ': ' if x.case else ''}{x.text}" for x in book.lines if x.record == b.id and (topics is None or x.kind in topics)]  # fmt: skip
            out.append("\n".join([f"== {b.id} {b.name}", *rows]))
        return "\n\n".join(out)

    whole = text(None)
    for topics in (NEEDED, ("job", "purpose")):
        if len(whole) <= cap:
            break
        run.note("portion", f"the facts of all screens are too long: only {', '.join(topics)}")
        whole = text(topics)
    return whole


def patterns_in(run: BookRun, research: str, questions: str = "") -> PatternsIn:
    book = run.book
    sight = {i.id: i.shows_in for i in book.ideas}
    looks = [
        f"Look {x.number}, “{x.name}”: {x.idea}\nFirst sight: {x.first_sight or sight.get(x.from_idea, '')}\nShapes: {x.shapes}\nMotion: {'; '.join(m.what for m in x.motion)}"
        for x in book.looks
    ]  # fmt: skip
    old = run.final
    kept = [f"{p.topic}: {p.name}" for p in old.patterns] if old else []
    kept += [f"{c.name}: {c.job}" for c in old.components] if old else []
    return PatternsIn(
        looks="\n\n".join(looks),
        look_numbers=[x.number for x in book.looks],
        screens=[b.id for b in book.briefs],
        character=character_text(book.character),
        facts=facts_text(run),
        places=places_text(book, [b.id for b in book.briefs]),
        everywhere="\n".join(f"{x.topic}: {x.text}" for x in book.everywhere),
        research=research,
        questions=questions,
        already="\n".join(kept),
    )


async def write_patterns(run: BookRun, research: str, *, questions: str = "", round: int = 1) -> None:  # fmt: skip
    book, old = run.book, run.previous
    got = await run.ask(CALL, patterns_in(run, research, questions), order=WHOLE, about=["PAT", "CMP"], round=round)  # fmt: skip
    book.patterns = _options(got.output, [x.number for x in book.looks], run.limits.looks.pattern_options_max)  # fmt: skip
    stays = run.stays([], got, call=CALL.id)
    book.components = _components(
        got.output, old if round == 1 else book, anew=round > 1 or not stays
    )
    if old and old.patterns and round == 1 and stays and [x.idea for x in old.looks] == [x.idea for x in book.looks]:  # fmt: skip
        book.patterns = [p.model_copy(deep=True) for p in old.patterns]  # a chosen pattern stays
    for x in book.looks:
        x.patterns = [p.id for p in book.patterns if x.number in p.for_looks]
    name_parts(book, got.output)
    run.made(got, [*(p.id for p in book.patterns), *(c.id for c in book.components)])


def _options(out: PatternsOut, looks: Sequence[int], most: int) -> list[PatternOption]:
    """At most three of a topic, and each look recommends exactly one of them."""
    result = []
    for topic in PATTERN_TOPICS:
        rows: list[OptionRow] = [o for o in out.options if o.topic == topic]
        # an option that a look recommends does not go before one that none does
        rows = sorted(sorted(rows, key=lambda o: not o.for_looks)[:most], key=rows.index)
        if not rows:
            continue
        mine: dict[int, list[int]] = {i: [] for i in range(len(rows))}
        for k, number in enumerate(looks):
            at = next((i for i, o in enumerate(rows) if number in o.for_looks), k % len(rows))
            mine[at].append(number)
        for i, o in enumerate(rows):
            result.append(PatternOption(id=f"PAT.{topic}.{i + 1}", topic=topic, name=o.name, how=o.how, good_when=o.good_when, weak_when=o.weak_when, for_looks=mine[i]))  # fmt: skip
    return result


def _components(out: PatternsOut, old: Book | None, *, anew: bool) -> list[Component]:
    """A name that exists keeps its number and its record; only the screens that use it may change. ``anew``: the record
    was found wrong or never written, so what is said now counts."""
    before = {c.name: c for c in old.components} if old else {}
    result = []
    for c in before.values():
        new = next((r for r in out.components if r.name == c.name), None)
        used = sorted(set(new.used_on)) if new else c.used_on
        said = {"job": new.job, "holds": new.holds, "states": new.states, "reader": new.reader} if new and anew else {}  # fmt: skip
        result.append(c.model_copy(update={"used_on": used, **said}))
    taken = max((int(c.id.rpartition("-")[2]) for c in before.values()), default=0)
    for r in out.components:
        if r.name in before:
            continue
        taken += 1
        result.append(Component(id=f"CMP-{taken:02d}", name=r.name, job=r.job, holds=r.holds, states=r.states, used_on=sorted(set(r.used_on)), reader=r.reader))  # fmt: skip
    return result


def name_parts(book: Book, out: PatternsOut) -> None:
    """The looks speak of parts ("the row"); from here on they name the components that are made like them."""
    names: dict[str, list[str]] = {}
    known = {c.name for c in book.components}
    for r in out.components:
        if r.drawn_as and r.name in known:
            names.setdefault(PART_NAMES[r.drawn_as], []).append(r.name)
    for look in book.looks:
        look.parts = [
            LookPart(component=", ".join(names.get(p.component, [p.component])), looks=p.looks, states=p.states)
            for p in look.parts
        ]  # fmt: skip
