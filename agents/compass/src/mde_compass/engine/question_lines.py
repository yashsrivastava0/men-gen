"""The checklist against what the person said (prompt 14, 3.1): every line gets a mark, and the marks decide what may be
asked, what is guessed and what the research step looks up.

``mark_lines`` is the one place a mark is made. The planner sees the open lines, the validators refuse a question about a
closed one (a line the person already answered is never asked again, CMP-15), and the package takes its guesses, open
points and look-ups from the same marks. Pure functions over plain data: no model, no store, no kind of app."""

from __future__ import annotations

import re
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import Literal

from mde_compass.catalog.checklist import Checklist, Line, checklist
from mde_compass.domain.interview import QaRecord
from mde_compass.domain.slots import SlotRecord
from mde_compass.engine.language import contains_phrase, normalize
from mde_compass.engine.slots import USER_GIVEN, is_blank
from mde_compass.engine.terms import extract_terms, stem, tokenize

Mark = Literal["said", "follows", "usual", "look_up", "can_wait", "only_user", "half_sure"]
LINE_PREFIX = "domain:"  # a line on a card: ``domain:N08`` (a need id every reader already accepts)
ANSWERED = ("answered",)
LEFT = ("skipped", "you_decide")
_LINE_ID = re.compile(r"^N\d{2}$")
_CLAUSE = re.compile(r"[.;:,!?\n()।]+|\s[-–—]\s")
_JOINED = re.compile(r"\s+(?:or|nor|या|ya|and(?=\s+(?:no|never|not|without)\s))\s+")
OTHER_CASE = "another_case"  # how such a line is marked for the planner (``LineBrief.mark``)
DEAR = 4  # from this cost on a wrong guess is worth a question before anything cheaper
REFUSED_WORDS = 4  # "no <up to four words>"


@dataclass(frozen=True)
class LineMark:
    """One line of the checklist as it stands now. ``closed``: it is not asked (again). ``cards`` are the questions that
    touched it, ``left_to_us`` says the person had the choice and gave it to us."""

    id: str
    what: str
    mark: Mark
    cost: int
    asked_in: str
    closed: bool
    why: str = ""
    cards: list[str] = field(default_factory=list)
    left_to_us: bool = False


# --------------------------------------------------------------------------------------------- lines on a card
def need_of(line_id: str) -> str:
    return f"{LINE_PREFIX}{line_id}"


def lines_of(need_ids: Iterable[str]) -> list[str]:
    """The checklist lines a card serves."""
    found = (n.removeprefix(LINE_PREFIX) for n in need_ids if n.startswith(LINE_PREFIX))
    return [x for x in dict.fromkeys(found) if _LINE_ID.match(x)]


def own_needs(need_ids: Sequence[str], data: Checklist | None = None) -> list[str]:
    """The needs a question is really about: its first line with that line's slots. An answer about a broken thing
    touches the money, but it is not the answer to "how does money move"."""
    lines = [x for x in map((data or checklist()).line, lines_of(need_ids)) if x is not None]
    if len(lines) < 2:
        return list(need_ids)
    beside = {n for x in lines[1:] for n in (need_of(x.id), *x.slots)} - set(lines[0].slots)
    return [n for n in need_ids if n not in beside]


# -------------------------------------------------------------------------------------------- the person's words
def _hits(texts: Iterable[str], phrases: Iterable[str]) -> str:
    """The first phrase that stands in one of the texts as whole words (a plural counts), or ""."""
    norms = [normalize(t) for t in texts]
    stems = [{stem(w) for w in tokenize(t)} for t in texts]
    for phrase in phrases:
        norm = normalize(phrase)
        for text, words in zip(norms, stems, strict=True):
            if contains_phrase(text, norm) or (" " not in norm and stem(norm) in words):
                return phrase
    return ""


def wants_us_to_decide(texts: Sequence[str], data: Checklist | None = None) -> bool:
    """ "You decide everything", "just build it": the person wants to answer (nearly) nothing."""
    return bool(_hits(texts, (data or checklist()).decide_all))


def is_vague(texts: Sequence[str]) -> bool:
    """ "Make me an app": nothing in it says what the app is about."""
    return not any(extract_terms(t) for t in texts)


def with_others(texts: Sequence[str], data: Checklist | None = None) -> bool:
    return bool(_hits(texts, (data or checklist()).others))


_OPENINGS = tuple(
    re.compile(p, re.IGNORECASE)
    for p in (
        r"^(?:hi|hello|hey|namaste|नमस्ते)\b[\s,!.]*",
        r"^(?:i|we)(?:'d| would)?\s+(?:want|need|like)(?:\s+to)?\s+",
        r"^(?:please\s+)?(?:make|build|create|develop|design|have)\s+(?:me\s+|us\s+)?",
        r"^(?:an?|the|my|our|some)\s+",
        r"^(?:(?:mobile|phone|new|simple|small|little)\s+)*(?:app|application)\s+"
        r"(?:for|where|that|which|to|with|in\s+which|so\s+that)\s+",
        r"^मुझे\s+(?:एक\s+)?",
    )
)
_HI_ENDING = re.compile(
    r"\s*(?:का|की|के)?\s*(?:लिए\s+)?(?:एक\s+)?(?:ऐप|एप)\s*(?:चाहिए|बनाना.*|बनाओ|बना दो)?$"
)
_LOOSE_END_WORDS = (
    "a an the and or of to for with who that which in on at by from so their his her its is are "
    "का की के और"
)
_LOOSE_END = frozenset(_LOOSE_END_WORDS.split())


_SENTENCE = re.compile(r"(?<=[.!?।])\s+|\n+")
_APP_WORD = re.compile(r"\b(?:app|application)\b|ऐप|एप", re.IGNORECASE)


# who they are, not what the app does: such a sentence names the app only when there is no other
_ABOUT_ME = re.compile(
    r"^(?:hi\b\W*|hello\b\W*)?(?:i|we)(?:'m|'re| am| are| run| have| own| work| lead| manage)\b",
    re.IGNORECASE,
)


def short_idea(texts: Sequence[str], *, words: int = 9) -> str:
    """A few of the person's OWN words that name the idea, for a sentence made without a model ("" when they gave none).
    Never a paraphrase: a cut piece of what they wrote."""
    # the sentence that speaks of the app names it best ("I want an app where ..."), wherever it stands
    sentences = [s for t in texts for s in _SENTENCE.split(t)]
    for text in sorted(
        sentences, key=lambda s: (not _APP_WORD.search(s), bool(_ABOUT_ME.search(s)))
    ):
        if not extract_terms(text):
            continue
        rest = " ".join(text.split())
        for opening in _OPENINGS:
            rest = opening.sub("", rest, count=1)
        first = next((c.strip() for c in _CLAUSE.split(rest) if extract_terms(c)), "")
        first = _HI_ENDING.sub("", first)
        parts = first.replace("“", "").replace("”", "").split()
        cut = parts[:words]
        if len(parts) > words:
            joint = next(
                (i for i, w in enumerate(cut) if i >= 3 and w.casefold() in ("and", "और")), 0
            )
            cut = cut[:joint] if joint else cut
        while cut and cut[-1].casefold() in _LOOSE_END:
            cut.pop()
        if cut:
            return " ".join(cut)
    return ""


# ------------------------------------------------------------------------------------------------- refused
def _refused_in(clause: str, data: Checklist) -> list[str]:
    rules = data.refusals
    norm = normalize(clause)
    tail = ""
    for phrase in rules.before:
        cue = normalize(phrase)
        if contains_phrase(norm, cue):
            tail = norm.split(cue, 1)[0].strip()
            return [" ".join(tail.split()[-REFUSED_WORDS:])] if tail else []
    lead = re.sub(r"^(?:and|but|please|also|aur|lekin)\s+", "", norm)
    for phrase in sorted(rules.start, key=len, reverse=True):
        cue = normalize(phrase)
        if lead.startswith(cue + " "):
            tail = lead[len(cue) :].strip()
            break
    if not tail:
        for phrase in sorted(rules.after, key=len, reverse=True):
            cue = normalize(phrase)
            if contains_phrase(norm, cue):
                tail = norm.split(cue, 1)[1].strip()
                break
    if not tail:
        return []
    out: list[str] = []
    for piece in _JOINED.split(f" {tail} "):
        for phrase in sorted(
            rules.start, key=len, reverse=True
        ):  # "no chat and never any payments"
            again = normalize(phrase)
            piece = re.sub(rf"^\s*(?:and\s+)?{re.escape(again)}\s+", "", piece)
        words = piece.split()
        while words and words[0] in ("a", "an", "any", "the", "to", "have"):
            words = words[1:]
        stop = next(
            (
                i
                for i, w in enumerate(words)
                if i and w in _LOOSE_END | {"because", "but", "please", "when", "if"}
            ),
            len(words),
        )
        words = words[: min(stop, REFUSED_WORDS)]
        if words and not data.refusals.not_a_refusal & {words[0]} and extract_like(words):
            out.append(" ".join(words))
    return out


def extract_like(words: Sequence[str]) -> bool:
    """At least one word that carries meaning (a capability word counts even when every app has it)."""
    return any(len(w) >= 2 and w not in _LOOSE_END for w in words)


def _bare(words: Sequence[str]) -> str:
    rest = list(words)
    while rest and rest[0] in ("a", "an", "any", "the", "and", "or", "nor"):
        rest = rest[1:]
    return " ".join(rest) if rest and extract_like(rest) else ""


def _refused_list(sentence: str, data: Checklist) -> list[str]:
    """ "Not wanted: online payment, a shop, ratings": everything under such a title, up to the end of the sentence."""
    head, colon, tail = sentence.partition(":")
    title = " ".join(w for w in normalize(head).split() if not w.isdigit())
    if not colon or not tail.strip():
        return []
    if not any(title.endswith(normalize(t)) for t in data.refusals.list_titles):
        return []
    parts = re.split(r"[,;/]|\s(?:and|और|aur)\s", tail)
    pieces = (p for part in parts for p in _JOINED.split(f" {part} "))
    return [x for x in (_bare(normalize(p).split()[:6]) for p in pieces) if x]


def _and_the_rest(clauses: Sequence[str], data: Checklist) -> list[str]:
    """ "No payments, ratings or adverts": short pieces after a refusal belong to it when an "or" closes the list."""
    out: list[str] = []
    for clause in clauses:
        norm = normalize(clause)
        if _refused_in(clause, data):
            return []
        pieces = [_bare(p.split()) for p in _JOINED.split(f" {norm} ")]
        closes = len(pieces) > 1 or norm.startswith(("or ", "nor "))
        if any(len(p.split()) > 3 for p in pieces):
            return []
        out += [p for p in pieces if p]
        if closes:
            return out
    return []


def refused_things(
    texts: Iterable[str], known: Iterable[str] = (), data: Checklist | None = None
) -> list[str]:
    """What the person does not want in the app: what their sentences refuse plus what is already ``known`` (the slots,
    the things they set to "no"). Short pieces of their own words."""
    rules = data or checklist()
    found = [k.strip() for k in known if k.strip()]
    for sentence in (s for text in texts for s in _SENTENCE.split(text)):
        listed = _refused_list(sentence, rules)
        if listed:
            found += listed
            continue
        clauses = [c.strip() for c in _CLAUSE.split(sentence) if c.strip()]
        for n, clause in enumerate(clauses):
            here = _refused_in(clause, rules)
            found += here
            if here and n + 2 <= len(clauses):
                found += _and_the_rest(clauses[n + 1 :], rules)
    out: dict[frozenset[str] | str, str] = {}
    for (
        thing
    ) in found:  # "Fees in the app" and "fees" are one thing, in the words it was said first
        words = _content(thing)
        out.setdefault(frozenset(words - _APP_ITSELF or words) or thing, thing)
    return list(out.values())


def _content(text: str) -> set[str]:
    return {stem(w) for w in tokenize(text) if w not in _LOOSE_END}


_APP_ITSELF = frozenset({"app", "application", "ऐप", "एप"})  # "no fees in the app" refuses fees


def _under_another_name(word: str, label: str, mine: Collection[str], data: Checklist) -> bool:
    """Does the label hold another word for this one? ("payments": "checkout"; "online": "in the app")"""
    for group in data.also_called:
        if word not in {stem(normalize(w)) for w in group}:
            continue
        for other in group:
            name = normalize(other)
            if stem(name) in mine or (" " in name and contains_phrase(label, name)):
                return True
    return False


def is_refused(label: str, refused: Iterable[str], data: Checklist | None = None) -> str:
    """The refused thing this label brings back, under its own or another name, or "". Every word of the thing must be
    there in one way or the other: "online payment" comes back as "pay in the app", not as "the sum to pay"."""
    rules = data or checklist()
    mine, norm = _content(label), normalize(label)
    for thing in refused:
        theirs = _content(thing)
        theirs = theirs - _APP_ITSELF or theirs
        if not theirs or not mine:
            continue
        if theirs <= mine:
            return thing
        # a refused capability in one or two words: the other words for it count too ("payments" and "checkout")
        if len(theirs) <= 2 and all(
            w in mine or _under_another_name(w, norm, mine, rules) for w in theirs
        ):
            return thing
    return ""


# --------------------------------------------------------------------------------- the same matter
MATCH_MIN_PREFIX = 4
SAME_MATTER = 0.6  # that share of the words of the shorter text


def same_word(a: str, b: str) -> bool:
    """The same word allowing an ending (``pause`` / ``pausing``, ``work`` / ``works``, a Hindi inflection): one
    shared prefix of at least four letters that covers all but two letters of the shorter word."""
    if a == b:
        return True
    shared = 0
    for x, y in zip(a, b, strict=False):
        if x != y:
            break
        shared += 1
    return shared >= max(MATCH_MIN_PREFIX, min(len(a), len(b)) - 2)


def share_found(words: Collection[str], other: Collection[str]) -> float:
    """How much of ``words`` stands in ``other``, endings aside (0.0 for no words)."""
    return sum(any(same_word(w, o) for o in other) for w in words) / len(words) if words else 0.0


def same_matter(a: str, b: str) -> bool:
    """Do two questions speak about the same thing? Most words of the shorter one stand in the other. Code sees only
    the words; what is the same in other words is the auditor's to find."""
    mine, theirs = ({stem(t) for t in extract_terms(x)} for x in (a, b))
    short, long = sorted((mine, theirs), key=len)
    return len(short) >= 2 and share_found(short, long) >= SAME_MATTER


# --------------------------------------------------------------------------------------------------- marks
def _said_by_slot(line: Line, slots: Mapping[str, SlotRecord]) -> str:
    for slot_id in line.slots:
        rec = slots.get(slot_id)
        if rec is not None and rec.status in USER_GIVEN and not is_blank(rec.value):
            return slot_id
    return ""


def _of_part(part: str, qa: Sequence[QaRecord]) -> list[QaRecord]:
    return [q for q in qa if q.card.origin == part and q.status not in ("dropped", "superseded")]


def _spoken(q: QaRecord) -> str:
    """The answer itself: the labels they chose and their own words."""
    ids = [str(i) for i in (q.answer if isinstance(q.answer, list) else [q.answer])]
    labels = [o.label for o in q.card.options if o.id in ids]
    typed = [] if labels or not isinstance(q.answer, str) else [q.answer]
    return " ".join([*labels, *typed, q.custom_text or ""]).strip()


def _settling(line: Line, live: Sequence[QaRecord]) -> tuple[list[QaRecord], str]:
    """The questions that are about this line, and the id of an answered one that only touches it. A question may serve
    two lines: it is about the first one; the second is settled by it only when the answer itself speaks of it."""
    mine: list[QaRecord] = []
    beside = ""
    for q in live:
        served = lines_of(q.card.need_ids)
        if line.id not in served:
            continue
        if served[0] == line.id or q.status == "open":
            mine.append(q)
        elif q.status in ANSWERED:
            if _hits([_spoken(q)], [*line.settles, *line.cues]):
                mine.append(q)
            else:
                beside = q.card_id
    return mine, beside


def mark_lines(
    *,
    texts: Sequence[str],
    slots: Mapping[str, SlotRecord],
    qa: Sequence[QaRecord],
    reopened: Collection[str] = (),
    data: Checklist | None = None,
) -> list[LineMark]:
    """A mark for each of the 48 lines. ``texts`` are the person's sentences, ``qa`` the ledger of questions, ``reopened``
    the lines whose answer was unclear (they may be asked once more, by a question that refines the first)."""
    rules = data or checklist()
    vague = is_vague(texts)
    refused = refused_things(texts, data=rules)
    live = [q for q in qa if q.status not in ("dropped", "superseded")]
    out: list[LineMark] = []
    for line in rules.lines:
        part = {"features": "features", "look": "look"}.get(line.asked_in)
        mine, beside = (_of_part(part, live), "") if part else _settling(line, live)
        cards = [q.card_id for q in mine]
        answered = [q for q in mine if q.status in ANSWERED]
        mark: Mark = line.unsaid
        why, closed, left = "", line.asked_in != "questions", False
        slot = _said_by_slot(line, slots)
        cue = _hits(texts, line.cues) if line.cues else ""
        plain = (
            _hits(texts, line.settles) if line.settles else ""
        )  # they said it outright ("nobody pays")
        if answered:
            mark, why, closed = "said", f"answered in {answered[-1].card_id}", True
        elif slot:
            mark, why, closed = "said", f"the person said it ({slot})", True
        elif plain and line.id not in reopened:
            mark, why, closed = "said", f"they wrote “{plain}”", True
        elif mine:  # asked: open on screen, or left to us
            closed = True
            left = all(q.status in LEFT for q in mine)
            if left:
                mark, why = "usual", "the person left this to us"
            else:
                why = f"on screen in {cards[-1]}"
        elif line.id == "N01":
            mark, why = (
                ("only_user", "nothing says what it is about") if vague else ("said", "the idea")
            )
            closed = not vague
        elif line.cues and (thing := next((r for r in refused if _hits([r], line.cues)), "")):
            mark, why, closed = "said", f"the person does not want {thing}", True
        elif cue and mark == "only_user":
            mark, why = "half_sure", f"they mentioned “{cue}”"
        elif beside and mark == "only_user":
            mark, why = "half_sure", f"their answer in {beside} touches it"
        if line.id in reopened and answered:
            mark, why, closed = "half_sure", "their answer left something open", False
        out.append(
            LineMark(line.id, line.what, mark, line.cost, line.asked_in, closed, why, cards, left)
        )
    return out


def open_lines(marks: Sequence[LineMark]) -> list[LineMark]:
    """What a counted question may still be about, the most expensive wrong guess first. A line that costs little when
    we guess wrong stands behind every other one, also when nothing at all was said about it."""
    pool = [m for m in marks if m.asked_in == "questions" and not m.closed]
    return sorted(pool, key=lambda m: (m.cost < DEAR, m.mark != "only_user", -m.cost, m.id))


def other_cases(marks: Sequence[LineMark], qa: Sequence[QaRecord]) -> list[tuple[LineMark, str]]:
    """Dear lines that hold many cases, of which ONE is answered: a thing that came back broken says nothing about a thing
    that comes back late. Each with the question that settled its case."""
    asked = {q.card_id: q.card.question for q in qa if q.status in ANSWERED}
    out: list[tuple[LineMark, str]] = []
    for m in marks:
        line = checklist().line(m.id)
        if line is None or not line.many_cases or not m.closed:
            continue
        settled = [asked[c] for c in m.cards if c in asked]
        if settled:
            out.append((m, " / ".join(settled)))
    return out


__all__ = [
    "DEAR",
    "OTHER_CASE",
    "LineMark",
    "Mark",
    "is_refused",
    "is_vague",
    "lines_of",
    "mark_lines",
    "need_of",
    "open_lines",
    "other_cases",
    "own_needs",
    "refused_things",
    "same_matter",
    "same_word",
    "share_found",
    "short_idea",
    "wants_us_to_decide",
    "with_others",
]
