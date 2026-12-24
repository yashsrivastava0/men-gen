"""The slice code writes when no model answers (and in mock mode): cards, sheets, people, paths and lives from the
wording in ``templates.yaml``, with the names of the plan. In a repair or an edit it writes only the kinds that are
still missing, so it never writes over something better."""

from __future__ import annotations

from collections.abc import Iterable
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_compass.calls.compile_text.text_utils import template_lang
from mde_compass.calls.write_package.schema import (
    LineRow,
    MessageRow,
    PackageSliceInput,
    PackageSliceOutput,
    StateRow,
    ThingRow,
)
from mde_compass.domain.package import Mark
from mde_compass.engine.package_wire import cells, rows

PATH = Path(__file__).with_name("templates.yaml")
CARD = ("sentence", "why", "starts", "sees", "does", "steps", "follows", "other_side", "what_if")


@lru_cache(maxsize=4)
def templates(language: str) -> dict[str, Any]:
    return yaml.safe_load(PATH.read_text(encoding="utf-8"))[template_lang(language)]


def _ids(text: str) -> list[str]:
    return [x for x in text.replace(",", " ").split() if "-" in x]


class _Floor:
    def __init__(self, inp: PackageSliceInput) -> None:
        self.inp = inp
        self.t = templates(inp.language)
        self.have = {tuple(cells(line, 2)[:2]) for line in rows(inp.current)}
        self.names = {c[0]: c[1] for c in (cells(x, 2) for x in rows(inp.plan))}
        self.out: list[LineRow] = []

    def add(
        self,
        of: str,
        kind: str,
        texts: Iterable[Any],
        mark: Mark = "usual",
        words: list[str] | None = None,
        **names: str,
    ) -> None:
        if (of, kind) in self.have:
            return
        for item in texts:
            text, case = (item, "") if isinstance(item, str) else (item[0], item[1])
            if text:
                self.out.append(
                    LineRow(
                        of=of,
                        kind=kind,
                        text=_fill(text, names),
                        case=_fill(case, names),
                        mark=mark,
                        words=words or [],
                        reason=self.t["reason"] if mark == "guess" else "",
                    )
                )

    def feature(self, line: str) -> None:
        ref, group, name, mark, words, _, screens, sentence = cells(line, 8)[:8]
        card = {**self.t["feature"]["default"], **self.t["feature"].get(group, {})}
        screen = self.names.get(next(iter(_ids(screens)), ""), name)
        said = _ids(words) if mark == "said" else []
        for kind in CARD:
            if kind == "sentence":
                text = [sentence or name]
                self.add(ref, kind, text, "said" if said else "guess", said)
                continue
            found = card[kind]
            texts = found if isinstance(found, list) else [found]
            self.add(
                ref, kind, texts, "guess" if kind == "why" else "usual", name=name, screen=screen
            )
        self.add(ref, "done_when", [card["done_when"]], "guess", name=name, screen=screen)

    def screen(self, line: str, ways: list[list[str]], home: str) -> None:
        ref, _, name = cells(line, 7)[:3]
        t = self.t["screen"]
        self.add(ref, "purpose", [t["purpose"]], "guess", name=name)
        self.add(ref, "shows", t["shows"], "usual", name=name)
        self.add(ref, "special", t["special"], "usual", name=name)
        if (ref, "action") in self.have:
            return
        to: dict[str, str] = {}
        for a, b, action in ways:
            if a == ref and b != ref:
                to.setdefault(b, action)
        if not to and home and home != ref:
            to[home] = self.t["back"]
        for target, action in to.items():
            self.out.append(LineRow(of=ref, kind="action", text=action, to=target, mark="usual"))
        if not to:
            self.add(ref, "action", [self.t["feature"]["default"]["does"]], "usual", name=name)

    def run(self) -> PackageSliceOutput:
        inp, t = self.inp, self.t
        ways = [cells(line, 3)[:3] for line in rows(inp.ways)]
        homes = _homes(inp.plan)
        for line in rows(inp.features):
            self.feature(line)
        for line in rows(inp.screens):
            who = _ids(cells(line, 7)[3])
            home = next((homes[p] for p in who if p in homes), next(iter(homes.values()), ""))
            self.screen(line, ways, home)
        for ref, name, *_ in (cells(x, 3) for x in rows(inp.people)):
            for kind, text in t["person"].items():
                self.add(ref, kind, [text], "guess", name=name)
        for ref, name, *_ in (cells(x, 4) for x in rows(inp.paths)):
            self.add(ref, "what_if", [t["path"]["what_if"]], "usual", name=name)
            self.add(ref, "done_when", [t["path"]["done_when"]], "guess", name=name)
        if inp.look:
            self.add("offline", "offline", [t["offline"]], "usual")
            self.add("look", "must_work_for", [t["look"]["must_work_for"]], "usual")
        things: list[ThingRow] = []
        states: list[StateRow] = []
        for line in rows(inp.things):
            ref, _, life = cells(line, 3)[:3]
            details, how_many = ((ref, kind) not in self.have for kind in ("details", "how_many"))
            if details or how_many:
                things.append(
                    ThingRow(
                        ref=ref,
                        details=t["thing"]["details"] if details else [],
                        how_many=t["thing"]["how_many"] if how_many else "",
                        mark="guess",
                        reason=t["reason"],
                    )
                )
            if life == "yes" and (ref, "state") not in self.have:
                for name, how, others, then in t["thing"]["states"]:
                    states.append(
                        StateRow(
                            thing=ref, name=name, how=how, others=others, then=then, mark="usual"
                        )
                    )
        return PackageSliceOutput(
            lines=self.out, messages=self.messages(), things=things, states=states
        )

    def messages(self) -> list[MessageRow]:
        """One message for each feature that is about messages; none in a repair, there somebody has decided already."""
        t = self.t["message"]
        if self.inp.current:
            return []
        switch = next(iter(self.inp.switches.split(", ")), "")
        out: list[MessageRow] = []
        for line in rows(self.inp.features):
            ref, group, _, _, _, people, screens, _ = cells(line, 8)[:8]
            if group == "messages":
                out.append(
                    MessageRow(
                        ref=f"m{len(out) + 1}",
                        when=t["when"],
                        to=_ids(people),
                        to_whom=t["to_whom"],
                        text=t["text"],
                        opens=next(iter(_ids(screens)), ""),
                        switch=switch,
                        features=[ref],
                        mark="guess",
                        reason=self.t["reason"],
                    )
                )
        return out


def _plan_row(line: str) -> tuple[str, str, str]:
    """``id, name, place`` of a row ``id | name | group | place ...`` of the plan; only a screen has a place."""
    c = cells(line, 4)
    return c[0], c[1], c[3] if c[0].startswith("SCR-") else ""


def _homes(plan: str) -> dict[str, str]:
    """Person -> the first screen of their bottom row; the plan says ``1 ROL-001, 2 ROL-002`` behind a screen."""
    out: dict[str, str] = {}
    for screen, _, places in map(_plan_row, rows(plan)):
        for place in places.split(", "):
            number, _, person = place.partition(" ")
            if number == "1":
                out.setdefault(person, screen)
    return out


def _fill(text: str, names: dict[str, str]) -> str:
    for key, value in names.items():
        text = text.replace("{" + key + "}", value)
    return text


def wire_fallback(inp: PackageSliceInput) -> PackageSliceOutput:
    return _Floor(inp).run()


__all__ = ["templates", "wire_fallback"]
