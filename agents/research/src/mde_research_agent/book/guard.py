"""One failing app, sheet or service must not end a run. What failed is written into ``state.gaps`` in plain words, and the run
goes on without it. What has to stop a run (no answer yet, the budget, a cancelled run) always passes through."""

from __future__ import annotations

from collections.abc import Awaitable
from typing import TypeVar

from mde_core.logging import get_logger
from mde_research_agent.book.context import BookContext, Waiting
from mde_research_agent.calls.base import PROPAGATE
from mde_research_agent.domain.book_run import BookState

T = TypeVar("T")
STOPS: tuple[type[BaseException], ...] = (*PROPAGATE, Waiting)
log = get_logger(__name__)


def note_gap(state: BookState, text: str) -> None:
    """Each gap once, in the order they were met."""
    if text not in state.gaps:
        state.gaps.append(text)


async def guarded(ctx: BookContext, state: BookState, what: str, work: Awaitable[T]) -> T | None:
    """The result, or ``None`` and a named gap when this piece of work failed."""
    try:
        return await work
    except STOPS:
        raise
    except Exception as exc:
        log.warning("book.part_failed", what=what, error=type(exc).__name__)
        ctx.trace.note("failed", f"{what}: {type(exc).__name__}: {exc}", error=type(exc).__name__)
        note_gap(
            state, f"{what[:1].upper()}{what[1:]} could not be finished ({type(exc).__name__})."
        )
        return None
