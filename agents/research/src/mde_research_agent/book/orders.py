"""Step 1: one order for every feature, path, screen, the look, the content, the build hints, guessed figures and look-ups.

**What is main** (gets the full sheet and may use the extra searches):

* a feature: the package calls it a must;
* a path: it is the first path of one of the kinds of people;
* a screen: it is a main place at the bottom, or it lies on a main path or on two paths and carries many must features
  (three, or half of them in a small package). A screen that is ordinary by its name (settings, help) is only main as a
  main place. When the package has neither places nor paths, the first screen is the main one.

**Rank**: main before the rest; then the look and the look-ups, which are always answered; the guessed figures come last.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Mapping
from typing import Any, Literal, cast

from mde_core.hashing import hash_json
from mde_research_agent.book import order_text as tell
from mde_research_agent.book.data_files import book_data, first_phrase, word_set
from mde_research_agent.book.order_app import countries_in, read_app
from mde_research_agent.book.order_signs import signs_of
from mde_research_agent.book.order_words import (
    first_question,
    key_words,
    kind_words,
    short_name,
    without_private,
)
from mde_research_agent.core.privacy import build_private_terms
from mde_research_agent.domain.book_work import LOOK_ORDER, WHOLE_APP, Order, OrderKind, WorkList
from mde_research_agent.domain.input import PrivateTerms
from mde_research_agent.intake.package import Package, every_text, read_package, said
from mde_research_agent.intake.tolerant import rows, s, strs

Record = Mapping[str, Any]
_RANKS: tuple[tuple[bool, OrderKind], ...] = (
    (True, "screen"),
    (True, "feature"),
    (True, "path"),
    (False, "look"),
    (False, "look_up"),
    (False, "feature"),
    (False, "path"),
    (False, "screen"),
    (False, "build"),
    (False, "content"),
    (False, "figure"),
)
_AND = re.compile(r"\s*(?:,|;|/|\band\b|\bor\b|&)\s*", re.I)
_NEAREST = 8  # neighbours of a content sheet or a build hint
_MOST_STEPS = 14  # steps of paths told to a screen or a feature
_NAME_FIELDS = ("name", "what", "question", "text", "area")


def read_work(brief: Mapping[str, Any]) -> WorkList:
    """The work list of a Brief that carries a package. Pure code; a broken record is left out, never an exception."""
    pack = read_package(brief)
    app = read_app(pack)
    terms = build_private_terms(brief, own_brand=[app.name] if app.name else [])
    numbers = _numbers(pack)
    app_words = _Reader(pack, terms, numbers, app.countries)
    app.kind_words = app_words.kind_words(app.sentence)
    app.bottom = [f"{place} {number} {numbers[number]}" for number, place in app_words.in_order()]
    orders = app_words.orders(", ".join(app.languages))
    stop, later = _not_included(pack)
    return WorkList(
        app=app,
        orders=_ranked(orders, app_words.places),
        stop=stop,
        later=later,
        left_out=[str(t["name"]) for t in book_data("left_out")["topics"]],
        package_text=_package_text(pack, numbers),
        package_numbers={**numbers, WHOLE_APP: app.sentence},
    )


def _numbers(pack: Package) -> dict[str, str]:
    """Every number of the package with its one-line name."""
    out: dict[str, str] = {}
    for records in pack.records.values():
        for r in records:
            name = next((s(r.get(f)) for f in _NAME_FIELDS if s(r.get(f))), "")
            out[str(r["id"])] = " ".join(name.split())[:160]
    return out


def _package_text(pack: Package, numbers: Iterable[str]) -> str:
    """Every word of the package. Its own numbers (F01) go out: their digits are no figures of the app."""
    known = "|".join(sorted(map(re.escape, numbers), key=len, reverse=True))
    text = "\n".join(every_text(pack.raw))
    return re.sub(rf"(?<!\w)(?:{known})(?!\w)", "", text) if known else text


def _not_included(pack: Package) -> tuple[list[str], list[str]]:
    """What must not be touched, under every name it may come back under, and what is only for later."""
    stop: dict[str, None] = {}
    later: dict[str, None] = {}
    for r in pack.list("not_included"):
        names = [s(r.get("what")), *strs(r.get("also_called"))]
        if s(r.get("kind")) == "later":
            later.update(dict.fromkeys(n for n in names if n))
            continue
        gone = [re.sub(r"^(?:a|an|the)\s+", "", x, flags=re.I) for x in strs(r.get("falls_away"))]
        for name in [*names, *gone]:
            parts = [p for p in _AND.split(name) if p]
            stop.update(dict.fromkeys(x for x in (name, *(parts if len(parts) > 1 else ())) if x))
    return list(stop), list(later)


def _ranked(orders: list[Order], places: Mapping[str, int]) -> list[Order]:
    def key(pair: tuple[int, Order]) -> tuple[int, int, int]:
        n, o = pair
        main = o.main and o.kind in ("screen", "feature", "path")
        return _RANKS.index((main, o.kind)), places.get(o.id) or 99, n

    out = [o for _, o in sorted(enumerate(orders), key=key)]
    for rank, order in enumerate(out, 1):
        order.rank = rank
    return out


def fingerprint(order: Order, names: Mapping[str, str] | None = None) -> str:
    """Changes when the package says something else about this order, and only then.

    ``names``: the names of the other features, paths and screens. Where the text only points to one of them its number
    counts, so a new name for one feature does not make every sheet around it old."""
    text = order.text
    for number, name in (names or {}).items():
        if number != order.id:
            text = text.replace(f"{number} {name}", number)
    said_too = [order.named] if order.named else []
    return hash_json(
        [order.kind, order.name, text, order.main, order.here, order.place_matters, *said_too]
    )[:16]


class _Reader:
    """Turns the records of the package into orders."""

    def __init__(
        self, pack: Package, terms: PrivateTerms, numbers: Mapping[str, str], countries: list[str]
    ) -> None:
        self.pack = pack
        self.terms = terms
        self.numbers = numbers
        self.countries = countries
        self.rules = {str(r["id"]): r for r in pack.list("rules") if s(r.get("text"))}
        self.messages = {str(r["id"]): r for r in pack.list("messages") if s(r.get("text"))}
        self.features = [r for r in pack.list("features") if s(r.get("name"))]
        self.paths = [r for r in pack.list("paths") if s(r.get("name"))]
        self.screens = [r for r in pack.list("screens") if s(r.get("name"))]
        self.things = [r for r in pack.list("things") if s(r.get("name"))]
        self.main_paths = self._main_paths()
        self.places = {
            str(r["id"]): p
            for r in self.screens
            if isinstance(p := r.get("main_place"), int) and not isinstance(p, bool) and p > 0
        }
        self.main_screens = self._main_screens()

    def in_order(self) -> list[tuple[str, int]]:
        """The screens with a place at the bottom, from left to right."""
        return sorted(self.places.items(), key=lambda x: x[1])

    # ---------------------------------------------------------------------------------------------- what is main
    def _main_paths(self) -> set[str]:
        people = [str(r["id"]) for r in self.pack.list("people")]
        first: set[str] = set()
        for person in people:
            for r in self.paths:
                who = strs(r.get("people"))
                if not who or person in who:
                    first.add(str(r["id"]))
                    break
        return first or {str(r["id"]) for r in self.paths[:1]}

    def _main_screens(self) -> set[str]:
        must = {str(r["id"]) for r in self.features if r.get("must") is True}
        enough = min(3, max(1, (len(must) + 1) // 2))
        on_main: set[str] = set()
        paths_through: dict[str, int] = {}
        for r in self.paths:
            for x in set(self._screens_of(r)):
                paths_through[x] = paths_through.get(x, 0) + 1
                if str(r["id"]) in self.main_paths:
                    on_main.add(x)
        out = set(self.places)
        for r in self.screens:
            number = str(r["id"])
            ordinary = first_phrase(s(r.get("name")), word_set("ordinary_screens"))
            on_way = number in on_main or paths_through.get(number, 0) >= 2
            if on_way and not ordinary and len(must & set(strs(r.get("features")))) >= enough:
                out.add(number)
        return out or {str(r["id"]) for r in self.screens[:1]}

    def _screens_of(self, path: Record) -> list[str]:
        steps = (s(x.get("screen")) for x in rows(path.get("steps"), "screen"))
        return list(dict.fromkeys([*strs(path.get("screens")), *steps]))

    # ---------------------------------------------------------------------------------------------- small helpers
    def name(self, number: str) -> str:
        said_name = self.numbers.get(number, "")
        return f"{number} {said_name}" if said_name else ""

    def kind_words(self, sentence: str) -> list[str]:
        names = [
            s(r.get("name")) for r in (*self.features, *self.screens, *self.things, *self.paths)
        ]
        people = [s(r.get("name")) for r in self.pack.list("people")]
        return kind_words(sentence, names, people, self.terms)

    def _words(self, *names: str) -> list[str]:
        """Short names for a search; the numbers of the package ("as in R03") say nothing to anybody else."""
        known = self.numbers
        phrases = [
            short_name(" ".join(w for w in n.split() if w.strip(".,;()") not in known), self.terms)
            for n in names
        ]
        return list(dict.fromkeys(p for p in phrases if p))

    def _place_matters(self, kind: OrderKind, text: str) -> bool:
        data = book_data("place")
        return kind in data["kinds"] and bool(first_phrase(text, data["signs"]))

    def _order(self, kind: OrderKind, number: str, name: str, text: str, **more: Any) -> Order:
        return Order(id=number, kind=kind, name=" ".join(name.split()), text=text, **more)

    # ---------------------------------------------------------------------------------------------- the orders
    def orders(self, languages: str) -> list[Order]:
        out = [
            *map(self._feature, self.features),
            *map(self._path, self.paths),
            *map(self._screen, self.screens),
            self._look(),
            *self._content(languages),
            *self._build(),
            *self._figures(),
            *self._look_ups(),
        ]
        known = {o.id for o in out}
        names = {o.id: o.name for o in out if o.kind in ("feature", "path", "screen")}
        for o in out:
            o.neighbours = [n for n in dict.fromkeys(o.neighbours) if n in known and n != o.id]
            around = (self._named_in(o.text, self._opening(o)), self._steps_on(o))
            o.named = "\n".join(x for x in around if x)
            o.fingerprint = fingerprint(o, names)
        return out

    def _screens_for(self, order: Order) -> set[str]:
        """The screens an order is about: a screen itself, those a path goes through, those a feature lives on."""
        if order.kind not in ("screen", "path", "feature"):
            return set()
        known = {str(x["id"]) for x in self.screens}
        return known & ({order.id} if order.kind == "screen" else set(order.neighbours))

    def _opening(self, order: Order) -> list[str]:
        """The messages that open one of its screens: their words belong there."""
        screens = self._screens_for(order)
        return [n for n, r in self.messages.items() if s(r.get("opens")) in screens]

    def _steps_on(self, order: Order) -> str:
        """What happens on its screens in the paths ("... and chooses 15 minutes"): sheets are written one by one, and a
        screen that does not know the step would invent another one. The main paths come first."""
        if order.kind == "path":
            return ""
        screens = self._screens_for(order)
        paths = sorted(self.paths, key=lambda r: str(r["id"]) not in self.main_paths)
        steps = [
            f"{r['id']} {s(r.get('name'))}, on {s(x.get('screen'))}: {s(x.get('text'))}"
            for r in paths
            for x in rows(r.get("steps"), "text")
            if s(x.get("screen")) in screens
        ]
        return "\n".join(steps[:_MOST_STEPS])

    def _named_in(self, text: str, more: Iterable[str] = ()) -> str:
        """The rules and messages a text points to ("as in R24", "M02 comes") without saying what they say."""
        lines = {n: tell.rule_line(r) for n, r in self.rules.items()}
        lines |= {n: tell.message_line(r) for n, r in self.messages.items()}
        cited = dict.fromkeys(
            n for n in (*re.findall(r"(?<!\w)[A-Z]{1,3}\d+(?!\w)", text), *more) if n in lines
        )
        return "\n".join(lines[n] for n in cited if lines[n] not in text and f"{n} (" not in text)

    def _feature(self, r: Record) -> Order:
        number, name = str(r["id"]), s(r["name"])
        needed_by = [str(x["id"]) for x in self.features if number in strs(x.get("needs"))]
        return self._order(
            "feature",
            number,
            name,
            tell.feature_text(r, self.name, self.rules),
            main=r.get("must") is True,
            about=[*strs(r.get("rules")), *strs(r.get("remembers"))],
            neighbours=[
                *strs(r.get("needs")),
                *strs(r.get("leads_to")),
                *needed_by,
                *strs(r.get("screens")),
            ],
            people=list(strs(r.get("people"))),
            search_words=self._words(name, *self._names(self.things, strs(r.get("remembers")))),
            place_matters=self._place_matters("feature", name),
        )

    def _names(self, records: Iterable[Record], numbers: Iterable[str]) -> list[str]:
        wanted = set(numbers)
        return [s(r.get("name")) for r in records if str(r["id"]) in wanted]

    def _path(self, r: Record) -> Order:
        number, name = str(r["id"]), s(r["name"])
        screens = self._screens_of(r)
        return self._order(
            "path",
            number,
            name,
            tell.path_text(r, self.name),
            main=number in self.main_paths,
            neighbours=[*self._features_on(set(screens)), *screens],
            people=list(strs(r.get("people"))),
            search_words=self._words(
                name, *self._names(self.features, self._features_on(set(screens)))
            ),
        )

    def _features_on(self, screens: set[str]) -> list[str]:
        """The features that mostly live on these screens."""
        out = []
        for r in self.features:
            own = strs(r.get("screens"))
            if own and 2 * len(screens & set(own)) > len(own):
                out.append(str(r["id"]))
        return out

    def _screen(self, r: Record) -> Order:
        number, name = str(r["id"]), s(r["name"])
        places = list(self.places) if number in self.places else []
        return self._order(
            "screen",
            number,
            name,
            tell.screen_text(r, self.name, self.rules),
            main=number in self.main_screens,
            about=list(strs(r.get("rules"))),
            neighbours=[
                *strs(r.get("features")),
                *(s(a.get("to")) for a in rows(r.get("does"), "to")),
                *strs(r.get("comes_from")),
                *places,
            ],
            people=list(strs(r.get("people"))),
            search_words=self._words(name, *self._names(self.features, strs(r.get("features")))),
        )

    def _look(self) -> Order:
        look = self.pack.part("look")
        text = tell.look_text(look)
        style = said(look.get("style")).text
        return self._order(
            "look",
            LOOK_ORDER,
            "The look",
            text or "The package says nothing about the look.",
            neighbours=sorted(self.main_screens),
            search_words=self._words(style, said(look.get("main_screen")).text),
        )

    def _content(self, languages: str) -> list[Order]:
        out = []
        pretend = said(self.pack.raw.get("pretend_world"))
        for n, r in enumerate(self.things, 1):
            thing, name = str(r["id"]), s(r["name"])
            users = [x for x in self.features if thing in strs(x.get("remembers"))]
            details = " ".join(strs(r.get("details")))
            out.append(
                self._order(
                    "content",
                    f"J{n:02d}",
                    name,
                    tell.thing_text(r, pretend, languages),
                    about=[thing],
                    neighbours=self._nearest(
                        [str(x["id"]) for x in users]
                        + [n for x in users for n in strs(x.get("screens"))]
                    ),
                    search_words=self._words(name),
                    place_matters=self._place_matters("content", f"{name} {details}"),
                )
            )
        return out

    def _nearest(self, numbers: Iterable[str]) -> list[str]:
        """A thing or a part of the phone touches half of a larger app: the main screens and features are enough."""
        must = {str(r["id"]) for r in self.features if r.get("must") is True}
        main = must | self.main_screens
        return sorted(dict.fromkeys(numbers), key=lambda n: n not in main)[:_NEAREST]

    def _build(self) -> list[Order]:
        out = []
        for n, sign in enumerate(signs_of(self.pack), 1):
            helps = [x for x in sign.helps if x in self.numbers]
            features = [
                str(r["id"]) for r in self.features if set(strs(r.get("screens"))) & set(helps)
            ]
            text = f"Shown in the package by: {'; '.join(sign.shown)}"
            out.append(
                self._order(
                    "build",
                    f"H{n:02d}",
                    sign.name,
                    text,
                    about=helps[:_NEAREST],
                    neighbours=self._nearest(helps or features),
                    search_words=[sign.search],
                )
            )
        return out

    def _figures(self) -> list[Order]:
        """Only guessed rules with figures: what the user said is never questioned."""
        out = []
        for number, r in self.rules.items():
            figures = rows(r.get("figures"), "value")
            if s(r.get("mark")) == "said" or not figures:
                continue
            units = [f"{s(f.get('unit'))} {s(f.get('of'))}" for f in figures]
            text = s(r.get("text"))
            out.append(
                self._order(
                    "figure",
                    number,
                    text[:110],
                    tell.rule_text(r, self.name),
                    about=[*strs(r.get("features")), *strs(r.get("screens"))],
                    neighbours=[*strs(r.get("features")), *strs(r.get("screens"))],
                    search_words=self._words(*units, " ".join(key_words(text, limit=5))),
                    place_matters=self._place_matters("figure", text),
                )
            )
        return out

    def _look_ups(self) -> list[Order]:
        out = []
        for r in self.pack.list("look_ups"):
            question, here = s(r.get("question")), s(r.get("here"))
            if not question:
                continue
            helps = list(strs(r.get("helps")))
            open_place = bool(first_phrase(here, word_set("any_place")))
            country = set(countries_in(without_private(here, self.terms)))
            matters = bool(country & set(self.countries)) or (
                not open_place and ("[" in here or self._place_matters("look_up", question))
            )
            asked = first_question(question, self.terms)
            out.append(
                self._order(
                    "look_up",
                    str(r["id"]),
                    asked[:110] or question[:110],
                    tell.look_up_text(r, self.name),
                    about=helps,
                    neighbours=helps,
                    search_words=[w for w in (asked, " ".join(key_words(asked, limit=7))) if w],
                    place_matters=matters,
                    here="" if open_place else without_private(here, self.terms),
                )
            )
        return out


def keep_numbers(
    work: WorkList, taken: Mapping[Literal["content", "build"], Mapping[str, str]]
) -> None:
    """Give content and build orders the numbers they have in an older book.

    Their numbers are ours (J.., H..), counted by place in the package: one new thing in the middle would move all others.
    ``taken``: for content the number of the thing -> J.., for build the name of the hint -> H.."""
    change: dict[str, str] = {}
    for kind, letter in (("content", "J"), ("build", "H")):
        old = dict(taken.get(cast(Literal["content", "build"], kind), {}))
        last = max((int(x[1:]) for x in old.values() if x[1:].isdigit()), default=0)
        for o in work.of(cast(OrderKind, kind)):
            key = o.about[0] if kind == "content" and o.about else o.name
            if key not in old:
                last += 1
                old[key] = f"{letter}{last:02d}"
            change[o.id] = old[key]
    for o in work.orders:
        o.id = change.get(o.id, o.id)
        o.neighbours = [change.get(n, n) for n in o.neighbours]


__all__ = ["fingerprint", "keep_numbers", "read_work"]
