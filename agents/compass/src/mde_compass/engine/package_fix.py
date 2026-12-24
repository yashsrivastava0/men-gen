"""What code does after the one repair, so that the package always holds together (prompt 14, 3.6). Nothing here writes a
better text than the model; it closes holes: a missing way becomes a button, a line nobody wrote comes from the floor
(marked as ours), a sentence of the person that no line rests on becomes a rule in their own words, an invented business
fact becomes open, something refused is taken out, and what only the person can settle becomes an open point. Whatever
is still wrong afterwards is reported as a finding, never hidden."""

from __future__ import annotations

from collections.abc import Callable, Mapping

from mde_compass.calls.write_package.fallback import wire_fallback as write_floor
from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    CheckOption,
    FeatureCard,
    Line,
    NotIncluded,
    OpenPoint,
    Rule,
    UserWords,
)
from mde_compass.engine.package_answers import already_answered
from mde_compass.engine.package_checks import NEEDED_FEATURE_LINES, run_checks
from mde_compass.engine.package_frame import MAX_EXPENSIVE
from mde_compass.engine.package_links import (
    home_screen,
    links_of,
    places,
    records,
    used_words,
)
from mde_compass.engine.package_merge import (
    Merger,
    drop_lost_ids,
    figures_of,
    settle,
)
from mde_compass.engine.package_slices import Background, cut, slice_input
from mde_compass.engine.package_words import (
    business_facts,
    fold,
    names_it,
    numbers_in,
    shared,
    was_said,
)

_KEEP_LINES = ("sentence", "why", "starts", "sees", "does", "done_when", "purpose")


def _t(package: AppPackage) -> Callable[..., str]:
    t = load_catalog().t
    return lambda key, **values: t(f"package.{key}", package.language, **values)


CARD_ROWS = 3  # an answer that names so many features is the feature card


def add_point(
    package: AppPackage,
    ids: IdLedger,
    question: str,
    options: list[tuple[str, str]],
    *,
    targets: list[str],
    safe: str,
    expensive: bool,
    source: str = "check",
) -> OpenPoint | None:
    """One more open point, once. The page shows at most five expensive ones, so the rest is not called expensive."""
    if any(o.question == question for o in package.open_points):
        return None
    if source == "reading" and already_answered(question, package.user_words):
        return None
    have = sum(1 for o in package.open_points if o.expensive and not o.answer)
    point = OpenPoint(
        id=ids.allocate("CHK"),
        question=question,
        options=[CheckOption(text=a, changes=b) for a, b in options],
        safe=safe,
        expensive=expensive and have < MAX_EXPENSIVE,
        targets=[t for t in targets if t in records(package)],
        mark="open",
        source=source,  # pyright: ignore[reportArgumentType]
    )
    package.open_points.append(point)
    return point


def fill_missing(
    package: AppPackage, ids: IdLedger, things: Mapping[str, tuple[str, bool]]
) -> set[str]:
    """Every kind of line nobody wrote, from the floor of the write call. Returns the records that needed it."""
    background = Background(things=things)
    merger = Merger(package, ids)
    for piece in cut(package, things):
        floor = write_floor(slice_input(package, piece, background, current=True))
        # a kind a writer left out on purpose ("does not apply") is not filled with a general sentence
        floor.lines = [
            x for x in floor.lines if not x.of.startswith("FTR-") or x.kind in NEEDED_FEATURE_LINES
        ]
        merger.merge(floor, piece.allowed)
    return merger.changed


def take_out_refused(package: AppPackage, ids: IdLedger) -> None:
    """A line, a rule or a message that brings back something refused goes; where it is the thing itself, we ask."""
    t = _t(package)
    for entry in [n for n in package.not_included if n.kind == "refused"]:
        names = (entry.what, *entry.also_called)
        package.rules = [
            r for r in package.rules if r.mark == "said" or not names_it(r.text, names)
        ]
        package.messages = [m for m in package.messages if not names_it(m.text, names)]
        for record in [*package.features, *package.screens, *package.paths]:
            for line in list(record.lines):
                if line.kind == "not_part" or line.mark == "said" or not names_it(line.text, names):
                    continue
                others = [x for x in record.lines if x.kind == line.kind and x is not line]
                if others or line.kind not in _KEEP_LINES:
                    record.lines.remove(line)
        for thing in package.things:
            thing.details = [d for d in thing.details if not names_it(d, names)] or thing.details
        for f in package.features:
            if names_it(f.name, names):
                add_point(
                    package,
                    ids,
                    t("ask.refused", what=entry.what, where=f.name),
                    [(t("ask.take_out"), ""), (t("ask.keep_there"), "")],
                    targets=[f.id],
                    safe=t("ask.take_out"),
                    expensive=True,
                )
    drop_lost_ids(package)


def ask_needs(package: AppPackage, ids: IdLedger) -> None:
    """A feature that needs what the person left out: only they can decide what happens to it."""
    t = _t(package)
    out = {n.feature: n.what for n in package.not_included if n.feature}
    for f in package.features:
        for other in [x for x in f.needs if x in out]:
            add_point(
                package,
                ids,
                t("ask.needs", feature=f.name, other=out[other]),
                [
                    (t("ask.leave_both", feature=f.name), ""),
                    (t("ask.keep_simple", feature=f.name), ""),
                ],
                targets=[f.id],
                safe=t("ask.keep_simple", feature=f.name),
                expensive=True,
            )
        f.needs = [x for x in f.needs if x not in out]
        f.leads_to = [x for x in f.leads_to if x not in out]


def open_invented(package: AppPackage, ids: IdLedger) -> None:
    """A business fact the person never said: it stays only as a stand-in, marked open, and we ask."""
    t = _t(package)
    sentences = [f"{w.asked} {w.answer}" for w in package.user_words]
    for place in list(places(package)):
        if place.mark == "open" or place.target.startswith("NIN-"):
            continue
        if all(was_said(fact, sentences) for fact in business_facts(place.text)):
            continue
        setattr(place.item, place.mark_attr, "open")
        if hasattr(place.item, "reason"):
            place.item.reason = t("reason.you_tell_us")
        add_point(
            package,
            ids,
            t("ask.business_fact", text=place.text),
            [(t("ask.right"), ""), (t("ask.leave_open"), "")],
            targets=[place.target],
            safe=t("ask.leave_open"),
            expensive=False,
        )


def best_features(package: AppPackage, text: str) -> list[str]:
    """The features a sentence speaks about, by the words they share; none when nothing fits."""
    scores: list[tuple[int, str]] = []
    for f in package.features:
        about = " ".join([f.name, *(x.text for x in f.lines if x.kind in ("sentence", "does"))])
        scores.append((shared(text, about), f.id))
    top = max((n for n, _ in scores), default=0)
    return [i for n, i in scores if n == top][:2] if top else []


def _on_the_card(package: AppPackage, w: UserWords) -> list[FeatureCard | NotIncluded]:
    """What the answer of the feature card names, each of which stands in the package with its decision; none when the
    sentence is something else."""
    if not w.asked:
        return []
    answer = f" {fold(w.answer)} "
    named = [f for f in package.features if f" {fold(f.name)} " in answer]
    left = [n for n in package.not_included if f" {fold(n.what)} " in answer]
    return [*named, *left] if len(named) + len(left) >= CARD_ROWS else []


def placed_words(package: AppPackage) -> set[str]:
    """The sentences that some line really repeats: it rests on them and shares a word or a number with them. A feature
    that only carries the number of a sentence in its heading does not say what the sentence says."""
    said = {w.id: f"{w.asked} {w.answer}" for w in package.user_words}
    look = package.look
    picks = (look.style, look.colours, look.main_screen, look.liked_app)
    out = {w for x in (*package.not_included, *picks, *package.people) for w in x.words}
    out |= {w for g in package.groups if g.answer != "in" for w in g.words}
    out |= {w.id for w in package.user_words if _on_the_card(package, w)}
    for place in places(package):
        if place.kind == "name":
            continue
        for w in place.words:
            words = said.get(w, "")
            if shared(place.text, words) or numbers_in(place.text) & numbers_in(words):
                out.add(w)
    return out


def place_words(package: AppPackage, look_words: frozenset[str], ids: IdLedger) -> None:
    """Every sentence of the person that no line rests on stands in the package word for word: about the look in the
    look, everything else as a rule of the features it speaks about."""
    cited = used_words(package)
    for w in package.user_words:
        for item in _on_the_card(package, w) if w.id not in cited else []:
            item.words.append(w.id)
    used = placed_words(package)
    for w in package.user_words:
        if w.id in used:
            continue
        if w.id in look_words:
            package.look.lines.append(
                Line(kind="words", text=" ".join(w.answer.split()), mark="said", words=[w.id])
            )
            continue
        features = [f.id for f in package.features if w.id in f.words]
        features = features or best_features(package, f"{w.asked} {w.answer}")
        if not features:
            home = home_screen(package)
            features = list(home.features[:1]) if home else []
        text = _as_said(w)
        package.rules.append(
            Rule(
                id=ids.allocate("RUL"),
                text=text,
                figures=figures_of(text),
                features=features,
                mark="said",
                words=[w.id],
            )
        )


def _as_said(w: UserWords) -> str:
    """The sentence as it is; an answer only makes sense behind its question."""
    return " ".join(f"{w.asked} {w.answer}".split())


def add_ways(package: AppPackage) -> None:
    """A step of a path without a button gets one; a screen nobody reaches gets a way from the first screen."""
    t = _t(package)
    screens = {s.id: s for s in package.screens}
    for path in package.paths:
        for a, b in zip(path.steps, path.steps[1:], strict=False):
            at = links_of(package)
            other = {w.kind for w in at.ways_to.get(b.screen, [])}
            if a.screen == b.screen or b.screen in at.leads_to.get(a.screen, []):
                continue
            if other & {"main_place", "message", "outside"}:
                continue
            text = a.action or screens[b.screen].name
            reason = t("reason.from_path", path=path.name)
            screens[a.screen].lines.append(
                Line(kind="action", text=text, to=b.screen, mark="guess", reason=reason)
            )
    home = home_screen(package)
    at = links_of(package)
    for s in package.screens:
        if home is not None and s.id != home.id and not at.ways_to.get(s.id):
            reason = t("reason.not_given")
            home.lines.append(
                Line(kind="action", text=s.name, to=s.id, mark="guess", reason=reason)
            )


def close_holes(
    package: AppPackage,
    ids: IdLedger,
    *,
    things: Mapping[str, tuple[str, bool]],
    look_words: frozenset[str] = frozenset(),
) -> set[str]:
    """All of it, in an order in which nothing opens a hole that was closed before. Returns the records whose lines
    had to come from the floor."""
    take_out_refused(package, ids)
    ask_needs(package, ids)
    lives = dict(things)
    for f in run_checks(package):
        if f.code == "thing_without_life":
            lives.update({i: (things.get(i, ("", True))[0], True) for i in f.targets})
    filled = fill_missing(package, ids, lives)
    package.messages = [m for m in package.messages if m.text and m.when]
    open_invented(package, ids)
    place_words(package, look_words, ids)
    add_ways(package)
    drop_lost_ids(package)
    settle(package)
    return filled


__all__ = [
    "add_point",
    "add_ways",
    "ask_needs",
    "best_features",
    "close_holes",
    "fill_missing",
    "open_invented",
    "place_words",
    "take_out_refused",
]
