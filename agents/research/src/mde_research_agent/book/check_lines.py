"""The rules for one line: its mark, its numbers, its names, nothing refused, nothing that would fit any other app.

Each rule answers with a plain sentence, because the sentence goes back to the model when the sheet is written again.
"""

from __future__ import annotations

import re
from collections.abc import Iterator

from pydantic import BaseModel

from mde_research_agent.book.check_known import Known, Problem, in_our_words, strings
from mde_research_agent.book.check_numbers import HEX, RECORD, bare, other_units, stated
from mde_research_agent.book.sheet_data import writing
from mde_research_agent.core.numbers import figures, missing_figures
from mde_research_agent.core.refused import same_word
from mde_research_agent.core.text import STOP_WORDS, stem, stems, tokens
from mde_research_agent.domain.book import (
    MUST_STATES,
    AppWay,
    ContentLine,
    DirectionBody,
    Line,
    OurLayout,
    ReviewLine,
    StateLine,
)

NO_WORDS = {
    "mark",
    "rests_on",
    "id",
    "kind",
    "screen",
    "language",
    "app",
    "state",
    "about",
    "count",
    "of",
}
"""Fields of a line that are no sentences."""
_QUOTED = re.compile(
    r"“[^”]*”|\"[^\"]*\"|„[^“”]*[“”]|«[^»]*»|(?<!\w)'[^']+'(?!\w)|(?<!\w)‘[^’]+’(?!\w)"
)
_NAME = re.compile(r"[A-Z][\w&'-]*[\w]")


# --------------------------------------------------------------------------------------------------- what a line says


def said(line: Line) -> list[str]:
    """The sentences of a line that state something. For our own designs only the idea counts: sizes in them are a choice."""
    if isinstance(line, OurLayout):
        return [line.text, line.name, line.good_when]
    if isinstance(line, DirectionBody):
        return [line.text, line.name, line.moment]
    return [
        text
        for name in type(line).model_fields
        if name not in NO_WORDS
        for text in strings(getattr(line, name))
        if text.strip()
    ]


def designed(line: Line) -> list[str]:
    """Everything else in one of our own designs."""
    if not isinstance(line, (OurLayout, DirectionBody)):
        return []
    done = set(said(line))
    skip = NO_WORDS | {"typefaces", "light", "dark", "contrasts"}
    texts = [t for n in type(line).model_fields if n not in skip for t in strings(getattr(line, n))]
    return [t for t in texts if t not in done and t.strip()]


# ------------------------------------------------------------------------------------------------------------ the rules


def _mark(known: Known, line: Line) -> Iterator[tuple[str, str]]:
    unknown = [n for n in line.rests_on if not known.has(n)]
    if unknown:
        yield "unknown_number", f"there is no {', '.join(unknown)}"
    if line.mark == "found":
        if not any(n in known.carriers for n in line.rests_on):
            yield (
                "found_without_find",
                "marked found, but it names no find and no seen or described layout",
            )
        wrong = [n for n in line.rests_on if known.has(n) and n not in known.carriers]
        if wrong:
            yield "found_without_find", f"marked found, but {', '.join(wrong)} is no find"
    elif line.mark == "usual" and line.rests_on:
        yield (
            "usual_with_number",
            "marked usual, but it names what it rests on: is it found, or advice?",
        )
    elif line.mark == "advice" and not line.rests_on:
        yield "advice_on_nothing", "marked advice, but it does not name what it rests on"
    elif line.mark == "package" and not known.package_numbers & set(line.rests_on):
        yield "package_without_number", "marked package, but it names no number of our package"


def _numbers(known: Known, line: Line) -> Iterator[tuple[str, str]]:
    if isinstance(line, ContentLine) and line.mark != "found":
        return  # an example value is no claim: a size in a name, a time, a price nobody pays
    behind = [f for n in line.rests_on for f in known.figures_of(n)]
    behind += [*known.figures_of(""), *known.counts_of(line.rests_on)]
    if isinstance(line, OurLayout):
        behind += [f for text in strings(line.zones) for f in figures(text)]
    texts = said(line)
    missing = missing_figures([f for t in texts for f in stated(t, known.has)], behind)
    if missing:
        alone = line.mark in ("usual", "package")
        where = "our package" if alone else "its finds nor in our package"
        nor = "is not in" if alone else "stands neither in"
        yield "number", f"the number {', '.join(f.raw for f in missing)} {nor} {where}"
    behind_texts = [known.package, *(known.says.get(n, "") for n in line.rests_on)]
    if other := other_units(
        [bare(t, known.has) for t in texts],
        [c for n in ("", *line.rests_on) for c in known.counted_of(n)],
    ):
        yield "number", f"the evidence counts something else than {', '.join(other)}"
    evidence = " ".join(behind_texts).casefold()
    codes = [c for t in texts for c in HEX.findall(t) if c.casefold() not in evidence]
    if codes and not isinstance(line, DirectionBody):
        yield "number", f"the colour code {', '.join(codes)} stands in none of its finds"


def _named(name: str, text: str) -> bool:
    return bool(re.search(rf"(?<!\w){re.escape(name)}(?!\w)", text))


def _apps(known: Known, line: Line, within: str) -> Iterator[tuple[str, str]]:
    allowed = known.about_apps(line.rests_on) | {within}
    text = "\n".join([*said(line), *designed(line)])
    evidence = "\n".join([known.package, *(known.says.get(n, "") for n in line.rests_on)])
    for i, name in known.apps.items():
        if i in allowed or len(name) < 3 or name.casefold() in known.vocabulary:
            continue
        if _named(name, text) and not _named(name, evidence):
            yield "app_name", f"{name} is named, but none of its finds is about {name}"
    for i in {m for m in RECORD.findall(text) if m in known.apps} - allowed:
        yield "app_name", f"{i} is named, but none of its finds is about {i}"
    strange = sorted({n for t in [*said(line), *designed(line)] for n in strange_names(known, t)})
    if isinstance(
        line, DirectionBody
    ):  # "The headlines in Literata": the direction itself names its letters
        letters = {w for t in line.typefaces for w in tokens(t.family)}
        strange = [n for n in strange if not set(tokens(n)) <= letters]
    if strange:
        yield "app_name", f"{', '.join(strange)} stands in no find and not in our package"


def strange_names(known: Known, text: str) -> list[str]:
    """Names of apps or companies that stand nowhere in the evidence. A capital letter alone makes no name: it counts after a
    word like "in" or "like", or as the one who does something at the start of a sentence, when the word is not known
    from anywhere."""
    w = writing()
    out: list[str] = []
    for sentence in re.split(r"[.!?:;\n]+\s*", _QUOTED.sub(" , ", text)):
        words = sentence.split()
        for n, raw in enumerate(words):
            match = _NAME.match(raw.lstrip("(["))
            if match is None:
                continue
            name = match.group(0).removesuffix("'s")
            low = name.casefold()
            if known.has(name):  # "as K157 shows": a number of this book, not somebody's name
                continue
            if low in w.ordinary or low in known.vocabulary or set(tokens(name)) <= known.names:
                continue
            before = words[n - 1].casefold().strip(",") if n else ""
            after = words[n + 1].casefold().strip(",") if n + 1 < len(words) else ""
            owner = match.group(0).endswith("'s")
            doing = low.endswith(
                "ing"
            )  # "Folding groups with a count": two nouns, no app that groups
            if before in w.name_leads or (after in w.name_verbs and not doing) or owner:
                out.append(name)
    return out


def refused_in(known: Known, text: str) -> str:
    """The refused thing a text speaks of; "" when there is none, or when the text says that it is left out."""
    words = tokens(text)
    kept = [(n, t) for n, t in enumerate(words) if t not in STOP_WORDS]
    negations = writing().negations
    for name in known.stop:
        want = [t for t in tokens(name) if t not in STOP_WORDS]
        for i in range(len(kept) - len(want) + 1 if want else 0):
            if not all(same_word(t, w) for (_, t), w in zip(kept[i:], want, strict=False)):
                continue
            start = kept[i][0]
            if not negations & set(words[max(0, start - 4) : start]):
                return name
    return ""


def _fits_any(known: Known, line: Line, own: frozenset[str]) -> bool:
    """No name, no number and no thing of this app: the sentence would fit any other one.

    A usual line may be true for every app ("the keyboard covers the lower half, so the button moves up"): that is what usual
    means, and a developer needs it. It is only refused when it is made of words that say nothing."""
    if line.mark in ("found", "package") or isinstance(
        line, (ReviewLine, ContentLine, OurLayout, DirectionBody)
    ):
        return False
    text = " ".join(said(line))
    words = set(stems(text, stop=frozenset()))
    if len(words) < writing().short_words or figures(text) or _QUOTED.search(text):
        return False
    if any(_named(name, text) for name in known.apps.values()) or RECORD.search(text):
        return False
    if (known.things | own) & words:
        return False
    empty = {stem(w) for w in writing().common}
    return line.mark == "advice" or len(words - empty) < writing().least_exact_words


def line_problems(
    known: Known, address: str, line: Line, *, within: str = "", own: frozenset[str] = frozenset()
) -> list[Problem]:
    """Everything wrong with one line. ``within``: the app it is told about. ``own``: names its own sheet gives (layouts)."""
    found = [*_mark(known, line), *_numbers(known, line), *_apps(known, line, within)]
    if not within or not address.startswith(
        within
    ):  # a profile may say what an app has; only we do not propose it
        text = "\n".join([*said(line), *designed(line)])
        if name := refused_in(known, text):
            found.append(("refused", f"the user refused this: {name}"))
    must = isinstance(line, StateLine) and line.state in MUST_STATES
    if not must and _fits_any(known, line, own):
        found.append(
            (
                "fits_any_app",
                "this would fit any other app: say what it means here, or leave it out",
            )
        )
    return [Problem(address, rule, note) for rule, note in found]


# ------------------------------------------------------------------------------------------------------- a whole record


def lines_within(
    record: BaseModel, address: str, within: str = ""
) -> Iterator[tuple[str, Line, str]]:
    """``(address, line, app)``: like ``book_lines.lines_of``, and it knows which app a part of a sheet speaks about."""
    if isinstance(record, AppWay):
        within = record.app
    if isinstance(record, Line):
        yield address, record, within
    for name in type(record).model_fields:
        value = getattr(record, name)
        items = value if isinstance(value, list) else [value]
        for n, item in enumerate(items, 1):
            if isinstance(item, BaseModel):
                here = f"{address}.{name}.{n}" if isinstance(value, list) else f"{address}.{name}"
                yield from lines_within(item, here, within)


def record_problems(
    known: Known, record: BaseModel, address: str, within: str = ""
) -> list[Problem]:
    """The problems of every line of a record."""
    names = [y.name for y in getattr(record, "our_layouts", [])]
    if known.translated:
        names.append(in_our_words(record))
    own = frozenset(s for name in names for s in stems(name, stop=STOP_WORDS)) - {
        stem(w) for w in writing().common
    }
    return [
        p
        for here, line, app in lines_within(record, address, within)
        for p in line_problems(known, here, line, within=app, own=own)
    ]


def sheet_problems(known: Known, sheet: BaseModel) -> list[Problem]:
    """What is wrong with a sheet, line by line, and with the apps it names as its parts."""
    i = str(getattr(sheet, "id", ""))
    out = record_problems(known, sheet, i)
    for n, way in enumerate(getattr(sheet, "app_ways", []), 1):
        if way.app not in known.says:
            out.append(Problem(f"{i}.app_ways.{n}", "unknown_number", f"there is no app {way.app}"))
    return out
