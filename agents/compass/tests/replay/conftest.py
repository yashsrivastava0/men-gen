"""Shared loaders for the replay tests of prompt 13 (Compass context fixes).

The replay tests read the saved real exports in ``docs/compass/research-inputs/`` and run the real engine functions on
them. The exports are evidence and are never written: every loader returns a fresh copy, so a test may change it freely.
One test file per fix lives beside this one (``test_fix<n>_*.py``)."""

from __future__ import annotations

import json
from collections.abc import Callable
from functools import cache
from pathlib import Path
from typing import Any

import pytest

from mde_compass.domain.brief import Brief

FOLDER = Path(__file__).resolve().parents[4] / "docs" / "compass" / "research-inputs"

# the three Compass-built full outputs of the current format (the other files are Research fixtures)
FREIGHT = "thorough-freight-fleet-india"
MARKETPLACE = "standard-produce-marketplace-nashik"
YOGA = "quick-yoga-studio-bengaluru"
RUNS = (YOGA, MARKETPLACE, FREIGHT)


@cache
def _raw(name: str) -> str:
    return (FOLDER / f"{name}.json").read_text(encoding="utf-8")


def load_export(name: str) -> dict[str, Any]:
    """A fresh parsed copy of one saved export (the file is read once per test session)."""
    data: dict[str, Any] = json.loads(_raw(name))
    return data


def brief_of(data: dict[str, Any]) -> Brief:
    """The approved Brief of an export, as the engine's model (``_``-prefixed reading aids dropped)."""
    return Brief.model_validate({k: v for k, v in data["brief"].items() if not k.startswith("_")})


@pytest.fixture
def export() -> Callable[[str], dict[str, Any]]:
    return load_export


@pytest.fixture
def export_brief() -> Callable[[str], Brief]:
    return lambda name: brief_of(load_export(name))
