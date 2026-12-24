"""Reading one sentence somebody types on the approval page: a name for the app, something they do not want, something
they want as well, or something about a record that is there. Pure functions; the words stand in
``catalog/package_words.yaml`` and, for refusals, in ``catalog/checklist.yaml``. No kind of app is known here."""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Iterable, Mapping, Sequence

from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.package_words import package_words
from mde_compass.engine.language import normalize
from mde_compass.engine.package_words import fold, has_number_word, numbers_in
from mde_compass.engine.question_lines import refused_things
from mde_compass.engine.router import is_exact, load_phrases
from mde_compass.engine.terms import STOPWORDS, extract_terms, stem, tokenize

_CLAUSE = re.compile(r"[.;:,!?\n।]+|\s[-–—]\s")
_SENTENCE = re.compile(r"[.!?।\n]+")
_THING = "thing"  # stands for a name while the words before it are read
_QUOTES = "“”\"'‘’«» "
_POLITE = re.compile(r"\s*\b(?:please|pls)\b\s*$", re.IGNORECASE)
_PLEASE = re.compile(r"^\s*(?:(?:and|oh|ok|okay|so|then|please|pls)\b[\s,]*)+", re.IGNORECASE)
_FILLERS = frozenset(  # beside what is wished for, these say nothing
    [
        "a",
        "an",
        "the",
        "to",
        "of",
        "in",
        "it",
        "its",
        "we",
        "i",
        "you",
        "us",
        "me",
        "our",
        "my",
        "your",
        "have",
        "be",
        "able",
        "get",
        "do",
        "some",
        "also",
        "and",
        "but",
        "so",
        "then",
        "too",
        "as",
        "well",
        "actually",
        "really",
        "still",
        "now",
        "please",
        "app",
        "yes",
        "again",
        "मुझे",
        "हमें",
        "हमको",
        "भी",
        "में",
        "ऐप",
        "को",
        "का",
        "की",
        "के",
        "mujhe",
        "hume",
        "bhi",
        "mein",
        "ko",
        "ka",
        "ki",
        "ke",
    ]
)
_ARTICLE = re.compile(r"^(?:an?|the|to|have|be able to)\s+", re.IGNORECASE)
MAX_NAME_WORDS = 6
MAX_WISH_WORDS = (
    10  # a longer one is a wish only when the sentence begins with "add ..." or "also ..."
)
MAX_NAME = 60  # characters
MAX_FOUND = 4
COMMON = (
    0.4  # a word that stands in more than this share of the records says nothing about one of them
)


def terms(text: str) -> set[str]:
    """The words of a text that carry meaning; of a text that has only common words, these."""
    words = tokenize(text)
    found = extract_terms(text) or [w for w in words if w not in STOPWORDS and not w.isdigit()]
    return {stem(t) for t in found or words}


def _in_names(text: str) -> set[str]:
    """The words that can be part of a name: also "tool" and "page", which say nothing about an app by themselves."""
    return {stem(w) for w in tokenize(text) if w not in STOPWORDS and not w.isdigit()}


def _clauses(text: str) -> list[str]:
    return [c.strip() for c in _CLAUSE.split(text) if c.strip()]


def app_name_in(text: str) -> str:
    """ "Call it Shed", "इसका नाम शेड रखो": the name, as it was written, or ""."""
    for clause in _clauses(text):
        for template in sorted(package_words().app_names, key=len, reverse=True):
            before, after = (re.escape(x.strip()) for x in template.split("{name}"))
            end = rf"\s+{after}" if after else ""
            m = re.search(rf"(?:^|\s){before}\s+(.+?){end}$", clause, re.IGNORECASE)
            name = _POLITE.sub("", m.group(1)).strip(_QUOTES) if m else ""
            if name and len(name.split()) <= MAX_NAME_WORDS:
                return name
    return ""


def _conditional(clause: str) -> bool:
    """ "People can look around without an account" refuses nothing; "without an account" alone does."""
    words = f" {fold(clause)} "
    return any(words.find(f" {fold(c)} ") > 0 for c in package_words().conditions)


def _named(sentence: str, names: Iterable[str]) -> str:
    """ "Leave out: Report a person or a problem" means the record of that name, not two things."""
    text = sentence.strip(_QUOTES + ".!?।")
    for name in sorted({n.strip() for n in names if n.strip()}, key=len, reverse=True):
        if not text.casefold().endswith(name.casefold()):
            continue
        before = text[: len(text) - len(name)]
        if (not before or not before[-1].isalnum()) and refused_things([f"{before}{_THING}"]) == [
            _THING
        ]:
            return name
    return ""


def refusals_in(text: str, names: Iterable[str] = ()) -> tuple[list[str], str]:
    """What the text says no to, and the text without these parts. ``names``: what the records are called."""
    known = list(names)
    refused: list[str] = []
    rest: list[str] = []
    for sentence in _SENTENCE.split(text):
        if not sentence.strip():
            continue
        name = _named(sentence, known)
        if name:
            refused.append(name)
            continue
        clauses = _clauses(sentence)
        free = [c for c in clauses if _conditional(c)]
        things = [
            x
            for x in refused_things([sentence])
            if not any(f" {fold(x)} " in f" {fold(c)} " for c in free)
        ]
        if not things:  # the sentence as a whole says nothing: each part of it alone
            things = [x for c in clauses if c not in free for x in refused_things([c])]
        refused += things
        if not things:
            rest.append(sentence.strip())
        elif ":" not in sentence:  # a list with a title is nothing but the list
            said = [f" {fold(x)} " for x in things]
            rest += [c for c in clauses if not any(x in f" {fold(c)} " for x in said)]
    return list(dict.fromkeys(refused)), ", ".join(rest) if refused else text


def no_to(text: str) -> list[str]:
    """What a sentence says no to, without looking at the names of the records."""
    return refusals_in(text)[0]


def _cue(cues: Iterable[str], clause: str) -> re.Match[str] | None:
    """The longest of the cues that stands in the clause as whole words."""
    for cue in sorted(cues, key=len, reverse=True):
        m = re.search(rf"(?<!\w){re.escape(cue)}(?!\w)", clause, re.IGNORECASE)
        if m is not None:
            return m
    return None


def _joined(text: str) -> str:
    """ "Also, a calendar" and "Add: a map" are one part, not two."""
    cues = {fold(x) for x in (*package_words().wishes, *package_words().wish_starts)}
    parts = re.split(r"(?<=\w)\s*[:,]\s+", text, maxsplit=1)
    whole = len(parts) == 2 and fold(_PLEASE.sub("", parts[0])) in cues
    return " ".join(parts) if whole else text


def wish_in(text: str) -> str:
    """What somebody wants as well, in their own words, or "". "Add that nobody sees it" says something about what is
    there and wishes for nothing new."""
    known = package_words()
    ends = {fold(x) for x in known.name_ends}
    for clause in _clauses(_joined(text)):
        plain = _PLEASE.sub("", clause)
        first = _cue(known.wish_starts, plain)
        m = _cue(known.wishes, plain) or (
            first if first is not None and not first.start() else None
        )
        if m is None:
            continue
        sides = (plain[m.end() :], plain[: m.start()])
        wish = next((x for x in sides if set(tokenize(x)) - STOPWORDS), "")
        wish = _ARTICLE.sub("", _POLITE.sub("", wish).strip(_QUOTES))
        words = wish.split()
        if not words or fold(words[0]) in ends:
            continue
        if len(words) <= MAX_WISH_WORDS or not m.start():
            return wish[:1].upper() + wish[1:]
    return ""


def says_nothing(text: str) -> bool:
    """ "You decide", or only the beginning of a wish: nothing in it is about the app."""
    cues = {fold(x) for x in (*package_words().wishes, *package_words().wish_starts)}
    plain = fold(_PLEASE.sub("", text))
    if not plain or plain in cues or plain in {fold(x) for x in checklist().decide_all}:
        return True
    return is_exact(normalize(text), load_phrases().intents["you_decide"]) is not None


def short_name(wish: str) -> str:
    """A name for a feature out of a wish: all of it, or its beginning as far as it means something by itself."""
    words = wish.split()
    if len(wish) <= MAX_NAME and len(words) <= MAX_WISH_WORDS:
        return wish
    ends = {fold(x) for x in package_words().name_ends}
    whole = [
        " ".join(words[:n])
        for n in range(1, len(words) + 1)
        if len(" ".join(words[:n])) <= MAX_NAME and n <= MAX_WISH_WORDS
    ] or [wish[:MAX_NAME].strip()]
    cut = [x for n, x in enumerate(whole, 1) if n < len(words) and fold(words[n]) in ends]
    return next((x for x in cut if len(terms(x)) >= 2), cut[-1] if cut else whole[-1])


def is_rule(wish: str) -> bool:
    """ "Add a limit of three for each person", "also 3 days for the big ones": a figure or a border, no new thing. Only
    the beginning counts: "a page where they see what must come back" is a page."""
    known = package_words()
    ends = {fold(x) for x in known.name_ends}
    words = wish.split()
    head = " ".join(words[: next((n for n, w in enumerate(words) if fold(w) in ends), len(words))])
    first = next(iter(tokenize(head)), "")
    return (
        bool(numbers_in(first))
        or has_number_word(first)
        or any(f" {fold(w)} " in f" {fold(head)} " for w in known.rule_words)
    )


def wants_back(text: str, thing: str) -> bool:
    """ "We want chat after all": the sentence asks for exactly this thing, and does not say no to anything."""
    known = package_words()
    for clause in _clauses(text):
        words = f" {fold(clause)} "
        if any(f" {fold(n)} " in words for n in known.negations):
            continue
        sure = [c for c in map(fold, known.back_again) if f" {c} " in words]
        for cue in sure:
            words = words.replace(f" {cue} ", " ")
        cues = [c for c in map(fold, known.wants_back) if f" {c} " in words]
        if not (sure or cues):
            continue
        asked = words
        if cues:
            before, _, after = words.partition(f" {max(cues, key=len)} ")
            asked = after if set(tokenize(after)) - _FILLERS else before
        mine = {stem(t) for t in tokenize(asked) if t not in _FILLERS}
        theirs = terms(thing)
        named = theirs if theirs <= mine else _also_called(mine, thing)
        if named and len(mine - named) <= (1 if sure else 0):
            return True
    return False


def _also_called(words: set[str], thing: str) -> set[str]:
    """The words that are another name of the thing."""
    theirs = terms(thing)
    for group in checklist().also_called:
        names = [{stem(x) for x in tokenize(w)} for w in group]
        if not any(theirs <= n for n in names):
            continue
        for name in names:
            mine = {
                w
                for w in words
                for n in name
                if w == n or (w[: len(n)] == n and len(w) < len(n) + 4)
            }
            if name and len(mine) == len(name):
                return mine
    return set()


def stands_for(name: str, thing: str) -> bool:
    """Whether ``name`` is the name of ``thing``: it holds all its words, or is only another word for it."""
    mine, theirs = terms(name), terms(thing)
    if not mine or not theirs:
        return False
    if theirs <= mine:
        return True
    for group in checklist().also_called:
        words = {stem(fold(w)) for w in group}
        if theirs <= words and mine <= words:
            return True
    return False


def is_about_look(text: str, loosely: bool = False) -> bool:
    """``loosely``: also a word like "blue" or "bigger", which can mean something else in a longer sentence."""
    words = f" {fold(text)} "
    cues = (*checklist().never_ask["look"], *(package_words().look_words if loosely else ()))
    return any(f" {fold(cue)} " in words for cue in cues)


def best_matches(
    text: str,
    texts: Mapping[str, Sequence[str]],
    names: Mapping[str, str],
    said: Mapping[str, Sequence[str]],
) -> list[str]:
    """The records that share telling words with the sentence, the best first. A word that stands in many records tells
    little, unless it is in the name: the word the whole app is about stands everywhere, and still means the feature
    that is called so. A word of a line that rests on the person's words (``said``) tells more than one of a usual
    line of ours."""
    wanted = terms(text)
    have = {i: terms(" ".join(lines)) for i, lines in texts.items()}
    often = Counter(w for words in have.values() for w in words & wanted)
    limit = max(3.0, COMMON * len(have))
    telling = {w for w, n in often.items() if n <= limit}
    spoken = _in_names(text)
    in_name = {i: _in_names(names.get(i, "")) & spoken for i in have}
    named = Counter(w for words in in_name.values() for w in words)
    scores: dict[str, float] = {}
    for i, words in have.items():
        title = {w for w in in_name[i] if named[w] <= limit}
        hits = (words & telling) | title
        if hits:
            theirs = terms(" ".join(said.get(i, ())))
            weight = {
                w: 3.0 if w in title else (1.0 if w in theirs else 0.5) / often[w] for w in hits
            }
            scores[i] = len(hits) * sum(weight.values())
    top = max(scores.values(), default=0.0)
    good = [i for i, score in scores.items() if score >= top / 2]
    return sorted(good, key=lambda i: -scores[i])[:MAX_FOUND]


__all__ = [
    "app_name_in",
    "best_matches",
    "is_about_look",
    "is_rule",
    "no_to",
    "refusals_in",
    "says_nothing",
    "short_name",
    "stands_for",
    "terms",
    "wants_back",
    "wish_in",
]
