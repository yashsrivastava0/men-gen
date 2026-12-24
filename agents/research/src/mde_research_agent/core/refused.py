"""A find that names something the person refused is never passed on. Only the package's refused names are used."""

from __future__ import annotations

from collections.abc import Iterable

from mde_research_agent.core.text import stems


def names_refused(label: str, refused: Iterable[str]) -> bool:
    """Whole words in the same order; case and simple plurals do not matter."""
    words = stems(label)
    for name in refused:
        want = stems(name)
        if want and any(words[i : i + len(want)] == want for i in range(len(words))):
            return True
    return False
