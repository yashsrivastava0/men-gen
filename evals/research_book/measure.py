"""Measure a finished run by code: the list "Measuring" of the order, as numbers in one JSON and a short table.

    uv run python -m evals.research_book.measure <run folder> [--package <export.json>]

It reads the book, the saved notes, the stored pages and the trace of the run folder, and writes ``measure.json`` and
``measure.txt`` there. Nothing is judged by a model (``judge.py`` does that). A number that cannot be worked out from this
folder is ``null``, never a guess.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter
from collections.abc import Iterator, Sequence
from datetime import date
from pathlib import Path
from typing import Any

from mde_research_agent.book.compose import load_book
from mde_research_agent.book.printer import print_book
from mde_research_agent.book.trail_notes import Notes, load_notes, page_of
from mde_research_agent.core.markdown import quote_on_page
from mde_research_agent.core.text import STOP_WORDS, tokens
from mde_research_agent.domain.book import ResearchBook
from mde_research_agent.domain.book_lines import all_lines, lines_of

PAGE_CHARS = 3_000
SHEET_PARTS = (
    "features",
    "paths",
    "screens",
    "content",
    "build_hints",
    "answers",
    "figure_checks",
)
_COLOUR = re.compile(r"#[0-9A-Fa-f]{3,8}\b")
_SENTENCE = re.compile(r"(?<=[.!?])\s+")
_NUMBER = re.compile(r"(?<![A-Za-z0-9])\d+(?:[.,]\d+)*(?![A-Za-z0-9])")

AFTER = "builder-after.json"  # the questions on the finished sheets, written by ``stand_in after``


def share(part: int, whole: int) -> float | None:
    return round(part / whole, 3) if whole else None


# ------------------------------------------------------------------------------------------------ coverage


def orders_covered(book: ResearchBook, notes: Notes, order_ids: Sequence[str]) -> dict[str, Any]:
    wanted = list(order_ids) or list(notes.orders)
    if not wanted:
        return {"orders": None, "with_sheet": None, "not_found": None, "missing": None}
    sheets = {s.id for part in SHEET_PARTS for s in getattr(book, part)}
    if book.look.directions or book.look.all_do:
        sheets.add("LOOK")
    nothing = {n for z in book.not_found for n in z.about}
    return {
        "orders": len(wanted),
        "with_sheet": sum(n in sheets for n in wanted),
        "not_found": sum(n not in sheets and n in nothing for n in wanted),
        "missing": [n for n in wanted if n not in sheets and n not in nothing],
    }


def layouts(book: ResearchBook) -> dict[str, Any]:
    main = [s for s in book.screens if s.main]
    two = []
    for screen in main:
        refs = [y for y in book.layouts if y.id in screen.layout_refs or screen.id in y.helps]
        if len({y.app for y in refs if y.app and y.mark != "basic"}) >= 2:
            two.append(screen.id)
    marks = Counter(y.mark for y in book.layouts)
    return {
        "main_screens": len(main),
        "main_screens_with_two_apps": len(two),
        "main_screens_without": [s.id for s in main if s.id not in two],
        "layouts": len(book.layouts),
        "share": {m: share(marks[m], len(book.layouts)) for m in ("seen", "described", "basic")},
    }


# ------------------------------------------------------------------------------------------------ searching


def quotes(run: Path, book: ResearchBook, notes: Notes) -> dict[str, Any]:
    """Every quote of a kept find, checked again on its stored page (markdown cleaned on both sides)."""
    wrong, unchecked = [], 0
    for find in book.finds:
        note = notes.pages.get(find.source)
        text = page_of(run, note) if note else ""
        if not text:
            unchecked += 1
        elif not quote_on_page(text, find.quote):
            wrong.append(find.id)
    return {
        "finds": len(book.finds),
        "on_page": len(book.finds) - len(wrong) - unchecked,
        "not_on_page": wrong,
        "page_not_stored": unchecked,
    }


def searches(book: ResearchBook, notes: Notes) -> dict[str, Any]:
    """Useful pages (a page with a kept find) per search, by family, and the hits from sellers of app development."""
    good = {f.source for f in book.finds}
    families: dict[str, dict[str, int]] = {}
    hits = agencies = 0
    for s in notes.searches.values():
        row = families.setdefault(s.family, {"searches": 0, "useful_pages": 0})
        row["searches"] += 1
        row["useful_pages"] += len({h.page for h in s.hits if h.page in good})
        hits += len(s.hits)
        agencies += sum(h.kind == "agency" for h in s.hits)
    n = sum(r["searches"] for r in families.values())
    useful = sum(r["useful_pages"] for r in families.values())
    return {
        "searches": n,
        "useful_pages_per_search": round(useful / n, 3) if n else None,
        "families": {
            k: {**v, "per_search": round(v["useful_pages"] / v["searches"], 3)}
            for k, v in sorted(families.items())
        },
        "hits": hits,
        "agency_hits": agencies,
        "agency_sources": sum(s.kind == "agency" for s in book.sources),
    }


# ------------------------------------------------------------------------------------------------ the text


def sentences(book: ResearchBook) -> Iterator[str]:
    for _, line in all_lines(book):
        for part in _SENTENCE.split(" ".join(line.text.split())):
            if len(part.split()) >= 3:
                yield part


def _stems(text: str) -> set[str]:
    return {w.rstrip("s") for w in tokens(text) if len(w) > 2 and w not in STOP_WORDS}


def repeated(book: ResearchBook) -> dict[str, Any]:
    all_of = [" ".join(tokens(s)) for s in sentences(book)]
    again = len(all_of) - len(set(all_of))
    return {"sentences": len(all_of), "repeated": again, "share": share(again, len(all_of))}


def generic(book: ResearchBook, notes: Notes, *, foreign: bool = False) -> dict[str, Any]:
    """Sentences with no number, no app name and no word for a thing of this app: they would fit any other app.

    ``foreign``: the package is in another language than the sheets, so its things are known by the lines that tell them in
    the language of the sheets (marked "package")."""
    names = [a.name.lower() for a in book.apps]
    own = [s.name for part in SHEET_PARTS for s in getattr(book, part)]
    own += [r.feature for r in book.must_have] + [o.name for o in notes.orders.values()]
    if foreign:
        own += [x.text for _, x in all_lines(book) if x.mark == "package"]
    words = _stems(" ".join([*own, book.about.app]))
    found = []
    total = 0
    for s in sentences(book):
        total += 1
        low = s.lower()
        if not (re.search(r"\d", s) or any(n in low for n in names) or _stems(s) & words):
            found.append(s)
    return {
        "sentences": total,
        "generic": len(found),
        "share": share(len(found), total),
        "examples": found[:10],
    }


def unfounded(book: ResearchBook, notes: Notes) -> dict[str, Any]:
    """Numbers and names of apps in a sheet that stand in none of its finds, in no layout it names and not in the package.

    Codes of colours are no figures. The values of a content sheet are examples somebody made up on purpose ("today, 8:52"):
    they are counted apart."""
    finds = {f.id: f for f in book.finds}
    drawn = {y.id: y.model_dump_json() for y in book.layouts}
    numbers: list[str] = []
    examples = 0
    names: list[str] = []
    for part in SHEET_PARTS:
        for sheet in getattr(book, part):
            lines = list(lines_of(sheet, sheet.id))
            own = [finds[n] for _, x in lines for n in x.rests_on if n in finds]
            own += [f for f in book.finds if sheet.id in f.about]
            dates = [d for f in own for d in (f.read_on, f.published)]
            seen = [drawn[n] for _, x in lines for n in x.rests_on if n in drawn]
            facts = [f"{f.fact} {f.quote}" for f in own]
            known = " ".join([*facts, *seen, *dates, notes.package_text])
            have = set(_NUMBER.findall(known))
            named = {f.app for f in own if f.app}
            for address, line in lines:
                strange = [n for n in _NUMBER.findall(_COLOUR.sub(" ", line.text)) if n not in have]
                if part == "content" and line.mark != "found":
                    examples += len(strange)
                else:
                    numbers += [f"{address}: {n}" for n in strange]
                names += [
                    f"{address}: {a.name}"
                    for a in book.apps
                    if re.search(rf"(?<!\w){re.escape(a.name)}(?!\w)", line.text, re.I)
                    and a.id not in named
                    and a.name.lower() not in known.lower()
                ]
    return {
        "numbers": len(numbers),
        "app_names": len(names),
        "numbers_in_made_up_examples": examples,
        "where": [*numbers, *names][:40],
    }


def engine_check(
    run: Path, book: ResearchBook, notes: Notes, work: Any = None
) -> dict[str, Any] | None:
    """The engine's own final checks (``book.checks.check_book``) on what the folder holds; ``None`` when they cannot run."""
    try:
        from mde_research_agent.book.ask import Asker
        from mde_research_agent.book.checks import check_book
        from mde_research_agent.book.context import BookContext, BookPorts, Evidence
        from mde_research_agent.book.limits import limits_for
        from mde_research_agent.book.run_folder import RunFolder
        from mde_research_agent.book.tracing import Trace
        from mde_research_agent.domain.book_work import AppBrief, CastApp, WorkList

        folder = RunFolder(run)
        trace = Trace(folder)
        work = (
            work
            or notes.work
            or WorkList(
                app=AppBrief(sentence=book.about.app, size=book.about.size),  # type: ignore[arg-type]
                orders=list(notes.orders.values()),
                package_text=notes.package_text,
            )
        )
        ctx = BookContext(
            work=work,
            limits=limits_for(book.about.size)[0],
            ports=BookPorts(search=None, store=None, fetch=None),  # type: ignore[arg-type]
            ask=Asker(None, folder, trace),
            folder=folder,
            trace=trace,
            today=date.fromisoformat(book.about.made_on),
            label=book.about.label,
        )
        ev = Evidence(
            cast=[CastApp(id=a.id, name=a.name, kind=a.kind, why=a.why) for a in book.apps],
            apps=list(book.apps),
            must_have=list(book.must_have),
            finds=list(notes.finds.values()),
            layouts=list(book.layouts),
            pages=list(notes.pages.values()),
            pictures=list(notes.pictures.values()),
        )
        problems = check_book(ctx, ev, book)
    except Exception as exc:  # a measure never fails because of another part
        return {"ran": False, "why": type(exc).__name__}
    return {
        "ran": True,
        "problems": len(problems),
        "by_rule": dict(Counter(p.rule for p in problems)),
        "where": [f"{p.address}: {p.note}" for p in problems[:40]],
    }


def gaps(run: Path, notes: Notes) -> dict[str, Any]:
    """The builder's questions on the drafts and on the finished sheets (``stand_in after``), by who can answer them."""
    first = min((g.round for g in notes.gaps.values()), default=0)
    before = Counter(g.who for g in notes.gaps.values() if g.round == first)
    file = run / AFTER
    raw = json.loads(file.read_text(encoding="utf-8")) if file.is_file() else None
    after = Counter(str(g.get("who")) for g in raw) if isinstance(raw, list) else None
    return {
        "before": before["research"] if before else None,
        "after": after["research"] if after is not None else None,
        "all_before": dict(before),
        "all_after": dict(after) if after is not None else None,
    }


# ------------------------------------------------------------------------------------------------ all


def measure(run: Path, *, order_ids: Sequence[str] = (), work: Any = None) -> dict[str, Any]:
    book, notes = load_book(run), load_notes(run)
    text = print_book(book)
    languages = getattr(getattr(work or notes.work, "app", None), "languages", [])
    foreign = any(x != "en" for x in languages)
    dropped = Counter(d.reason for d in notes.dropped.values())
    return {
        "run": book.about.run_id,
        "label": book.about.label,
        "status": book.about.status,
        "pages_of_the_book": round(len(text) / PAGE_CHARS, 1),
        "orders": orders_covered(book, notes, order_ids),
        "layouts": layouts(book),
        "finds_dropped": dict(dropped) or {"total": book.about.counts.finds_dropped},
        "quotes": quotes(run, book, notes),
        "searching": searches(book, notes),
        "repeated": repeated(book),
        "generic": generic(book, notes, foreign=foreign),
        "unfounded": unfounded(book, notes),
        "engine_check": engine_check(run, book, notes, work),
        "builder_questions": gaps(run, notes),
        "counts": book.about.counts.model_dump(),
    }


def table(m: dict[str, Any]) -> str:
    def show(v: Any) -> str:
        return "n/a" if v is None else str(v)

    def pct(v: float | None) -> str:
        return "n/a" if v is None else f"{v:.1%}"

    o, y, q, s = m["orders"], m["layouts"], m["quotes"], m["searching"]
    check = m["engine_check"]
    rows = [
        ("Book", f"{m['label']}, {m['status']}, {m['pages_of_the_book']} pages"),
        (
            "Orders with a sheet / not found",
            f"{show(o['with_sheet'])} / {show(o['not_found'])} of {show(o['orders'])}",
        ),
        ("Main screens with two apps", f"{y['main_screens_with_two_apps']} of {y['main_screens']}"),
        (
            "Layouts seen / described / basic",
            " / ".join(pct(y["share"][k]) for k in ("seen", "described", "basic")),
        ),
        ("Finds dropped", ", ".join(f"{k} {v}" for k, v in m["finds_dropped"].items()) or "none"),
        (
            "Quotes on their page",
            f"{q['on_page']} of {q['finds']} ({len(q['not_on_page'])} wrong, {q['page_not_stored']} not stored)",
        ),
        ("Useful pages per search", show(s["useful_pages_per_search"])),
        ("Hits from agencies", f"{s['agency_hits']} of {s['hits']}"),
        ("Repeated sentences", pct(m["repeated"]["share"])),
        ("Sentences that fit any app", pct(m["generic"]["share"])),
        (
            "Numbers / app names without a find",
            f"{m['unfounded']['numbers']} / {m['unfounded']['app_names']}",
        ),
        ("Engine checks", f"{check['problems']} problems" if check["ran"] else "not run"),
        (
            "Builder questions research could answer, before / after",
            f"{show(m['builder_questions']['before'])} / {show(m['builder_questions']['after'])}",
        ),
    ]
    width = max(len(k) for k, _ in rows)
    lines = [f"{k.ljust(width)}  {v}" for k, v in rows]
    lines += [
        f"  {name}: {f['useful_pages']} useful pages from {f['searches']} searches"
        for name, f in s["families"].items()
    ]
    return "\n".join(lines) + "\n"


def export_of(package: Path, only: Sequence[str] = ()) -> dict[str, Any]:
    """The export, or the part of it a trial run was made for."""
    from evals.research_book.stand_in import read_export_file

    return dict(read_export_file(package, only))


def order_ids_of(package: Path, only: Sequence[str] = ()) -> list[str]:
    """The numbers the package asks for: features, paths and screens."""
    export = export_of(package, only)
    pack = export.get("brief", export).get("package", {})
    return [r["id"] for part in ("features", "paths", "screens") for r in pack.get(part, [])]


def work_of(package: Path, only: Sequence[str] = ()) -> Any:
    """The work list the engine makes of the package: its rules and numbers are what a line may rest on."""
    from mde_research_agent.book.orders import read_work

    export = export_of(package, only)
    return read_work(export.get("brief", export))


def main(argv: Sequence[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Measure a research book run by code")
    ap.add_argument("run", type=Path)
    ap.add_argument("--package", type=Path, default=None, help="to count features, paths, screens")
    ap.add_argument("--only", default="", help="the numbers a trial run was made for, as F01,S02")
    args = ap.parse_args(argv)
    only = [x for x in args.only.split(",") if x]
    try:
        ids = order_ids_of(args.package, only) if args.package else []
        work = work_of(args.package, only) if args.package else None
        result = measure(args.run, order_ids=ids, work=work)
    except (OSError, ValueError, KeyError) as exc:
        sys.stderr.write(f"{exc}\n")
        return 2
    text = table(result)
    (args.run / "measure.json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    (args.run / "measure.txt").write_text(text, encoding="utf-8")
    sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
