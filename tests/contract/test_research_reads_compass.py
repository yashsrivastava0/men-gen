"""Every field Compass's package declares reaches Research: it is read, and its words reach a model call.

The package here is made from Compass's own record shapes, with every field filled. A field Compass adds later is filled
too, so it fails this test until Research's reader takes it (or ``NOT_READ`` names it with a reason).
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Literal, get_args, get_origin

import pytest
from pydantic import BaseModel

from mde_compass.domain.package import Package
from mde_research_agent.intake import pack as pack_module
from mde_research_agent.intake.pack import read_pack
from mde_research_agent.intake.pack_cards import app_card, card, look_card, screens_card

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "agents/research/tests"))
from support.package_reads import NOT_READ, _matches, unread_keys  # pyright: ignore[reportMissingImports]

# Text that is read and deliberately never shown to a model.
NOT_SHOWN: dict[str, str] = {
    "language": "the language of the talk with Compass; the languages of the app are their own line",
    "app.name.text": "the name of the app is kept out of every call",
    "words[].text": "the user's own sentences are only used to keep them out of searches",
    "reading.left[].code": "which check left the note; the note's sentence is shown",
    "**.reason": "why Compass guessed a line, which is already marked as a guess (areas and consequences are below)",
}


def _is_number(key: str) -> bool:
    """A field that holds the number of a record, not words."""
    return key in {
        "id", "ref", "group", "first_screen", "opens", "message", "screen", "to", "people", "rules",
        "screens", "remembers", "needs", "leads_to", "features", "comes_from", "about", "helps",
        "points", "ids", "applies_to", "falls_away", "proposal", "answer",
    }  # fmt: skip


class _Filler:
    """Fills a model so that every field has a value; every free text is its own, so it can be looked for."""

    def __init__(self) -> None:
        self.texts: dict[str, str] = {}
        self.n = 0

    def value(self, annotation: Any, at: str, key: str) -> Any:
        origin = get_origin(annotation)
        args = get_args(annotation)
        if origin is Literal:
            return args[0]
        if origin is list:
            return [self.value(args[0], f"{at}[]", key)]
        if origin is dict:
            return {"F": 1}
        if args and type(None) in args:  # Model | None
            return self.value(next(a for a in args if a is not type(None)), at, key)
        if isinstance(annotation, type) and issubclass(annotation, BaseModel):
            return self.model(annotation, at)
        if annotation is bool:
            return True
        if annotation is int:
            return 1
        assert annotation is str, f"{at}: the filler does not know {annotation!r}"
        self.n += 1
        if key in _PALETTE or at == "look.palette.text":
            return "#112233"
        if _is_number(key):
            return {"applies_to": "W01", "people": "W01", "screen": "S01"}.get(
                key, f"X{self.n:02d}"
            )
        text = f"zz{self.n:04d}zz"
        self.texts[at] = text
        return text

    def model(self, model: type[BaseModel], at: str = "") -> dict[str, Any]:
        return {
            name: self.value(field.annotation, f"{at}.{name}" if at else name, name)
            for name, field in model.model_fields.items()
        }


_PALETTE = {
    "ground", "card", "text_on_main", "quiet_text", "main", "text_on_second", "second",
    "success", "warning", "error", "notice",
}  # fmt: skip


def _full() -> tuple[dict[str, Any], dict[str, str]]:
    """One package with every field, its records numbered and pointing at each other."""
    filler = _Filler()
    package = filler.model(Package)
    for name, kind in (
        ("people", "W"), ("groups", "G"), ("features", "F"), ("not_included", "N"), ("paths", "P"),
        ("rules", "R"), ("messages", "M"), ("things", "T"), ("services", "V"), ("screens", "S"),
        ("assumed", "A"), ("please_check", "C"), ("open_points", "O"), ("look_ups", "L"),
    ):  # fmt: skip
        package[name][0]["id"] = f"{kind}01"
    package["size"] = "small"
    package["features"][0].update(group="G01", people=["W01"], rules=["R01"], screens=["S01"],
                                  remembers=["T01"], needs=[], leads_to=[])  # fmt: skip
    package["screens"][0].update(group="G01", rules=["R01"], features=["F01"], people=["W01"], comes_from=["M01"])  # fmt: skip
    package["messages"][0]["opens"] = "S01"
    for name in ("assumed", "please_check", "open_points"):
        package[name][0]["about"] = ["F01"]
    package["services"][0]["features"] = ["F01"]
    package["reading"]["left"][0]["ids"] = ["F01"]
    check = package["please_check"][0]
    check["proposal"] = check["answer"] = check["answers"][0]["id"] = "a"
    package["look"]["palette"]["name"] = filler.texts["look.palette.name"] = "zzpalettezz"
    return package, filler.texts


@pytest.fixture
def patch(monkeypatch: pytest.MonkeyPatch) -> Any:
    return lambda name, value: monkeypatch.setattr(pack_module, name, value)


def test_every_field_compass_declares_is_read(patch: Any) -> None:
    package, _ = _full()
    assert unread_keys({"package": package}, patch) == []


def test_every_word_of_the_package_reaches_a_model_call() -> None:
    package, texts = _full()
    pack = read_pack({"package": package})
    assert pack is not None
    shown = "\n".join(
        [
            app_card(pack),
            app_card(pack, offline=True),
            look_card(pack),
            screens_card(pack, [s.id for s in pack.screens]),
            *(card(pack, n) for n in pack.index()),
        ]
    )
    missing = [
        path
        for path, text in texts.items()
        if text not in shown
        and not any(path == p or _matches(p, path) for p in (*NOT_SHOWN, *NOT_READ))
    ]
    assert missing == []
    assert texts["areas[].reason"] in shown
    assert texts["niche.consequences[].reason"] in shown
