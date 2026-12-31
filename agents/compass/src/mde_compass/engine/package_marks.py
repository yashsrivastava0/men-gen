"""Who said it: code settles the mark of every line (D-283).

* **said** needs at least one of the user's sentences (a ``U`` number) that supports it: a shared word, and every figure of
  the line. Without that the line is a guess. A sentence in another language than the package cannot share words, so there
  the number alone counts.
* **A fact about the person's business that nobody said is taken out**: an amount of money, an opening time, an address, a
  partner, a legal claim. In its place stands a marked stand-in ("[you tell us: price]"), the line is open, and an open
  point asks for it. A model may suggest how the app works, never what the business is.

Doing it twice changes nothing.
"""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable, Mapping, Sequence
from functools import lru_cache

from pydantic import BaseModel

from mde_compass.catalog.fact_kinds import words_of
from mde_compass.domain.package import (
    LifeState,
    Line,
    OpenPoint,
    Package,
    PackageRecord,
    RuleRecord,
    UserWords,
)
from mde_compass.engine.package_text import content_words, fact_words, fold, has_phrase, t
from mde_compass.engine.package_walk import models, text_spots

Give = Callable[[str, str], str]  # (kind, what it is recognised by) -> number
NUMERAL = re.compile(r"\d+(?:[.,:]\d+)*")
CLOCK = re.compile(r"\b\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|o'clock|बजे)?(?!\w)", re.I)
CONTACT = re.compile(
    r"[\w.+-]+@[\w-]+\.[\w.]+|https?://\S+|www\.\S+|\+\d{1,3}[\s-]?\d[\d\s-]{7,}\d", re.I
)
# parts where a business fact is the person's own, pretended on purpose, or only a question
NOT_CHECKED = frozenset({"pretend_world", "look"})
NOT_CHECKED_KINDS = frozenset("NCOL")


@lru_cache(maxsize=512)
def numerals(text: str) -> frozenset[str]:
    """The figures of a text, however they are written: 1,000 and 1000, 6:00 and 6, two and 2."""
    out = {_plain(m) for m in NUMERAL.findall(text)}
    known = fact_words().numbers
    out |= {known[w] for w in words_of(text) if w in known}
    return frozenset(out)


def _plain(number: str) -> str:
    bare = number.rstrip(".,:")
    if re.fullmatch(r"\d{1,3}(?:,\d{2,3})+(?:\.\d+)?", bare):
        bare = bare.replace(",", "")
    if ":" in bare:
        hour, _, rest = bare.partition(":")
        bare = (
            hour.lstrip("0") or "0" if not rest.strip("0") else f"{hour.lstrip('0') or '0'}:{rest}"
        )
    if "." in bare:
        bare = bare.rstrip("0").rstrip(".")
    return bare.lstrip("0") or "0"


def other_language(text: str, language: str) -> bool:
    """Whether a sentence of the person is clearly not in the language of the package."""
    if language != "en":
        return any(ch.isascii() and ch.isalpha() for ch in text)
    if any(ord(ch) > 0x24F and ch.isalpha() for ch in text):
        return True
    words = words_of(text)
    return len(words) >= 5 and not any(w in fact_words().english for w in words)


def supported(text: str, cited: Sequence[UserWords], language: str) -> bool:
    """Whether the sentences somebody points to really say something of this."""
    if not cited:
        return False
    said = " ".join(f"{u.asked} {u.text}" for u in cited)
    if any(other_language(u.text, language) for u in cited):
        return True
    if numerals(text) - numerals(said):
        return False
    mine = content_words(text)
    return not mine or bool(mine & content_words(said)) or fold(text) in fold(said)


def _settle(
    mark: str, words: list[str], text: str, by_id: Mapping[str, UserWords], lang: str
) -> tuple[str, list[str]]:
    known = list(dict.fromkeys(w for w in words if w in by_id))
    if mark == "said" and not supported(text, [by_id[w] for w in known], lang):
        mark = "guess"
    return mark, known


def settle_marks(pack: Package, *, keep: Iterable[str] = ()) -> None:
    """Make every mark true, in place. ``keep`` names records whose marks are not touched (changed by hand)."""
    by_id = {u.id: u for u in pack.words}
    kept = set(keep) | {r.id for r in pack.records() if getattr(r, "edited", False)}
    lang = pack.language
    for owner, _, m in models(pack):
        if owner in kept:
            continue
        if isinstance(m, Line):
            mark, words = _settle(m.mark, m.words, m.text, by_id, lang)
            m.mark, m.words = mark, words  # type: ignore[assignment]
        elif isinstance(m, PackageRecord) and owner[0] not in "NCO":
            mark, words = _settle(m.mark, m.words, _record_text(m), by_id, lang)
            m.mark, m.words = mark, words  # type: ignore[assignment]
        elif isinstance(m, LifeState) and m.mark == "said":
            # a state has no numbers of its own: what the thing cites is all there is
            thing = pack.find(owner)
            cited = [by_id[w] for w in getattr(thing, "words", []) if w in by_id]
            if not supported(f"{m.name} {m.how} {m.others}", cited, lang):
                m.mark = "guess"


def _record_text(rec: BaseModel) -> str:
    """What the mark of a whole record speaks of. For a feature that is its name: its sentence has a mark of its own, and a
    figure we put there does not turn a feature the person chose into a guess."""
    return str(getattr(rec, "text", "") or getattr(rec, "name", "") or getattr(rec, "question", ""))


# --------------------------------------------------------------------------------------- facts nobody told us
def _money() -> re.Pattern[str]:
    signs = "|".join(re.escape(s) for s in fact_words().money_signs)
    words = "|".join(re.escape(w) for w in sorted(fact_words().money_words, key=len, reverse=True))
    number = r"\d+(?:[.,]\d+)*"
    return re.compile(
        rf"(?:{signs})\s?{number}(?:\s?(?:-|to)\s?(?:{signs})?\s?{number})?"
        rf"|\b(?:{words})\.?\s?{number}(?!\w)"
        rf"|\b{number}\s?(?:{words})(?!\w)|\b{number}\s?(?:{signs})",
        re.I,
    )


_MONEY = _money()
# addresses that are kept free for examples (RFC 2606): "for example name@example.org" is nobody's contact
_NOBODYS = re.compile(r"[@.]example(?:\.(?:com|net|org))?\.?$", re.I)


def _is_time(sentence: str, m: re.Match[str]) -> bool:
    """A bare number is a time only beside a word for one ("from 9 to 18"): "machine 1 was opened" names a machine."""
    if not m[0].strip().isdigit():
        return True
    before = re.split(r"[^\w-]+", sentence[: m.start()].strip())[-1].casefold()
    after = re.split(r"[^\w]+", sentence[m.end() :].strip())[0].casefold()
    beside = fact_words().clock
    return (
        before in beside
        or after in beside
        or bool(re.search(r"\d\s?[-–]\s?$", sentence[: m.start()]))
    )


# a figure the person may simply change: it stays, as a visible guess. A contact, a claim or a partner is never made up
GUESSABLE: tuple[str, ...] = ("price", "hours")


def guessed_values(pack: Package) -> list[tuple[str, str]]:
    """``(owner, line)`` for every price or opening time that stands in the package and that nobody said."""
    said = " ".join([f"{u.asked} {u.text}" for u in pack.words])
    out: list[tuple[str, str]] = []
    for spot in text_spots(pack):
        if spot.owner in NOT_CHECKED or spot.field == "reason":
            continue
        if spot.owner[0] in NOT_CHECKED_KINDS and spot.owner[1:].isdigit():
            continue
        if any(kind in GUESSABLE for kind, _ in invented_facts(spot.value, said)):
            out.append((spot.owner, spot.value))
    return out


def invented_facts(text: str, said: str) -> list[tuple[str, str]]:
    """``(kind, the words)`` for every fact about the business in ``text`` that the person never said."""
    known = numerals(said)
    out: list[tuple[str, str]] = []
    for m in _MONEY.finditer(text):
        if {n for n in numerals(m[0]) if n != "0"} - known:
            out.append(("price", m[0]))
    for m in CONTACT.finditer(text):
        lead = re.split(r"[.;!?।]\s", text[: m.start()])[-1]
        if _NOBODYS.search(m[0]) and has_phrase(lead, fact_words().sample):
            continue
        if fold(m[0]) not in fold(said):
            out.append(("contact", m[0]))
    facts = fact_words()
    for sentence in re.split(r"(?<=[.;!?।])\s+", text):
        if has_phrase(sentence, facts.opening):
            times = [m[0].strip() for m in CLOCK.finditer(sentence) if _is_time(sentence, m)]
            new = [x for x in times if numerals(x) - known]
            out += [("hours", x) for x in new]
        for kind, phrases in (("legal", facts.legal), ("partner", facts.partner)):
            hit = next((p for p in phrases if has_phrase(sentence, (p,))), "")
            if hit and not has_phrase(said, (hit,)):
                out.append((kind, sentence.strip()))
    return out


def take_out_invented(pack: Package, give: Give | None = None) -> list[str]:
    """Put a marked stand-in where a fact of the business was invented, and ask for it. Returns the numbers touched."""
    lang = pack.language
    said = " ".join([f"{u.asked} {u.text}" for u in pack.words])
    owners: dict[tuple[str, str], tuple[str, list[str]]] = {}
    touched: list[str] = []
    marked = {id(m): m for _, _, m in models(pack)}
    for spot in list(text_spots(pack)):
        if spot.owner in NOT_CHECKED or (
            spot.owner[0] in NOT_CHECKED_KINDS and spot.owner[1:].isdigit()
        ):
            continue
        if spot.field == "reason":
            continue
        rec = pack.find(spot.owner) if spot.owner[1:].isdigit() else None
        if getattr(rec, "edited", False):
            continue
        text = spot.value
        facts: dict[str, list[str]] = {}
        for kind, words in invented_facts(text, said):
            if kind in GUESSABLE:
                holder = marked.get(id(spot.holder), spot.holder)
                if isinstance(holder, Line | PackageRecord) and holder.mark == "said":
                    holder.mark = "guess"
                continue
            text = text.replace(words, t(lang, f"stand_in.{kind}"))
            facts.setdefault(kind, []).append(fold(words))
        if not facts:
            continue
        touched.append(spot.owner)
        for kind, found in facts.items():  # the same fact in two places is one question
            question = t(lang, f"ask.{kind}", line=text)
            _, about = owners.setdefault((kind, " ".join(found)), (question, []))
            if spot.owner not in about:
                about.append(spot.owner)
        spot.put(text)
        holder = marked.get(id(spot.holder), spot.holder)
        if isinstance(holder, Line | PackageRecord | LifeState):
            holder.mark = "open"
    for rec in pack.rules:
        _figures(rec, touched)
    for (kind, _), (question, about) in owners.items():
        add_open(pack, question, t(lang, f"stand_in.{kind}"), about, give)
    return list(dict.fromkeys(touched))


def _figures(rec: RuleRecord, touched: Sequence[str]) -> None:
    """The figures of a rule follow its text: a number that was taken out of the text leaves here as well."""
    if rec.id in touched:
        there = numerals(rec.text)
        rec.figures = [f for f in rec.figures if not (numerals(f.value) - there)]


def add_open(
    pack: Package, question: str, stand_in: str, about: Sequence[str], give: Give | None = None
) -> OpenPoint:
    """One open point per question: a second place only adds its number."""
    for old in pack.open_points:
        if fold(old.question) == fold(question):
            old.about = list(dict.fromkeys([*old.about, *about]))
            return old
    point = OpenPoint(
        id=give("O", question) if give else pack.new_id("O"),
        mark="open",
        question=question,
        stand_in=stand_in,
        about=list(dict.fromkeys(about)),
    )
    pack.open_points.append(point)
    return point


def drop_answered(pack: Package) -> None:
    """An open point that asks for one of our stand-ins goes when the repair has written the place anew and the
    stand-in stands nowhere any more."""
    ours = {
        t(pack.language, f"stand_in.{k}") for k in ("price", "contact", "hours", "legal", "partner")
    }
    texts = " ".join(s.value for s in text_spots(pack) if s.owner[0] not in "CO")
    pack.open_points = [
        o for o in pack.open_points if o.edited or o.stand_in not in ours or o.stand_in in texts
    ]


def _says_it(owner: str, text: str) -> bool:
    """No gap to fill and nothing asked: a sentence that ends, or any sentence about a kind of person."""
    if "[" in text or "?" in text:
        return False
    return owner.startswith("W") or text.rstrip().endswith((".", "।"))


def open_lines(pack: Package, give: Give | None = None) -> None:
    """A line that is marked open and that nobody asks for gets its open point."""
    asked = {a for o in pack.open_points for a in o.about} | {
        a for c in pack.please_check for a in c.about
    }
    for owner, _, m in list(models(pack)):
        if isinstance(m, Line) and m.mark == "open" and m.filled() and _says_it(owner, m.text):
            m.mark = "guess"  # it says something whole: our guess, to be changed
            continue
        if (owner[0] in NOT_CHECKED_KINDS and owner[1:].isdigit()) or owner in asked:
            continue
        text = ""
        if (isinstance(m, Line) and m.mark == "open" and m.filled()) or (
            isinstance(m, RuleRecord) and m.mark == "open"
        ):
            text = m.text
        if any(o.stand_in.strip() and o.stand_in in text for o in pack.open_points):
            continue  # the gap in the line is asked for already
        if text:
            add_open(pack, t(pack.language, "ask.line", line=text), "", [owner], give)
            asked.add(owner)


__all__ = [
    "GUESSABLE",
    "add_open",
    "drop_answered",
    "guessed_values",
    "invented_facts",
    "numerals",
    "open_lines",
    "other_language",
    "settle_marks",
    "supported",
    "take_out_invented",
]
