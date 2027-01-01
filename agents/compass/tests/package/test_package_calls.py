"""The seven calls of the package: safe to send, whole in the prompt, honest without a model, and no kind of app in them."""

from __future__ import annotations

import asyncio
import re
from importlib import import_module
from pathlib import Path
from string import Formatter
from typing import Any

import pytest
import yaml

import mde_compass
from mde_compass.calls.base import CallRunner
from mde_compass.calls.testing import ScriptedGateway, make_client
from mde_compass.config import CALL_PROFILES
from mde_compass.domain.package import Package
from mde_compass.engine import package_checks
from mde_compass.engine.package_text_change import text_input
from mde_compass.engine.package_wire import RepairInput, too_long
from mde_core.errors import ProviderError
from mde_llm_gateway.strict_schema import to_strict_schema

from .conftest import CTX, Player, make_big, write

ROOT = Path(mde_compass.__file__).parent
NAMES = {
    "outline": "package_outline",
    "slice": "package_slice",
    "shared": "package_shared",
    "read": "package_read",
    "repair": "package_repair",
    "change": "package_change",
    "text": "package_text",
}
SPECS = {k: import_module(f"mde_compass.calls.{v}.spec").SPEC for k, v in NAMES.items()}


@pytest.fixture(scope="module")
def requests() -> dict[str, Any]:
    """One real request of each call, from a package as large as a real one."""
    from .test_package_change import touch

    pack = make_big(12)
    player = Player(pack)
    result = write(pack, player)
    out = {name: player.requests(name)[0] for name in ("outline", "slice", "shared", "read")}
    changer = Player(result.package)
    touch(result.package, changer, action="change_line", target="R01.text", text="Within 9 days")
    out["change"] = changer.requests("change")[0]
    out["text"] = text_input(result.package, "Within 9 days, please", "R01", ["R01", "F01"])
    follow = out["change"]
    out["repair"] = RepairInput(
        findings=["1 | contradiction | R01 | R01 says 3 days and F01 says 9 days | say one number"],
        change=follow.change,
        around=follow.around,
        plan=follow.plan,
        left_out=follow.left_out,
        words=follow.words,
    )
    return out


@pytest.mark.parametrize("name", NAMES)
def test_the_call_is_safe_to_send(name: str) -> None:
    cs = SPECS[name]
    spec = cs.spec
    assert spec.id == f"cmp.{NAMES[name]}" and spec.id in CALL_PROFILES
    assert not spec.tools and spec.fallback and spec.mock_handler
    fields = set(spec.input_model.model_fields)
    # everything that is made from the person's words is data for the model ("screens" is a figure code counts)
    ours = {"language", "wanted", "part", "of", "areas", "screens"}
    assert fields - set(spec.untrusted_inputs) <= ours
    schema = to_strict_schema(spec.output_model)
    assert schema["additionalProperties"] is False


@pytest.mark.parametrize("name", NAMES)
def test_the_whole_request_reaches_the_model(name: str, requests: dict[str, Any]) -> None:
    """Rendered by the real gateway: no missing variable, nothing cut, and the thin answer is a valid one."""
    cs, request = SPECS[name], requests[name]
    assert too_long(request) == []
    res = asyncio.run(
        CallRunner(make_client([cs])).run(
            cs, request, session_id=CTX.session_id, tenant_id=CTX.tenant_id
        )
    )
    assert not res.used_fallback, res.reason
    assert all(v(request, res.output) == [] for v in cs.validators)


@pytest.mark.parametrize("name", NAMES)
def test_without_a_model_the_fallback_answers(name: str, requests: dict[str, Any]) -> None:
    cs, request = SPECS[name], requests[name]
    gateway: Any = ScriptedGateway(*[ProviderError("down")] * 3)
    res = asyncio.run(CallRunner(gateway).run(cs, request, session_id="ses_1", tenant_id="t1"))
    assert res.used_fallback and isinstance(res.output, cs.spec.output_model)


def _texts() -> dict[str, str]:
    out = {
        str(p.relative_to(ROOT)): p.read_text(encoding="utf-8")
        for folder in NAMES.values()
        for p in (ROOT / "calls" / folder).glob("*.*")
        if p.suffix in (".jinja", ".py")
    }
    for p in [
        *(ROOT / "catalog").glob("package_*.yaml"),
        *(ROOT / "engine").glob("package_*.py"),
        *(ROOT / "views").glob("package_*.py"),
    ]:
        out[str(p.relative_to(ROOT))] = p.read_text(encoding="utf-8")
    return out


def test_no_kind_of_app_is_named_anywhere() -> None:
    kinds = (
        "dating|trek\\w*|hik\\w+|yoga|fitness|restaurant|food|recipe|taxi|hotel|clinic|doctor|school|"
        "wedding|grocer\\w*|pet|salon|gym|drill"
    )
    found = {
        name: hits
        for name, text in _texts().items()
        if (hits := re.findall(rf"\b(?:{kinds})\b", text, re.IGNORECASE))
    }
    assert found == {}


def test_both_languages_have_the_same_words_and_places() -> None:
    raw = yaml.safe_load((ROOT / "catalog" / "package_text.yaml").read_text(encoding="utf-8"))
    for part, rows in raw.items():
        if part == "version":
            continue
        for key, entry in rows.items():
            assert set(entry) == {"en", "hi"}, f"{part}.{key}"
            holes = {
                lang: sorted({f for _, f, _, _ in Formatter().parse(text) if f})
                for lang, text in entry.items()
            }
            assert holes["en"] == holes["hi"], f"{part}.{key}"
            assert entry["en"].strip() and entry["hi"].strip()


def test_every_text_the_code_asks_for_exists() -> None:
    raw = yaml.safe_load((ROOT / "catalog" / "package_text.yaml").read_text(encoding="utf-8"))
    parts = "|".join(k for k in raw if k != "version")
    for name, text in _texts().items():
        if name.endswith(
            "package_controller.py"
        ):  # it speaks with catalog/strings, like the service
            continue
        for part, key in re.findall(rf'"({parts})\.(\w+)"', text):
            assert key in raw[part], f"{name}: {part}.{key}"


def test_the_floor_alone_makes_a_package_that_passes_its_checks(example: Package) -> None:
    """No model at all: thinner, honest about it, and still whole."""
    from types import SimpleNamespace

    from mde_compass.engine.package_write import write_package

    from .conftest import decided

    nobody: Any = SimpleNamespace(**dict.fromkeys(Player(example).ports.__dict__))
    result = asyncio.run(write_package(decided(example), nobody, CTX))
    assert result.used_fallback and result.package.written
    assert package_checks.run_checks(result.package) == []
    assert result.package.reading is not None and not result.package.reading.by_model
