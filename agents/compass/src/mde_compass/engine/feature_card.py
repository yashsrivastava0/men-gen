"""The feature card (D-285): one question about all features, and what its answer decides.

The model proposes the lines for THIS idea; code makes the card and reads the answer, no model has a say there:

* the person's own features are always on it and always ``first``; what they refused, and what cannot be built, is not;
* every line ends in exactly one place: the first version (``Package.features``) or a record of what is not included,
  with the right kind. An untouched line nobody ticked was ``not_picked``, which is no refusal (CMP-18); taking a tick away
  or writing "no ..." is one, with the person's words;
* "you decide" takes what was chosen beforehand, marked ``usual`` and never ``said``.

For the caller::

    out, used_fallback = await propose_features(ports, ctx, inp)
    card = build_features_card(out, inp, card_id="Q-001")
    outcome = apply_features_answer(package, card, value, custom_text=words)
    value = slot_value(package)          # what the slot scope.features holds: nothing is lost

Pure, but for the one call through the port.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

import yaml
from pydantic import JsonValue

from mde_compass.catalog.loader import Catalog
from mde_compass.domain.cards import Card, CardOption, CustomInput
from mde_compass.domain.package import (
    FeatureCard,
    FeatureChoice,
    FeatureGroupRecord,
    Line,
    Mark,
    NotIncluded,
    NotIncludedKind,
    Package,
    UserWords,
)
from mde_compass.engine import quotes
from mde_compass.engine.feature_wire import (
    AreaIn,
    FeatureGroupOut,
    FeatureOut,
    FeaturesInput,
    FeaturesOutput,
)
from mde_compass.engine.ports import Ports, TurnContext
from mde_compass.engine.terms import extract_terms, jaccard, stem, tokenize
from mde_compass.safety.screen import declined_category

FEATURES_NEEDS = ("scope.features", "scope.priority")
MAX_LINES = 25
MAX_OWN = 20  # a long list of the person's own leaves room for a few usual lines
NAME_CHARS, LINE_CHARS = 60, 120
MAX_SHORT_LATER = 3
MAX_NAME_WORDS, MAX_LATER_WORDS = 6, 12  # longer is a sentence about something, not a name
MAIN_AREA = "main_thing"
MUST_AREAS = (MAIN_AREA, "getting_in")
CATALOG = Path(__file__).resolve().parents[1] / "catalog"
_BREAK = re.compile(r"[.,;:!?\n।]+")


# ------------------------------------------------------------------------------------------------------ the data files
@lru_cache(maxsize=1)
def _data() -> dict[str, Any]:
    return yaml.safe_load((CATALOG / "feature_card.yaml").read_text(encoding="utf-8"))


@lru_cache(maxsize=1)
def _areas() -> tuple[dict[str, Any], ...]:
    raw = yaml.safe_load((CATALOG / "package_areas.yaml").read_text(encoding="utf-8"))
    return tuple(raw["areas"])


def _in(entry: Mapping[str, str], language: str) -> str:
    return entry.get(language) or entry["en"]


def text(key: str, language: str, **values: object) -> str:
    return _in(_data()["texts"][key], language).format(**values)


def area_ids() -> list[str]:
    return [a["id"] for a in _areas()]


def areas_in(language: str) -> list[AreaIn]:
    return [AreaIn(id=a["id"], label=_in(a["label"], language), means=a["means"]) for a in _areas()]


# ------------------------------------------------------------------------------------------------- when names are the same
def key(name: str) -> str:
    return " ".join(tokenize(name))


def _content(name: str) -> frozenset[str]:
    return frozenset(stem(t) for t in (extract_terms(name) or tokenize(name)))


def same_feature(a: str, b: str) -> bool:
    """The same thing under nearly the same name. "Chat" and "Video chat" are two things."""
    return key(a) == key(b) or jaccard(_content(a), _content(b)) > 0.5


def is_refused(name: str, refused: Iterable[str]) -> bool:
    """A refusal covers everything it names: "no video" takes "Video calls" away, "no video calls" does not take
    "Calls" away."""
    have = _content(name)
    return any((no := _content(r)) and no <= have for r in refused)


def _words(name: str) -> frozenset[str]:
    return frozenset(w for entry in _data()[name] for w in tokenize(entry))


def refusals_in(text_: str) -> list[str]:
    """The parts of what the person wrote that say no to something, word for word."""
    breaks = {w.casefold() for w in _data()["breaks"]}
    out: list[str] = []
    for sentence in _BREAK.split(text_):
        part: list[str] = []
        for word in [*sentence.split(), None]:
            if word is not None and word.casefold() not in breaks:
                part.append(word)
                continue
            if set(tokenize(" ".join(part))) & _words("no_words"):
                out.append(" ".join(part))
            part = []
    return out


def leaves_all_to_us(text_: str) -> bool:
    """Did the person say that we should decide everything?"""
    said = f" {' '.join(tokenize(text_))} "
    return any(f" {' '.join(tokenize(p))} " in said for p in _data()["decide_all"])


def _says_no_to(part: str, name: str) -> bool:
    """Is this part about nothing but the line? "No video" is; "no video before the first meeting" is a rule."""
    empty = _words("no_words") | _words("filler_words")
    left = frozenset(stem(t) for t in tokenize(part) if t not in empty)
    return bool(left) and left <= {stem(t) for t in tokenize(name)}


def left_out_by(part: str) -> str:
    """What a sentence part with a no in it leaves out ("Never the exact place" -> "The exact place"), or "" when it is a
    rule or says nothing by itself."""
    words = tokenize(part)
    if set(words) & _words("rule_words") or any(w.isdigit() for w in words):
        return ""
    empty = _words("no_words")
    kept = [w for w in part.split() if not set(tokenize(w)) & empty]
    if not set(tokenize(" ".join(kept))) - _words("filler_words"):
        return ""
    what = " ".join(kept).strip()
    return what[:1].upper() + what[1:]


def names_left_out(said: str) -> list[str]:
    """What a sentence of a document leaves out, name by name: "The app has no chat, no payments" is two. Empty when it
    is a rule or cannot be told apart: then the sentence stays whole."""
    names: list[str] = []
    for part in refusals_in(said):
        row = part.split()
        at = next(i for i, w in enumerate(row) if set(tokenize(w)) & _words("no_words"))
        tail = [w.strip(".,;:!?।") for w in row[at + 1 :]]
        while tail and set(tokenize(tail[0])) <= _words("filler_words"):
            tail = tail[1:]
        if any(set(tokenize(w)) & _words("rule_words") or w.isdigit() for w in tail):
            return []
        name = " ".join(tail) if tail else left_out_by(part)
        if not name or len(name.split()) > MAX_NAME_WORDS:
            return []
        names.append(name[:1].upper() + name[1:])
    return names


def later_in(said: str) -> list[str]:
    """What a document wants "maybe later": the thing without these words."""
    out: list[str] = []
    for sentence in _BREAK.split(said):
        row = tokenize(sentence)
        cues = [*_data()["later_cues"]]
        if len(row) <= MAX_SHORT_LATER and row and row[-1] in _data()["later_words"]:
            cues.append(row[-1])  # "Voice later"
        for cue in cues:
            want = tokenize(cue)
            at = next((i for i in range(len(row)) if row[i : i + len(want)] == want), None)
            if at is None or len(row) > MAX_LATER_WORDS or any(w.isdigit() for w in row):
                continue
            plain = [w for w in sentence.split() if not set(tokenize(w)) <= set(want)]
            while plain and set(tokenize(plain[0])) <= _words("filler_words"):
                plain = plain[1:]
            name = " ".join(plain).strip(" .,;:-–()")
            if set(tokenize(name)) - _words("filler_words"):
                out.append(name[:1].upper() + name[1:])
            break
    return out


# ---------------------------------------------------------------------------------------------------------- the proposal
def floor(inp: FeaturesInput) -> FeaturesOutput:
    """The card without a model: the person's own features and the usual lines of the ten areas."""
    lang = inp.language
    groups: list[FeatureGroupOut] = []
    if inp.own_features:
        groups.append(
            FeatureGroupOut(
                title=text("own_group", lang),
                area=MAIN_AREA,
                features=[
                    FeatureOut(name=n, sentence="", choice="first", basis="your_words", words=n)
                    for n in inp.own_features
                ],
            )
        )
    labels = {a["id"]: _in(a["label"], lang) for a in _areas()}
    for area, rows in _data()["lines"].items():
        groups.append(
            FeatureGroupOut(
                title=labels[area],
                area=area,
                features=[
                    FeatureOut(
                        name=_in(row["name"], lang),
                        sentence=_in(row["sentence"], lang),
                        choice=row["choice"],
                        basis="typical",
                        words="",
                    )
                    for row in rows
                ],
            )
        )
    return FeaturesOutput(question=text("question", lang), why=text("why", lang), groups=groups)


async def propose_features(
    ports: Ports, ctx: TurnContext, inp: FeaturesInput
) -> tuple[FeaturesOutput, bool]:
    """The proposal, and whether a model failed to write it."""
    if ports.feature_proposer is None:
        return floor(inp), True
    result = await ports.feature_proposer.run(ctx, inp)
    return result.output, result.used_fallback


def _clip(text_: str, limit: int) -> str:
    text_ = " ".join(text_.split())
    if len(text_) <= limit:
        return text_
    return text_[: limit + 1].rsplit(" ", 1)[0][:limit].rstrip(" ,;:")


@dataclass
class _Row:
    name: str
    sentence: str
    choice: FeatureChoice
    basis: str
    group: str
    area: str


def _rows(out: FeaturesOutput, inp: FeaturesInput, catalog: Catalog) -> list[_Row]:
    """The proposed lines after the checks, the person's own first among equals."""
    known = set(area_ids())
    told = [inp.idea, inp.facts, *inp.own_features]
    rows: list[_Row] = []
    for g in out.groups:
        area = g.area if g.area in known else MAIN_AREA
        title = _clip(g.title, NAME_CHARS) or text("group", inp.language)
        for f in g.features:
            name = _clip(f.name, NAME_CHARS)
            if not key(name) or any(key(name) == key(r.name) for r in rows):
                continue
            own = any(same_feature(name, o) for o in inp.own_features) or (
                f.basis == "your_words" and quotes.verify_against(f.words, told)
            )
            if not own and (
                is_refused(name, inp.refused)
                or declined_category(name, catalog, language=inp.language, user_text=inp.idea)
            ):
                continue
            basis = "your_words" if own else "typical" if f.basis == "typical" else "suggestion"
            rows.append(
                _Row(
                    name,
                    _clip(f.sentence, LINE_CHARS),
                    "first" if own else f.choice,
                    basis,
                    title,
                    area,
                )
            )
    return rows


def _add_own(rows: list[_Row], own: Sequence[str], language: str) -> list[_Row]:
    """What the person named stands on the card and is ticked, whether or not the model wrote it."""
    out = list(rows)
    fresh: list[_Row] = []
    for name in own[:MAX_OWN]:
        name = _clip(name, NAME_CHARS)
        if not key(name):
            continue
        hit = next((r for r in out if key(r.name) == key(name)), None) or next(
            (r for r in out if same_feature(r.name, name)), None
        )
        if hit is not None:
            hit.choice, hit.basis = "first", "your_words"
        elif not any(key(r.name) == key(name) for r in fresh):
            fresh.append(
                _Row(name, "", "first", "your_words", text("own_group", language), MAIN_AREA)
            )
    return [*fresh, *out]


def _fit(rows: list[_Row]) -> list[_Row]:
    """At most ``MAX_LINES``: extras nobody ticked go first, then later ones, from the end; the person's own never."""
    out = list(rows)
    for droppable in ("no", "later", "first"):
        for row in reversed(list(out)):
            if len(out) <= MAX_LINES:
                return out
            if row.choice == droppable and row.basis != "your_words":
                out.remove(row)
    return out


def _options(rows: list[_Row]) -> list[CardOption]:
    # one heading stands once, with all its lines under it
    order = {g: i for i, g in enumerate(dict.fromkeys(r.group for r in rows))}
    return [
        CardOption(
            id=f"F{i}",
            label=r.name,
            description=r.sentence,
            basis=r.basis,  # type: ignore[arg-type]
            ticked=r.choice == "first",
            group=r.group,
            area=r.area,
            choice=r.choice,
        )
        for i, r in enumerate(sorted(_fit(rows), key=lambda r: order[r.group]), start=1)
    ]


def build_features_card(
    out: FeaturesOutput, inp: FeaturesInput, catalog: Catalog, *, card_id: str
) -> Card:
    """The one question of type ``features``. A proposal with nothing usable in it becomes the floor."""
    lang = inp.language
    rows = _rows(out, inp, catalog)
    if not any(r.basis != "your_words" for r in rows):
        rows += [r for r in _rows(floor(inp), inp, catalog) if r.basis != "your_words"]
    return Card(
        id=card_id,
        frame="planned",
        origin="planner",
        type="features",
        slots=["scope.features"],
        need_ids=list(FEATURES_NEEDS),
        question=" ".join(out.question.split()) or text("question", lang),
        why_we_ask=" ".join(out.why.split()) or text("why", lang),
        options=_options(_add_own(rows, inp.own_features, lang)),
        custom_input=CustomInput(enabled=True, placeholder=text("placeholder", lang)),
        language=lang,
        group_id="G0",
        intent="learn what the app must be able to do, and what comes first",
        unlocks=["features: what is in the first version, what comes later, what stays out"],
        answer_spec="for every line: first version, later or no",
        priority=1,
    )


def refresh_card(card: Card, *, own: Sequence[str], refused: Sequence[str]) -> Card:
    """The card was proposed while the message was still being read: put in what the person turned out to have named, take
    out what they refused. The person has not seen it yet."""
    rows = [
        _Row(o.label, o.description, o.choice or "no", o.basis, o.group, o.area)
        for o in card.options
        if o.basis == "your_words" or not is_refused(o.label, refused)
    ]
    return card.model_copy(update={"options": _options(_add_own(rows, own, card.language))})


# ------------------------------------------------------------------------------------------------------------ the answer
@dataclass
class FeaturesOutcome:
    """What the answer decided, by name."""

    first: list[str] = field(default_factory=list)
    later: list[str] = field(default_factory=list)
    refused: list[str] = field(default_factory=list)
    not_picked: list[str] = field(default_factory=list)


def word_for(
    package: Package, said: str, *, source: str, origin: str = "answer", asked: str = ""
) -> str:
    """The U number of what the person said; the record is made when there is none ("" when nothing was said). An answer
    given again for the same card (an edit) replaces the text and keeps the number."""
    said = said.strip()
    if not said:
        return ""
    for u in package.words:
        if u.origin == origin and u.source == source and (origin == "answer" or u.text == said):
            u.text = said
            return u.id
        if origin == u.origin == "document" and u.source == source and key(said) in key(u.text):
            return u.id  # a piece of a line that stands there whole
    rec = UserWords.model_validate(
        {
            "id": package.new_id("U"),
            "asked": asked,
            "text": said,
            "origin": origin,
            "source": source,
        }
    )
    package.words.append(rec)
    return rec.id


def _group_id(package: Package, option: CardOption) -> str:
    if not option.group:
        return ""
    for g in package.groups:
        if key(g.name) == key(option.group):
            return g.id
    rec = FeatureGroupRecord(id=package.new_id("G"), name=option.group, area=option.area)
    package.groups.append(rec)
    return rec.id


def _remove(package: Package, name: str) -> None:
    package.features = [f for f in package.features if key(f.name) != key(name)]
    package.not_included = [n for n in package.not_included if key(n.what) != key(name)]


def put_feature(
    package: Package,
    name: str,
    *,
    mark: Mark,
    words: Collection[str] = (),
    sentence: str = "",
    group: str = "",
    must: bool = True,
    reason: str = "",
    added: bool = False,
) -> None:
    """This feature is in the first version. Decided again (an edit), it keeps its number. ``added``: Compass ticked it
    beforehand and the person left it so without ever naming it."""
    old = next((f for f in package.features if key(f.name) == key(name)), None)
    if old is not None:
        old.mark, old.words, old.reason, old.added = mark, list(words), reason, added
        old.group = old.group or group
        return
    _remove(package, name)
    package.features.append(
        FeatureCard(
            id=package.new_id("F"),
            name=name,
            group=group,
            must=must,
            mark=mark,
            words=list(words),
            reason=reason,
            added=added,
            sentence=Line(text=sentence, mark="usual") if sentence else Line(),
        )
    )


def put_not_included(
    package: Package,
    what: str,
    kind: NotIncludedKind,
    *,
    mark: Mark,
    words: Collection[str] = (),
    why: str = "",
) -> None:
    old = next((n for n in package.not_included if key(n.what) == key(what)), None)
    if old is not None:
        old.kind, old.mark, old.words, old.why = kind, mark, list(words), why
        return
    _remove(package, what)
    package.not_included.append(
        NotIncluded(
            id=package.new_id("N"), what=what, kind=kind, mark=mark, words=list(words), why=why
        )
    )


def choices_of(card: Card, value: JsonValue) -> dict[str, FeatureChoice]:
    """The choice of every line: what was tapped, else what was chosen beforehand. Anything else in ``value`` is
    ignored."""
    given = value if isinstance(value, dict) else {}
    out: dict[str, FeatureChoice] = {}
    for o in card.options:
        v = given.get(o.id)
        out[o.id] = v if v in ("first", "later", "no") else (o.choice or "no")  # type: ignore[assignment]
    return out


def apply_features_answer(
    package: Package,
    card: Card,
    value: JsonValue,
    *,
    custom_text: str = "",
    word_id: str = "",
    own_word_id: str = "",
    you_decide: bool = False,
) -> FeaturesOutcome:
    """Write the answer into the package. ``word_id`` is the number of the answer, ``own_word_id`` of the message the
    person named their own features in. Safe to repeat: the same answer changes nothing, another one moves the lines."""
    choices = choices_of(card, None if you_decide else value)
    noes = [] if you_decide else refusals_in(custom_text)
    touched = set(value) if isinstance(value, dict) and word_id and not you_decide else set[str]()
    usual = text("usual", card.language)
    outcome = FeaturesOutcome()
    for o in card.options:
        own = o.basis == "your_words"
        choice = choices[o.id]
        no = next((p for p in noes if _says_no_to(p, o.label)), "")
        # a line the answer does not mention was left as it stood: that is the usual choice, not the person's word
        said = [word_id] if word_id and (o.id in touched or no) else []
        words = [*([own_word_id] if own and own_word_id else []), *said]
        mark: Mark = "said" if words else "usual"
        why = "" if words else usual
        if no:
            put_not_included(package, o.label, "refused", mark=mark, words=words, why=no)
            outcome.refused.append(o.label)
        elif choice == "first":
            put_feature(
                package,
                o.label,
                mark=mark,
                words=words,
                sentence=o.description,
                group=_group_id(package, o),
                must=own or o.area in MUST_AREAS,
                reason=why,
                added=not own and o.choice == "first" and o.id not in touched,
            )
            outcome.first.append(o.label)
        elif choice == "later":
            put_not_included(package, o.label, "later", mark=mark, words=words, why=why)
            outcome.later.append(o.label)
        elif (o.choice or "no") == "no":
            # offered, not ticked beforehand, left so: nobody refused it
            put_not_included(package, o.label, "not_picked", mark="usual")
            outcome.not_picked.append(o.label)
        else:
            put_not_included(package, o.label, "refused", mark=mark, words=words)
            outcome.refused.append(o.label)
    _refused_in_words(package, card, noes, word_id, outcome)
    used = {f.group for f in package.features}
    package.groups = [g for g in package.groups if g.id in used]
    return outcome


def _refused_in_words(
    package: Package, card: Card, noes: list[str], word_id: str, outcome: FeaturesOutcome
) -> None:
    """What the person typed beside the list that they do not want, though no line of it says that."""
    labels = [o.label for o in card.options]
    # an edited answer: what only its older words refused goes, a no that is still there is written again below
    older = {w.id for w in package.words if w.source == card.id}
    listed = {key(name) for name in labels}
    package.not_included = [
        n
        for n in package.not_included
        if n.kind != "refused" or key(n.what) in listed or not older.intersection(n.words)
    ]
    for part in noes:
        what = left_out_by(part)
        if not what or any(_says_no_to(part, label) for label in labels):
            continue
        if any(key(what) == key(name) for name in [*labels, *(f.name for f in package.features)]):
            continue  # the line itself decides
        words = [word_id] if word_id else []
        put_not_included(
            package, what, "refused", mark="said" if words else "usual", words=words, why=part
        )
        outcome.refused.append(what)


# --------------------------------------------------------------------------------- the older Brief, and what comes later
_STATUS: dict[str, str] = {"later": "later", "refused": "out"}


def slot_value(package: Package) -> list[dict[str, JsonValue]]:
    """The value of the slot ``scope.features``: the first version, what comes later and what was refused. A line that
    was only not picked is no decision about the scope and stays in the package alone."""
    out: list[dict[str, JsonValue]] = []
    for f in package.features:
        row: dict[str, JsonValue] = {"name": f.name, "status": "in"}
        if f.sentence.text:
            row["intent"] = f.sentence.text
        row["priority"] = "must" if f.must else "nice"
        out.append(row)
    for n in package.not_included:
        status = _STATUS.get(n.kind)
        if status:
            out.append({"name": n.what, "status": status})
    return out


def _known(package: Package, name: str) -> bool:
    return any(same_feature(f.name, name) for f in package.features) or any(
        same_feature(n.what, name) for n in package.not_included if n.kind != "not_picked"
    )


def take_in(
    package: Package,
    value: JsonValue,
    *,
    word: Callable[[], str] = lambda: "",
    refused: Sequence[str] = (),
    listed: bool = False,
    later: Sequence[str] = (),
) -> list[str]:
    """Features and refusals that came up outside the card (typed beside it, in a later answer, in a document): they go
    into the package too. ``word`` gives the U number of what was said; it is asked for only when something is new.
    ``listed``: a document lists them, so two that sound alike ("see the kinds", "manage the kinds") are two, and only a
    refusal of that very name takes one away. Returns the new names."""
    noes = [*refused, *(n.what for n in package.not_included if n.kind == "refused")]
    fresh: list[tuple[str, str, str]] = []
    for row in value if isinstance(value, list) else []:
        name = str(row.get("name") or "").strip() if isinstance(row, dict) else str(row).strip()
        status = str(row.get("status") or "in") if isinstance(row, dict) else "in"
        if listed:
            left = [n.what for n in package.not_included]
            have = [*(f.name for f in package.features), *(f[0] for f in fresh), *noes, *left]
            if not name or key(name) in {key(h) for h in have}:
                continue
        elif (
            not name
            or _known(package, name)
            or any(same_feature(name, f[0]) for f in fresh)
            or (status == "in" and is_refused(name, noes))
        ):
            continue
        if status == "in" and any(same_feature(name, x) for x in later):
            status = "later"  # their own "voice later" is not the first version
        fresh.append((name, {"in": "in", "later": "later"}.get(status, "refused"), ""))
    for what in (r.strip() for r in refused):
        if not what or any(same_feature(n.what, what) for n in package.not_included):
            continue
        if any(key(f.name) == key(what) for f in package.features):
            continue  # ticked and refused at once: the card decides
        fresh.append((what, "refused", what))
    if not fresh:
        return []
    number = word()
    mark: Mark = "said" if number else "usual"
    words = [number] if number else []
    for name, end, why in fresh:
        if end == "in":
            put_feature(package, name, mark=mark, words=words)
        else:
            kind: NotIncludedKind = "later" if end == "later" else "refused"
            put_not_included(package, name, kind, mark=mark, words=words, why=why)
    return [name for name, _, _ in fresh]


__all__ = [
    "FEATURES_NEEDS",
    "FeaturesOutcome",
    "apply_features_answer",
    "areas_in",
    "build_features_card",
    "choices_of",
    "floor",
    "later_in",
    "names_left_out",
    "propose_features",
    "refresh_card",
    "refusals_in",
    "same_feature",
    "slot_value",
    "take_in",
    "text",
    "word_for",
]
