"""The feature card (prompt 14, 3.2): the person's own features and the usual ones, in the ten groups, each set to first,
later or no before they touch it.

The model proposes; code checks (a known group, no repeats, everything the person named is there, nothing they refused, a
sensible number), asks for one repair with the reasons, and fills what is still missing from the floor. ``read_feature_card``
turns the answered card into decisions: the one reader for the Brief and for the package."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import cast

from mde_compass.calls.propose_features.fallback import floor
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.package_groups import package_groups
from mde_compass.domain.cards import Card, CardOption, CustomInput, YouDecide
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.package import Decision
from mde_compass.engine.feature_wire import FeatureRow, FeaturesInput, FeaturesOutput
from mde_compass.engine.ports import FeatureProposer, TurnContext
from mde_compass.engine.question_lines import is_refused, need_of
from mde_compass.engine.quotes import normalize, verify_quote
from mde_compass.engine.terms import stem, tokenize

LINE = "N48"
MIN_FEATURES = 6  # fewer is no choice; the floor fills up
MAX_FEATURES = 26  # more is not read
MAX_NAME_WORDS = 8
MAX_OWN_WORDS = 10  # a name in the person's own words is cut later
_SMALL = frozenset(
    [
        "a",
        "an",
        "the",
        "of",
        "to",
        "for",
        "with",
        "my",
        "your",
        "own",
        "and",
        "or",
        "in",
        "on",
        "at",
        "by",
        "from",
        "be",
        "is",
        "it",
    ]
)
_DECISIONS: tuple[Decision, ...] = ("first", "later", "no")


@dataclass
class FeatureCard:
    card: Card
    used_fallback: bool = False
    issues: list[str] = field(default_factory=list)  # what code still had to put right


@dataclass(frozen=True)
class ChosenFeature:
    """One row of the answered card. ``changed``: the person set it to something else than was proposed."""

    id: str
    name: str
    sentence: str
    group: str
    decision: Decision
    from_user: bool
    changed: bool


@dataclass(frozen=True)
class FeatureDecisions:
    features: list[ChosenFeature]
    own_words: str = ""  # what they wrote under the card, verbatim
    left_to_us: bool = False  # skipped or "you decide": the proposed choice stands, as a guess

    def _with(self, decision: Decision) -> list[ChosenFeature]:
        return [f for f in self.features if f.decision == decision]

    @property
    def first(self) -> list[ChosenFeature]:
        return self._with("first")

    @property
    def later(self) -> list[ChosenFeature]:
        return self._with("later")

    @property
    def no(self) -> list[ChosenFeature]:
        return self._with("no")

    @property
    def refused(self) -> list[ChosenFeature]:
        """What the person themselves set to no (not what we proposed as no)."""
        return [f for f in self.no if f.changed and not self.left_to_us]


# ------------------------------------------------------------------------------------------------- checks
def _key(name: str) -> frozenset[str]:
    return frozenset(stem(w) for w in tokenize(name) if w not in _SMALL)


def same_feature(a: str, b: str) -> bool:
    ka, kb = _key(a), _key(b)
    return (bool(ka) and ka == kb) or normalize(a) == normalize(b)


def says_something(name: str) -> bool:
    """ "-", "|", "no" or "..." is no feature: a name has at least three signs, two of them letters or digits."""
    signs = [c for c in name if not c.isspace()]
    return len(signs) >= 3 and sum(c.isalnum() for c in signs) >= 2


def same_or_part(a: str, b: str) -> bool:
    """One name says the other ("Class packs" and "Class packs and credits"). "All repairs" and "earlier repairs" are
    two things: each has a word of its own."""
    ka, kb = _key(a), _key(b)
    return ka <= kb or kb <= ka


@dataclass(frozen=True)
class Named:
    """A feature the person named. ``name`` is OUR label for it (the understanding step wrote it), ``quote`` their own
    words when these name nothing else."""

    name: str
    quote: str = ""


def _named(things: Sequence[Named | str]) -> list[Named]:
    return [t if isinstance(t, Named) else Named(t) for t in things]


def _within(a: str, b: str) -> bool:
    short, long = sorted((normalize(a), normalize(b)), key=len)
    return short == long or (len(short.split()) >= 2 and short in long)


def _names(row: FeatureRow, thing: Named) -> bool:
    """Does this row stand for a thing the person named? Their own words decide (a row in their words is there, whatever
    our label for it is), then the words of the label. A row that says something else of the same thing ("earlier
    repairs", "all repairs") is another feature."""
    if row.quote.strip() and thing.quote.strip() and _within(row.quote, thing.quote):
        return True
    want, short = _key(thing.name), _key(row.name)
    have = _key(f"{row.name} {row.sentence} {row.quote}")
    return bool(want) and (want <= have or (short <= want and len(short) * 2 > len(want)))


def check_rows(
    rows: Sequence[FeatureRow],
    *,
    said: str,
    named: Sequence[Named | str],
    refused: Sequence[str],
) -> tuple[list[FeatureRow], list[str]]:
    """``(rows that may be shown, what was wrong)``. A row with a fault that can be put right is put right; the reasons
    go back to the model for one repair."""
    groups = package_groups().ids
    issues: list[str] = []
    kept: list[FeatureRow] = []
    for row in rows:
        name = " ".join(row.name.split())
        if not name:
            continue
        if not says_something(name):
            issues.append(f"“{name}” is not the name of a feature")
            continue
        if row.group not in groups:
            issues.append(f"“{name}”: “{row.group}” is not one of the groups")
            continue
        thing = is_refused(name, refused)
        if thing:
            issues.append(f"“{name}” brings back “{thing}”, which the person does not want")
            continue
        most = MAX_OWN_WORDS if row.from_user else MAX_NAME_WORDS
        if len(name.split()) > most:
            issues.append(f"“{name}”: a name has at most six words")
            name = " ".join(name.split()[:most])
        if any(same_feature(name, k.name) for k in kept):
            issues.append(f"“{name}” stands there twice")
            continue
        own = row.from_user
        if own and not verify_quote(row.quote, said, min_chars=3):
            issues.append(f"“{name}”: the quote does not stand in the person's text")
            own = False
        kept.append(
            row.model_copy(
                update={"name": name, "from_user": own, "quote": row.quote if own else ""}
            )
        )
    for thing in _named(named):
        if not is_refused(thing.name, refused) and not any(_names(r, thing) for r in kept):
            issues.append(f"the person named “{thing.quote or thing.name}” and it is missing")
    if kept and not any(r.group in ("main_thing", "niche") for r in kept):
        issues.append("nothing says what people open the app for")
    if len(kept) < MIN_FEATURES:
        issues.append(f"only {len(kept)} usable features")
    if len(kept) > MAX_FEATURES:
        issues.append(f"{len(kept)} features are too many to look through")
    return kept, issues


def sure_rows(named: Sequence[Named | str], language: str) -> list[str]:
    """What stands on the card for sure while it is still being written: what the person named, and the names of the
    ten groups. Which other rows it gets nobody knows yet, so the planner is not told any."""
    t = load_catalog().t
    lang = "hi" if language == "hi" else "en"
    groups = [t(f"package.group.{g}", lang) for g in package_groups().ids]
    return [*(x.name for x in _named(named)), f"(the groups of the card) {'; '.join(groups)}"]


def _finish(
    kept: list[FeatureRow], *, request: FeaturesInput, named: Sequence[Named | str]
) -> list[FeatureRow]:
    """What code guarantees whatever the model wrote: everything named is there, enough to choose from, not too much."""
    rows = list(kept)
    for thing in _named(named):
        if is_refused(thing.name, request.refused) or any(_names(r, thing) for r in rows):
            continue
        name = " ".join(thing.name.split()[:MAX_OWN_WORDS])
        if not says_something(name) or any(same_feature(name, r.name) for r in rows):
            continue
        rows.append(
            FeatureRow(
                group="main_thing",
                name=name[:1].upper() + name[1:],
                from_user=True,
                quote=thing.quote or thing.name,
            )
        )
    if len(rows) < MIN_FEATURES:
        for extra in floor(request).features:
            if not any(same_feature(extra.name, r.name) for r in rows):
                rows.append(extra)
    if len(rows) > MAX_FEATURES:
        rank = {"first": 0, "later": 1, "no": 2}
        best = sorted(rows, key=lambda r: (not r.from_user, rank[r.decision]))[:MAX_FEATURES]
        rows = [r for r in rows if any(r is b for b in best)]
    order = {g: i for i, g in enumerate(package_groups().ids)}
    return sorted(rows, key=lambda r: (order[r.group], not r.from_user))


# --------------------------------------------------------------------------------------------------- build
def _card(out: FeaturesOutput, rows: Sequence[FeatureRow], *, language: str, card_id: str) -> Card:
    t = load_catalog().t
    options = [
        CardOption(
            id=f"f{i + 1}",
            label=row.name,
            description=" ".join(row.sentence.split())[:160],
            basis="your_words" if row.from_user else "suggestion",
            reason=" ".join(row.why.split())[:160],
            ticked=row.decision == "first",
            group=row.group,
            decision=row.decision,
            from_user=row.from_user,
        )
        for i, row in enumerate(rows)
    ]
    return Card(
        id=card_id,
        frame="planned",
        slots=[],
        type="features",
        question=" ".join(out.question.split())[:240] or t("features.question", language),
        why_we_ask=" ".join(out.why.split())[:200] or t("features.why", language),
        options=options,
        custom_input=CustomInput(enabled=True, placeholder=t("features.words", language)),
        you_decide=YouDecide(enabled=True, assumes=None),
        language=language,
        need_ids=[need_of(LINE)],
        intent="learn which features come first",
        unlocks=[t("features.changes", language)],
        answer_spec="every feature set to first, later or no",
        origin="features",
        priority=1,
    )


async def build_feature_card(
    proposer: FeatureProposer,
    ctx: TurnContext,
    request: FeaturesInput,
    *,
    card_id: str,
    named: Sequence[Named | str] = (),
) -> FeatureCard:
    """The card for this idea. ``named`` are features the person already named (from the Brief's slots): they must be on
    it. One repair, then code puts right what is left; nothing usable at all means the floor, flagged."""
    groups = package_groups()
    asked = request.model_copy(
        update={
            "groups": [f"{g.id}: {g.asks}" for g in groups.groups],
            "feature_questions": list(groups.feature_questions),
        }
    )
    said = "\n".join([request.idea, request.documents])
    first = await proposer.propose(ctx, asked)
    out, fell_back = first.output, first.used_fallback
    kept, issues = check_rows(out.features, said=said, named=named, refused=request.refused)
    if issues and not fell_back:
        second = await proposer.propose(ctx, asked.model_copy(update={"issues": issues[:12]}))
        if not second.used_fallback:
            again, left = check_rows(
                second.output.features, said=said, named=named, refused=request.refused
            )
            if len(left) <= len(issues) and again:
                out, kept, issues = second.output, again, left
    rows = _finish(kept, request=asked, named=named)
    return FeatureCard(
        card=_card(out, rows, language=request.language, card_id=card_id),
        used_fallback=fell_back or not kept,
        issues=issues,
    )


# ---------------------------------------------------------------------------------------------------- read
def _decision(option: CardOption, answer: object) -> Decision:
    proposed: Decision = option.decision or "first"
    if isinstance(answer, dict):
        given = answer.get(option.id)
        return cast("Decision", given) if given in _DECISIONS else proposed
    if (
        isinstance(answer, list) and answer
    ):  # an older page that only ticks: ticked is first, nothing is lost
        if option.id in answer:
            return "first"
        if proposed == "first":
            return "later"
    return proposed


def read_feature_card(record: QaRecord) -> FeatureDecisions:
    """What the person decided. A feature the answer leaves out keeps what was proposed."""
    left = record.status in ("skipped", "you_decide", "assumed")
    answer = None if record.status == "skipped" else record.answer
    rows: list[ChosenFeature] = []
    for option in record.card.options:
        decision = _decision(option, answer)
        rows.append(
            ChosenFeature(
                id=option.id,
                name=option.label,
                sentence=option.description,
                group=option.group or "main_thing",
                decision=decision,
                from_user=option.from_user,
                changed=decision != (option.decision or "first"),
            )
        )
    return FeatureDecisions(
        features=rows, own_words=(record.custom_text or "").strip(), left_to_us=left
    )


__all__ = [
    "ChosenFeature",
    "FeatureCard",
    "FeatureDecisions",
    "Named",
    "build_feature_card",
    "check_rows",
    "read_feature_card",
    "same_feature",
    "same_or_part",
    "sure_rows",
]
