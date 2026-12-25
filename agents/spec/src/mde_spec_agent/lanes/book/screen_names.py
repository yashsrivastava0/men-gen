"""Between two waves: the names the writers of the screens asked for (``NEW-1``) get their answer and are put in place."""

from __future__ import annotations

import re
from collections.abc import Sequence
from typing import Any, TypeVar

from pydantic import BaseModel

from mde_spec_agent.lanes.book.backbone_text import camel, snake
from mde_spec_agent.lanes.book.engine import BookRun
from mde_spec_agent.lanes.book.naming import answer_requests
from mde_spec_core.book.works import NameKind, NameRequest

O = TypeVar("O", bound=BaseModel)  # noqa: E741


Row = tuple[
    str, NameKind, str, str, str
]  # screen, kind, what it must hold, why, the writer's placeholder


def _requests(run: BookRun, rows: Sequence[Row]) -> list[NameRequest]:
    taken = [int(m[1]) for r in run.book.name_requests if (m := re.fullmatch(r"REQ-(\d+)", r.id))]
    first = max(taken, default=0) + 1
    ids = {(row[0], row[4]): f"REQ-{n:03d}" for n, row in enumerate(rows, first)}

    def told(
        screen: str, text: str
    ) -> str:  # "As NEW-1" says nothing to somebody who sees requests only
        return re.sub(r"\bNEW-\d+\b", lambda m: ids.get((screen, m[0]), m[0]), text)

    return [
        NameRequest(
            id=f"REQ-{n:03d}",
            asked_by=screen,
            kind=kind,
            needs=told(screen, needs),
            why=told(screen, why),
        )
        for n, (screen, kind, needs, why, _) in enumerate(rows, first)
    ]


def _own_name(kind: NameKind, needs: str) -> str:
    """Only when nobody answered: a name made of the request's own words. The check of names reports it."""
    if kind == "operation":
        return camel(needs) or "newCall"
    if kind in ("thing", "component"):
        name = camel(needs, 3)
        return name[:1].upper() + name[1:] or "NewPart"
    return snake(needs, 3) or "new_name"


async def ask_names(run: BookRun, rows: Sequence[Row], *, wave: str) -> list[str]:
    """The names for ``rows``, in the same order. One call for all of them."""
    if not rows:
        return []
    requests = _requests(run, rows)
    names = await answer_requests(run, requests, wave=wave)
    out: list[str] = []
    for r in requests:
        name = names.get(r.id, "").strip()
        if not name:
            name = _own_name(r.kind, r.needs)
            run.flag("names", r.asked_by, f"{r.asked_by} needs a name nobody gave: {r.needs}. It is called {name} here.")  # fmt: skip
        out.append(name)
    return out


def put_names(out: O, names: dict[str, str]) -> O:
    """Every placeholder of an answer replaced. After a dot only the last part of a name belongs there:
    ``listItems.NEW-1`` and ``Item.colour`` give ``listItems.colour``."""
    if not names:
        return out

    def text(value: str) -> str:
        def one(m: re.Match[str]) -> str:
            name = names.get(m[2], m[2])
            return m[1] + (name.rpartition(".")[2] if m[1] == "." else name)

        return re.sub(r"(\.?)(?<!\w)(NEW-\d+)(?!\d)", one, value)

    def walk(value: Any) -> Any:
        if isinstance(value, str):
            return text(value)
        if isinstance(value, dict):
            return {k: walk(v) for k, v in value.items()}
        return [walk(v) for v in value] if isinstance(value, list) else value

    return type(out).model_validate(walk(out.model_dump()))
