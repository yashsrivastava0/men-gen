"""``build/plan.json``: who builds what, in which order, and exactly which files and parts each worker reads.

First the foundation (theme, routes, client, shared state, patterns, components), split into as many workers as it needs,
then groups of screens that belong together (a path, a family), as many as fit. A worker reads whole files or parts of them
(``only``: record keys); the part is printed from the records, never cut out of a text. Tokens are counted on the exact
text ``portion`` gives. A screen that does not fit alone loses its background parts, and a finding says so."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from typing import Any

from mde_spec_core.render import TokenCounter

from .book import RECORDS_FILE, Book, loads
from .limits import BookLimits, limits
from .print_cut import keys_of, render
from .print_looks import chosen_number
from .print_screens import screen_operations, uses
from .texts import with_words

PLAN_FILE = "build/plan.json"
FOUNDATION = (
    "START.md",
    "works/global/behaviour.md",
    "works/global/app.md",
    "looks/character.md",
    "looks/look-{n}.md",
    "looks/look-{n}.tokens.json",
    "looks/patterns.md",
    "looks/components.md",
    "works/global/navigation.md",
    "works/global/shared-state.md",
    "works/global/data.md",
    "works/global/contract.yaml",
    "works/global/phone.md",
    "works/global/messages.md",
    "works/global/decisions.md",
    "works/global/pretend-data.md",
    "works/global/pretend-data.json",
)
# why nobody has to read a file, by the start of its path
BACKGROUND = (
    (RECORDS_FILE, "the source the book is printed from"),
    ("looks/research/", "where the layouts come from"),
    ("works/global/routes.json", "the route table as data: import it; navigation.md says the same"),
    ("works/global/rules.md", "every sheet writes the rules that count there out in full"),
    ("works/global/names.md", "each portion gets the names it uses"),
    ("looks/look-", "a look that is not chosen or recommended: offered for the user's choice"),
    ("looks/screens/", "a drawing or sheet of a screen that no worker builds"),
    ("words/", "the texts of this language are copied into the app as they are"),
    ("tests.md", "each sheet holds its own done-when; the whole list is for checking"),
    ("", "reference; no worker needs it to build"),
)
_TOKEN = re.compile(r"[A-Za-z_][\w-]*(?:\.[\w-]+)*")


def tokens_of(text: str) -> set[str]:
    """Every word of a text that could be a name, with the dotted starts of it."""
    out: set[str] = set()
    for word in _TOKEN.findall(text):
        parts = word.split(".")
        out.update(".".join(parts[: n + 1]) for n in range(len(parts)))
    return out


def screen_order(book: Book, screens: Sequence[str]) -> list[str]:
    """Screens that belong together stand together: path by path, then family by family."""
    left = set(screens)
    out: list[str] = []
    for path in sorted(book.paths, key=lambda p: p.id):
        for step in path.steps:
            if step.screen in left:
                left.remove(step.screen)
                out.append(step.screen)
    family = {b.id: b.family or b.kind for b in book.briefs}
    return out + sorted(left, key=lambda s: (family.get(s, ""), s))


class _Cutter:
    def __init__(self, book: Book, files: Mapping[str, str], lim: BookLimits) -> None:
        self.book, self.files, self.limits = book, files, lim
        self.counter = TokenCounter(lim.chars_per_token)
        self.cache: dict[tuple[str, tuple[str, ...] | None], str] = {}

    def text(self, path: str, only: Sequence[str] | None) -> str:
        key = (path, None if only is None else tuple(only))
        if key not in self.cache:
            self.cache[key] = render(self.book, self.files, path, only)
        return self.cache[key]

    def read(self, path: str, only: Sequence[str] | None = None) -> dict[str, Any] | None:
        """One entry of a worker, ``None`` when there is nothing to read."""
        if path not in self.files:
            return None
        if only is not None:
            every = keys_of(self.book, path)
            if every is not None and set(every) <= set(only):
                only = None
        text = self.text(path, only)
        if not text:
            return None
        entry: dict[str, Any] = {"file": path}
        if only is not None:
            entry["only"] = list(only)
        entry["tokens"] = self.counter.count(text)
        return entry

    def whole(self, reads: Sequence[dict[str, Any]]) -> int:
        return self.counter.count(join((r, self.text(r["file"], r.get("only"))) for r in reads))

    # ---- the foundation --------------------------------------------------------------------------------------
    def foundation(self) -> tuple[list[list[dict[str, Any]]], list[str]]:
        """Pack the shared files into workers; a file that is too big alone is split by its records."""
        n = chosen_number(self.book)
        entries: list[dict[str, Any]] = []
        findings: list[str] = []
        for wanted in FOUNDATION:
            path = wanted.format(n=n)
            entry = self.read(path)
            if entry is None:
                continue
            entries += self._split(path, None, entry, findings)
        start = entries[:1] if entries and entries[0]["file"] == "START.md" else []
        parts: list[list[dict[str, Any]]] = []
        for entry in entries[len(start) :]:
            if parts and self.whole([*parts[-1], entry]) <= self.limits.portion_tokens_max:
                parts[-1].append(entry)
            else:
                parts.append([*start, entry])
        return parts or ([start] if start else []), findings

    def _split(
        self, path: str, only: list[str] | None, entry: dict[str, Any], findings: list[str]
    ) -> list[dict[str, Any]]:
        room = self.limits.portion_tokens_max - 1500  # what START.md and the headings take
        if entry["tokens"] <= room:
            return [entry]
        keys = only if only is not None else keys_of(self.book, path)
        if not keys or len(keys) == 1:
            findings.append(f"{path} is too big for one portion and cannot be split.")
            return [entry]
        half = len(keys) // 2
        out: list[dict[str, Any]] = []
        for part in (keys[:half], keys[half:]):
            got = self.read(path, part)
            if got:
                out += self._split(path, part, got, findings)
        return out

    # ---- a group of screens ----------------------------------------------------------------------------------
    def group(self, screens: Sequence[str], left_out: Sequence[str] = ()) -> list[dict[str, Any]]:
        book, n = self.book, chosen_number(self.book)
        works = [w for w in book.works if w.id in screens]
        sheets = [f"works/screens/{s}.md" for s in screens]
        layouts = [f"looks/screens/{s}.md" for s in screens]
        said = "\n".join(self.files.get(p, "") for p in [*sheets, *layouts])
        words = tokens_of(said)
        operations = [o.name for w in works for o in screen_operations(book, w)]
        operations += [r.partition(".")[0] for w in works for a in w.actions for r in a.reloads]
        ops = [o.name for o in book.operations if o.name in operations]
        linked = set(screens) | set(re.findall(r"SCR-\d+", said))
        paths = [
            p.id for p in book.paths if any(step.screen in screens for step in p.steps)
        ]  # fmt: skip
        look = next((x for x in book.looks if x.number == n), None)
        looks_of = [s for s in book.screen_looks if s.id in screens]
        components = {
            p.component for s in looks_of for x in s.layouts for z in x.zones for p in z.parts
        }
        refs = {v.ref.partition(".")[0] for o in book.operations if o.name in ops for v in [*o.ins, *o.outs]}  # fmt: skip
        things = [
            t.name
            for t in book.things
            if t.name in words or t.name in refs or set(t.screens) & set(screens)
        ]
        shared = [s for w in works for s in uses(w)["shared"]]
        shared += [x for r in book.routes if r.id in screens for x in r.works_on]
        first = book.meta.language
        texts = [
            x.key
            for x in book.words
            if x.language == first and x.where.partition(".")[0] in screens
        ]  # fmt: skip
        wanted: list[tuple[str, list[str] | None]] = [("START.md", None)]
        wanted.append(("works/global/behaviour.md", None))
        wanted += [(p, None) for p in sheets]
        if "paths" not in left_out:
            wanted += [(f"works/paths/{p}.md", None) for p in paths]
        for s, path in zip(screens, layouts, strict=True):
            best = None
            if "other layouts" in left_out:
                own = next((x for x in looks_of if x.id == s), None)
                top = [x for x in own.layouts if x.recommended] or own.layouts[:1] if own else []
                best = [x.id.rpartition(".")[2] for x in top]
            wanted.append((path, best))
        if "look" not in left_out:
            wanted.append((f"looks/look-{n}.md", None))
            chosen = list(look.patterns) if look else []
            wanted.append(("looks/patterns.md", chosen or None))
        wanted.append(("looks/components.md", sorted(components)))
        wanted.append(("works/global/navigation.md", [r.id for r in book.routes if r.id in linked]))
        wanted.append(("works/global/data.md", things))
        wanted.append(("works/global/contract.yaml", ops))
        wanted.append(("works/global/shared-state.md", list(dict.fromkeys(shared))))
        wanted.append(("works/global/messages.md", [m.id for m in book.messages if m.id in words]))
        wanted.append(("works/global/phone.md", [p.id for p in book.phone if set(p.screens) & set(screens)]))  # fmt: skip
        wanted.append((f"words/{first}.json", texts))
        if "tests" not in left_out:
            wanted.append(("tests.md", [*screens, *paths]))
        names = [x.name for x in book.names if x.name in words]
        wanted.append(("works/global/names.md", list(dict.fromkeys(names))))
        got = (self.read(path, only) for path, only in wanted if only is None or only)
        return [x for x in got if x]


def join(parts: Any) -> str:
    """The text of a portion: each part under a line that names its file."""
    return "".join(
        f"===== {entry['file']}{' (only what you need)' if 'only' in entry else ''} =====\n{text}\n"
        for entry, text in parts
    )


def build_plan(book: Book, files: dict[str, str], lim: BookLimits | None = None) -> dict[str, Any]:
    book = with_words(book)
    cut = _Cutter(book, files, lim or limits())
    top = cut.limits.portion_tokens_max
    workers: list[dict[str, Any]] = []
    findings: list[str] = []

    def add(job: str, screens: Sequence[str], reads: list[dict[str, Any]], left: Sequence[str] = ()) -> None:  # fmt: skip
        worker: dict[str, Any] = {
            "id": f"W{len(workers):02d}",
            "job": job,
            "screens": list(screens),
            "tokens": cut.whole(reads),
            "read": reads,
        }
        if left:
            worker["left_out"] = list(left)
        workers.append(worker)

    parts, findings = cut.foundation()
    for reads in parts:
        add("foundation", [], reads)
    built = [s for s in (b.id for b in book.briefs) if f"works/screens/{s}.md" in files]
    group: list[str] = []
    reads: list[dict[str, Any]] = []
    left: list[str] = []
    for screen in screen_order(book, built):
        more = cut.group([*group, screen])
        if group and cut.whole(more) > top:
            add("screens", group, reads, left)
            group, left = [], []
            more = cut.group([screen])
        if not group:
            for drop in ("paths", "tests", "other layouts", "look"):
                if cut.whole(more) <= top:
                    break
                left.append(drop)
                more = cut.group([screen], left)
            if left:
                findings.append(f"{screen} is too big for one portion: left out {', '.join(left)}.")
            if cut.whole(more) > top:
                findings.append(f"{screen} alone does not fit into one portion.")
        group.append(screen)
        reads = more
        if left:  # a screen that had to lose parts stands alone
            add("screens", group, reads, left)
            group, left = [], []
    if group:
        add("screens", group, reads, left)

    read = {r["file"] for w in workers for r in w["read"]}
    background = [
        {"file": path, "why": next(why for start, why in BACKGROUND if path.startswith(start))}
        for path in sorted(files)
        if path not in read and path != PLAN_FILE
    ]
    return {
        "version": 1,
        "budget_tokens": top,
        "chars_per_token": cut.limits.chars_per_token,
        "workers": workers,
        "background": background,
        "findings": findings,
    }


def portion(plan: Mapping[str, Any], files: Mapping[str, str], worker: str) -> str:
    """The exact text one worker reads, in order: what the 28,000 tokens are counted on."""
    book = with_words(loads(files[RECORDS_FILE]))
    reads = next(w["read"] for w in plan["workers"] if w["id"] == worker)
    return join((r, render(book, files, r["file"], r.get("only"))) for r in reads)
