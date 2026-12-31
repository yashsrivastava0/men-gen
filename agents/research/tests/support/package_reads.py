"""Which keys of a package does Research's reader ask for? The package is wrapped so that every read is noted.

What is left unread on purpose is named here, each with its reason. A key that is neither read nor named fails the test:
that is how a new field of Compass is noticed (the reader copies fields by name, so a missed one would be lost without a
word).
"""

from __future__ import annotations

import copy
import re
from collections.abc import Callable, Iterator, Mapping
from typing import Any

from mde_research_agent.intake import pack as pack_module

# path pattern -> why nothing reads it. "[]" stands for any entry of a list, "**." for any depth, ".**" for what is inside.
NOT_READ: dict[str, str] = {
    "format_version": "the version of the package's shape, not a word about the app",
    "written": "Compass's own flag that the package is complete",
    "size_from": "where the size came from; the size itself is read",
    "last": "the number counters of Compass",
    "last.**": "the number counters of Compass",
    "**.words": "numbers of the sentences a line rests on; the line's mark says the same",
    "**.edited": "a change by hand also sets the mark to 'said', which is read",
    "words[].id": "the number of a sentence of the user",
    "words[].asked": "the question that was asked, not part of the app",
    "words[].origin": "whether the sentence was typed, chosen or uploaded",
    "words[].source": "the turn, card or document a sentence came from",
    "words[].no_place": "why a sentence changed nothing",
    "reading.found": "a count of the second reading; the notes left over are read",
    "reading.repaired": "a count of the second reading",
    "reading.by_model": "who did the second reading",
}


class _Noted(dict[str, Any]):
    """A mapping that writes down which keys were asked for."""

    def __init__(self, data: Mapping[str, Any], at: str, asked: set[str]) -> None:
        super().__init__({k: _wrap(v, f"{at}.{k}" if at else k, asked) for k, v in data.items()})
        self.at, self.asked = at, asked

    def _note(self, key: object) -> None:
        self.asked.add(f"{self.at}.{key}" if self.at else str(key))

    def __getitem__(self, key: str) -> Any:
        self._note(key)
        return super().__getitem__(key)

    def get(self, key: str, default: Any = None) -> Any:
        self._note(key)
        return super().get(key, default)

    def items(self) -> Any:
        for key in self.keys():
            self._note(key)
        return super().items()


def _wrap(value: Any, at: str, asked: set[str]) -> Any:
    if isinstance(value, Mapping):
        return _Noted(value, at, asked)
    if isinstance(value, list):
        return [_wrap(v, f"{at}[]", asked) for v in value]
    return value


def _paths(value: Any, at: str = "") -> Iterator[str]:
    if isinstance(value, Mapping):
        for key, inner in value.items():
            path = f"{at}.{key}" if at else str(key)
            yield path
            yield from _paths(inner, path)
    elif isinstance(value, list):
        for inner in value:
            yield from _paths(inner, f"{at}[]")


def _matches(pattern: str, path: str) -> bool:
    if pattern.endswith(".**"):
        return path.startswith(pattern[:-2])
    if pattern.startswith("**."):
        return "." in path and re.sub(r".*\.", "", path).removesuffix("[]") == pattern[3:]
    return pattern == path


def unread_keys(brief: Mapping[str, Any], patch: Callable[[str, Any], None]) -> list[str]:
    """The keys of ``brief["package"]`` that reading it never asked for and ``NOT_READ`` does not name. ``patch`` is
    ``monkeypatch.setattr`` on the reader's module: its fingerprint of the package would otherwise count as a read."""
    patch("_digest", lambda pack: "")
    package = copy.deepcopy(dict(brief["package"]))
    asked: set[str] = set()
    assert pack_module.read_pack({"package": _Noted(package, "", asked)}) is not None
    present = dict.fromkeys(_paths(package))
    return [
        p
        for p in present
        if p not in asked and not any(_matches(pattern, p) for pattern in NOT_READ)
    ]
