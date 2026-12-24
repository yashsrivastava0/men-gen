"""The plan code makes when no model answers (and in mock mode). It uses the person's own features and words and one
simple shape that always holds together: a way in, one screen per feature with a second one for the entries of the main
things, everything reached from the first screen, one path per group. Whatever nobody said is marked open or guess."""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml

from mde_compass.calls.compile_text.text_utils import template_lang
from mde_compass.calls.plan_package.schema import (
    ConsequenceRow,
    GroupRow,
    LookUpRow,
    NoRow,
    OpenRow,
    PackagePlanInput,
    PackagePlanOutput,
    PartRow,
    PathRow,
    PersonRow,
    PlannedFeature,
    PlannedScreen,
    PlannedThing,
    ServiceRow,
    StepRow,
)
from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.package_words import language_name, package_words
from mde_compass.domain.package import Mark
from mde_compass.engine.package_answers import LEFT_TO_US, SAID, is_none, line_id
from mde_compass.engine.package_wire import cells, rows

PATH = Path(__file__).with_name("templates.yaml")
NEEDED = ("getting_in", "main_thing", "settings_account")  # an app without these cannot be used
ENTRIES = ("main_thing", "between_people")  # these get a page for one entry
PLACES = ("main_thing", "between_people", "niche", "own_profile", "money")
MAX_PLACES = 5
MIN_CONSEQUENCES = 3
MONEY_LINE = "N08"  # the one line of the checklist that decides whether a whole group is built
_KINDS = ("refused", "later", "offered", "not_possible")


@lru_cache(maxsize=4)
def templates(language: str) -> dict[str, Any]:
    return yaml.safe_load(PATH.read_text(encoding="utf-8"))[template_lang(language)]


@dataclass(frozen=True)
class _Given:
    ref: str
    group: str
    name: str
    from_user: bool
    words: list[str]
    sentence: str

    @property
    def mark(self) -> Mark:
        return "said" if self.words else "usual"


def _ids(text: str) -> list[str]:
    return [w for w in text.replace(",", " ").split() if w.startswith("WRD-")]


class _Floor:
    def __init__(self, inp: PackagePlanInput) -> None:
        self.inp = inp
        self.t = templates(inp.language)
        self.why = str(self.t["reason"])
        self.words = [cells(line, 4) for line in rows(inp.user_words)]
        self.idea = next((w for w in self.words if w[3] != "look" and w[2]), None)
        self.people = self._people()
        self.settled = self._settled()
        self.features = self._features()
        self.screens = self._screens()

    def _people(self) -> list[PersonRow]:
        found = [cells(line, 3) for line in rows(self.inp.people)]
        if not found:
            return [PersonRow(ref="p1", name=self.t["person"], mark="guess", reason=self.why)]
        return [PersonRow(ref=c[0], name=c[1], mark="guess", reason=self.why) for c in found]

    def _settled(self) -> dict[str, tuple[str, str, list[str]]]:
        """What the talk decided about the lines of the app: kind -> state, the answer, its sentences."""
        out: dict[str, tuple[str, str, list[str]]] = {}
        for line in rows(self.inp.checklist):
            name, state, text, words = cells(line, 4)[:4]
            place = package_words().answers.get(line_id(name))
            if place is None:
                continue
            if state == SAID and _ids(words):
                out[place.kind] = (state, text, _ids(words))
            elif state in (SAID, LEFT_TO_US):
                out[place.kind] = (state, "", [])
        return out

    def _pays(self) -> str:
        """yes or no as the person said it, "" when nobody asked or they let us decide."""
        state, text, words = self.settled.get("money", ("", "", []))
        if state != SAID or not words:
            return ""
        return "no" if is_none(MONEY_LINE, text) else "yes"

    def _features(self) -> list[_Given]:
        groups = package_groups().ids
        given: list[_Given] = []
        for line in rows(self.inp.features):
            ref, group, name, decision, who, words, sentence = cells(line, 7)[:7]
            if decision == "first" and name:
                group = group if group in groups else "main_thing"
                given.append(_Given(ref, group, name, who == "user", _ids(words), sentence))
        have = {f.group for f in given}
        for n, group in enumerate(NEEDED, 1):
            if group not in have:
                t = self.t["features"][group]
                words = [self.idea[0]] if group == "main_thing" and self.idea else []
                given.append(_Given(f"f{n}", group, t["name"], False, words, t["sentence"]))
        if self._pays() == "yes" and "money" not in have | set(self._left_out_groups()):
            t, (_, text, words) = self.t["features"]["money"], self.settled["money"]
            given.append(_Given("f9", "money", t["name"], True, words, text))
        given.sort(key=lambda f: groups.index(f.group))
        return given

    def _screens(self) -> list[PlannedScreen]:
        everybody = [p.ref for p in self.people]
        out: list[PlannedScreen] = []
        places: dict[str, int] = {}
        order = sorted(
            (f for f in self.features if f.group in PLACES), key=lambda f: PLACES.index(f.group)
        )
        for f in order[: MAX_PLACES - 1]:
            places[f.ref] = len(places) + 1
        settings = next(f for f in self.features if f.group == "settings_account")
        places[settings.ref] = len(places) + 1
        names: set[str] = set()
        for f in self.features:
            name = f.name if f.name not in names else f"{f.name} 2"
            names.add(name)
            first = f.group == "getting_in" and not out
            out.append(
                PlannedScreen(
                    ref=f"s{len(out) + 1}",
                    name=name,
                    group=f.group,
                    features=[f.ref],
                    people=everybody,
                    main_place=places.get(f.ref, 0),
                    start=self.t["first_opening"] if first else "",
                )
            )
            if f.group in ENTRIES:
                detail = self.t["detail"].format(feature=name)
                out.append(
                    PlannedScreen(
                        ref=f"s{len(out) + 1}",
                        name=detail,
                        group=f.group,
                        features=[f.ref],
                        people=everybody,
                    )
                )
        return out

    # ------------------------------------------------------------------------------------------- the output
    def plan(self) -> PackagePlanOutput:
        paths, steps = self._paths()
        refused = self._not_included()
        messages = any(f.group == "messages" for f in self.features)
        t = self.t
        return PackagePlanOutput(
            app_name=self.inp.app_name,
            lines=self._lines(),
            consequences=self._consequences(),
            people=[p.model_copy(update={"first_screen": self.home.ref}) for p in self.people],
            groups=self._groups(),
            features=[
                PlannedFeature(
                    ref=f.ref,
                    name=f.name,
                    group=f.group,
                    sentence=f.sentence,
                    people=[p.ref for p in self.people],
                    mark=f.mark,
                    words=f.words,
                )
                for f in self.features
            ],
            screens=self.screens,
            things=self._things(),
            paths=paths,
            steps=steps,
            switches=[t["switch"]] if messages else [],
            not_included=refused,
            services=[
                ServiceRow(
                    name=t["service"],
                    used_for=t["service_for"],
                    preview=t["service_preview"],
                    features=[f.ref for f in self.features if f.group == "messages"],
                    mark="usual",
                )
            ]
            if messages
            else [],
            open_points=self._open_points(),
            look_ups=[
                LookUpRow(question=t["look_up"].format(feature=f.name), helps=[f.ref])
                for f in self.features
                if f.group == "main_thing"
            ][:3],
        )

    @property
    def home(self) -> PlannedScreen:
        return next(s for s in self.screens if s.main_place == 1)

    def _lines(self) -> list[PartRow]:
        t = self.t
        out: list[PartRow] = []
        if self.idea is not None:
            said = PartRow(
                of="app",
                kind="sentence",
                text=self.idea[2][:400],
                mark="said",
                words=[self.idea[0]],
            )
        else:
            first = next(iter(rows(self.inp.project_card)), t["open_line"])
            said = PartRow(of="app", kind="sentence", text=first[:400], reason=self.why)
        out.append(said)
        for kind in ("problem", "place", "money"):
            out.append(
                self._answered(kind)
                or PartRow(of="app", kind=kind, text=t["open_line"], mark="open")
            )
        language = PartRow(
            of="app",
            kind="languages",
            text=language_name(self.inp.language, hindi=template_lang(self.inp.language) == "hi"),
            reason=t["talk_language"],
        )
        out.append(self._answered("languages") or language)
        for kind, text in t["app"].items():
            mark: Mark = "usual" if kind == "devices" else "guess"
            why = "" if mark == "usual" else self.why
            line = PartRow(of="app", kind=kind, text=text, mark=mark, reason=why)
            out.append(self._answered(kind) or line)
        if self.idea is not None:  # their sentence says for whom, better than any word of ours
            out.append(said.model_copy(update={"of": "niche", "kind": "who"}))
        else:
            who = ", ".join(p.name for p in self.people)
            out.append(PartRow(of="niche", kind="who", text=who, reason=self.why))
        situation = t["niche"]["situation"]
        out.append(PartRow(of="niche", kind="situation", text=situation, reason=self.why))
        out.append(PartRow(of="niche", kind="wrong_today", text=t["open_line"], mark="open"))
        out.append(PartRow(of="offline", kind="way", text=t["one_way"], reason=self.why))
        return out

    def _answered(self, kind: str) -> PartRow | None:
        """The line as the talk settled it."""
        _, text, words = self.settled.get(kind, ("", "", []))
        if words:
            return PartRow(of="app", kind=kind, text=text[:400], mark="said", words=words)
        if kind == "money" and self.settled.get(kind, ("",))[0] == LEFT_TO_US:
            return PartRow(
                of="app", kind=kind, text=self.t["money_safe"], reason=self.t["your_choice"]
            )
        return None

    def _consequences(self) -> list[ConsequenceRow]:
        """What the person named themselves comes from exactly these people; the rest is a guess that says so."""
        by_user = [f for f in self.features if f.from_user and f.words]
        rest = [f for f in self.features if f not in by_user]
        rest.sort(key=lambda f: f.group != "niche")
        chosen = [*by_user[:6], *rest[: max(0, MIN_CONSEQUENCES - len(by_user))]]
        return [
            ConsequenceRow(
                text=self.t["consequence"].format(feature=f.name),
                features=[f.ref],
                mark="said" if f in by_user else "guess",
                words=f.words if f in by_user else [],
                reason="" if f in by_user else self.why,
            )
            for f in chosen
        ]

    def _left_out_groups(self) -> dict[str, tuple[str, list[str], str]]:
        """The groups in which the person left something out: what, their sentences, and whether they refused it."""
        out: dict[str, tuple[str, list[str], str]] = {}
        for line in rows(self.inp.not_included):
            what, kind, words, _, _, _, group = cells(line, 7)[:7]
            out.setdefault(group, (what, _ids(words), kind))
        for line in rows(self.inp.features):
            _, group, name, decision, _, words, *_ = cells(line, 7)
            if decision != "first":
                out.setdefault(group, (name, _ids(words), decision))
        out.pop("", None)
        return out

    def _groups(self) -> list[GroupRow]:
        have = {f.group for f in self.features}
        left_out = self._left_out_groups()
        out: list[GroupRow] = []
        for group in package_groups().ids:
            if group in have:
                out.append(GroupRow(group=group, answer="in", mark="usual"))
                continue
            if group in left_out:
                what, words, _ = left_out[group]
                reason = self.t["left_out"].format(feature=what)
                mark: Mark = "said" if words else "guess"
                row = GroupRow(
                    group=group, answer="not_needed", reason=reason, mark=mark, words=words
                )
                out.append(row)
                continue
            if group == "money" and group in self.settled:
                line = self._answered(group)
                mark = line.mark if line else "guess"
                reason = line.text if line else self.why
                words = line.words if line else []
                out.append(
                    GroupRow(
                        group=group, answer="not_needed", reason=reason, mark=mark, words=words
                    )
                )
                continue
            t = self.t["groups"][group]
            mark = "open" if t["answer"] == "open" else "guess"
            out.append(GroupRow(group=group, answer=t["answer"], reason=t["reason"], mark=mark))
        return out

    def _things(self) -> list[PlannedThing]:
        out = [PlannedThing(ref="t1", name=self.t["account"], group="settings_account")]
        for f in self.features:
            if f.group in ENTRIES:
                name = self.t["thing"].format(feature=f.name)
                ref = f"t{len(out) + 1}"
                out.append(PlannedThing(ref=ref, name=name, group=f.group, states=self.t["states"]))
        return [x.model_copy(update={"mark": "guess", "reason": self.why}) for x in out]

    def _paths(self) -> tuple[list[PathRow], list[StepRow]]:
        """One path per group, from the first screen to each of its screens in turn."""
        paths: list[PathRow] = []
        steps: list[StepRow] = []
        t = self.t
        for group in package_groups().ids:
            features = [f for f in self.features if f.group == group]
            screens = [s for s in self.screens if s.group == group]
            if not features:
                continue
            ref = f"w{len(paths) + 1}"
            paths.append(
                PathRow(
                    ref=ref,
                    name=t["path"].format(name=features[0].name),
                    people=[self.people[0].ref],
                    features=[f.ref for f in features],
                    mark="guess",
                    reason=self.why,
                )
            )
            if group == "getting_in":
                walk = [*screens, self.home]
            else:
                walk = [] if screens[0] is self.home else [self.home]
                for (
                    s
                ) in screens:  # a screen without its own place is reached from the one before it
                    walk.append(s)
            for here, following in zip(walk, [*walk[1:], None], strict=True):
                action = t["step_open"].format(name=following.name) if following else t["step_done"]
                steps.append(StepRow(path=ref, screen=here.ref, action=action))
        return paths, steps

    def _not_included(self) -> list[NoRow]:
        out: list[NoRow] = []
        for line in rows(self.inp.not_included):
            what, kind, words, _, reason, instead = cells(line, 6)[:6]
            ids = _ids(words)
            out.append(
                NoRow(
                    what=what,
                    kind=kind if kind in _KINDS else "later",  # pyright: ignore[reportArgumentType]
                    instead=instead,
                    mark="said" if ids else "guess",
                    words=ids,
                    reason=reason or ("" if ids else self.why),
                )
            )
        return out

    def _open_points(self) -> list[OpenRow]:
        out: list[OpenRow] = []
        for line in rows(self.inp.open_points):
            question, safe, expensive = cells(line, 3)[:3]
            out.append(
                OpenRow(question=question, safe=safe, expensive=expensive == "yes", mark="open")
            )
        touched = {f.group for f in self.features} | set(self._left_out_groups())
        if "money" not in touched and "money" not in self.settled:
            t = self.t
            out.append(
                OpenRow(
                    question=t["money_question"],
                    options=t["money_options"],
                    safe=t["money_safe"],
                    expensive=True,
                    mark="open",
                )
            )
        return out


def wire_fallback(inp: PackagePlanInput) -> PackagePlanOutput:
    return _Floor(inp).plan()


__all__ = ["templates", "wire_fallback"]
