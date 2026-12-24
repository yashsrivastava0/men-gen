"""What a counted question of the package talk must be (prompt 14, 3.2), checked in code before it is shown, and the
plain questions asked when no model is available.

A question is a situation of THIS app, not a topic: it passes the swap test (it would not fit any other app unchanged),
it is about a line that is still open, it names what its answer changes in the package, its three to five answers lead
to different apps, and it brings back nothing the person refused. It never asks for the size, the look or a file."""

from __future__ import annotations

import re
from collections.abc import Collection, Sequence
from dataclasses import dataclass

from mde_compass.catalog.checklist import Checklist, Line, PlainQuestion, checklist
from mde_compass.domain.cards import Card, CardOption, CustomInput, YouDecide
from mde_compass.engine.language import contains_phrase, normalize
from mde_compass.engine.question_lines import is_refused, lines_of, need_of, short_idea, with_others
from mde_compass.engine.terms import contains_project_term

MIN_OPTIONS = 3
MAX_OPTIONS = 5
EXTRA_QUESTION_WORDS = 10  # a situation needs a few words more than a topic
EXTRA_OPTION_WORDS = 2
CHOICES = frozenset({"choose_one", "pick_many"})
_MISSING = re.compile(r"\{idea\}")
# "for your ... app" glued to the end makes a general question look special: it is taken off before the swap test
_GLUED = re.compile(
    r"[,\s]*\b(?:for|in|of|with|about|on)\s+(?:your|the|this|our)\b(?:\s+[\w'“”\"-]+){0,4}?\s+"
    r"(?:app|application|project|idea|business|service|product)\b",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class PackageRules:
    """What the package talk checks a question against, beside the rules every question has."""

    closed: frozenset[str] = frozenset()  # checklist lines that are answered: never asked again
    refused: tuple[str, ...] = ()
    vague: bool = (
        False  # nothing is known yet: the one grounding question has no word of the project to use
    )


Found = tuple[str, str]  # issue code, message


def _never(card: Card, data: Checklist) -> list[Found]:
    if card.type == "upload_or_link":
        return [("asks_for_files", "files and pictures are not asked for")]
    norm = normalize(card.question)
    codes = {
        "look": "asks_for_look",
        "files": "asks_for_files",
        "size": "asks_for_size",
        "topic": "topic_question",
    }
    why = {
        "look": "the look has its own cards after the questions",
        "files": "files and pictures are not asked for",
        "size": "the size is counted at the end and never asked",
        "topic": "it asks for a topic: ask one situation somebody can see in front of them",
    }
    out: list[Found] = []
    for kind, phrases in data.never_ask.items():
        hit = next((p for p in phrases if contains_phrase(norm, normalize(p))), "")
        if hit:
            out.append((codes[kind], f"“{hit}”: {why[kind]}"))
    return out


def fits_any_app(card: Card, terms: Collection[str]) -> bool:
    """The swap test, as far as code can do it: without a glued-on "for your ... app", neither the question nor its
    answers name anything of this project."""
    if not terms:
        return False
    bare = _GLUED.sub(" ", card.question)
    texts = [bare, *(f"{o.label} {o.description}" for o in card.options)]
    return not any(contains_project_term(t, terms) for t in texts)


def package_issues(card: Card, rules: PackageRules, terms: Collection[str]) -> list[Found]:
    """Everything wrong with one question by the rules of the package talk (empty: it may be shown)."""
    out = _never(card, checklist())
    if card.type in CHOICES and not MIN_OPTIONS <= len(card.options) <= MAX_OPTIONS:
        out.append(
            (
                "options_count",
                f"needs {MIN_OPTIONS} to {MAX_OPTIONS} ready answers, got {len(card.options)}",
            )
        )
    if not any(u.strip() for u in card.unlocks):
        out.append(("changes_nothing", "it does not say what its answer changes in the package"))
    lines = lines_of(card.need_ids)
    if lines and card.parent_card_id is None and all(x in rules.closed for x in lines):
        out.append(("already_answered", f"{', '.join(lines)} is answered already"))
    for text in [card.question, *(o.label for o in card.options)]:
        thing = is_refused(text, rules.refused)
        if thing:
            out.append(
                ("refused", f"“{text[:60]}” brings back “{thing}”, which the person does not want")
            )
            break
    if not rules.vague and card.parent_card_id is None and fits_any_app(card, terms):
        out.append(
            (
                "fits_any_app",
                "it would fit any other app unchanged: use this app's own people, things and moments",
            )
        )
    return out


# ------------------------------------------------------------------------------------ plain questions
def _lang(language: str) -> str:
    return language if language in ("en", "hi") else "en"


def _usable(line: Line, texts: Sequence[str], refused: Sequence[str]) -> bool:
    if line.alone is None or (line.only_with_others and not with_others(texts)):
        return False
    return not is_refused(line.alone.question["en"], refused)


def _options(plain: PlainQuestion, refused: Sequence[str], lang: str) -> list[CardOption]:
    out: list[CardOption] = []
    for i, option in enumerate(plain.options):
        safe = i == plain.safe
        if is_refused(option.label["en"], refused) and not safe:
            continue
        out.append(
            CardOption(
                id=chr(ord("A") + len(out)),
                label=option.label[lang],
                description=option.means[lang],
                basis="suggestion",
                recommended=safe,
                reason=(plain.reason or {}).get(lang, "") if safe else "",
            )
        )
    return out


def plain_card(
    line: Line,
    *,
    texts: Sequence[str],
    refused: Sequence[str],
    language: str,
    card_id: str,
    placeholder: str = "",
) -> Card | None:
    """The question about one line made without a model: a common situation around the person's OWN words. It invents
    nothing about their app; None when it cannot be asked honestly (too few answers left, no words to use)."""
    lang = _lang(language)
    if not _usable(line, texts, refused) or line.alone is None:
        return None
    idea = short_idea(texts)
    question = line.alone.question[lang]
    if _MISSING.search(question):
        if not idea:
            return None
        question = _MISSING.sub(lambda _: idea, question)
    options = _options(line.alone, refused, lang)
    if len(options) < MIN_OPTIONS:
        return None
    best = next((o.id for o in options if o.recommended), None)
    return Card(
        id=card_id,
        frame="planned",
        slots=[],  # a chosen answer is a statement about the app, never a list element of the Brief
        type="choose_one",
        question=question,
        why_we_ask=line.alone.why[lang],
        options=options,
        custom_input=CustomInput(enabled=True, placeholder=placeholder),
        you_decide=YouDecide(enabled=True, assumes=best),
        language=language,
        need_ids=[*line.slots, need_of(line.id)],
        intent=f"learn: {line.what}",
        unlocks=[line.changes[lang]],
        answer_spec=line.what,
        origin="planner",
        priority=max(1, 6 - line.cost),
    )


def plain_cards(
    line_ids: Sequence[str],
    *,
    texts: Sequence[str],
    refused: Sequence[str],
    language: str,
    first_number: int,
    limit: int,
    placeholder: str = "",
) -> list[Card]:
    """Up to ``limit`` plain questions, for the lines in the order given."""
    data = checklist()
    out: list[Card] = []
    for line_id in line_ids:
        line = data.line(line_id)
        if line is None or len(out) >= limit:
            continue
        card = plain_card(
            line,
            texts=texts,
            refused=refused,
            language=language,
            card_id=f"Q-{first_number + len(out):03d}",
            placeholder=placeholder,
        )
        if card is not None:
            out.append(card)
    return out


def unclear_text(card_id: str, question: str, answer: str) -> str:
    """One unclear answer as the planner reads it (``PackageAsk.unclear``)."""
    parts = (" ".join(x.replace("|", "/").split()) for x in (question, answer))
    return " | ".join([card_id, *parts])


def unclear_card(
    unclear: str,
    *,
    language: str,
    card_id: str,
    need_ids: Sequence[str] = (),
    placeholder: str = "",
) -> Card | None:
    """The last question without a model: it says back the answer that left something open and asks what it hangs on."""
    parts = [p.strip() for p in unclear.split(" | ")]
    if len(parts) != 3 or not parts[2]:
        return None
    lang, plain = _lang(language), checklist().unclear
    said = " ".join(parts[2].split()[:8])
    return Card(
        id=card_id,
        frame="planned",
        slots=[],
        type="choose_one",
        question=plain.question[lang].replace("{answer}", said),
        why_we_ask=plain.why[lang],
        options=_options(plain, (), lang),
        custom_input=CustomInput(enabled=True, placeholder=placeholder),
        you_decide=YouDecide(enabled=True, assumes=None),
        language=language,
        need_ids=list(need_ids),
        intent=f"settle what {parts[0]} left open",
        unlocks=[" ".join(parts[1].split()[:8])],
        answer_spec="what the answer depends on",
        parent_card_id=parts[0],
        depth=1,
        origin="followup",
        priority=1,
    )


__all__ = [
    "EXTRA_OPTION_WORDS",
    "EXTRA_QUESTION_WORDS",
    "MAX_OPTIONS",
    "MIN_OPTIONS",
    "PackageRules",
    "fits_any_app",
    "package_issues",
    "plain_card",
    "plain_cards",
    "unclear_card",
    "unclear_text",
]
