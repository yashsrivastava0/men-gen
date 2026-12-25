"""Check 9: the fixed half, the rules and the behaviour everywhere hold no form, the free half brings no new fact."""

from __future__ import annotations

import re
from collections.abc import Iterator, Sequence

from pydantic import BaseModel

from mde_spec_core.libraries import form_word_findings

from .book import Book
from .checking import Finding
from .screens import ScreenWorks

PLAIN = {"button", "buttons"}  # plain words for a control are no form
# fields that hold words of the app itself (they may name anything) or bookkeeping, not a description of the screen
_APP_WORDS = {"id", "label", "says", "says_otherwise", "comes_from", "from_lines", "sources", "operation", "code", "mode"}  # fmt: skip
_APP_WORDS |= {"question", "leads_to", "hands_over", "reloads", "empties", "rules", "where", "what_id", "reader_order", "kind"}  # fmt: skip
_APP_WORDS |= {"reason", "stand_in", "mark", "origin", "still_open", "modes", "writes", "name", "type"}  # fmt: skip
_QUOTED = re.compile(r"“[^”]*”|\"[^\"]*\"|«[^»]*»|„[^“”]*[“”]")


# --------------------------------------------------------------------------------------------- no form in the fixed half
def _described(rec: BaseModel, owner: str) -> Iterator[tuple[str, str, bool]]:
    """``(number, text, said by the user)`` of every sentence that describes the screen."""
    owner = str(getattr(rec, "id", "") or owner)
    said = getattr(rec, "origin", "") == "said"
    for name in type(rec).model_fields:
        value = getattr(rec, name)
        for item in value if isinstance(value, list) else [value]:
            if isinstance(item, BaseModel):
                yield from _described(item, owner)
            elif isinstance(item, str) and item and name not in _APP_WORDS:
                yield owner, item, said


def _typed(book: Book, screen: str) -> str:
    """The words the user typed about this screen, and what the things of the app are called: these may be form words."""
    brief = next((b for b in book.briefs if b.id == screen), None)
    ids = {*(brief.words if brief else []), *(brief.lines if brief else [])}
    said = [f"{x.case} {x.text}" for x in book.lines if x.id in ids and (x.kind == "words" or x.mark == "said")]  # fmt: skip
    named = [f"{t.name} {t.label} {' '.join(f.name for f in t.fields)}" for t in book.things]
    return " ".join([*said, *named]).casefold()


def _form_words(text: str, typed: str, kind: str = "") -> list[str]:
    words = dict.fromkeys(f.word for f in form_word_findings(_QUOTED.sub(" ", text), kind))
    return [w for w in words if w.lower() not in PLAIN and w.casefold() not in typed]


def _form(where: str, start: str, words: list[str], text: str, order: str) -> Finding:
    return Finding(
        check=9,
        where=where,
        what=f"{start} how it looks or where it stands ({', '.join(words)}): “{text[:160]}”",
        fix="Say what must be there or possible. The layouts say how.",
        order=order,
    )


def form_in_works(book: Book, works: ScreenWorks) -> list[Finding]:
    typed, order = _typed(book, works.id), f"screen_works:{works.id}"
    return [
        _form(number, "The fixed half says", words, text, order)
        for number, text, said in _described(works, works.id)
        if not said and (words := _form_words(text, typed, works.kind))
    ]


def form_in_rules(book: Book) -> list[Finding]:
    """The same for the rules and for the behaviour everywhere: they bind every screen, so a form in them binds all. What
    the user said, and what the package itself says in the lines behind it, is no fault."""
    out: list[Finding] = []
    named = " ".join(f"{t.name} {t.label}" for t in book.things)
    rows = [(r, f"{r.text} {r.exceptions}".strip(), "A rule says", "settle") for r in book.rules]
    rows += [(x, x.text, "The behaviour everywhere says", "ways") for x in book.everywhere]
    for rec, text, start, call in rows:
        if rec.origin == "said":
            continue
        behind = {rec.id, *rec.from_lines}
        own = " ".join(f"{x.case} {x.text}" for x in book.lines if x.id in behind)
        if words := _form_words(text, f"{own} {named}".casefold()):
            out.append(_form(rec.id, start, words, text, f"{call}:{rec.id}"))
    return out


# ---------------------------------------------------------------------------------------- no new fact in the free half
_FIGURE = re.compile(r"\d+(?:[.,:’']\d+|[ \u00a0\u202f]\d{3}(?![\d.,:]))*")
_NUMBERED = re.compile(
    r"\b[A-Z]{2,4}-\d+[\w.]*"
)  # SCR-003.total: a number of a record is no figure
_MONEY = re.compile(r"[$€£¥₹%]")
_WORD = re.compile(r"[^\W\d_][\w’'-]*")


def _digits(figure: str) -> str:
    return re.sub(r"\D", "", figure).lstrip("0") or "0"


def _strings(value: object) -> Iterator[str]:
    if isinstance(value, BaseModel):
        for name in type(value).model_fields:
            yield from _strings(getattr(value, name))
    elif isinstance(value, dict):
        for x in value.values():
            yield from _strings(x)
    elif isinstance(value, list):
        for x in value:
            yield from _strings(x)
    elif isinstance(value, str | int | float) and not isinstance(value, bool):
        yield str(value)


def _known(book: Book) -> tuple[set[str], set[str]]:
    """Every figure and every word that stands in the package, the research, the fixed half, the pretend data or the
    texts of the app."""
    parts = (
        "meta",
        "lines",
        "app",
        "people",
        "decisions",
        "open_points",
        "things",
        "routes",
        "shared",
        "operations",
    )
    parts += ("rules", "everywhere", "messages", "paths", "works", "pretend", "recipes", "research", "words", "offers")  # fmt: skip
    figures: set[str] = set()
    words: set[str] = set()
    for part in parts:
        for text in _strings(getattr(book, part)):
            text = _NUMBERED.sub(" ", text)
            figures.update(_digits(m) for m in _FIGURE.findall(text))
            figures.update(_digits(n) for m in _FIGURE.findall(text) for n in re.findall(r"\d+", m))
            words.update(w.casefold() for w in _WORD.findall(text))
    return figures, words


def _new_figures(text: str, known: set[str]) -> list[str]:
    out: list[str] = []
    for m in _FIGURE.finditer(text):
        figure = m[0]
        near = text[max(0, m.start() - 2) : m.end() + 2]
        counts = len(_digits(figure)) > 2 or re.search(r"\d[.,:]\d", figure) or _MONEY.search(near)
        if counts and _digits(figure) not in known:
            out.append(figure)
    return out


_GAP = re.compile(r"\{[^{}]+\}")
_SENTENCES = re.compile(r"[“”]|(?<=[.?!])\s+")


def _with_gaps(sheet: ScreenWorks | None) -> list[re.Pattern[str]]:
    """The sentences of a sheet that hold a value of the moment ("call {phone_number}"), as patterns: the values are the
    groups."""
    told = set(_strings(sheet.model_dump())) if sheet else set[str]()
    out: list[re.Pattern[str]] = []
    for text in sorted(x for t in told for x in _SENTENCES.split(t) if _GAP.search(x)):
        words = _GAP.split(text.strip(" “”"))
        if any(len(w.strip()) > 2 for w in words):
            out.append(re.compile("(.{1,60}?)".join(map(re.escape, words)) + r"(?=$|[.;”\s])"))
    return out


def _fixed_words(content: str, gaps: Sequence[re.Pattern[str]]) -> str:
    """The content without the examples a layout has put in for the values of the moment."""
    for sentence in gaps:
        for m in sentence.finditer(content):
            for value in m.groups():
                content = content.replace(value, " ", 1)
    return content


def _new_names(text: str, known: set[str]) -> list[str]:
    """Words with a capital letter in the middle of a sentence that stand nowhere else."""
    out: list[str] = []
    for m in _WORD.finditer(text):
        before = text[: m.start()].rstrip(" “\"'(")
        inside = bool(before) and before[-1] not in ".!?:;|/·,\n"
        if inside and m[0][0].isupper() and len(m[0]) > 2 and m[0].casefold() not in known:
            out.append(m[0])
    return out


def new_facts(book: Book) -> list[Finding]:
    """What a layout shows as content must be known. An example for a value that changes (a price from the server) is only
    a note: better one of the pretend data. A new figure in fixed words or on a button is a hole."""
    figures, words = _known(book)
    capitals = not book.meta.language.lower().startswith(("de", "lb"))  # there every noun has one
    works = {w.id: w for w in book.works}
    out: list[Finding] = []
    for looks in book.screen_looks:
        sheet = works.get(looks.id)
        gaps = _with_gaps(sheet)
        moving = {p.id for p in sheet.parts if any(s != "fixed" for s in p.sources)} if sheet else set[str]()  # fmt: skip
        for layout in looks.layouts:
            for placed in (p for z in layout.zones for p in z.parts):
                new = _new_figures(placed.content, figures)
                sure = placed.part not in moving and bool(
                    new and _new_figures(_fixed_words(placed.content, gaps), figures)
                )
                new += _new_names(placed.content, words) if capitals else []
                if not new:
                    continue
                out.append(
                    Finding(
                        check=9,
                        where=layout.id,
                        what=f"The layout shows something that stands nowhere else ({', '.join(new)}): “{placed.content[:120]}”",
                        fix="Take the content from the sheet, a rule's example or the pretend data.",
                        severity="hole" if sure else "note",
                        order=f"screen_layouts:{looks.id}",
                    )
                )
    return out
