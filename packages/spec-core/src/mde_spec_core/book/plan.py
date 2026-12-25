"""``build/plan.json``: who builds what, in which order, and exactly which files and parts each worker reads.

First the foundation (theme, routes, client, shared state, patterns, components), split into as many workers as it needs,
then groups of screens that belong together (a path, a family), as many as fit. A worker reads whole files or parts of them
(``only``: record keys); the part is printed from the records, never cut out of a text. Tokens are counted on the exact
text ``portion`` gives. A screen that does not fit alone is built in two steps, by two portions: first what stands there
and how it looks, then what happens, with the whole sheet. Only a step that is still too big loses its background parts
(the second one at last also what the first has built, all but its names), and a finding says so."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from typing import Any

from mde_spec_core.render import TokenCounter

from .book import RECORDS_FILE, Book, loads
from .limits import BookLimits, limits
from .print_cut import DOES, SHOWS, keys_of, render
from .print_looks import chosen_number
from .print_screens import screen_operations
from .texts import with_words

PLAN_FILE = "build/plan.json"
PORTIONS = "build/portions/"  # the text of each worker, ready to read: W00.md ...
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
    ("works/global/names.md", "every sheet says what a name means where it uses it"),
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
        self.cache: dict[tuple[str, tuple[str, ...] | None, bool], str] = {}

    def text(self, path: str, only: Sequence[str] | None, short: bool = False) -> str:
        key = (path, None if only is None else tuple(only), short)
        if key not in self.cache:
            self.cache[key] = render(self.book, self.files, path, only, short)
        return self.cache[key]

    def read(
        self, path: str, only: Sequence[str] | None = None, short: bool = False
    ) -> dict[str, Any] | None:
        """One entry of a worker, ``None`` when there is nothing to read."""
        if path not in self.files:
            return None
        if only is not None and not short:
            every = keys_of(self.book, path)
            if every is not None and set(every) <= set(only):
                only = None
        text = self.text(path, only, short)
        if not text:
            return None
        entry: dict[str, Any] = {"file": path}
        if only is not None:
            entry["only"] = list(only)
        if short:
            entry["short"] = True
        entry["tokens"] = self.counter.count(text)
        return entry

    def whole(self, reads: Sequence[dict[str, Any]]) -> int:
        return self.counter.count(
            join((r, self.text(r["file"], r.get("only"), r.get("short", False))) for r in reads)
        )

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
        room = self.limits.portion_tokens_max - self.counter.count(self.files.get("START.md", ""))
        room -= 200  # the lines that name the files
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
    def group(
        self, screens: Sequence[str], left_out: Sequence[str] = (), step: str = ""
    ) -> list[dict[str, Any]]:
        book, n = self.book, chosen_number(self.book)
        works = [w for w in book.works if w.id in screens]
        sheets = [f"works/screens/{s}.md" for s in screens]
        layouts = [f"looks/screens/{s}.md" for s in screens]
        said = "\n".join(self.files.get(p, "") for p in [*sheets, *layouts])
        words = tokens_of(said)
        linked = set(screens) | set(re.findall(r"SCR-\d+", said))
        paths = [
            p.id for p in book.paths if any(step.screen in screens for step in p.steps)
        ]  # fmt: skip
        look = next((x for x in book.looks if x.number == n), None)
        looks_of = [s for s in book.screen_looks if s.id in screens]
        components = {
            p.component for s in looks_of for x in s.layouts for z in x.zones for p in z.parts
        }
        used = [o for w in works for o in screen_operations(book, w)]
        refs = {v.ref.partition(".")[0] for o in used for v in [*o.ins, *o.outs]}
        things = [t.name for t in book.things if t.name in refs or t.name in words]
        wanted: list[tuple[str, list[str] | None]] = []
        # who adds what a screen does gets the finished page: how it grows with large letters is built already
        topics = [x.topic for x in book.everywhere if step != "does" or x.topic != "large_text"]
        of_sheet = [SHOWS] if step == "shows" else [DOES] if SHOWS in left_out else None
        wanted += [(p, of_sheet) for p in sheets]
        if "paths" not in left_out and step != "shows":
            wanted += [(f"works/paths/{p}.md", None) for p in paths]
        for s, path in zip(screens, layouts, strict=True) if step != "does" else ():
            best = None
            if "other layouts" in left_out:
                own = next((x for x in looks_of if x.id == s), None)
                top = [x for x in own.layouts if x.recommended] or own.layouts[:1] if own else []
                best = [x.id.rpartition(".")[2] for x in top]
            wanted.append((path, best))
        # the theme, the client, the shared state and the routes exist when a screen is built, and the sheet says what it
        # uses of them: the foundation reads contract.yaml, shared-state.md, data.md, navigation.md and the look in full
        brief: list[tuple[str, list[str]]] = [
            ("works/global/navigation.md", [r.id for r in book.routes if r.id in linked]),
            ("works/global/data.md", things),
        ]
        if components - {""} and step != "does":
            brief.insert(0, ("looks/components.md", sorted(components - {""})))
        if "look" not in left_out and step != "does":
            brief.append((f"looks/look-{n}.md", sorted(components)))
        if "patterns" not in left_out and step != "does":
            brief.append(("looks/patterns.md", list(look.patterns) if look else []))
        got = [
            self.read("START.md", [step] if step == "does" else None, short=True),
            self.read("works/global/behaviour.md", topics, short=True),
            *(self.read(path, only) for path, only in wanted if only is None or only),
            *(self.read(path, only, short=True) for path, only in brief),
        ]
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

    def add(
        job: str,
        screens: Sequence[str],
        reads: list[dict[str, Any]],
        left: Sequence[str] = (),
        step: str = "",
    ) -> None:
        worker: dict[str, Any] = {
            "id": f"W{len(workers):02d}",
            "job": job,
            "screens": list(screens),
            "tokens": cut.whole(reads),
            "text": f"{PORTIONS}W{len(workers):02d}.md",
            "read": reads,
        }
        if step:
            worker["step"] = step
        if left:
            worker["left_out"] = list(left)
        workers.append(worker)

    def alone(screen: str) -> None:
        """Two steps, one after the other; the second gets the code of the first."""
        for step, spare in (
            ("shows", ("other layouts", "patterns", "look")),
            ("does", ("paths", SHOWS)),
        ):
            left: list[str] = []
            reads = cut.group([screen], step=step)
            for drop in spare:
                if cut.whole(reads) <= top:
                    break
                left.append(drop)
                reads = cut.group([screen], left, step)
            if left:
                findings.append(f"{screen} is too big for one portion: left out {', '.join(left)}.")
            if cut.whole(reads) > top:
                findings.append(f"{screen} alone does not fit into one portion.")
            add("screens", [screen], reads, left, step)

    parts, findings = cut.foundation()
    for reads in parts:
        add("foundation", [], reads)
    built = [s for s in (b.id for b in book.briefs) if f"works/screens/{s}.md" in files]
    group: list[str] = []
    reads: list[dict[str, Any]] = []
    for screen in screen_order(book, built):
        more = cut.group([*group, screen])
        if group and cut.whole(more) > top:
            add("screens", group, reads)
            group = []
            more = cut.group([screen])
        if not group and cut.whole(more) > top:
            alone(screen)
            continue
        group.append(screen)
        reads = more
    if group:
        add("screens", group, reads)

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


def portion_files(book: Book, plan: Mapping[str, Any], files: Mapping[str, str]) -> dict[str, str]:
    """The text of every worker as a file: whoever builds the app has the folder and not this code, and a part of a file
    is printed from the records."""
    book = with_words(book)
    return {w["text"]: _text(book, files, w["read"]) for w in plan["workers"]}


def portion(plan: Mapping[str, Any], files: Mapping[str, str], worker: str) -> str:
    """The exact text one worker reads, in order: what the 28,000 tokens are counted on."""
    reads = next(w["read"] for w in plan["workers"] if w["id"] == worker)
    return _text(with_words(loads(files[RECORDS_FILE])), files, reads)


def _text(book: Book, files: Mapping[str, str], reads: Sequence[Mapping[str, Any]]) -> str:
    return join(
        (r, render(book, files, r["file"], r.get("only"), r.get("short", False))) for r in reads
    )
