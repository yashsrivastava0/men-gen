"""The sheets beside the screens: paths, messages, pretend data; later all texts and the page of the second yes."""

from __future__ import annotations

from typing import Any

from mde_spec_agent.lanes.book import side_messages, side_page, side_paths, side_pretend, side_words
from mde_spec_agent.lanes.book.engine import BookRun, book_step, side_by_side
from mde_spec_agent.lanes.book.side_common import wanted_of
from mde_spec_core.book import Finding


@book_step("book_side")
async def side_step(run: BookRun) -> None:
    """Paths, messages and permissions, pretend data."""
    await side_by_side([side_paths.write(run), side_messages.write(run), side_pretend.write(run)])
    side_paths.gaps(run)


@book_step("book_words")
async def words_step(run: BookRun) -> None:
    """Every text in every language."""
    await side_words.write(run)


@book_step("book_page")
async def page_step(run: BookRun) -> None:
    """What the user reads before the second yes, and the offers."""
    await side_page.write(run)


async def repair_paths(run: BookRun, findings: list[Finding]) -> None:
    wanted = wanted_of(findings, "paths")
    if wanted:
        await side_paths.write(run, ids=set(wanted), questions=wanted, round=2)


async def repair_messages(run: BookRun, findings: list[Finding]) -> None:
    wanted = wanted_of(findings, "messages")
    if wanted:
        said = [f"{what}: {q}" for what, many in wanted.items() for q in many]
        await side_messages.write(run, questions=said, round=2)


async def repair_words(run: BookRun, findings: list[Finding]) -> None:
    wanted = wanted_of(findings, "words")
    if wanted:
        said = "\n".join(q for many in wanted.values() for q in many)
        await side_words.write(run, only=set(wanted), questions=said, round=2)


async def repair_pretend(run: BookRun, findings: list[Finding]) -> None:
    wanted = wanted_of(findings, "pretend_data")
    if wanted:
        await side_pretend.write(run, only=set(wanted), questions=wanted, round=2)


async def repair_page(run: BookRun, findings: list[Finding]) -> None:
    wanted = wanted_of(findings, "user_page")
    if wanted:
        said = "\n".join(q for many in wanted.values() for q in many)
        await side_page.write(run, questions=said, round=2)


# call -> async def repair(run, findings): writes those parts once more
REPAIRS: dict[str, Any] = {
    "paths": repair_paths,
    "messages": repair_messages,
    "words": repair_words,
    "pretend_data": repair_pretend,
    "user_page": repair_page,
}
