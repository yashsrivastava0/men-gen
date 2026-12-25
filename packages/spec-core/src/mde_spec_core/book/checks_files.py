"""Check 19: every portion fits, every file is read by a worker or marked as background, every screen is built by
somebody, and every server call, shared state and component a screen uses is explained in the portion that builds it."""

from __future__ import annotations

from mde_spec_core.render import TokenCounter

from .book import RECORDS_FILE, Book, loads
from .checking import Check, CheckInput, Finding
from .plan import PLAN_FILE, PORTIONS, join
from .print_cut import render
from .print_screens import uses
from .texts import with_words


def _hole(where: str, what: str) -> Finding:
    return Finding(check=19, where=where, what=what)


def _explained(book: Book, screen: str) -> dict[str, str]:
    """Each name the screen cannot be built without, and how the line begins that explains it."""
    out: dict[str, str] = {}
    calls, shared = {o.name for o in book.operations}, {s.name for s in book.shared}
    for w in book.works:
        if w.id == screen:
            used = uses(w)
            again = {r.partition(".")[0] for a in w.actions for r in a.reloads}
            out |= {n: f"- `{n}` " for n in used["calls"] if n in calls - again}
            out |= {n: f"- `{n}`: " for n in used["shared"] if n in shared}
    components = {c.name for c in book.components}
    for s in book.screen_looks:
        if s.id == screen:
            placed = {p.component for x in s.layouts for z in x.zones for p in z.parts}
            out |= {n: f"- `{n}`: " for n in placed & components}
    return out


def portions(ci: CheckInput) -> list[Finding]:
    files, plan, lim = ci.files, ci.plan, ci.limits
    workers = plan.get("workers", [])
    if not workers:
        return [_hole(PLAN_FILE, "There is no plan for the workers.")]
    out = [_hole(PLAN_FILE, text) for text in plan.get("findings", [])]
    book = with_words(loads(files[RECORDS_FILE]) if RECORDS_FILE in files else ci.book)
    counter = TokenCounter(lim.chars_per_token)
    read: set[str] = set()
    built: dict[
        str, str
    ] = {}  # what is read for each screen: two portions when it is built in two steps
    by: dict[str, str] = {}
    for worker in workers:
        texts = [
            (r, render(book, files, r["file"], r.get("only"), r.get("short", False)))
            for r in worker["read"]
        ]
        text = join(texts)
        tokens = counter.count(text)
        if tokens > lim.portion_tokens_max:
            out.append(_hole(worker["id"], f"Reads {tokens} tokens, {lim.portion_tokens_max} fit."))
        read.update(r["file"] for r in worker["read"])
        out += [_hole(worker["id"], f"Reads {r['file']}, which is not in the book.")
                for r, _ in texts if r["file"] not in files]  # fmt: skip
        for screen in worker["screens"]:
            built[screen] = built.get(screen, "") + text
            by[screen] = worker["id"]
    for screen, text in built.items():
        lost = sorted(n for n, line in _explained(book, screen).items() if line not in text)
        if lost:
            out.append(
                _hole(by[screen], f"{screen} uses names the portion does not explain: "
                      f"{', '.join(lost[:8])}.")
            )  # fmt: skip
    background = {x["file"] for x in plan.get("background", [])}
    out += [
        _hole(path, "No worker reads this file and it is not marked as background.")
        for path in sorted(files)
        if path not in read
        and path not in background
        and path != PLAN_FILE
        and not path.startswith(PORTIONS)
    ]
    out += [
        _hole(b.id, "No worker builds this screen.")
        for b in book.briefs
        if f"works/screens/{b.id}.md" in files and b.id not in built
    ]
    return out


CHECKS: dict[int, Check] = {19: portions}
