"""The country and the languages of an app, read from the package's own sentences. There is no default for either: a package
that leaves the country open gets none, and then every search is worldwide."""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from mde_research_agent.core.countries import countries
from mde_research_agent.core.text import tokens


def _runs(text: str, longest: int) -> list[tuple[int, str]]:
    """Every run of up to ``longest`` words with its place, longer ones first at the same place."""
    ts = tokens(text)
    return [
        (i, " ".join(ts[i : i + n]))
        for i in range(len(ts))
        for n in range(min(longest, len(ts) - i), 0, -1)
    ]


@lru_cache(maxsize=1)
def _country_names() -> dict[str, str]:
    """Name -> code. Two-letter codes are not names: "in" and "no" are ordinary words."""
    return {
        " ".join(tokens(info[key])): code
        for code, info in countries().items()
        for key in ("name", "label")
        if len(info.get(key, "")) > 2
    }


def country_in(text: str) -> str:
    """The code of the first country a sentence names, or ""."""
    names = _country_names()
    longest = max((len(n.split()) for n in names), default=1)
    return next((names[run] for _, run in _runs(text, longest) if run in names), "")


@lru_cache(maxsize=1)
def known_languages() -> dict[str, Any]:
    """The languages of the catalog by their code. Read once: the catalog is a constant of the package."""
    from mde_research_agent.catalog import load_catalog

    return dict(load_catalog().languages)


@lru_cache(maxsize=1)
def _language_names() -> dict[str, str]:
    return {info.name.casefold(): code for code, info in known_languages().items()}


def language_codes(text: str) -> tuple[str, ...]:
    """The codes of the languages a sentence names, in the order they are named."""
    names = _language_names()
    return tuple(dict.fromkeys(names[run] for _, run in _runs(text, 2) if run in names))


@lru_cache(maxsize=64)
def scripts_for(codes: tuple[str, ...]) -> tuple[str, ...]:
    """The scripts these languages are written in ("Latin", "Greek"), each once."""
    known = known_languages()
    return tuple(dict.fromkeys(known[c].script for c in codes if c in known))
