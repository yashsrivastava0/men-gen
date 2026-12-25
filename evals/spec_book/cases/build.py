"""A case as a tiny package of agent 1, so that the agent can write it like any other app."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import yaml

from evals.spec_book.mock_inputs import export_with, line
from mde_spec_core.book.texts import figures

ROOT = Path(__file__).resolve().parents[3]
DATA = Path(__file__).with_name("cases.yaml")
_MARK = {"mark": "usual", "words": [], "reason": ""}


def load(path: Path = DATA) -> list[dict[str, Any]]:
    return yaml.safe_load(path.read_text(encoding="utf-8"))["cases"]


def _screen(number: int, name: str, person: str, lines: list[dict[str, Any]]) -> dict[str, Any]:
    return {**_MARK, "id": f"SCR-{number:03d}", "name": name, "group": "main_thing", "people": [person], "features": ["FTR-001"], "main_place": 1 if number == 1 else 0, "main_for": [], "start": "", "lines": lines}  # fmt: skip


def export(case: dict[str, Any]) -> dict[str, Any]:
    """The export of the case; a case with ``package`` is that file."""
    if case.get("package"):
        return json.loads((ROOT / case["package"]).read_text(encoding="utf-8"))
    screen, thing, path = case.get("screen", {}), case.get("thing", {}), case.get("path", {})
    name = screen.get("name") or thing.get("name") or path.get("name")
    who = (screen.get("people") or path.get("people") or ["User"])[0]
    person = "ROL-001"
    screens: list[dict[str, Any]] = []
    paths: list[dict[str, Any]] = []
    things: list[dict[str, Any]] = []
    if screen:
        lines = [line("purpose", screen["purpose"], mark="said")]
        lines += [line("shows", x, mark="said") for x in screen.get("shows", [])]
        lines += [line("action", does, case=button, mark="said") for button, does in screen.get("actions", [])]  # fmt: skip
        lines += [line("special", does, case=when, mark="said") for when, does in screen.get("special", [])]  # fmt: skip
        screens.append(_screen(1, name, person, lines))
    if thing:
        screens.append(_screen(1, name, person, [line("purpose", f"Shows one {name}.", mark="said")]))  # fmt: skip
        things.append(
            {
                **_MARK,
                "id": "ENT-001",
                "name": name,
                "details": thing["details"],
                "how_many": "",
                "how_many_mark": "guess",
                "features": ["FTR-001"],
                "states": [
                    {**_MARK, "name": s, "how": how, "others": "", "then": "", "message": ""}
                    for s, how in thing.get("states", [])
                ],  # fmt: skip
            }
        )
    if path:
        names = list(dict.fromkeys(step[0] for step in path["steps"]))
        for n, title in enumerate(names, 1):
            screens.append(_screen(n, title, person, [line("purpose", f"{title}.", mark="said")]))
        paths.append(
            {
                **_MARK,
                "id": "FLW-001",
                "name": name,
                "people": [person],
                "features": ["FTR-001"],
                "steps": [
                    {"screen": f"SCR-{names.index(s) + 1:03d}", "action": a}
                    for s, a in path["steps"]
                ],  # fmt: skip
                "lines": [
                    line("what_if", way, case=when, mark="said")
                    for when, way in path.get("what_if", [])
                ],  # fmt: skip
            }
        )
    rules = [
        {
            **_MARK,
            "mark": "said",
            "id": f"RUL-{n:03d}",
            "text": text,
            "exceptions": "",
            "figures": [
                {"value": figures(f)[0], "unit": f.split(" ", 1)[1]}
                for f in values
                if figures(f) and " " in f
            ],  # fmt: skip
            "people": [person],
            "features": ["FTR-001"],
            "screens": [s["id"] for s in screens],
        }
        for n, (text, values) in enumerate(case.get("rules", []), 1)
    ]
    refused = [
        {
            **_MARK,
            "mark": "said",
            "id": f"NIN-{n:03d}",
            "what": what,
            "kind": "refused",
            "quote": "",
            "instead": "",
            "falls_away": [],
            "also_called": [],
            "feature": "",
            "group": "",
        }  # fmt: skip
        for n, what in enumerate(case.get("refused", []), 1)
    ]
    package = {
        "language": "en",
        "size": {"band": "small", "features": 1, "screens": len(screens), "set_by": "counted"},
        "app": {
            "name": name,
            "name_mark": "guess",
            "name_words": [],
            "lines": [line("sentence", f"An app for this: {case['from']}.", mark="said")],
        },  # fmt: skip
        "people": [
            {**_MARK, "id": person, "name": who, "first_screen": screens[0]["id"], "lines": []}
        ],  # fmt: skip
        "features": [
            {
                **_MARK,
                "id": "FTR-001",
                "name": name,
                "group": "main_thing",
                "people": [person],
                "lines": [line("sentence", f"{name} for {who.lower()}.")],
                "needs": [],
                "leads_to": [],
                "remembers": [t["id"] for t in things],
            }
        ],  # fmt: skip
        "screens": screens,
        "paths": paths,
        "things": things,
        "rules": rules,
        "messages": [],
        "not_included": refused,
    }
    return export_with(package, name=f"case-{case['id']}")
