"""What stays when an order runs again: a record that rests only on unchanged lines, and every name that exists.

An order runs again when anything in its portion changed. Its new answer may word the neighbours of the change differently;
those keep their earlier record, byte for byte. Numbers minted by code (DEC, RUL-9##, OP, SHD) are never given twice.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Sequence
from typing import Any, TypeVar

from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_core.book import Sourced

R = TypeVar("R", bound=Sourced)


def merged(run: BookRun, old: Sequence[R], new: Sequence[R], got: Answer[Any] | None = None, *, owner: Sequence[str] = (), call: str = "", wide: bool = True) -> list[R]:  # fmt: skip
    """The earlier rows that stay (``BookRun.stays``), then the new rows that rest on something that changed or on a line
    no kept row rests on. A row without lines of its own rests on ``owner``."""
    if run.previous is None or not run.same_version:
        return list(new)

    def stays(x: R) -> bool:
        return run.stays(x.from_lines, got, owner=owner, call=call, wide=wide)

    kept = [x.model_copy(deep=True) for x in old if stays(x)]
    held = {n for x in kept for n in x.from_lines}
    fresh = [x for x in new if not stays(x) or set(x.from_lines) - held]
    return [*kept, *fresh]


def joined(run: BookRun, old: Sequence[R], new: Sequence[R], got: Answer[Any] | None = None, *, anew: bool = False, owner: Sequence[str] = (), call: str = "") -> list[R]:  # fmt: skip
    """The same for rows with a name (fields, states, values of a thing that is written again): a new row takes the place of
    the earlier one of its name, and a name that exists never goes away while a line it rests on still stands. ``anew``: the
    record was found wrong, so nothing of it stays by itself."""
    rows = [*new] if anew else merged(run, old, new, got, owner=owner, call=call)
    fresh = {id(x) for x in new}
    by: dict[str, R] = {}
    for x in rows:
        name = x.name  # type: ignore[attr-defined]
        if name not in by or id(x) in fresh:
            by[name] = x
    lines = {x.id for x in run.book.lines}
    for x in old:
        if x.name not in by and (not x.from_lines or lines & set(x.from_lines)):  # type: ignore[attr-defined]
            by[x.name] = x.model_copy(deep=True)  # type: ignore[attr-defined]
    return list(by.values())


def number(record_id: str) -> int:
    m = re.search(r"(\d+)$", record_id)
    return int(m[1]) if m else 0


def give_ids(
    rows: Sequence[R], old: Sequence[R], form: Callable[[int], str], *, first: int = 1, same: Callable[[R, R], bool]
) -> list[R]:  # fmt: skip
    """Number the rows that have no ``id`` yet. A row that stands for an earlier one (``same``) gets its number; every other
    one the next free number, never one that an earlier book used. Sorted by number."""
    taken = {x.id for x in rows if x.id}  # type: ignore[attr-defined]
    before = [x for x in old if x.id not in taken]  # type: ignore[attr-defined]
    top = max([first - 1, *(number(x.id) for x in (*old, *rows) if x.id)])  # type: ignore[attr-defined]
    for x in rows:
        if x.id:  # type: ignore[attr-defined]
            continue
        match = next((o for o in before if same(o, x)), None)
        if match is not None:
            before.remove(match)
            x.id = match.id  # type: ignore[attr-defined]
        else:
            top += 1
            x.id = form(top)  # type: ignore[attr-defined]
    return sorted(rows, key=lambda x: number(x.id))  # type: ignore[attr-defined]


def keep_names(new: Iterable[tuple[str, tuple[str, ...]]], old: Iterable[tuple[str, tuple[str, ...]]]) -> dict[str, str]:  # fmt: skip
    """``{new name: old name}`` for names that stand for the same lines as an earlier one. ``new`` and ``old`` are pairs of a
    name and the lines behind it. A new name that existed before is left alone."""
    before = list(old)
    names = {n for n, _ in before}
    rows = list(new)
    used = {n for n, _ in rows if n in names}
    out: dict[str, str] = {}
    for name, lines in rows:
        if name in names or not lines:
            continue
        match = next((o for o, behind in before if behind == lines and o not in used), "")
        if match:
            used.add(match)
            out[name] = match
    return out
