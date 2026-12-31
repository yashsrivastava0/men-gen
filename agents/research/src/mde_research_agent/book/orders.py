"""Step 1: the package becomes a work list. One order for every feature, path and screen, one for the look, the content and
the build hints, one for every "please look this up". Pure code: the same package always gives the same orders.

The weights and word lists stand in ``data/book/orders.yaml``.
"""

from __future__ import annotations

import hashlib
import re
from collections.abc import Iterable, Sequence
from typing import Any

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.places import language_codes
from mde_research_agent.book.steering import load
from mde_research_agent.book.wording import is_open_place, names_place
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import tokens
from mde_research_agent.domain.book_run import GuessedFigure, Order, StopList
from mde_research_agent.intake.pack import SOFT, Pack, PFeature, PPath, PScreen
from mde_research_agent.intake.pack_cards import card, look_card

_WORD = re.compile(r"[^\W\d_]+")
WHOLE = ("look", "content", "hints")  # the orders that belong to the whole app
PLACED = ("content", "look_up")  # answered for the place of the app, whatever their words say


def _unique(items: Iterable[str], most: int = 0, without: str = "") -> list[str]:
    out = [x for x in dict.fromkeys(items) if x and x != without]
    return out[:most] if most else out


def _area(pack: Pack, group: str) -> str:
    return next((g.area for g in pack.groups if g.id == group), "")


def _short_name(name: str) -> bool:
    words = tokens(name)
    return len(words) <= 3 and names_refused(name, load("orders")["short_names"])


# --- which screens and paths are the main ones ----------------------------------------------------------------------
def _paths_of(pack: Pack, screen: str) -> list[PPath]:
    return [
        p for p in pack.paths if screen in p.screens or any(st.screen == screen for st in p.steps)
    ]


def first_paths(pack: Pack) -> set[str]:
    """The first path of each kind of people."""
    out = {next((p.id for p in pack.paths if w.id in p.people), "") for w in pack.people} or {
        p.id for p in pack.paths[:1]
    }
    return out - {""}


def _ordinary(pack: Pack, rec: PScreen | PFeature) -> bool:
    """Settings, help, legal pages: every app has them, and they look alike."""
    return _area(pack, rec.group) in load("orders")["short_areas"] or _short_name(rec.name)


def _is_short(pack: Pack, sc: PScreen) -> bool:
    """An ordinary screen, and a plain one that hangs on one feature that is not a must."""
    if _ordinary(pack, sc):
        return True
    features = [f for f in pack.features if f.id in sc.features]
    return len(features) == 1 and not features[0].must


def _plain_screen(pack: Pack, sc: PScreen) -> bool:
    """A screen with nothing of its own to work out: an About or a legal page, or one that shows and does nothing. A screen
    of a feature the user asked for, or that is a must, never counts as plain."""
    if any(f.must or f.mark == "said" for f in pack.features if f.id in sc.features):
        return False
    words = tokens(sc.name)
    named = len(words) <= 3 and names_refused(sc.name, load("orders")["plain_pages"])
    return bool(named) or not (sc.shows or sc.does)


def main_screens(pack: Pack) -> set[str]:
    """The bottom row and the first screen of each kind of people; then the screens that carry most of the must-have
    features and lie on most paths, until the share of the data file is reached."""
    data = load("orders")
    rule, weight = data["main_screens"], data["area_weight"]
    known = {sc.id for sc in pack.screens}
    always = {sc.id for sc in pack.screens if 1 <= sc.main_place <= 5}
    always |= {p.first_screen for p in pack.people} & known
    firsts = first_paths(pack)
    must = {f.id: f for f in pack.features if f.must}

    def score(sc: PScreen) -> int:
        carried = sum(1 for f in must.values() if f.id in sc.features or sc.id in f.screens)
        paths = _paths_of(pack, sc.id)
        if not carried or not paths:
            return 0
        first = data["first_path_weight"] if any(p.id in firsts for p in paths) else 0
        return int(carried + len(paths) + first + weight.get(_area(pack, sc.group), 0))

    most = min(
        rule["most"][pack.size], max(rule["least"], round(rule["share"] * len(pack.screens)))
    )
    others = sorted(
        (sc for sc in pack.screens if sc.id not in always and not _is_short(pack, sc)),
        key=lambda sc: (-score(sc), pack.screens.index(sc)),
    )
    room = max(0, most - len(always))
    return always | {sc.id for sc in others[:room] if score(sc) > 0}


def _on_path(f: PFeature, p: PPath) -> bool:
    people = not f.people or not p.people or bool(set(f.people) & set(p.people))
    return people and bool(set(f.screens) & {*p.screens, *(st.screen for st in p.steps)})


# --- guessed figures ------------------------------------------------------------------------------------------------
def guessed_figures(pack: Pack) -> dict[str, list[GuessedFigure]]:
    """Order id -> the figures the package only guessed. A rule goes to its first feature, else to its first screen; a guess
    that belongs to no order goes to ``content``. The same sentence as a rule and as a guess counts once."""
    known = {x.id for part in (pack.features, pack.paths, pack.screens) for x in part}
    rules = {r.id: r for r in pack.rules}
    out: dict[str, list[GuessedFigure]] = {}
    said: set[str] = set()

    def owner(numbers: Iterable[str]) -> str:
        for n in numbers:
            if n in known:
                return n
            if n in rules:
                inside = [x for x in (*rules[n].features, *rules[n].screens) if x in known]
                if inside:
                    return inside[0]
        return "content"

    def add(number: str, text: str, home: str) -> None:
        key = " ".join(tokens(text))
        if key and key not in said:
            said.add(key)
            out.setdefault(home, []).append(GuessedFigure(number=number, text=text))

    figures = {" ".join(tokens(a.text)) for a in pack.assumed if a.figure}
    for r in pack.rules:
        if r.mark in SOFT and (r.figures or " ".join(tokens(r.text)) in figures):
            add(r.id, r.text, owner([r.id]))
    for a in pack.assumed:
        if a.figure:
            add(a.id, a.text, owner(a.about))
    return out


# --- stamps ----------------------------------------------------------------------------------------------------------
def _one_line(pack: Pack, number: str) -> str:
    """What another record says about itself, without the numbers it points to: they may change without changing this."""
    rec = pack.find(number)
    if rec is None:
        return ""
    more = getattr(rec, "sentence", None) or getattr(rec, "purpose", None)
    details = "; ".join(getattr(rec, "details", ()))
    return f"{number}: {pack.name_of(number)}. {more.text if more else ''} {details}".strip()


def _stamp(*texts: str) -> str:
    return hashlib.sha256("\n\x00".join(texts).encode("utf-8")).hexdigest()[:16]


def _pointed(rec: Any) -> list[str]:
    names = (
        "people", "rules", "screens", "remembers", "needs", "leads_to", "comes_from", "features", "helps",
    )  # fmt: skip
    out = [n for name in names for n in getattr(rec, name, ())]
    if isinstance(rec, PScreen):
        out += [a.to for a in rec.does]
    if isinstance(rec, PPath):
        out += [st.screen for st in rec.steps]
    return _unique(out)


def _stamp_of(pack: Pack, number: str, *more: str) -> str:
    rec = pack.find(number)
    return _stamp(card(pack, number), *(_one_line(pack, n) for n in _pointed(rec)), *more)


# A whole stamp is "text-languages-place": what the package says about the order, the languages of the app, and its place
# where that counts.
def _languages(ctx: BookContext) -> str:
    """The languages in their order, the first one leads. Our list does not know every language: of those it lacks the names
    count, words with a capital letter, and without any known one the whole sentence."""
    text = ctx.pack.app.languages.text
    names = {w for w in _WORD.findall(text) if w[:1].isupper() and len(w) > 2}
    more = sorted(w.casefold() for w in names if not language_codes(w))
    return " ".join((*ctx.languages, *more) if ctx.languages else tokens(text))


def _place(ctx: BookContext) -> str:
    """The words of the place, whatever their order. No list of words decides here: a longer list is no other place."""
    place = ctx.pack.app.place
    return " ".join(sorted(set(tokens(place.text)))) if place.mark != "open" else ""


def stamp_of_today(old: str, now: str, *, languages: bool, place: bool) -> str:
    """An old stamp that holds only the text part gets the other parts of ``now``, where languages and place are the same."""
    if "-" in old:
        return old
    parts = zip(now.split("-")[1:], (languages, place), strict=False)
    return "-".join((old, *(part if same else "other" for part, same in parts)))


# --- the orders ------------------------------------------------------------------------------------------------------
class _Maker:
    def __init__(self, ctx: BookContext) -> None:
        self.ctx, self.pack = ctx, ctx.pack
        self.language = ctx.pack.language or "en"
        self.most = int(load("orders")["neighbours"])
        self.main = main_screens(ctx.pack)
        self.first = first_paths(ctx.pack)
        self.guesses = guessed_figures(ctx.pack)
        self.languages, self.place = _stamp(_languages(ctx))[:8], _stamp(_place(ctx))[:8]

    def order(self, id: str, kind: Any, name: str, **more: Any) -> Order:
        guesses = self.guesses.get(id, [])
        o = Order(id=id, kind=kind, name=name, guesses=guesses, **more)
        words = " ".join((name, o.in_short, *(g.text for g in guesses)))
        if kind != "look_up" and names_place(words, self.language):
            o.place_matters = True
        placed = o.place_matters or (kind in PLACED and o.depth != "short")
        o.stamp = "-".join((o.stamp, self.languages, *((self.place,) if placed else ())))
        return o

    def feature(self, f: PFeature) -> Order:
        pack = self.pack
        paths = [p.id for p in pack.paths if _on_path(f, p)]
        short = _ordinary(pack, f) and not f.must and f.mark != "said"
        return self.order(
            f.id, "feature", f.name,
            in_short=f.sentence.text, must=f.must,
            depth="short" if short else "full",
            neighbours=_unique((*f.screens, *f.needs, *f.leads_to, *paths), self.most, f.id),
            people=list(f.people), rank=0 if f.must else 4 if short else 3,
            stamp=_stamp_of(pack, f.id),
        )  # fmt: skip

    def path(self, p: PPath) -> Order:
        carried = [f for f in self.pack.features if _on_path(f, p)]
        main = any(f.must for f in carried)
        screens = _unique((*p.screens, *(st.screen for st in p.steps)))
        words = "; ".join(st.text for st in p.steps[:2])
        return self.order(
            p.id, "path", p.name,
            in_short=words, must=main, main=main,
            neighbours=_unique((*screens, *(f.id for f in carried if f.must)), self.most),
            people=list(p.people), rank=0 if p.id in self.first else 1 if main else 3,
            stamp=_stamp_of(self.pack, p.id),
        )  # fmt: skip

    def screen(self, sc: PScreen) -> Order:
        pack, main = self.pack, sc.id in self.main
        must = any(f.must for f in pack.features if f.id in sc.features)
        short = _plain_screen(pack, sc)
        screens = {x.id for x in pack.screens}
        near = (
            *sc.features, *(n for n in sc.comes_from if n in screens),
            *(a.to for a in sc.does if a.to in screens), *(p.id for p in _paths_of(pack, sc.id)),
        )  # fmt: skip
        return self.order(
            sc.id, "screen", sc.name,
            in_short=sc.purpose.text, must=must and not short, main=main,
            depth="short" if short else "full", neighbours=_unique(near, self.most, sc.id),
            people=list(sc.people), rank=4 if short else 0 if main else 2 if must else 3,
            stamp=_stamp_of(pack, sc.id),
        )  # fmt: skip

    def whole(self) -> list[Order]:
        pack, main = self.pack, [sc.id for sc in self.pack.screens if sc.id in self.main]
        things = [t.id for t in pack.things]
        lk = pack.look
        looks = "; ".join(x for x in (lk.style.label, lk.colours.label, lk.main_screen.label) if x)
        everything = "\n".join(_one_line(pack, x.id) for x in (*pack.features, *pack.screens))
        return [
            self.order("look", "look", "The look of the app", in_short=looks, rank=2,
                       neighbours=_unique(main, self.most), stamp=_stamp(look_card(pack))),
            self.order("content", "content", "Real content", rank=2,
                       in_short="; ".join(t.name for t in pack.things),
                       neighbours=_unique((*things, *main), self.most),
                       stamp=_stamp(*(card(pack, t) for t in things), pack.pretend_world.text)),
            self.order("hints", "hints", "Special parts to build", rank=2,
                       in_short="; ".join(s.name for s in pack.services),
                       neighbours=_unique(main, self.most),
                       stamp=_stamp(everything, *(f"{s.name} {s.used_for}" for s in pack.services),
                                    *(x.text for x in pack.offline))),
        ]  # fmt: skip

    def look_ups(self) -> list[Order]:
        own = {
            lu.id for lu in self.pack.look_ups
        }  # the others are answered for the place of the app
        return [
            self.order(
                lu.id, "look_up", lu.question, rank=1,
                neighbours=_unique(lu.helps, self.most), depth="full" if lu.id in own else "short",
                place_matters=(
                    not is_open_place(lu.here) if lu.id in own
                    else names_place(lu.question, self.language)
                ),
                stamp=_stamp_of(self.pack, lu.id),
            )
            for lu in self.pack.asked()
        ]  # fmt: skip


def make_orders(ctx: BookContext) -> tuple[list[Order], StopList]:
    """The work list and the stop-list. ``ctx.only`` keeps only the orders it names."""
    pack, make = ctx.pack, _Maker(ctx)
    orders = [
        *(make.feature(f) for f in pack.features),
        *(make.path(p) for p in pack.paths),
        *(make.screen(sc) for sc in pack.screens),
        *make.whole(),
        *make.look_ups(),
    ]
    if ctx.only:
        orders = [o for o in orders if o.id in ctx.only]
    left_out = [t["name"] for t in load("orders")["left_out"]]
    return orders, StopList(refused=list(pack.refused()), left_out=left_out)


def areas_of(orders: Sequence[Order]) -> list[list[Order]]:
    """The one place where a large app will be cut into areas, each worked through on its own. Today everything is one
    area; a large app has its own, higher ceilings (``limits.limits_for``)."""
    return [list(orders)]
