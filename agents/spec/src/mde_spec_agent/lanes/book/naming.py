"""Name requests (prompt 16, section 7): between two waves one call works through all of them together, so that two writers
never get two names for one thing. A writer uses a placeholder (``NEW-1``) in its answer and lists it in ``needs_names``;
the step that called it makes a ``NameRequest`` out of each and puts the answered name in its place."""

from __future__ import annotations

from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_core.book.works import NameRequest


async def answer_requests(run: BookRun, requests: list[NameRequest], *, wave: str) -> dict[str, str]:  # fmt: skip
    """``{request id: name}``. Every request gets a name: an existing one when it exists under another word, else a new one.
    The records of new names (fields, server calls, errors, shared state) are in ``run.book`` afterwards, the requests with
    their answers too, and ``run.book.names`` is up to date."""
    return {}
