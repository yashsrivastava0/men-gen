"""The last look at a search before it leaves: nothing private, no sentence of the package, nothing refused, nothing left out.

Also used the other way round: does a fact speak of something the person refused, or of a topic the book leaves out?
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from functools import cached_property

from mde_research_agent.book.data_files import book_data, first_phrase, step_number
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import stems, tokens
from mde_research_agent.domain.book_work import Order, WorkList

ECHO = 6  # so many words in a row, and it is a sentence of the package


def _grams(text: str, n: int = ECHO) -> set[tuple[str, ...]]:
    words = tokens(text)
    return {tuple(words[i : i + n]) for i in range(len(words) - n + 1)}


class Guard:
    def __init__(self, work: WorkList, private: Callable[[str], bool]) -> None:
        self._work = work
        self._private = private

    # ------------------------------------------------------------------------------------------------- refused
    @cached_property
    def refused(self) -> list[str]:
        """The refused names as they are used for a check by code. A single word that also stands in the name of one of
        our own features, screens or things cannot be meant alone ("comments" refused, "comment" a field of a report)."""
        own = {
            st
            for o in self._work.of("feature", "path", "screen", "content")
            for st in stems(o.name)
        }
        out = []
        for name in self._work.stop:
            words = stems(name)
            if words and not (len(words) == 1 and words[0] in own):
                out.append(name)
        return out

    def refused_in(self, text: str) -> str:
        """The refused name a text speaks of; "" when it speaks of none."""
        return next((r for r in self.refused if names_refused(text, [r])), "")

    # ------------------------------------------------------------------------------------------------ left out
    @cached_property
    def _own_names(self) -> str:
        return " . ".join(o.name for o in self._work.of("feature", "path", "screen", "content"))

    def left_out_in(self, text: str) -> str:
        """The topic the book leaves out that a text is about; "" when it is about none."""
        for topic in book_data("left_out")["topics"]:
            found = first_phrase(text, topic["words"])
            if found and not first_phrase(self._own_names, [found]):
                return str(topic["name"])
        return ""

    # ------------------------------------------------------------------------------------------------- a search
    @cached_property
    def _sentences(self) -> set[tuple[str, ...]]:
        """Runs of words that stand in the package but in no name we may search with."""
        names = [o.name for o in self._work.orders if o.kind != "figure"]
        names += [w for o in self._work.orders for w in o.search_words]
        allowed = set().union(*(_grams(n) for n in names)) if names else set()
        return _grams(self._work.package_text) - allowed

    def echoes(self, text: str) -> bool:
        """Does it repeat a sentence of the package word for word?"""
        return bool(_grams(text) & self._sentences)

    def problem(self, query: str, orders: Iterable[Order | None] = ()) -> str:
        """Why a search must not be sent; "" when it may go."""
        asked = [o for o in orders if o is not None]
        look_up = any(o.kind == "look_up" for o in asked)
        words = query.split()
        if not words:
            return "empty"
        if len(words) > int(step_number("search", "longest_query_words")):
            return "too long"
        if self._private(query):
            return "private"
        if self.echoes(query):
            return "a sentence of the package"
        if refused := self.refused_in(query):
            return f"refused: {refused}"
        if not look_up and (topic := self.left_out_in(query)):
            return f"left out: {topic}"
        return ""

    def objective(self, text: str) -> str:
        """What a search is for, in a sentence for the service. Left away when it says anything of the package's own."""
        return "" if self._private(text) or self.echoes(text) else text[:600]
