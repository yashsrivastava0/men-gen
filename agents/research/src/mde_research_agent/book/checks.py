"""Step 12: check the book with code and repair it once (``finish`` stands in ``book/finishing.py``).

Every problem has a code of ``data/book/checks.yaml``, the address of the line and one sentence that the repairing call can
work with. Checked is what we wrote; names and sentences taken from the package are not.
"""

from __future__ import annotations

from collections.abc import Iterable, Iterator, Mapping, Sequence
from dataclasses import dataclass

from pydantic import BaseModel

from mde_research_agent.book import colour
from mde_research_agent.book.assemble import assemble
from mde_research_agent.book.context import BookContext
from mde_research_agent.book.house import house_rules
from mde_research_agent.book.layouts import made_from_pictures
from mde_research_agent.book.loose import (
    NUMBERED,
    as_written,
    checks,
    figures_missing,
    names_missing,
    quoted_as_one_word,
    same,
    says_nothing,
    sentences,
)
from mde_research_agent.book.package_text import package_text
from mde_research_agent.book.quoting import quote_on_page
from mde_research_agent.book.trace import read_trace
from mde_research_agent.book.writing import text_of
from mde_research_agent.core.privacy import find_private
from mde_research_agent.core.refused import names_refused
from mde_research_agent.core.text import tokens
from mde_research_agent.domain import book as b
from mde_research_agent.domain.book import Book
from mde_research_agent.domain.book_run import BookState
from mde_research_agent.intake.pack import PPath


@dataclass(frozen=True)
class Problem:
    code: str  # see data/book/checks.yaml
    where: str  # the number of the sheet or record and the address of the line: "S02 states[1]"
    text: str  # in plain words, as the repairing call reads it
    sentence: str = ""  # the one sentence that is wrong, when the rest of the line is not

    @property
    def root(self) -> str:
        return self.where.split(" ", 1)[0]

    @property
    def path(self) -> str:
        return self.where.partition(" ")[2]


def problem(code: str, where: str, line: str = "", detail: str = "", sentence: str = "") -> Problem:
    says = str(checks()["codes"][code]["says"])
    said = f'"{line}" {says}' if line else says
    where = where.strip()
    return Problem(code, where, f"{where}: {said}{f' ({detail})' if detail else ''}", sentence)


# ----------------------------------------------------------------------------------------------- the texts of a book
@dataclass(frozen=True)
class Text:
    """One string we wrote, with the record it stands in and the marked line it belongs to."""

    root: str
    path: str
    text: str
    field: str
    record: BaseModel
    line: b.Line | None
    layout: bool = False  # inside one of our own layouts

    @property
    def where(self) -> str:
        return f"{self.root} {self.path}".strip()


# Fields that hold numbers, addresses or choices, and those that code copied from the package or the store.
_NO_TEXT = frozenset(
    {"id", "number", "page", "app", "app_name", "mark", "verdict", "belongs_to", "finds", "seen_in", "about",
     "neighbours", "references", "borrows", "helps", "not_found", "kind", "depth", "level", "ours", "link", "url",
     "runs_in", "language", "scripts", "family", "find", "behaves", "platforms", "site", "store", "help", "rating", "numbers"}
)  # fmt: skip
_COPIED = {
    ("FeatureSheet", "name"), ("JourneySheet", "name"), ("ScreenSheet", "name"), ("JourneyStep", "step"),
    ("JourneyStep", "screen"), ("GuessNote", "guess"), ("ContentRecord", "thing"), ("LookUpAnswer", "question"),
    ("AppProfile", "name"), ("AppProfile", "why"), ("LayoutRef", "screen"),
}  # fmt: skip


def roots(book: Book) -> Iterator[tuple[str, BaseModel]]:
    """Every record that has an address of its own, with the number it is called by."""
    for sheet in b.sheets_of(book):
        yield sheet.number, sheet
    for rec in (*book.apps, *book.layouts, *book.content, *book.hints, *book.offers):
        yield rec.id, rec
    for d in book.look.directions:
        yield d.id, d
    yield "look", book.look.model_copy(update={"directions": []})
    for answer in book.look_ups:
        yield answer.number, answer
    for i, line in enumerate(book.summary):
        yield f"summary[{i}]", line
    for i, c in enumerate(book.contradictions):
        yield f"contradictions[{i}]", c


def texts(root: str, rec: BaseModel) -> Iterator[Text]:
    for path, node in b.walk(rec):
        if isinstance(node, (b.Palette, b.ReviewStats)):
            continue
        name = type(node).__name__
        line = node if isinstance(node, b.Line) else None
        inside = path.startswith("layouts[") or name == "LayoutRef" or root.startswith("Y")
        for field in type(node).model_fields:
            if field in _NO_TEXT or (name, field) in _COPIED:
                continue
            value = getattr(node, field)
            own = path if line is not None and field == "text" else f"{path}.{field}".strip(".")
            if isinstance(value, str) and value.strip():
                yield Text(root, own, value, field, node, line, inside)
            elif isinstance(value, list):
                for i, item in enumerate(value):
                    if isinstance(item, str) and item.strip():
                        yield Text(root, f"{own}[{i}]", item, field, node, line, inside)


def finds_under(rec: BaseModel) -> list[str]:
    """Every find a record rests on, also through its parts."""
    out: list[str] = []
    for _, node in b.walk(rec):
        for name in ("finds", "borrows"):
            out += [k for k in getattr(node, name, []) if isinstance(k, str)]
        if isinstance(node, b.Side):
            out.append(node.find)
    return list(dict.fromkeys(out))


class Backing:
    """The words behind a line: its finds, and for its smaller fields every find of the same record."""

    def __init__(self, book: Book) -> None:
        dated = {
            q.id: f"{q.published:%Y-%m-%d %Y}" for q in book.sources if q.published
        }  # "a design page of 2013"
        self.finds = {
            f.id: "\n".join((f.fact, f.quote, f.note, f.app_name, dated.get(f.page, "")))
            for f in book.finds
        }
        # a layout that was read from a picture has no find: its own words stand behind what borrows it
        self.layouts = {
            y.id: " ".join(t.text for t in texts(y.id, y)) + f" {y.app_name}" for y in book.layouts
        }
        self._under: dict[str, list[str]] = {}
        self._sheets: dict[str, BaseModel] = {s.number: s for s in b.sheets_of(book)}
        self._said: dict[str, str] = {}

    def of(self, t: Text, rec: BaseModel) -> list[str]:
        if t.line is not None and t.field in ("text", "low", "high"):
            return self.words(t.line.finds)
        if t.root not in self._under:
            self._under[t.root] = finds_under(rec)
        return self.words(self._under[t.root])

    def sheets(self, *numbers: str) -> list[str]:
        """The other lines of these sheets: an open point quotes what two of them say."""
        out = []
        for n in dict.fromkeys(numbers):
            if n in self._sheets and n not in self._said:
                rec = self._sheets[n].model_copy(update={"open_points": []})
                self._said[n] = " ".join(t.text for t in texts(n, rec))
            out.append(self._said.get(n, ""))
        return out

    def words(self, ids: Iterable[str]) -> list[str]:
        return [w for k in ids if (w := self.finds.get(k) or self.layouts.get(k))]


# --------------------------------------------------------------------------------------------- figures and app names
_FREE_IN_LAYOUT = frozenset({"text_style", "shape", "letters", "density", "content", "colour", "place"})  # fmt: skip
_NO_NAMES = (b.ContentRecord, b.BuildHint, b.AppProfile, b.LayoutRef)


def loose_figures(
    book: Book, package_text: str, *, more: Mapping[str, str] | None = None
) -> list[Problem]:
    """Every number in running text of a sheet that stands in none of its finds and not in the package. ``more`` holds
    further words behind a record: the reviews behind a profile."""
    backing, out = Backing(book), []
    numbers = [o.id for o in book.orders] + [s.number for s in b.sheets_of(book)]
    counted = [str(len(book.apps)), *(str(m.of) for m in book.must_haves)]
    counted += [str(len(m.seen_in)) for m in book.must_haves]
    for root, rec in roots(book):
        if isinstance(rec, (b.LayoutRef, b.Direction)):
            continue
        behind = [package_text, (more or {}).get(root, "")]
        if isinstance(rec, b.Offer) or root.startswith("summary"):
            behind.append(" ".join(counted))
        for t in texts(root, rec):
            if t.layout and t.field in _FREE_IN_LAYOUT:
                continue
            if isinstance(rec, b.ContentRecord) and t.path.startswith("samples["):
                continue  # a made-up booking has a made-up date, and says that it is made up
            free = t.layout or t.line is None or t.line.mark == "advice"
            words = [*behind, *backing.of(t, rec)]
            if isinstance(t.record, b.OpenPoint):
                words += backing.sheets(root, *NUMBERED.findall(t.text))
            if missing := figures_missing(t.text, words, numbers=numbers, design=free):
                out.append(problem("loose_figure", t.where, t.text, ", ".join(missing)))
    return out


def loose_names(book: Book, package_text: str) -> list[Problem]:
    """Every app name in a sheet that is in none of its finds, not in the cast and not in the package."""
    backing, out = Backing(book), []
    cast = [a.name for a in book.apps]
    turned_up = [x.app_name for x in (*book.finds, *book.layouts) if x.app_name]
    none = set(checks()["no_app_names"])  # "Expo Go" is what one builds with
    others = [
        n for n in dict.fromkeys(turned_up) if n not in cast and not none.issuperset(tokens(n))
    ]
    for root, rec in roots(book):
        if isinstance(rec, _NO_NAMES):
            continue
        for t in texts(root, rec):
            if isinstance(t.record, b.MessageNote) and t.field == "text":
                continue  # the wording of a message, in the language of the app
            if missing := names_missing(t.text, [package_text, *cast, *backing.of(t, rec)], others):
                out.append(problem("loose_name", t.where, t.text, ", ".join(missing)))
    return out


# ------------------------------------------------------------------------------------------------- the other checks
def _lines(book: Book) -> Iterator[Problem]:
    """Marks and numbers: a found line has a find, and every number that is named exists."""
    finds, ys = {f.id for f in book.finds}, {y.id for y in book.layouts}
    for root, rec in roots(book):
        for path, node in b.walk(rec):
            where = f"{root} {path}".strip()
            counted = isinstance(node, b.ReviewPoint) and node.reviews > 0  # its reviews carry it
            if isinstance(node, b.Line) and node.mark == "found" and not (node.finds or counted):
                yield problem("found_without_find", where, node.text)
            for name, known in (("finds", finds), ("borrows", finds | ys), ("references", ys)):
                for k in getattr(node, name, []):
                    if isinstance(k, str) and k not in known:
                        yield problem("unknown_number", f"{where}.{name}".strip(". "), detail=k)


def _words(ctx: BookContext, book: Book) -> Iterator[Problem]:
    """What may stand nowhere: what the user refused, private words, and praise that says nothing. A word of the package itself
    ("Flat 5" on a field of the plan) is not private here: whoever reads the book has the package too."""
    refused = ctx.pack.refused()
    known = package_text(ctx.pack)
    private = [x for x in ctx.pool.private.terms if not find_private(known, [x])]
    for f in book.finds:
        if names_refused(f.fact, refused):
            yield problem("refused", f.id, f.fact)
    for root, rec in roots(book):
        for t in texts(root, rec):
            if names_refused(t.text, refused):
                yield problem("refused", t.where, t.text)
            if find_private(t.text, private):
                yield problem("private", t.where)
            ours = not isinstance(rec, (b.AppProfile, b.LayoutRef, b.ContentRecord))
            ours = ours and not isinstance(t.record, b.MessageNote) and not t.layout
            judged = ours and t.field in ("text", "good", "weak", "until_then")
            for s in sentences(t.text) if judged else []:
                if says_nothing(s):
                    yield problem("empty_words", t.where, s, sentence=s)


def repeated(book: Book) -> Iterator[tuple[Problem, bool]]:
    """A sentence that stands in the book a second time, and whether it stands in the same sheet. Sentences that code itself
    writes do not count, nor do the texts of the app in quotation marks: they have to be the same wherever they are shown. A
    layout may use the same words as its sheet."""
    ours = {same(text_of(k)) for k in ("not_known", "no_evidence", "one_app", "no_app")}
    seen: dict[str, str] = {}
    labels = checks()["labels"]
    for root, rec in roots(book):
        if not isinstance(rec, (b.SheetBase, b.Offer)) and root != "look" and "summary" not in root:
            continue
        for t in texts(root, rec):
            if t.layout or t.field in labels or isinstance(t.record, (b.UserStory, b.MessageNote)):
                continue
            for s in sentences(quoted_as_one_word(t.text)):
                key = same(s)
                if not key or key in ours:
                    continue
                if key in seen:
                    first = seen[key]
                    here = first.split(" ")[0] == root
                    written = as_written(s, t.text)
                    yield problem("repeated", t.where, written, f"first in {first}", s), here
                else:
                    seen[key] = t.where


def _zones(where: str, zones: Sequence[b.Zone], *, columns: bool = False) -> Iterator[Problem]:
    """``columns``: a screen of a computer, where zones may stand side by side at the same height."""
    end = 0
    for z in zones:
        if z.bottom <= z.top:
            yield problem("zones", where, detail=f"{z.name}: {z.top} to {z.bottom}")
        elif z.behaves != "floats" and not columns:
            if z.top < end:
                yield problem("zones", where, detail=f"{z.name} begins at {z.top}, above {end}")
            end = max(end, z.bottom)


def _drawing(y: b.LayoutBody) -> tuple[object, ...]:
    """What one would draw: two layouts with the same zones and parts are one layout with two names."""
    return tuple(
        (z.top, z.bottom, *((p.what.casefold(), p.width, p.height, p.place) for p in z.parts))
        for z in y.zones
    )


def _layouts(ctx: BookContext, book: Book) -> Iterator[Problem]:
    data = checks()
    pages = {p.id for p in ctx.pool.pages() if p.pictures}
    seen = {r for x in read_trace(ctx.folder) if x.kind == "picture" and not x.error for r in (*x.refs, *x.orders, x.parent) if r}  # fmt: skip
    seen |= made_from_pictures(ctx.folder)  # also of a store page that nobody opened
    for y in book.layouts:
        parts = sum(len(z.parts) for z in y.zones)
        if parts < data["least_parts"]:
            yield problem("thin_layout", y.id, detail=f"{parts} parts")
        wide = y.idea.casefold().startswith(tuple(data["wide_screens"]))
        if y.mark != "described":  # a page tells the order of the zones, never their heights
            yield from _zones(y.id, y.zones, columns=wide)
        if y.mark == "seen" and y.page not in pages and not {y.id, y.page, y.app} & seen:
            yield problem("seen_without_picture", y.id)
    for s in book.screens:
        drawn: dict[tuple[object, ...], int] = {}
        for i, own in enumerate(s.layouts):
            where = f"{s.number} layouts[{i}]"
            if (first := drawn.setdefault(_drawing(own), i)) != i:
                yield problem("same_layout", where, detail=f"the same as layouts[{first}]")
            yield from _zones(where, own.zones)
            if (n := sum(len(z.parts) for z in own.zones)) < data["least_parts"]:
                yield problem("thin_layout", where, detail=f"{n} parts")
        if s.main and len(s.layouts) < data["main_layouts"]:
            yield problem("few_layouts", s.number, detail=f"it has {len(s.layouts)}")


def _look(ctx: BookContext, book: Book) -> Iterator[Problem]:
    from mde_research_agent.book.look import dark_refused, scripts_of, typeface

    scripts = scripts_of(ctx)
    refused = dark_refused(ctx.pack)
    for d in book.look.directions:
        for name in ("light", "dark"):
            p: b.Palette | None = getattr(d, name)
            if p is None:
                continue
            if name == "dark" and refused:
                yield problem("dark", f"{d.id} dark")
            elif wrong := colour.broken(p):
                yield problem("colour_form", f"{d.id} {name}", detail=", ".join(wrong))
            elif weak := colour.unreadable(p):
                detail = ", ".join(f"{t} on {g} {c}" for t, g, c in weak)
                yield problem("contrast", f"{d.id} {name}", detail=detail)
        if not d.typefaces:
            yield problem("typeface", f"{d.id} typefaces", detail="none is named")
        for i, t in enumerate(d.typefaces):
            if typeface(t.family, scripts) is None:
                yield problem("typeface", f"{d.id} typefaces[{i}]", detail=t.family)
    if len(book.look.directions) < checks()["least_directions"]:
        yield problem("few_directions", "look", detail=f"there are {len(book.look.directions)}")


def _holes(ctx: BookContext, book: Book) -> Iterator[Problem]:
    """An order without anything: no sheet, no record, and nothing that says it was looked for."""
    have = {s.number for s in b.sheets_of(book)} | {z for n in book.not_found for z in n.about}
    have |= {x.number for x in book.look_ups if x.answer or x.not_found}
    have |= {"content"} if book.content else set()
    have |= {"hints"} if book.hints else set()
    have |= {"look"}  # its own check counts the directions
    # an open point or a leftover note may have no answer on any page: that is no hole
    have |= {x.id for x in ctx.pack.asked()} - {x.id for x in ctx.pack.look_ups}
    for o in book.orders:
        if o.id not in have:
            yield problem("no_sheet", o.id)
    for s in book.journeys:
        rec = ctx.pack.find(s.number)
        want = [st.text for st in rec.steps] if isinstance(rec, PPath) else []
        have_steps = [st.step for st in s.steps]
        missing = [i for i, t in enumerate(want, 1) if t not in have_steps]
        if missing and len(have_steps) < len(want):
            detail = f"steps {', '.join(map(str, missing))}"
            yield problem("missing_step", f"{s.number} steps", detail=detail)


def _quotes(ctx: BookContext, book: Book) -> Iterator[Problem]:
    for f in book.finds:
        if not quote_on_page(f.quote, ctx.pool.text(f.page)):
            yield problem("quote", f.id, f.quote)


def review_words(ctx: BookContext, book: Book) -> dict[str, str]:
    """The reviews behind each profile: a figure that stands in one of them is no invention."""
    return {
        a.id: "\n".join(
            ctx.pool.text(p.id) for p in ctx.pool.pages(app=a.id) if p.kind == "reviews"
        )
        for a in book.apps
    }


def check_book(ctx: BookContext, book: Book) -> list[Problem]:
    """Everything that is wrong with the book, in the order of the book for each kind of check."""
    package = "\n".join([package_text(ctx.pack), *house_rules()])
    return [
        *_quotes(ctx, book),
        *_lines(book),
        *loose_figures(book, package, more=review_words(ctx, book)),
        *loose_names(book, package),
        *_words(ctx, book),
        *_layouts(ctx, book),
        *_look(ctx, book),
        *(p for p, _ in repeated(book)),
        *_holes(ctx, book),
    ]


async def finish(ctx: BookContext, state: BookState) -> Book:
    """Assemble, check, one repair of the sheets with problems, check again; a line that is still wrong is taken out."""
    from mde_research_agent.book import finishing

    return await finishing.finish(ctx, state)


__all__ = [
    "Problem",
    "assemble",
    "check_book",
    "finish",
    "loose_figures",
    "loose_names",
]
