"""The one design direction a pack ships (DSG-02). Code picks it; a model never does.

Standard and deep runs write several candidate directions. The copy's voice is written in the first one (by id), so that
one is the direction the pack ships, unless the graph already marks another as chosen. The other directions stay in the
run's graph as evidence and never reach the pack. A graph written before the mark existed gets the same choice.
"""

from __future__ import annotations

from collections.abc import Iterable

from .graph import Direction, SpecGraph


def chosen_reason(count: int) -> str:
    """One plain line: why this direction is the one the pack ships."""
    if count <= 1:
        return "the only direction written for this program"
    return (
        f"the first of the {count} directions the design step wrote, and the voice the copy is written in; "
        "no other pick is recorded"
    )


def chosen_direction(graph: SpecGraph) -> Direction | None:
    """The marked direction (lowest id if several are marked), else the first by id, else None."""
    dirs = sorted(graph.directions.values(), key=lambda d: d.id)
    marked = [d for d in dirs if d.chosen]
    return (marked or dirs or [None])[0]


def mark_chosen(directions: Iterable[Direction]) -> Direction | None:
    """Mark exactly one direction chosen when none is (the first by id), with its reason. Idempotent."""
    dirs = sorted(directions, key=lambda d: d.id)
    if not dirs:
        return None
    marked = [d for d in dirs if d.chosen]
    if marked:
        return marked[0]
    first = dirs[0]
    first.chosen = True
    first.chosen_reason = chosen_reason(len(dirs))
    return first
