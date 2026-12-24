"""What code does after the one repair, so that the package always holds together (prompt 14, 3.6). Nothing here writes a
better text than the model; it closes holes: a missing way becomes a button, a line nobody wrote comes from the floor
(marked as ours), a sentence of the person that no line rests on becomes a rule in their own words, an invented business
fact becomes open, something refused is taken out, and what only the person can settle becomes an open point. Whatever
is still wrong afterwards is reported as a finding, never hidden."""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Mapping
from itertools import pairwise
from typing import Any, get_args

from mde_compass.calls.write_package.fallback import wire_fallback as write_floor
from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    CheckOption,
    FeatureCard,
    Line,
    LookPick,
    Marked,
    NoKind,
    NotIncluded,
    OpenPoint,
    Rule,
    UserWords,
)
from mde_compass.engine.package_answers import already_answered, as_said, is_heading
from mde_compass.engine.package_checks import (
    NEEDED_FEATURE_LINES,
    Buttons,
    forbidden,
    has_button,
    run_checks,
)
from mde_compass.engine.package_frame import MAX_EXPENSIVE
from mde_compass.engine.package_links import (
    OFFLINE,
    button_name,
    home_screen,
    links_of,
    long_id,
    places,
    records,
    used_words,
    walk,
    way_on,
)
from mde_compass.engine.package_merge import (
    Merger,
    as_one,
    drop_lost_ids,
    figures_of,
    put_lines,
    settle,
)
from mde_compass.engine.package_slices import Background, cut, slice_input
from mde_compass.engine.package_text import terms
from mde_compass.engine.package_words import (
    business_facts,
    fold,
    numbers_in,
    shared,
    telling,
    was_said,
)

SAME_MATTER = 3  # so many telling words in common: a rule speaks about what was asked
OWN_WORDS = "own_words"  # the line of the look that holds the person's own sentences
_USER_WORD = re.compile(r"\bU\d{1,3}\b")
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


def keep_decided(
    package: AppPackage,
    decided: Iterable[tuple[str, str]],
    ids: IdLedger,
    known: Mapping[str, str] | None = None,
) -> dict[str, str]:
    """What the person left to us stands in the package with what we took, and says that they left it to us. The rule
    that says it already gets that reason; without one the question and what we took become a rule. Twice is once:
    ``known`` is what an earlier call returned (question -> its rule), and a rule that was written better since then
    is still the one."""
    left = _t(package)("reason.left_to_us")
    out: dict[str, str] = {}
    for asked, taken in decided:
        question, choice = " ".join(asked.split()), " ".join(taken.split())
        before = next((r for r in package.rules if r.id == (known or {}).get(question)), None)
        if before is not None:
            out[question] = before.id
            _left_to_us(before, left)
            continue
        told = (r for r in package.rules if r.mark == "said" or r.reason.startswith(left))
        if not choice or any(fold(choice) in fold(r.text) for r in told):
            continue
        rule = _rule_that_says(package, question, choice)
        if rule is None:
            full = f"{question} {choice}".strip()
            home = home_screen(package)
            on = best_features(package, full) or (home.features[:1] if home else [])
            rule = Rule(id=ids.allocate("RUL"), text=full, figures=figures_of(choice), features=on)
            package.rules.append(rule)
        out[question] = rule.id
        _left_to_us(rule, left)
    settle(package)
    return out


def _left_to_us(rule: Rule, left: str) -> None:
    if not rule.reason.startswith(left):
        rule.reason = f"{left}; {rule.reason}" if rule.reason else left
        rule.mark, rule.words = "guess", []


def _rule_that_says(package: AppPackage, question: str, choice: str) -> Rule | None:
    """Our rule about the same matter that says what we took: it has the numbers and at least half the telling words
    of the choice, and three of the choice and the question together. A rule in their words is about something else:
    this they have left to us."""
    wanted, both = terms(choice), terms(f"{question} {choice}")
    best: tuple[int, Rule | None] = (0, None)
    for rule in [r for r in package.rules if r.mark != "said"]:
        have = terms(f"{rule.text} {rule.exceptions}")
        same = len(have & both)
        half = 2 * len(have & wanted) >= len(wanted)
        if half and same >= SAME_MATTER and numbers_in(choice) <= numbers_in(rule.text):
            best = max(best, (same, rule), key=lambda x: x[0])
    return best[1]


def take_out_refused(package: AppPackage, ids: IdLedger) -> None:
    """A line, a rule or a message that brings back something refused goes; where it is the thing itself, we ask."""
    t = _t(package)
    for gone in forbidden(package):
        entry = gone.entry
        package.rules = [r for r in package.rules if r.mark == "said" or not gone.is_in(r.text)]
        package.messages = [m for m in package.messages if not gone.is_in(m.text)]
        for record in [*package.features, *package.screens, *package.paths]:
            for line in list(record.lines):
                named = line.kind == "action" and gone.is_in(button_name(line), name=True)
                if line.kind == "not_part" or line.mark == "said":
                    continue
                if not named and not gone.is_in(line.text):
                    continue
                others = [x for x in record.lines if x.kind == line.kind and x is not line]
                if others or line.kind not in _KEEP_LINES:
                    record.lines.remove(line)
        for thing in package.things:
            thing.details = [d for d in thing.details if not gone.is_in(d)] or thing.details
        for f in package.features:
            if gone.is_in(f.name, name=True):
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
    sentences = [as_said(w) for w in package.user_words]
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
    """The features a sentence speaks about, by the words they share; none when nothing fits. A word of the name says
    the most; a line that rests on the person's words says more than a usual one of ours."""
    wanted = telling(text)
    scores: list[tuple[int, str]] = []
    for f in package.features:
        name = telling(f.name)
        lines = [x for x in f.lines if x.kind in ("sentence", "does")]
        said = {w for x in lines if x.mark == "said" for w in telling(x.text)}
        ours = {w for x in lines for w in telling(x.text)}
        scores.append((sum(3 * (w in name) or 2 * (w in said) or w in ours for w in wanted), f.id))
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
    said = {w.id: as_said(w) for w in package.user_words}
    look = package.look
    picks = (look.style, look.colours, look.main_screen, look.liked_app)
    out = {w for x in (*package.not_included, *picks, *package.people) for w in x.words}
    out |= {w for g in package.groups if g.answer != "in" for w in g.words}
    out |= {w.id for w in package.user_words if _on_the_card(package, w)}
    for path in package.paths:  # a path tells its sentence in its name and its steps
        told = " ".join([path.name, *(s.action for s in path.steps)])
        out |= {w for w in path.words if shared(told, said.get(w, ""))}
    for place in places(package):
        if place.kind == "name":
            continue
        for w in place.words:
            words = said.get(w, "")
            repeated = (
                f" {fold(place.text)} " in f" {fold(words)} "
            )  # also a word as short as "map"
            if repeated or shared(place.text, words) or numbers_in(place.text) & numbers_in(words):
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
        if w.id in used or is_heading(w.answer):
            continue
        if w.id in look_words:
            say_in_look(package, " ".join(w.answer.split()), w.id)
            continue
        features = [f.id for f in package.features if w.id in f.words]
        features = features or best_features(package, as_said(w))
        if not features:
            home = home_screen(package)
            features = list(home.features[:1]) if home else []
        text = as_said(w)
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


def say_in_look(package: AppPackage, text: str, word: str) -> None:
    """A sentence of the person about the look, word for word: all of them stand in one line."""
    line = Line(kind=OWN_WORDS, text=text, mark="said", words=[word])
    have = [x for x in package.look.lines if x.kind == OWN_WORDS]
    put_lines(package.look, OWN_WORDS, [as_one([*have, line])])


def add_ways(package: AppPackage) -> None:
    """A step of a path without a button gets one; a screen nobody reaches gets a way from the first screen."""
    t = _t(package)
    screens = {s.id: s for s in package.screens}
    for path in package.paths:
        for n, (a, b) in enumerate(pairwise(path.steps)):
            if way_on(links_of(package), path, n):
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
            home.lines.append(_button(package, s.name, s.id))


def add_buttons(package: AppPackage, buttons: Buttons) -> None:
    """A button the plan put on a screen and nobody wrote there: a feature written elsewhere names it."""
    for s in package.screens:
        for label, to in buttons.get(s.id, ()):
            if not has_button(s, label, to):
                s.lines.append(_button(package, label, to, stays=to == s.id))


def _button(package: AppPackage, name: str, to: str, *, stays: bool = False) -> Line:
    t = _t(package)
    text = t("fill.stays" if stays else "fill.opens")
    return Line(kind="action", case=name, text=text, to=to, mark="guess", reason=t("reason.button"))


# ------------------------------------------------------------------------------- what the second reading found


def _items(package: AppPackage, target: str) -> list[Marked]:
    """Everything in a record, or in a part without records, that says where it comes from. What the person tapped
    on a card is theirs whatever the second reader thinks of it."""
    if target == OFFLINE:
        return list(package.offline)
    found: Any = records(package).get(target) or getattr(package, target, None)
    if (
        found is None
        or isinstance(found, list)
        or (isinstance(found, NotIncluded) and found.feature)
    ):
        return []
    inside = [
        x
        for _, value in walk(found)
        for x in (value if isinstance(value, list) else [value])
        if isinstance(x, Marked) and not isinstance(x, LookPick)
    ]
    return [*([found] if isinstance(found, Marked) else []), *inside]


def _says(item: Marked) -> str:
    return " ".join(str(getattr(item, key, "")) for key in ("name", "what", "case", "text", "how"))


def take_back(package: AppPackage, targets: Iterable[str], text: str) -> set[str]:
    """Something stands there as said that the person did not say: from now on it is ours, and says so. Meant are the
    lines that have next to nothing in common with the sentence they rest on; when the finding names the sentence, at
    least the one that has the least. Returns the records in which a mark changed."""
    t = _t(package)
    said = {w.id: as_said(w) for w in package.user_words}
    named = {long_id(x) for x in _USER_WORD.findall(text)} & set(said)
    found: list[tuple[int, str, Marked]] = []
    for target, item in ((i, x) for i in dict.fromkeys(targets) for x in _items(package, i)):
        rests_on = [w for w in item.words if w in (named or said)]
        if item.mark == "said" and rests_on:
            alike_words = shared(_says(item), " ".join(said[w] for w in rests_on))
            found.append((alike_words, target, item))
    limit = max(1, min((n for n, _, _ in found), default=0)) if named else 1
    wrong = [(target, item) for n, target, item in found if n <= limit]
    for _, item in wrong:
        item.words = [w for w in item.words if named and w not in named]
        if item.words:
            continue
        item.mark, item.reason = "guess", t("reason.never_said")
        if isinstance(item, NotIncluded):
            item.quote = ""
            item.kind = "offered" if item.kind == "refused" else item.kind
    return {target for target, _ in wrong}


def change_kind(package: AppPackage, targets: Iterable[str], text: str, fix: str) -> list[str]:
    """What is left out stands under the wrong kind: the finding names the kind it has, and its repair one other. What
    the person decided on the card stays as they decided it. Returns the entries that changed."""
    t = _t(package)

    def named(where: str) -> set[NoKind]:
        folded = f" {fold(where)} "
        return {
            k
            for k in get_args(NoKind)
            if f" {k} " in folded or f" {fold(t(f'kind.{k}'))} " in folded
        }

    changed: list[str] = []
    for n in package.not_included:
        other = named(fix) - {n.kind}
        if n.id not in set(targets) or n.feature or len(other) != 1 or n.kind not in named(text):
            continue
        kind = other.pop()
        if kind != "refused" or n.words:  # nobody said no to something without their sentence
            n.kind = kind
            changed.append(n.id)
    return changed


def close_holes(
    package: AppPackage,
    ids: IdLedger,
    *,
    things: Mapping[str, tuple[str, bool]],
    look_words: frozenset[str] = frozenset(),
    buttons: Buttons | None = None,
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
    add_buttons(package, buttons or {})
    add_ways(package)
    drop_lost_ids(package)
    settle(package)
    return filled


__all__ = [
    "add_buttons",
    "add_point",
    "add_ways",
    "ask_needs",
    "best_features",
    "change_kind",
    "close_holes",
    "fill_missing",
    "keep_decided",
    "open_invented",
    "place_words",
    "say_in_look",
    "take_back",
    "take_out_refused",
]
