"""What a counted question of the package talk must be (prompt 14, 3.2), checked in code before it is shown, and the
plain questions asked when no model is available.

A question is a situation of THIS app, not a topic: it is about a matter that is still open, it names what its answer
changes in the package, its three to five answers lead to different apps, and it brings back nothing the person refused.
It never asks for the size, the look or a file. The swap test (would it fit any other app unchanged?) is the auditor's:
code sees words, not meaning, and refuses only what is general in every word."""

from __future__ import annotations

import re
from collections.abc import Collection, Sequence
from dataclasses import dataclass
from functools import lru_cache

from mde_compass.catalog.checklist import Checklist, Line, PlainQuestion, checklist
from mde_compass.domain.cards import Card, CardOption, CustomInput, YouDecide
from mde_compass.domain.situation import DomainHypothesis
from mde_compass.engine.language import contains_phrase, normalize
from mde_compass.engine.question_lines import (
    is_refused,
    lines_of,
    need_of,
    same_matter,
    share_found,
    with_others,
)
from mde_compass.engine.terms import contains_project_term, extract_terms, stem, tokenize

MIN_OPTIONS = 3
MAX_OPTIONS = 5
MIN_DECIDED_WORDS = 3  # an answer with fewer words of its own is not compared with the feature card
EXTRA_QUESTION_WORDS = 10  # a situation needs a few words more than a topic
EXTRA_OPTION_WORDS = 2
CHOICES = frozenset({"choose_one", "pick_many"})
# "for your ... app" glued to the end makes a general question look special: it is taken off before the swap test
_GLUED = re.compile(
    r"[,\s]*\b(?:for|in|of|with|about|on)\s+(?:your|the|this|our)\b(?:\s+[\w'“”\"-]+){0,4}?\s+"
    r"(?:app|application|project|idea|business|service|product)\b",
    re.IGNORECASE,
)
USUAL = "usual: "  # a row the feature card will show, handed to the planner while the card is being made
READS_BADLY = "it reads badly"  # the auditor's mark for a question whose words are the trouble
_MOCK = "[mock]"
_NEGATIVE = frozenset({"no", "never", "nobody", "none", "nothing", "without", "not", "नहीं", "बिना"})
# words of an answer that say nothing by themselves when it is compared with a row of the feature card
_EMPTY = frozenset(
    [
        "a",
        "an",
        "the",
        "and",
        "or",
        "of",
        "to",
        "for",
        "with",
        "who",
        "that",
        "which",
        "in",
        "on",
        "at",
        "by",
        "from",
        "so",
        "if",
        "as",
        "it",
        "its",
        "is",
        "are",
        "be",
        "i",
        "me",
        "my",
        "we",
        "our",
        "you",
        "your",
        "he",
        "she",
        "they",
        "them",
        "their",
        "his",
        "her",
        "this",
        "these",
        "those",
        "there",
        "will",
        "can",
        "may",
        "do",
        "does",
        "only",
        "also",
        "then",
        "when",
        "gives",
        "give",
        "get",
        "gets",
        "given",
        "set",
        "time",
    ]
)


@dataclass(frozen=True)
class Asked:
    """A question that was already put, and the checklist lines it stood for."""

    card_id: str
    lines: tuple[str, ...]
    question: str
    intent: str = ""


@dataclass(frozen=True)
class PackageRules:
    """What the package talk checks a question against, beside the rules every question has."""

    closed: frozenset[str] = frozenset()  # lines the person settled outright: never asked again
    asked: tuple[Asked, ...] = ()  # a second question on such a line must be about something else
    refused: tuple[str, ...] = ()
    vague: bool = (
        False  # nothing is known yet: the one grounding question has no word of the project to use
    )
    # words of this app beside the person's own: the feature card, the hypothesis, the glossary
    own_words: frozenset[str] = frozenset()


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


# --------------------------------------------------------------------------------------- the words of this app
@lru_cache(maxsize=1)
def _general() -> frozenset[str]:
    return frozenset(stem(w) for phrase in checklist().general_words for w in tokenize(phrase))


def _is_general(word: str) -> bool:
    known, base = _general(), stem(word)
    if base in known:
        return True
    for ending in ("ing", "ed", "er", "d"):
        cut = base.removesuffix(ending)
        if cut != base and len(cut) >= 2:
            doubled = len(cut) > 3 and cut[-1] == cut[-2]
            if cut in known or f"{cut}e" in known or (doubled and cut[:-1] in known):
                return True
    return False


def names_this_app(text: str, terms: Collection[str]) -> bool:
    """Is there a word in it that belongs to one app and not to every app? A word of the person or of the model's picture
    of the app always counts; so does any other word that is not in the general vocabulary."""
    return contains_project_term(text, terms) or any(
        not _is_general(w) for w in extract_terms(text)
    )


def hypothesis_words(hyp: DomainHypothesis | None) -> frozenset[str]:
    """The words the model's guess about the app brings along: its people, its features and what they call things."""
    if hyp is None:
        return frozenset()
    texts = [*hyp.likely_roles, *(f.name for f in hyp.likely_features)]
    called = [w for g in hyp.glossary_candidates for w in (g.term, *g.synonyms)]
    return frozenset([*(w for t in texts for w in extract_terms(t)), *(c for c in called if c)])


@lru_cache(maxsize=1)
def _plain_texts() -> frozenset[str]:
    alone = [line.alone for line in checklist().lines if line.alone is not None]
    return frozenset(normalize(q) for plain in alone for q in plain.question.values())


def is_plain(question: str) -> bool:
    """One of the plain questions of the checklist, asked because the model had none (mock mode asks only these)."""
    return normalize(question.replace(_MOCK, "")) in _plain_texts()


def fits_any_app(card: Card, terms: Collection[str]) -> bool:
    """Surely general: without a glued-on "for your ... app", neither the question nor one of its answers has a word that
    is not used in every app. Everything else is for the auditor to judge."""
    if is_plain(card.question):
        return False  # general on purpose, and counted as such
    texts = [_GLUED.sub(" ", card.question), *(f"{o.label} {o.description}" for o in card.options)]
    return not any(names_this_app(t, terms) for t in texts)


def brings_back(label: str, refused: Collection[str]) -> str:
    """The refused thing an answer offers, or "". An answer that says no to it does not offer it."""
    words = tokenize(label)
    if words and words[0] in _NEGATIVE:  # "No payments" says no; "No, they pay by card" does not
        _, comma, rest = label.partition(",")
        return brings_back(rest, refused) if comma else ""
    return is_refused(label, refused)


# --------------------------------------------------------------------------------- against the feature card
def decided_by_card(card: Card, rows: Sequence[CardOption]) -> str:
    """The row of the feature card that already gives one of the answers of this question, or "". Both stand on the same
    page, so the person would decide the same thing twice. An answer of one or two words is too little to tell."""
    for option in card.options:
        said = {stem(w) for w in tokenize(option.label.replace(_MOCK, "")) if w not in _EMPTY}
        if len(said) < MIN_DECIDED_WORDS:
            continue
        for row in rows:
            text = {stem(w) for w in tokenize(f"{row.label} {row.description}")}
            if row.decision != "no" and share_found(said, text) == 1.0:
                return row.label
    return ""


def card_covers(line: Line, rows: Sequence[CardOption]) -> bool:
    """Does a row of the feature card already speak about what this line asks (its own words for it)?"""
    cues = {stem(normalize(c)) for c in line.cues}
    return any(cues & {stem(w) for w in tokenize(f"{r.label} {r.description}")} for r in rows)


def _same_question(card: Card, lines: Sequence[str], asked: Asked) -> bool:
    """The same matter on the same line. The line alone says nothing: a no-show and a broken thing are both N11."""
    if not set(lines) & set(asked.lines):
        return False
    return same_matter(card.question, asked.question) or same_matter(card.intent, asked.intent)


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
    if card.parent_card_id is None:
        if lines and all(x in rules.closed for x in lines):
            out.append(("already_answered", f"the person settled {', '.join(lines)} already"))
        elif same := next((a for a in rules.asked if _same_question(card, lines, a)), None):
            out.append(("already_answered", f"{same.card_id} asked this already"))
    for i, text in enumerate([card.question, *(o.label for o in card.options)]):
        thing = brings_back(text, rules.refused) if i else is_refused(text, rules.refused)
        if thing:
            out.append(
                ("refused", f"“{text[:60]}” brings back “{thing}”, which the person does not want")
            )
            break
    known = {*terms, *rules.own_words}
    if not rules.vague and card.parent_card_id is None and fits_any_app(card, known):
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
        if brings_back(option.label["en"], refused) and not safe:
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
    """The question about one line made without a model: a common situation in plain words. It claims nothing about their
    app; None when it cannot be asked honestly (it is about something refused, or too few answers are left)."""
    lang = _lang(language)
    if not _usable(line, texts, refused) or line.alone is None:
        return None
    options = _options(line.alone, refused, lang)
    if len(options) < MIN_OPTIONS:
        return None
    best = next((o.id for o in options if o.recommended), None)
    return Card(
        id=card_id,
        frame="planned",
        slots=[],  # a chosen answer is a statement about the app, never a list element of the Brief
        type="choose_one",
        question=line.alone.question[lang],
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
    "USUAL",
    "Asked",
    "PackageRules",
    "brings_back",
    "card_covers",
    "decided_by_card",
    "fits_any_app",
    "hypothesis_words",
    "is_plain",
    "names_this_app",
    "package_issues",
    "plain_card",
    "plain_cards",
    "unclear_card",
    "unclear_text",
]
