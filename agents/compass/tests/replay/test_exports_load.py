"""The replay helpers read the three saved Compass exports, and an export's Brief still hashes as it was approved."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import pytest

from mde_compass.domain.brief import Brief
from mde_compass.domain.hashing import brief_hash

RUNS = (
    "quick-yoga-studio-bengaluru",
    "standard-produce-marketplace-nashik",
    "thorough-freight-fleet-india",
)


@pytest.mark.parametrize("name", RUNS)
def test_an_export_loads_and_its_brief_keeps_its_hash(
    name: str,
    export: Callable[[str], dict[str, Any]],
    export_brief: Callable[[str], Brief],
) -> None:
    data = export(name)
    assert brief_hash(export_brief(name)) == data["export"]["brief_hash"]


def test_each_load_is_a_fresh_copy(export: Callable[[str], dict[str, Any]]) -> None:
    first = export("quick-yoga-studio-bengaluru")
    first["brief"]["idea"] = "changed"
    assert export("quick-yoga-studio-bengaluru")["brief"]["idea"] != "changed"
