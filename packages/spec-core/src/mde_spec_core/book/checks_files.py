"""Check 19: every portion fits, every file is read by a worker or marked as background, every screen is built by
somebody, and every name a sheet uses is explained in the portion that builds it."""

from __future__ import annotations

from mde_spec_core.render import TokenCounter

from .book import RECORDS_FILE, loads
from .checking import Check, CheckInput, Finding
from .plan import PLAN_FILE, join, tokens_of
from .print_cut import render
from .texts import with_words


def _hole(where: str, what: str) -> Finding:
    return Finding(check=19, where=where, what=what)


def portions(ci: CheckInput) -> list[Finding]:
    files, plan, lim = ci.files, ci.plan, ci.limits
    workers = plan.get("workers", [])
    if not workers:
        return [_hole(PLAN_FILE, "There is no plan for the workers.")]
    out = [_hole(PLAN_FILE, text) for text in plan.get("findings", [])]
    book = with_words(loads(files[RECORDS_FILE]) if RECORDS_FILE in files else ci.book)
    counter = TokenCounter(lim.chars_per_token)
    read: set[str] = set()
    built: set[str] = set()
    known = {n.name for n in book.names}
    for worker in workers:
        texts = [(r, render(book, files, r["file"], r.get("only"))) for r in worker["read"]]
        text = join(texts)
        tokens = counter.count(text)
        if tokens > lim.portion_tokens_max:
            out.append(_hole(worker["id"], f"Reads {tokens} tokens, {lim.portion_tokens_max} fit."))
        read.update(r["file"] for r in worker["read"])
        out += [_hole(worker["id"], f"Reads {r['file']}, which is not in the book.")
                for r, _ in texts if r["file"] not in files]  # fmt: skip
        for screen in worker["screens"]:
            built.add(screen)
            own = tokens_of(
                files.get(f"works/screens/{screen}.md", "")
                + files.get(f"looks/screens/{screen}.md", "")
            )
            lost = sorted(n for n in own & known if f"| `{n}` |" not in text)
            if lost:
                out.append(
                    _hole(worker["id"], f"{screen} uses names the portion does not explain: "
                          f"{', '.join(lost[:8])}.")
                )  # fmt: skip
    background = {x["file"] for x in plan.get("background", [])}
    out += [
        _hole(path, "No worker reads this file and it is not marked as background.")
        for path in sorted(files)
        if path not in read and path not in background and path != PLAN_FILE
    ]
    out += [
        _hole(b.id, "No worker builds this screen.")
        for b in book.briefs
        if f"works/screens/{b.id}.md" in files and b.id not in built
    ]
    return out


CHECKS: dict[int, Check] = {19: portions}
