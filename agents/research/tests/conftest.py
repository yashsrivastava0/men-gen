"""Research tests: put ``tests/`` on the import path so the doubles in ``tests/support/`` import as ``support.*``.

The doubles (fake search and fetch, the in-memory store, scripted gateway) live ONLY in the test tree: the app's
composition root cannot select them (``tests/test_app_is_live_only.py`` checks that).
"""

from __future__ import annotations

import socket
import sys
from pathlib import Path
from typing import Any

TESTS = str(Path(__file__).resolve().parent)
if TESTS not in sys.path:
    sys.path.insert(0, TESTS)


import pytest  # noqa: E402


@pytest.fixture(autouse=True)
def _research_data_dir_is_private(
    tmp_path_factory: pytest.TempPathFactory, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Every test gets its own ``RESEARCH_DATA_DIR``: the provider-credit ledger (``provider-credits.json``) and the
    other runtime files of a service or an adapter built from the default settings land in a temporary folder, never
    in the owner's ``agents/research/.runtime``."""
    monkeypatch.setenv("RESEARCH_DATA_DIR", str(tmp_path_factory.mktemp("research-data")))


_LOCAL = ("127.0.0.1", "::1", "localhost", "0.0.0.0", "testserver", "")  # noqa: S104  a name, nothing is bound


@pytest.fixture(autouse=True)
def _no_network(request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch) -> None:
    """An offline test that reaches for the network fails at once and says so. ``live`` tests may."""
    if request.node.get_closest_marker("live"):
        return
    connect, connect_ex = socket.socket.connect, socket.socket.connect_ex

    def allowed(address: Any) -> bool:
        return not isinstance(address, tuple) or str(address[0]) in _LOCAL

    def guarded(self: socket.socket, address: Any) -> None:
        if not allowed(address):
            raise RuntimeError(f"an offline test tried to open the network: {address[0]}")
        connect(self, address)

    def guarded_ex(self: socket.socket, address: Any) -> int:
        if not allowed(address):
            raise RuntimeError(f"an offline test tried to open the network: {address[0]}")
        return connect_ex(self, address)

    monkeypatch.setattr(socket.socket, "connect", guarded)
    monkeypatch.setattr(socket.socket, "connect_ex", guarded_ex)
