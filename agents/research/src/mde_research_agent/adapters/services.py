"""The list of outside services (``data/services.yaml``) and how an adapter is built for each.

Everything that used to name services in ``if`` lines reads this list: which key names exist, which services answer
without a key, the order they are tried in. Only the last function knows the Python classes.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from functools import lru_cache
from typing import Any

import httpx
import yaml

from mde_research_agent.catalog.loader import DATA_DIR
from mde_research_agent.ports.search import SearchPort

FILE = "services.yaml"


@dataclass(frozen=True)
class Service:
    name: str
    label: str
    keys: tuple[str, ...]  # environment names, the winner first
    keyless: bool = False
    can: tuple[str, ...] = ("search",)
    book_order: int = 99
    bakeoff: bool = False
    balance_check: bool = False

    @property
    def key_field(self) -> str:
        """The settings field that holds this service's key."""
        return f"{self.name}_api_key"


@dataclass(frozen=True)
class AppStoreSpec:
    name: str
    search_url: str
    review_url: str
    review_url_country: str
    review_url_pattern: str
    min_seconds_between_calls: float


@lru_cache(maxsize=1)
def _raw() -> Mapping[str, Any]:
    return yaml.safe_load((DATA_DIR / FILE).read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def services() -> tuple[Service, ...]:
    """All search services, in the order of the file."""
    return tuple(
        Service(**{**row, "keys": tuple(row["keys"]), "can": tuple(row.get("can", ("search",)))})
        for row in _raw()["services"]
    )


def names() -> tuple[str, ...]:
    return tuple(s.name for s in services())


def service(name: str) -> Service | None:
    return next((s for s in services() if s.name == name), None)


def app_store() -> AppStoreSpec:
    return AppStoreSpec(**_raw()["app_store"])


def key_names(separator_word: str = "or") -> str:
    """``A, B or C``: the key names a message asks the owner to set."""
    first = [s.keys[0] for s in services()]
    return f"{', '.join(first[:-1])} {separator_word} {first[-1]}" if len(first) > 1 else first[0]


def build_search(
    name: str, key: str | None, *, client: httpx.AsyncClient | None = None
) -> SearchPort | None:
    """The search adapter of a service; None when the service needs a key and there is none."""
    found = service(name)
    if found is None or (not key and not found.keyless):
        return None
    if name == "tavily":
        from mde_research_agent.adapters.search.tavily import TavilyAdapter

        return TavilyAdapter(key or "", client=client)
    if name == "serper":
        from mde_research_agent.adapters.search.serper import SerperAdapter

        return SerperAdapter(key or "", client=client)
    from mde_research_agent.adapters.keenable import KeenableClient
    from mde_research_agent.adapters.search.keenable import KeenableSearch

    return KeenableSearch(KeenableClient(key, client=client))
