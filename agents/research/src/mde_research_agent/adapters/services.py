"""The search services as data (``data/providers.yaml``): names, key variables, order, price row.

Nothing here knows a service by name; settings, preflight, the ledger and the composition read this list.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from importlib import resources
from typing import Any

import yaml


@dataclass(frozen=True)
class Service:
    name: str
    label: str
    keys: tuple[str, ...]  # names of the key variables, in order of preference
    price: str
    reads_pages: bool = False  # it also reads the pages of a book run
    book: int | None = None  # place in the order of a book run
    engine: int | None = None  # place in the order of the older engine
    balance: bool = False  # the service can be asked for its own credit count
    base_url: str = ""

    @property
    def key_field(self) -> str:
        """The settings field that holds its key."""
        return f"{self.name}_api_key"

    @property
    def variable(self) -> str:
        """The key variable to name in a message."""
        return self.keys[0]


@dataclass(frozen=True)
class StoreSearch:
    name: str
    base_url: str
    shelf: str
    calls_per_minute: int
    snippet_chars: int


@lru_cache(maxsize=1)
def raw_services() -> dict[str, Any]:
    text = (
        resources.files("mde_research_agent").joinpath("data", "providers.yaml").read_text("utf-8")
    )
    return yaml.safe_load(text) or {}  # type: ignore[no-any-return]


@lru_cache(maxsize=1)
def services() -> tuple[Service, ...]:
    return tuple(Service(**{**s, "keys": tuple(s["keys"])}) for s in raw_services()["services"])


def service_names() -> tuple[str, ...]:
    return tuple(s.name for s in services())


def engine_services() -> tuple[Service, ...]:
    """The services of the older engine, in its order."""
    used = [s for s in services() if s.engine is not None]
    return tuple(sorted(used, key=lambda s: s.engine or 0))


def book_services() -> tuple[Service, ...]:
    """The services of a book run, in its order."""
    used = [s for s in services() if s.book is not None]
    return tuple(sorted(used, key=lambda s: s.book or 0))


def missing_engine_key() -> str:
    """What the older engine asks for when none of its services has a key."""
    return " or ".join(s.variable for s in engine_services())


def default_service() -> str:
    """The older engine's measured default."""
    return str(raw_services().get("default") or engine_services()[0].name)


def store_search() -> StoreSearch:
    return StoreSearch(**raw_services()["store_search"])


def book_user_agent() -> str:
    return str(raw_services()["book_user_agent"])


def tracking() -> tuple[frozenset[str], tuple[str, ...]]:
    raw = raw_services()
    return frozenset(raw["tracking_params"]), tuple(raw["tracking_prefixes"])


def missing_book_key() -> str:
    """What a book run asks for when none of its services has a key."""
    return " or ".join(s.variable for s in book_services())
