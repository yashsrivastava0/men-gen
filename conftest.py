"""Root pytest configuration (brief 7.9, 9.1).

* Autouse guard: every test runs in mock mode with no API key and MDE_FORBID_LIVE=1, so any live
  provider construction raises ``LiveCallForbidden``. Only tests marked ``live`` may call the API,
  and only when ``LLM_MODE=live`` is already set in the OUTER environment.
* Caches go to ``.cache/`` at the repository root, not into the source tree (D-259): bytecode
  (``sys.pycache_prefix``, honoured by pytest's assertion rewriting too) and Hypothesis's storage.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest

_CACHE = Path(__file__).resolve().parent / ".cache"
os.environ.setdefault("HYPOTHESIS_STORAGE_DIRECTORY", str(_CACHE / "hypothesis"))
if sys.pycache_prefix is None:  # an outer PYTHONPYCACHEPREFIX (the justfile sets one) wins
    sys.pycache_prefix = str(_CACHE / "pycache")
os.environ.setdefault("PYTHONPYCACHEPREFIX", sys.pycache_prefix)  # child Python processes too


@pytest.fixture(autouse=True)
def _llm_live_guard(request: pytest.FixtureRequest, monkeypatch: pytest.MonkeyPatch) -> None:
    if request.node.get_closest_marker("live"):
        if os.environ.get("LLM_MODE") != "live":
            pytest.skip(
                "live test: LLM_MODE=live must be set in the outer environment "
                "(see docs/runbooks/live-llm-budget.md)"
            )
        monkeypatch.delenv("MDE_FORBID_LIVE", raising=False)
        monkeypatch.delenv("MDE_ENV_FILE", raising=False)  # lets .env supply the key
        return
    monkeypatch.setenv("LLM_MODE", "mock")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    monkeypatch.delenv("META_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    # Search keys too, under every name the Research agent accepts: an offline test must never find one.
    for name in ("KEENABLE_API_KEY", "keenable", "TAVILY_API_KEY", "SERPER_API_KEY"):
        monkeypatch.delenv(name, raising=False)
    # A model chosen in the outer shell must not leak in, for all agents or for one.
    for name in ("", "COMPASS_", "RESEARCH_", "SPEC_", "VERIFY_"):
        monkeypatch.delenv(f"{name}MODEL_ROUTES", raising=False)
    monkeypatch.delenv("OPENROUTER_PRICES", raising=False)
    monkeypatch.setenv("MDE_FORBID_LIVE", "1")
    monkeypatch.setenv("MDE_ENV_FILE", "")  # never read .env in offline tests
