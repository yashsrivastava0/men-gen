"""Three looks side by side, judged by somebody else and measured by code; what fails is written once more, then flagged."""

from __future__ import annotations

import json
from collections.abc import Mapping, Sequence
from typing import Any

from mde_spec_agent.lanes.book.blocks import yaml_text
from mde_spec_agent.lanes.book.character.text import character_text
from mde_spec_agent.lanes.book.engine import BookRun, side_by_side
from mde_spec_agent.lanes.book.judging import Candidate, Verdict, judge
from mde_spec_agent.lanes.book.look.build import Wishes, kept_colours, look_record, look_text, stays
from mde_spec_agent.lanes.book.look.memory import memory_of, nearest
from mde_spec_agent.lanes.book.look.schema import LookIn
from mde_spec_agent.lanes.book.look.spec import CALL
from mde_spec_agent.lanes.book.look_ideas.flow import idea_text, screens_text
from mde_spec_core.book import Book, CheckInput
from mde_spec_core.book.checks_looks import looks_far_apart
from mde_spec_core.book.distance import fingerprints
from mde_spec_core.book.languages import language
from mde_spec_core.book.looks import Look, LookIdea
from mde_spec_core.book.typefaces import families_for, shown, stand_ins

FEW = 12  # with fewer families that write every script, those that write the first one are shown as well


def _relation(number: int, wishes: Wishes) -> str:
    if wishes.rule or wishes.left_open:
        return "inside"
    return ("inside", "read_differently", "bolder")[number - 1]


def _exact(number: int, wishes: Wishes) -> bool:
    return bool(wishes.palette) and (number == 1 or wishes.colours_rule)


def look_in(run: BookRun, wishes: Wishes, number: int, ideas: Mapping[int, LookIdea], chosen: str) -> LookIn:  # fmt: skip
    book, idea = run.book, ideas[number]
    colours = wishes.palette if _exact(number, wishes) else wishes.named
    likely = {"idea": idea.idea, "structure": idea.shows_in, "colours": dict(colours)}
    near = [x for _, x in nearest(run, likely)]
    keys = ("idea", "structure", "colours", "typefaces", "corners")
    return LookIn(
        number=number,
        relation=_relation(number, wishes),  # type: ignore[arg-type]
        exact=_exact(number, wishes),
        tone=wishes.tone,  # type: ignore[arg-type]
        smallest=wishes.smallest,
        named=sorted(wishes.named),
        character=character_text(book.character),
        chosen=chosen,
        idea=idea_text(idea).replace("”: ", ": ", 1).replace("“", "", 1),
        advice=idea.verdict if idea.kept else "",
        screens=screens_text(book),
        places=places_text(book),
        others="\n\n".join(
            f"“{i.name}”: {i.idea}\nFirst sight: {i.shows_in}\nLetters: {i.letters}"
            for n, i in sorted(ideas.items())
            if n != number
        ),  # fmt: skip
        palette=", ".join(f"{r} {c}" for r, c in wishes.palette.items()),
        languages="\n".join(_language(x) for x in book.meta.languages),
        letters=letters_text(wishes.scripts, number),
        stay_away="\n".join(
            json.dumps({k: x[k] for k in keys if k in x}, ensure_ascii=False) for x in near
        ),  # fmt: skip
    )


def _language(code: str) -> str:
    x = language(code)
    return f"{x.name}, written from {'right to left' if x.direction == 'rtl' else 'left to right'}"


def places_text(book: Book) -> str:
    """The main places as the package has them. Not those of ``Person``: the ways are written at the same time and may
    change these, and then the look would read something else each time."""
    out: list[str] = []
    for p in book.people:
        mine = [b for b in book.briefs if b.main_place and p.id in (b.main_for or b.people)]
        if len(mine) > 1:
            out.append(f"{p.name}: {', '.join(b.name for b in sorted(mine, key=lambda b: b.main_place))}")  # fmt: skip
    return "\n".join(out)


def letters_text(scripts: Sequence[str], turn: int) -> str:
    """The typefaces a writer may choose from: those that write everything, and when these are few, those that write the
    first language, with who stands in for them."""
    all_of_it, first = families_for(scripts), list(scripts[:1])
    out = [shown(scripts, turn=turn)] if all_of_it else []
    if len(all_of_it) < FEW and len(scripts) > 1:
        for row in shown(first, turn=turn).splitlines():
            name = row.partition(" (")[0]
            if any(name == x.name for x in all_of_it):
                continue
            others = ", ".join(f"{s} comes from {f}" for s, f in stand_ins(name, scripts).items())
            out.append(f"{row} [{others}]")
    if not out:
        return f"None of the list writes {first[0] if first else 'this script'}. Take system for every role; the looks differ in size, weight and place."  # fmt: skip
    out.append("system (the phone's own typeface, every weight, every script)")
    if len(out) <= FEW // 2:
        out.append(f"Only these write {first[0]}: let size, weight and place make the difference to the other looks.")  # fmt: skip
    return "\n".join(out)


# ------------------------------------------------------------------------------------------------------------- writing
async def write_looks(run: BookRun, wishes: Wishes, ideas: Mapping[int, LookIdea], chosen: str) -> None:  # fmt: skip
    book = run.book
    given = {n: look_in(run, wishes, n, ideas, chosen) for n in sorted(ideas)}
    asks, before = await _write(run, wishes, ideas, given, round=1)
    verdicts = await _judged(run, wishes, ideas, round=1)
    why = _reasons(run, asks, verdicts)
    for (
        n,
        v,
    ) in (
        verdicts.items()
    ):  # a small fault is mended in the look itself, or its numbers would contradict the note
        if v.keep and v.mend:
            why.setdefault(n, []).append(f"The look is good and stays as it is. Mend only this, and what follows from it: {v.mend}")  # fmt: skip
    for n, reasons in why.items():
        if _exact(n, wishes) and stays(wishes) not in " ".join(reasons):
            reasons.append(f"Whatever is asked above: {stays(wishes)}")
    if why:
        run.note("looks", f"written once more: {', '.join(f'LOOK-{n}' for n in why)}")
        again = {
            n: given[n].model_copy(update={"before": before[n], "questions": "\n".join(f"- {x}" for x in reasons)})
            for n, reasons in sorted(why.items())
        }  # fmt: skip
        left, _ = await _write(run, wishes, ideas, again, round=2)
        for n, texts in left.items():
            for text in texts:  # code has settled these already; the trail keeps what it changed
                run.note("look", text, [f"LOOK-{n}"])
        verdicts = await _judged(run, wishes, ideas, round=2)
        for n, reasons in _reasons(run, {}, verdicts).items():
            run.flag("look", f"LOOK-{n}", " ".join(reasons), f"look:LOOK-{n}")
    for x in book.looks:
        x.mend = v.mend if (v := verdicts.get(x.number)) else ""
    _recommend(book.looks, verdicts)
    for x in book.looks:
        mine = fingerprints(book)[x.number]
        x.near = [f"{d:.2f}: {seen.get('idea', '')}" for d, seen in nearest(run, mine, 3)]


async def _write(
    run: BookRun, wishes: Wishes, ideas: Mapping[int, LookIdea], given: Mapping[int, LookIn], *, round: int
) -> tuple[dict[int, list[str]], dict[int, str]]:  # fmt: skip
    """Write these looks into the book; give back what code had to settle and the answers as text."""
    numbers = sorted(given)
    got = await side_by_side(run.ask(CALL, given[n], order=f"LOOK-{n}", about=[ideas[n].id], round=round) for n in numbers)  # fmt: skip
    asks: dict[int, list[str]] = {}
    before: dict[int, str] = {}
    by = {x.number: x for x in run.book.looks}
    for n, answer in zip(numbers, got, strict=True):
        by[n], asks[n] = look_record(n, _relation(n, wishes), ideas[n], answer.output, wishes, exact=_exact(n, wishes))  # fmt: skip
        before[n] = yaml_text(answer.output)
        run.made(answer, [f"LOOK-{n}"])
    run.book.looks = [by[n] for n in sorted(by)]
    return asks, before


async def _judged(run: BookRun, wishes: Wishes, ideas: Mapping[int, LookIdea], *, round: int) -> dict[int, Verdict]:  # fmt: skip
    def shown_as(x: Look) -> str:
        return look_text(x, ideas[x.number].shows_in, kept_colours(wishes) if _exact(x.number, wishes) else "")  # fmt: skip

    them = [Candidate(f"LOOK-{x.number}", shown_as(x)) for x in run.book.looks if x.number in ideas]
    found = await judge(run, "looks", them, about="whole app", round=round)
    return {int(v.id.rpartition("-")[2]): v for v in found}


def _reasons(run: BookRun, asks: Mapping[int, Sequence[str]], verdicts: Mapping[int, Verdict]) -> dict[int, list[str]]:  # fmt: skip
    """Why a look goes back: the judge, the distance to the others and to the memory, what code had to settle."""
    out: dict[int, list[str]] = {}
    for n, v in verdicts.items():
        if not v.keep:
            out.setdefault(n, []).append(v.reason)
    for f in looks_far_apart(CheckInput(book=run.book, limits=run.limits, memory=memory_of(run))):
        out.setdefault(int(f.where.rpartition("-")[2]), []).append(f"{f.what} {f.fix}")
    for n, texts in asks.items():
        if texts:
            out.setdefault(n, []).extend(texts)
    return dict(sorted(out.items()))


def _recommend(looks: Sequence[Look], verdicts: Mapping[int, Verdict]) -> None:
    """The best one that is not bolder than what the person chose: a surprise is offered, not recommended."""

    def rank(x: Look) -> tuple[bool, bool, int, int]:
        v = verdicts.get(x.number)
        return (x.relation == "bolder", v is not None and not v.keep, v.place if v else 9, x.number)

    best = min(looks, key=rank, default=None)
    for x in looks:
        x.recommended = x is best


async def rewrite_looks(run: BookRun, wishes: Wishes, why: Mapping[int, Sequence[str]], chosen: str, round: int) -> None:  # fmt: skip
    """The repair of single looks after a check; who is recommended and the patterns stay."""
    book = run.book
    by = {i.id: i for i in book.ideas}
    old = {x.number: x for x in book.looks}
    ideas = {n: by[x.from_idea] for n, x in old.items() if x.from_idea in by}
    given: dict[int, LookIn] = {}
    for n, reasons in why.items():
        if n in ideas:
            shown_before = yaml_text(old[n], drop=("patterns", "near", "recommended", "from_idea"))
            more: dict[str, Any] = {"before": shown_before, "questions": "\n".join(f"- {x}" for x in reasons)}  # fmt: skip
            given[n] = look_in(run, wishes, n, ideas, chosen).model_copy(update=more)
    if not given:
        return
    await _write(run, wishes, ideas, given, round=round)
    for x in book.looks:
        if x.number in given:
            was = old[x.number]
            x.recommended, x.patterns, x.near = was.recommended, was.patterns, was.near
            x.mend = was.mend


__all__ = ["look_in", "rewrite_looks", "write_looks"]
