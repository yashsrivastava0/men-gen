"""Helpers of the package tests.

``Player`` plays the model: it answers every package call out of a finished package, so a test sees what the ENGINE does
with good answers, and can spoil one answer to see what it does with a bad one. ``big_package`` makes a finished package of
any size with long texts, with nothing in it that belongs to a kind of app.
"""

from __future__ import annotations

import asyncio
import json
from collections.abc import Callable
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from pydantic import BaseModel

from mde_compass.domain.brief import Brief
from mde_compass.domain.package import (
    APP_LINES,
    AreaAnswer,
    Consequence,
    FeatureCard,
    FeatureGroupRecord,
    Figure,
    LifeState,
    Line,
    MessageRecord,
    NotIncluded,
    Package,
    PathRecord,
    PathStep,
    PersonRecord,
    RuleRecord,
    ScreenAction,
    ScreenSheet,
    ThingRecord,
    UserWords,
)
from mde_compass.engine import package_floor as floor
from mde_compass.engine import package_wire as wire
from mde_compass.engine.package_base import WriteInput, base_package
from mde_compass.engine.package_details import complete_details
from mde_compass.engine.package_text import areas
from mde_compass.engine.package_typed import floor_text
from mde_compass.engine.package_write import WriteResult, write_package
from mde_compass.engine.ports import TurnContext, WireResult

EXAMPLE = Path(__file__).parents[1] / "fixtures" / "package" / "example-package.json"
CTX = TurnContext(session_id="ses_test", tenant_id="ten_test")


def _flat(value: Any) -> Any:
    """A record as the wire carries it: the numbers of the words are one string."""
    if isinstance(value, BaseModel):
        data = {k: _flat(getattr(value, k)) for k in type(value).model_fields}
        if isinstance(data.get("words"), list):
            data["words"] = ", ".join(data["words"])
        return data
    return [_flat(v) for v in value] if isinstance(value, list) else value


def to_wire(model: type[BaseModel], record: BaseModel) -> Any:
    def fit(m: type[BaseModel], data: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in data.items() if k in m.model_fields}

    data = fit(model, _flat(record))
    if "picture" in model.model_fields:  # one record in the package, four plain fields on the wire
        picture = data.pop("picture", None) or {}
        if picture:
            data.update(
                picture=picture["subject"],
                picture_mood=picture["mood"],
                picture_shape=picture["shape"],
                picture_source=picture["source"],
            )
    for key, value in data.items():
        if isinstance(value, dict) and "text" in value:
            data[key] = fit(wire.LineOut, value)
        elif isinstance(value, list) and all(
            isinstance(v, dict) and {"text", "mark"} <= v.keys() for v in value
        ):
            data[key] = [fit(wire.LineOut, v) for v in value]
    return model.model_validate(data)


class Player:
    """Answers the calls from ``pack``. ``spoil[name]`` changes an answer: ``(request, output) -> output``."""

    def __init__(self, pack: Package, **spoil: Callable[[Any, Any], Any]) -> None:
        self.pack = pack
        self.spoil = spoil
        self.asked: list[tuple[str, Any]] = []

    def _port(self, name: str) -> Any:
        async def run(ctx: TurnContext, request: Any) -> WireResult[Any]:
            self.asked.append((name, request))
            out = getattr(self, name)(request)
            if name in self.spoil:
                out = self.spoil[name](request, out)
            return WireResult(output=out, used_fallback=False, reason="")

        return SimpleNamespace(run=run)

    @property
    def ports(self) -> Any:
        return SimpleNamespace(
            package_outliner=self._port("outline"),
            package_slicer=self._port("slice"),
            package_shared=self._port("shared"),
            package_reader=self._port("read"),
            package_repairer=self._port("repair"),
            package_changer=self._port("change"),
            package_text_reader=self._port("text"),
        )

    def requests(self, name: str) -> list[Any]:
        return [r for n, r in self.asked if n == name]

    def outline(self, inp: wire.OutlineInput) -> wire.OutlineOutput:
        p = self.pack
        return wire.OutlineOutput(
            app=wire.AppOut(
                **{n: to_wire(wire.LineOut, getattr(p.app, n)) for n in APP_LINES},
                payment=p.app.payment,
            ),
            niche=wire.NicheOut(
                who=to_wire(wire.LineOut, p.niche.who),
                situation=to_wire(wire.LineOut, p.niche.situation),
                gap=to_wire(wire.LineOut, p.niche.gap),
                consequences=[to_wire(wire.ConsequenceOut, c) for c in p.niche.consequences],
            ),
            people=[to_wire(wire.PersonOut, w) for w in p.people],
            areas=[to_wire(wire.AreaOut, a) for a in p.areas],
            groups=[
                wire.GroupOut(
                    id=g.id,
                    name=g.name,
                    area=g.area,
                    features=[f.id for f in p.features if f.group == g.id],
                )
                for g in p.groups
            ],
            screens=[
                wire.PlanScreen(
                    id=s.id,
                    name=s.name,
                    group=s.group,
                    main_place=s.main_place,
                    features=s.features,
                    people=s.people,
                    goal=s.purpose.text,
                    to=[a.to for a in s.does if a.to],
                )
                for s in p.screens
            ],
            rules=[to_wire(wire.RuleOut, r) for r in p.rules],
            messages=[to_wire(wire.MessageOut, m) for m in p.messages],
            things=[
                wire.PlanThing(id=x.id, name=x.name, states=[s.name for s in x.states])
                for x in p.things
            ],
            paths=[
                wire.PlanPath(id=x.id, name=x.name, people=x.people, screens=x.screens)
                for x in p.paths
            ],
        )

    def slice(self, inp: wire.SliceInput) -> wire.SliceOutput:
        return wire.SliceOutput(
            features=[
                to_wire(wire.FeatureOut, card)
                if (card := self.pack.find(f.id))
                else floor.floor_feature("en", f, inp.todo.screens)
                for f in inp.todo.features
            ],
            screens=[
                to_wire(wire.ScreenOut, sheet)
                if (sheet := self.pack.find(s.id))
                else floor.floor_screen("en", s, {})
                for s in inp.todo.screens
            ],
        )

    def shared(self, inp: wire.SharedInput) -> wire.SharedOutput:
        p, out = self.pack, wire.SharedOutput()
        if "paths" in inp.wanted:
            out.paths = [to_wire(wire.PathOut, x) for x in p.paths]
            out.messages = [to_wire(wire.MessageOut, m) for m in p.messages]
        if "things" in inp.wanted:
            out.things = [to_wire(wire.ThingOut, x) for x in p.things]
            out.services = [to_wire(wire.ServiceOut, x) for x in p.services]
            out.offline = [to_wire(wire.LineOut, x) for x in p.offline]
            out.pretend_world = to_wire(wire.LineOut, p.pretend_world)
            out.open_points = [
                wire.OpenOut(question=o.question, stand_in=o.stand_in, about=o.about)
                for o in p.open_points
            ]
            out.look_ups = [
                wire.LookUpOut(question=x.question, helps=x.helps, here=x.here) for x in p.look_ups
            ]
            out.doubts = [
                wire.DoubtOut(
                    question=c.question,
                    why=c.why,
                    about=c.about,
                    answers=[a.text for a in c.answers],
                    proposal=[a.id for a in c.answers].index(c.proposal),
                )
                for c in p.please_check
            ]
        return out

    def read(self, inp: wire.ReadInput) -> wire.ReadOutput:
        return wire.ReadOutput()

    def repair(self, inp: wire.RepairInput) -> wire.RepairOutput:
        return wire.RepairOutput()

    def change(self, inp: wire.ChangeInput) -> wire.ChangeOutput:
        return floor.floor_change(inp)

    def text(self, inp: wire.TextInput) -> wire.TextOutput:
        return floor_text(inp)


def decided(pack: Package) -> WriteInput:
    """Only what the person decided in ``pack``: the features by name, the noes, the look, their words."""
    base = base_package(Brief(package=pack), pack.words, language=pack.language)
    base.last = {k: v for k, v in base.last.items() if k in "FGNU"}
    return WriteInput(package=base)


def write(pack: Package, player: Player, inp: WriteInput | None = None) -> WriteResult:
    return asyncio.run(write_package(inp or decided(pack), player.ports, CTX))


def make_big(features: int = 24, *, words: int = 60) -> Package:
    """A finished package as large as a real one: every card, sheet and rule carries long texts of its own."""
    rows = [a.id for a in areas()]
    per = 4
    pack = Package(written=True)

    def text(what: str, n: int, size: int = words) -> str:
        return " ".join(f"{what}{n}word{i}" for i in range(size))

    def line(what: str, n: int, size: int = words) -> Line:
        return Line(text=text(what, n, size), mark="usual")

    names = [text("feature", n, 3) for n in range(1, features + 1)]
    pack.words = [
        UserWords(id="U01", text=f"I want {', '.join(names)}"),
        UserWords(id="U02", asked="What is not wanted?", text="the forbidden widget"),
    ]
    pack.app.name = Line(text="Working name", mark="guess", reason="nobody gave one")
    pack.app.sentence = line("sentence", 1, 12)
    pack.people = [
        PersonRecord(
            id="W01",
            name="Visitor",
            who=line("who", 1, 5),
            wants=line("wants", 1, 5),
            signs_in=line("signs", 1, 5),
            first_screen="S01",
            may_see=line("see", 1, 5),
            may_change=line("change", 1, 5),
            never_sees=line("never", 1, 5),
        )
    ]
    pack.not_included = [
        NotIncluded(id="N01", what="Forbidden widget", kind="refused", mark="said", words=["U02"])
    ]
    count = (features + per - 1) // per
    for g in range(1, count + 1):
        pack.groups.append(
            FeatureGroupRecord(id=f"G{g:02d}", name=text("group", g, 2), area=rows[(g - 1) % 10])
        )
    pack.areas = [
        AreaAnswer(area=a, state="in")
        if a in {g.area for g in pack.groups}
        else AreaAnswer(area=a, state="not_needed", reason="nobody needs it")
        for a in rows
    ]
    for n in range(1, features + 1):
        fid, sid, rid = f"F{n:02d}", f"S{n:02d}", f"R{n:02d}"
        gid = f"G{(n - 1) // per + 1:02d}"
        single = ("sentence", "why", "starts", "does", "follows", "other_side", "done_when")
        many: dict[str, Any] = {k: line(k.replace("_", ""), n) for k in single}
        pack.features.append(
            FeatureCard(
                id=fid,
                name=names[n - 1],
                group=gid,
                mark="said",
                words=["U01"],
                people=["W01"],
                rules=[rid],
                screens=[sid],
                remembers=["T01"],
                what_if=[line("whatif", n), line("orelse", n)],
                not_applicable=["needs", "leads_to", "not_part"],
                **many,
            )
        )
        pack.screens.append(
            ScreenSheet(
                id=sid,
                name=text("page", n, 2),
                group=gid,
                main_place=1 if n == 1 else 0,
                mark="usual",
                people=["W01"],
                features=[fid],
                rules=[rid],
                comes_from=[f"S{n - 1:02d}"] if n > 1 else [],
                purpose=line("purpose", n, 12),
                shows=[line("shows", n), line("alsoshows", n)],
                does=[
                    ScreenAction(
                        text=text("goes", n, 4), to=f"S{n + 1:02d}" if n < features else ""
                    )
                ],
                special=[line("special", n)],
            )
        )
        pack.rules.append(
            RuleRecord(
                id=rid,
                text=f"{text('rule', n, 12)} within {n + 2} days",
                mark="guess",
                reason="long enough to answer",
                figures=[Figure(value=str(n + 2), unit="days", of="waiting")],
                features=[fid],
                screens=[sid],
            )
        )
    pack.niche.consequences = [
        Consequence(text=text("special", n, 8), points=[f"F{n:02d}"]) for n in (1, 2, 3)
    ]
    pack.messages = [
        MessageRecord(
            id="M01", when="somebody answers", to="Visitor", text="An answer", opens="S01"
        )
    ]
    pack.things = [
        ThingRecord(
            id="T01",
            name="Entry",
            details=["name"],
            how_many=line("howmany", 1, 4),
            states=[LifeState(name="sent", how="by touching send", message="M01")],
        )
    ]
    pack.screens[0].comes_from = ["M01"]
    pack.paths = [
        PathRecord(
            id="P01",
            name="From start to end",
            people=["W01"],
            steps=[
                PathStep(text=text("step", int(s.id[1:]), 6), screen=s.id) for s in pack.screens
            ],
            screens=[s.id for s in pack.screens],
            done_when=line("end", 1, 5),
        )
    ]
    pack.last = {"F": features, "G": count, "N": 1, "U": 2}
    complete_details(pack)
    return pack


@pytest.fixture
def example() -> Package:
    pack = Package.model_validate(json.loads(EXAMPLE.read_text(encoding="utf-8")))
    complete_details(pack)  # as a written package has it: screen states, channels, status colours
    return pack


@pytest.fixture
def kit() -> Any:
    """The helpers by name (test files cannot import a conftest)."""
    return SimpleNamespace(
        Player=Player, decided=decided, write=write, make_big=make_big, ctx=CTX, to_wire=to_wire
    )
