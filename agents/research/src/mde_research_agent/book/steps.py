"""The twelve steps of a run and where their results are kept: ``steps/<nn>-<name>.json`` in the run folder.

A step fills its own fields of the :class:`BookState`; the file holds exactly those. A run that goes on reads the files back
and starts at the first step without one. ``forget_from`` removes a step and everything after it, to write again with changed
prompts: finished calls stay (``calls/``), so only what really changed is asked again.
"""

from __future__ import annotations

import json
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from mde_research_agent.domain.book_run import BookState

STEPS: dict[str, tuple[str, ...]] = {
    "orders": ("orders", "stop"),
    "cast": ("candidates", "cast", "no_rival"),
    "apps": ("profiles", "layouts", "finds", "dropped"),
    "must_haves": ("must_haves",),
    "questions": ("questions",),
    "finds": ("finds", "dropped", "not_found", "layouts"),
    "drafts": ("drafts",),
    "builder": ("builder_first",),
    "gaps": ("questions", "finds", "dropped", "not_found", "layouts", "gap_rounds"),
    "enhance": ("sheets", "builder_last"),
    "look": ("look",),
    "summary": ("summary", "offers"),
}
"""The name of each step and the fields it fills. "Search and read" and "check each find" are one step, because a find is
only kept when it was checked; the final checks and the printing come after the last step and are always done again."""

NAMES = tuple(STEPS)


class StepStore:
    def __init__(self, folder: Path) -> None:
        self.dir = Path(folder) / "steps"

    def path(self, name: str) -> Path:
        return self.dir / f"{NAMES.index(name) + 1:02d}-{name}.json"

    def done(self, name: str) -> bool:
        return self.path(name).is_file()

    def save(self, name: str, state: BookState) -> None:
        data = state.model_dump(mode="json", include=set(STEPS[name]) | {"gaps"})
        self.dir.mkdir(parents=True, exist_ok=True)
        tmp = self.path(name).with_suffix(".tmp")
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        tmp.replace(self.path(name))

    def load(self, name: str, state: BookState) -> BookState:
        """The state with the fields of a finished step filled in."""
        data: dict[str, Any] = json.loads(self.path(name).read_text(encoding="utf-8"))
        return BookState.model_validate({**state.model_dump(mode="json"), **data})

    def load_all(self) -> BookState:
        """The state as far as the run came."""
        state = BookState()
        for name in NAMES:
            if not self.done(name):
                break
            state = self.load(name, state)
        return state

    def forget_from(self, name: str) -> list[str]:
        gone: list[str] = []
        for step in self._from(name):
            if self.done(step):
                self.path(step).unlink()
                gone.append(step)
        return gone

    @staticmethod
    def _from(name: str) -> Iterable[str]:
        return NAMES[NAMES.index(name) :]
