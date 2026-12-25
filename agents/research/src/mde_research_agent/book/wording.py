"""Search words made from the package by code, and the gate every proposed search passes before it reaches the pool.

A record of the package becomes a handful of content words (``words_of``): no function words, no figures, nothing the user
refused. The gate (:class:`QueryGate`) looks at length, private and refused words, the place, topics the book leaves out and
searches that were made already. What it takes away or refuses is said as a short code.
"""

from __future__ import annotations

import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field, replace
from functools import lru_cache

import regex

from mde_research_agent.book.context import BookContext
from mde_research_agent.book.package_text import package_text
from mde_research_agent.book.places import known_languages
from mde_research_agent.book.steering import knob, load
from mde_research_agent.core.countries import countries
from mde_research_agent.core.language import dominant_script
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import jaccard, stem, stem_set, tokens
from mde_research_agent.domain.book_run import Order
from mde_research_agent.intake.pack import Pack, PLine, PLook, PLookUp
from mde_research_agent.intake.pack_cards import card

_IN_SENTENCE = re.compile(r"\b([a-zà-ÿ][\w'’-]*),? ([^\W\d_][\w-]+)")
_BRACKETS = re.compile(r"\[[^\]]*\]")
# A word with its case, in every script; and one that does not begin a sentence.
_WRITTEN = regex.compile(r"(?<![\p{L}\p{M}\p{N}])\p{L}[\p{L}\p{M}\p{N}'’-]*")
_INSIDE = regex.compile(r"(?<=[\p{L}\p{M}\p{N},;)] )\p{L}[\p{L}\p{M}\p{N}'’-]*")


@lru_cache(maxsize=16)
def stop_words(language: str) -> frozenset[str]:
    """Function words of the package's language, of English and the words every package uses."""
    lists = load("words")["stop"]
    return frozenset(
        str(w).casefold() for key in ("en", "common", language) for w in lists.get(key, ())
    )


def content_words(text: str, language: str = "en") -> list[str]:
    """The words of ``text`` that say something, in order, each once. Figures and single letters are left out."""
    stop = stop_words(language)
    seen: dict[str, str] = {}
    for word in tokens(_BRACKETS.sub(" ", text)):
        if word in stop or word.isdigit() or any(c.isdigit() for c in word) or len(word) < 2:
            continue
        seen.setdefault(stem(word), word)
    return list(seen.values())


def runs(text: str, language: str, sizes: Sequence[int]) -> list[str]:
    """Runs of neighbouring content words ("shared garden tools"): short wordings for a store search."""
    out: list[str] = []
    for part in re.split(r"[.,;:!?()\n]", _BRACKETS.sub(",", text)):
        words = content_words(part, language)
        for size in sizes:
            out += [" ".join(words[i : i + size]) for i in range(len(words) - size + 1)]
    return list(dict.fromkeys(out))


def example_names(pack: Pack) -> frozenset[str]:
    """Names that stand only in the little stories of the package ("Asha reads it"): written with a capital letter in the
    middle of sentences, never small, and in no name of a record. They help no search. A language that writes every noun
    with a capital tells nothing, then the set is empty."""
    texts = tuple(card(pack, n) for n in pack.index())
    names = " ".join(pack.name_of(n) for n in pack.index() if _short(pack, n))
    return _never_small(texts) - frozenset(tokens(names))


@lru_cache(maxsize=8)
def _never_small(texts: tuple[str, ...]) -> frozenset[str]:
    capital: set[str] = set()
    small: set[str] = set()
    for text in texts:
        for before, word in _IN_SENTENCE.findall(text):
            (capital if word[0].isupper() else small).add(word.casefold())
            small.add(before.casefold())
    if len(capital) > 0.2 * max(1, len(small)):
        return frozenset()
    return frozenset(capital - small)


def _short(pack: Pack, number: str) -> bool:
    """A name, not a sentence: features, paths, screens and things have one."""
    return hasattr(pack.find(number), "name")


# --- ordinary words ---------------------------------------------------------------------------------------------------
@lru_cache(maxsize=16)
def list_words(language: str) -> frozenset[str]:
    """The words of our lists that are never the name of an app or of a place, in English and in this language."""
    data = load("words")
    kinds = [w for key in ("en", language) for w in data["place_kinds"].get(key, ())]
    rows = [*kinds, *data["versions"], *data["app_words"]]
    return stop_words(language) | {t for w in rows for t in tokens(str(w))}


def capital_nouns(pack: Pack) -> bool:
    """Does the language of the package write every noun with a capital? Then a capital shows no name."""
    return pack.language.split("-")[0].casefold() in load("words")["capital_nouns"]


def _own_texts(pack: Pack) -> tuple[str, tuple[str, ...]]:
    """What the package says, without the name of the app, its place and its look; and the names of its records."""
    app = replace(pack.app, name=PLine(), place=PLine())
    rows = (*pack.features, *pack.paths, *pack.screens, *pack.things, *pack.people)
    text = package_text(replace(pack, app=app, look=PLook(), look_ups=()))
    return text, tuple(x.name for x in rows)


def ordinary_words(pack: Pack) -> frozenset[str]:
    """The stems of the words the package uses as ordinary ones: written small in its texts, or in the name of a feature, a
    path, a screen, a thing or a kind of people. Where capitals tell nothing, the words of its rules count too."""
    text, names = _own_texts(pack)
    return _ordinary(text, names, tuple(r.text for r in pack.rules), capital_nouns(pack))


def ordinary_beside_name(pack: Pack) -> frozenset[str]:
    """The same for the question whether the name of the app is an ordinary word. It is stricter, because a name may stand in
    any sentence: only what the package writes small counts. Where that tells nothing (the name has no capital itself, or
    every noun has one), the names of its records decide."""
    text, names = _own_texts(pack)
    name = pack.app.name.text
    of_records = {w for n in names for w in _WRITTEN.findall(n)}
    small = {w for w in _WRITTEN.findall(text) if w[0].islower()}
    if name == name.lower():
        picked = of_records
    else:
        picked = small | of_records if capital_nouns(pack) else small
    return frozenset(stem(t) for w in picked for t in tokens(w))


@lru_cache(maxsize=8)
def _ordinary(
    text: str, names: tuple[str, ...], rules: tuple[str, ...], nouns: bool
) -> frozenset[str]:
    small = {w for w in _WRITTEN.findall(text) if w[0].islower()}
    known = set(names)
    inside = {  # a capital in the middle of a sentence: a name, when the word is never written small
        w.casefold()
        for line in text.splitlines()
        if line not in known
        for w in _INSIDE.findall(line)
        if w[0].isupper()
    }
    proper = inside - {w.casefold() for w in small}
    picked = set(small)
    for name in names:
        words = _WRITTEN.findall(name)
        titled = all(w[0].isupper() for w in words if len(w) > 3)  # Every Word Has a Capital
        picked |= {
            w
            for i, w in enumerate(words)
            if nouns or _no_case(w) or ((i == 0 or titled) and w.casefold() not in proper)
        }
    picked |= {w for r in rules for w in _WRITTEN.findall(r) if nouns or _no_case(w)}
    return frozenset(stem(t) for w in picked for t in tokens(w))


def _no_case(word: str) -> bool:
    return word.lower() == word.upper()


# --- search words -----------------------------------------------------------------------------------------------------
def words_of(ctx: BookContext, order: Order, most: int = 4) -> str:
    """Up to ``most`` content words for an order: its name first, then its one line."""
    language = ctx.pack.language or "en"
    refused = ctx.pack.refused()
    people = example_names(ctx.pack) if order.kind != "look_up" else frozenset[str]()
    picked: dict[str, str] = {}
    for text in (order.name, order.in_short, *(ctx.pack.name_of(n) for n in order.neighbours)):
        for word in content_words(text, language):
            if len(picked) >= most:
                break
            if word not in people and not names_refused(word, refused):
                picked.setdefault(stem(word), word)
    return " ".join(picked.values())


def language_of(text: str) -> str:
    """The code of the language a page is written in, "" when nothing says it. By its script, then by its small words."""
    sample = text[:6000]
    script = dominant_script(sample).casefold()
    if script not in ("latin", "unknown"):
        return _scripts().get(script, "")
    words = [w for w in tokens(sample) if w.isalpha()]
    counts = {
        code: sum(1 for w in words if w in stop) / max(1, len(words))
        for code, stop in _small_words().items()
    }
    best = max(counts, key=lambda c: counts[c])
    if counts[best] < 0.08 or counts[best] * len(words) < 3:
        return ""  # too few small words to tell
    others = [counts[c] for c in counts if c != best]
    return best if counts[best] >= 1.25 * max(others, default=0.0) else ""


@lru_cache(maxsize=1)
def _scripts() -> dict[str, str]:
    """The first language of the catalog for each script."""
    out: dict[str, str] = {}
    for code, info in known_languages().items():
        out.setdefault(info.script.casefold(), code)
    return out


@lru_cache(maxsize=1)
def _small_words() -> dict[str, frozenset[str]]:
    data = load("words")
    lists = {k: v for k, v in data["stop"].items() if k not in ("common", "hi")} | data["small"]
    return {k: frozenset(v) for k, v in lists.items()}


# --- the place ------------------------------------------------------------------------------------------------------
def _open(text: str) -> bool:
    """A look-up that may be answered from anywhere, or whose place the package left open."""
    anywhere = set(load("orders")["anywhere"])
    return not text or "[" in text or bool(anywhere & set(tokens(text)))


def place_of(ctx: BookContext, order: Order) -> str:
    """The words of the place that may stand in a search for this order, "" when it does not matter or is open."""
    if not order.place_matters:
        return ""
    record = ctx.pack.find(order.id)
    if isinstance(record, PLookUp) and record.here:
        return "" if _open(record.here) else record.here
    return ctx.country_name


def names_place(text: str, language: str) -> bool:
    """Does the text name something whose answer depends on the country (prices, holidays, words of the place)?"""
    lists = load("orders")["place_words"]
    return names_refused(text, [*lists.get("en", ()), *lists.get(language, ())])


def is_open_place(text: str) -> bool:
    return _open(text)


@lru_cache(maxsize=1)
def _country_words() -> frozenset[str]:
    """Every country under its names, and what is of that country ("norwegian")."""
    rows = [w for words in load("words")["country_words"].values() for w in words]
    rows += [info["name"] for info in countries().values() if " " not in info.get("name", " ")]
    return frozenset(t for w in rows for t in tokens(str(w)))


def place_names(ctx: BookContext) -> frozenset[str]:
    """The proper names of the app's place, as tokens: they stay out of a search unless the place matters. A word with a
    capital is one when it stands in none of our lists and the package does not use it as an ordinary word; a country and what
    is of it always are."""
    pack = ctx.pack
    text = _BRACKETS.sub(" ", pack.app.place.text) if pack.app.place.mark != "open" else ""
    known, ordinary = list_words(pack.language or "en"), ordinary_words(pack)
    names = {
        t
        for word in _WRITTEN.findall(text)
        if word[:1].isupper()
        for t in tokens(word)
        if t not in known and len(t) > 2 and stem(t) not in ordinary
    }
    land = tokens(ctx.country_name)  # of "united states" only what is no ordinary word
    names |= {t for t in land if len(land) == 1 or (t not in known and stem(t) not in ordinary)}
    return frozenset(names | (set(tokens(text)) & _country_words()))


# --- the gate -------------------------------------------------------------------------------------------------------
def left_out_words() -> list[str]:
    return [w for topic in load("orders")["left_out"] for w in topic["words"]]


@dataclass
class QueryGate:
    """Checks one proposed search after the other. It remembers what it let through, so nothing is searched twice."""

    ctx: BookContext
    seen: list[frozenset[str]] = field(default_factory=list)
    refused: dict[str, int] = field(default_factory=dict)  # reason -> how often

    @classmethod
    def after(cls, ctx: BookContext, queries: Iterable[str]) -> QueryGate:
        """A gate that knows the searches made so far."""
        return cls(ctx, [stem_set(q) for q in queries])

    def __call__(self, query: str, orders: Sequence[Order]) -> str:
        """The search as it may go out, or "" (``refused`` counts why)."""
        rule = knob("questions", "words")
        text = " ".join(re.sub(r"[\"“”]", " ", query).split())
        place_ok = any(o.place_matters for o in orders)
        if not place_ok:
            names = place_names(self.ctx)
            if names:
                text = " ".join(w for w in text.split() if not set(tokens(w)) & names)
        n = len(tokens(text))
        if n < rule["least"]:
            return self._no("too_short")
        if n > rule["most"] or len(text) > rule["chars"]:
            return self._no("too_long")
        if why := self.ctx.pool.blocked(text):
            return self._no(why)
        if not any(o.kind == "look_up" for o in orders) and names_refused(text, left_out_words()):
            return self._no("left_out")
        words = stem_set(text)
        same = knob("questions", "same_search")
        if any(words == s or jaccard(words, s) >= same for s in self.seen):
            return self._no("double")
        self.seen.append(words)
        return text

    def _no(self, why: str) -> str:
        self.refused[why] = self.refused.get(why, 0) + 1
        return ""
