"""Step 3b (section 4): character, ideas, looks, patterns, components.

Runs beside the backbone, so it rests on the package, the research book and the loosened facts of the screens only."""

from __future__ import annotations

from typing import Any

import yaml

from mde_spec_agent.lanes.book.blocks import lines_text, words_text
from mde_spec_agent.lanes.book.character.build import wishes_of, write_character
from mde_spec_agent.lanes.book.character.lines import LOOK, character_in
from mde_spec_agent.lanes.book.engine import BookRun, book_step
from mde_spec_agent.lanes.book.look.flow import rewrite_looks, write_looks
from mde_spec_agent.lanes.book.look.memory import memory_of, remember
from mde_spec_agent.lanes.book.look_ideas.flow import write_ideas
from mde_spec_agent.lanes.book.patterns.build import write_patterns
from mde_spec_core.book import Finding

REPAIR_ROUND = 9  # its own number, so that a repair has its own second try


@book_step("book_looks")
async def looks_step(run: BookRun) -> None:
    """Character, six ideas, the judge, three looks."""
    memory_of(run)  # this run's own copy, before anything rests on it
    if not _kept(run):
        await write_character(run)
        wishes, chosen = wishes_of(run), chosen_text(run)
        ideas = await write_ideas(run, wishes, chosen=chosen, research=research_text(run))
        await write_looks(run, wishes, ideas, chosen)
    remember(run)


async def patterns_of_the_app(run: BookRun) -> None:
    """Patterns and the family of components. They wait for the looks and for the shared half: what happens everywhere
    without a connection, or when something fails, is settled there and not a second time here."""
    await write_patterns(run, research_text(run))


def _kept(run: BookRun) -> bool:
    """When nothing the looks rest on has changed, they stay byte for byte: the person may have chosen one already."""
    old, book = run.previous, run.book
    if old is None or not run.same_version or not old.looks:
        return False
    if character_in(old) != character_in(book) or LOOK in run.researched:
        return False
    if any(run.failed(f"spec.book.{call}") for call in ("character", "look_ideas", "look")):
        return False
    book.character = old.character.model_copy(deep=True)
    book.ideas = [i.model_copy(deep=True) for i in old.ideas]
    book.looks = [x.model_copy(deep=True) for x in old.looks]
    look = {x.id for x in book.lines if x.record == LOOK}
    have = {n.what for n in book.not_needed}
    book.not_needed += [n for n in old.not_needed if n.what in look - have]
    run.note("kept", "nothing about the look has changed: character, ideas and looks stay")
    return True


def chosen_text(run: BookRun) -> str:
    """The lines about the look and the person's own sentences behind them."""
    look = [x for x in run.book.lines if x.record == LOOK]
    said = words_text(run.book, [w for x in look for w in x.words])
    return "\n".join(x for x in (lines_text(run.book, records=[LOOK]), said) if x)


def research_text(run: BookRun) -> str:
    found = run.research.look()
    return yaml.safe_dump(found, allow_unicode=True, sort_keys=False, width=1000) if found else ""


# ------------------------------------------------------------------------------------------------------------- repairs
def _said(findings: list[Finding]) -> list[str]:
    return [f"{f.where}: {f.what} {f.fix}".strip() for f in findings]


async def repair_character(run: BookRun, findings: list[Finding]) -> None:
    await write_character(run, questions="\n".join(_said(findings)), round=REPAIR_ROUND)


async def repair_look(run: BookRun, findings: list[Finding]) -> None:
    why: dict[int, list[str]] = {}
    for f in findings:
        number = f.order.rpartition("-")[2]
        if number.isdigit():
            why.setdefault(int(number), []).append(f"{f.what} {f.fix}".strip())
    await rewrite_looks(run, wishes_of(run), why, chosen_text(run), REPAIR_ROUND)


async def repair_patterns(run: BookRun, findings: list[Finding]) -> None:
    await write_patterns(run, research_text(run), questions="\n".join(_said(findings)), round=REPAIR_ROUND)  # fmt: skip


REPAIRS: dict[str, Any] = {
    "character": repair_character,
    "look": repair_look,
    "patterns": repair_patterns,
}
__all__ = ["REPAIRS", "looks_step", "memory_of", "patterns_of_the_app"]
