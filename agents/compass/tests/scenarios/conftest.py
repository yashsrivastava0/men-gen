from __future__ import annotations

import pytest

from mde_compass.scenarios.runner import new_service


@pytest.fixture
def service():  # type: ignore[no-untyped-def]
    """The real service in mock mode over the in-memory store (no database, no network), on a fake clock."""
    return new_service()
