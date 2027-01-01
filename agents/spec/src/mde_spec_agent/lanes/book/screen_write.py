"""Writing screens: orders side by side, the names they ask for in one go after them, the sheets into the book.

The same way serves the first writing, the second one (``questions``) and every repair. A round has its own number, so that
each may ask again once: 1 first writing, 2 right after it, 3 the deepening, 4 the repair of the checks, 5 what that
repair leaves without a place."""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from typing import Any

from mde_spec_agent.lanes.book import blocks, screen_given
from mde_spec_agent.lanes.book.connecting import connect
from mde_spec_agent.lanes.book.deciding import decide
from mde_spec_agent.lanes.book.engine import Answer, BookRun, side_by_side
from mde_spec_agent.lanes.book.maker import told
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.screen_build import build, changed_ids
from mde_spec_agent.lanes.book.screen_keep import Keep, find, put
from mde_spec_agent.lanes.book.screen_names import ask_names, put_names
from mde_spec_agent.lanes.book.screen_works.schema import ScreenWorksIn, ScreenWorksOut
from mde_spec_agent.lanes.book.screen_works.spec import CALL as WORKS
from mde_spec_agent.lanes.book.sorting import chunks, families
from mde_spec_core.book import CheckInput
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.checks_screens import open_words
from mde_spec_core.book.depth import anchors, depth_of
from mde_spec_core.book.questions import button_questions
from mde_spec_core.book.screens import ScreenWorks
from mde_spec_core.book.works import Decision

Orders = Sequence[Sequence[str]]
Questions = Mapping[str, Sequence[str]]  # screen -> what is still open there
FIRST, AGAIN, DEEPER, REPAIR, PLACES = 1, 2, 3, 4, 5
LAST = 7  # the second repair; 6 is the verifying's
NOT_SAID = ": not said: "


def numbered(screens: Sequence[str], questions: Questions) -> list[tuple[str, str, str]]:
    """``(Q1, SCR-003, the question)``, in the order of the screens."""
    rows = [(s, q) for s in screens for q in questions.get(s, ())]
    return [(f"Q{n}", s, " ".join(q.split())) for n, (s, q) in enumerate(rows, 1)]


def asked_text(rows: Sequence[tuple[str, str, str]]) -> str:
    """One line each; the screen is named once."""
    return "\n".join(f"{q} {text}" if text.startswith(s) else f"{q} {s} {text}" for q, s, text in rows)  # fmt: skip


def portions(run: BookRun, screens: Sequence[str]) -> list[list[str]]:
    """Orders: every main screen alone, up to three ordinary ones of the same family together; main screens first."""
    size, wanted = run.limits.portions, set(screens)
    groups = [[b for b in g if b.id in wanted] for g in families(run.screens()).values()]
    main = [p for g in groups for p in chunks([b.id for b in g if b.main], size.main_screens)]
    other = [p for g in groups for p in chunks([b.id for b in g if not b.main], size.ordinary_screens)]  # fmt: skip
    return [*main, *other]


def with_questions(orders: Orders, questions: Questions) -> list[list[str]]:
    """The same orders without the screens nobody asks about."""
    return [part for o in orders if (part := [s for s in o if questions.get(s)])]


def room(run: BookRun, screens: Sequence[str], half: str, standing: Sequence[Any] = ()) -> tuple[str, int]:  # fmt: skip
    """How long the texts may be, for the writer, and how long the answer, for the check. ``half``: sheet or layouts;
    ``standing``: what a second writing changes."""
    size = run.limits.texts
    most = {s: getattr(size, f"{half}_{'main' if run.book.brief(s).main else 'ordinary'}") for s in screens}  # fmt: skip
    if not standing:
        free = "names, numbers and content" if half == "layouts" else "names and numbers"
        lines = [f"{s}: at most {n} characters of text, {free} not counted" for s, n in most.items()]  # fmt: skip
        return "\n".join(lines), sum(most.values())
    # answers to questions come on top of a sheet that was full: a test is not to be dropped to make room for them
    whole = {s: round(n * size.grown) if half == "sheet" else n for s, n in most.items()}
    lines = [
        f"{x.id}: at most {whole[x.id]} characters of text in all, it has {told(x)} now"
        + ("" if told(x) < whole[x.id] * 0.9 else ": what you add must be shortened elsewhere")
        for x in standing
    ]
    here = round(sum(most.values()) * getattr(size, f"again_{half}"))
    lines.append(f"This answer, with only what is new or changed: at most {here} characters.")
    return "\n".join(lines), here


class Writer:
    def __init__(self, run: BookRun) -> None:
        self.run, self.book = run, run.book
        self.keep = Keep(run)
        # the calls of the step beside this one write messages, paths and decisions into the same book: a writer reads what
        # stood there when the step began, so that its input does not depend on who is faster
        self.lines = {b.id: blocks.screen_lines(run.book, [b.id]) for b in run.screens()}
        self.decided = {d.id for d in run.book.decisions}
        self.everywhere = screen_given.everywhere_text(run.book)

    def written(self) -> list[str]:
        have = {w.id for w in self.book.works}
        return [b.id for b in self.run.screens() if b.id in have]

    def family(self, screen: str) -> str:
        b = self.book.brief(screen)
        return b.family or b.kind or "other"

    def decisions(self, screens: Sequence[str]) -> str:
        return screen_given.decisions_text(self.book, screens, self.decided)

    async def ask(
        self, call: Any, orders: Orders, make: Callable[[list[str]], Any], round: int
    ) -> list[tuple[list[str], Answer[Any]]]:
        """Every order is one call; one that is cut off or too long comes back in halves."""
        got = await side_by_side(
            self.run.ask_all(call, list(o), make, size=len(o), round=round) for o in orders if o
        )
        return [pair for pairs in got for pair in pairs]

    # ---- the fixed half ----------------------------------------------------------------------------------------
    def _given(self, screens: list[str], questions: Questions, *, later: bool) -> ScreenWorksIn:
        run, book, g = self.run, self.book, screen_given
        rows = numbered(screens, questions)
        length, most = room(run, screens, "sheet", [book.work(s) for s in screens] if rows else ())
        sheet = g.sheets_text(book, screens, sources=True) if rows else ""
        return ScreenWorksIn(
            order=f"{g.order_text(book, screens)}\n{length}",
            most=most,
            screens=screens,
            buttons=g.button_asks(),
            asks=g.asks(book, screens),
            everywhere=self.everywhere,
            facts=g.facts_text(book, screens),
            lines="\n\n".join(self.lines[s] for s in screens),
            features=g.features_text(book, screens),
            decisions=self.decisions(screens),
            refused=blocks.refused_text(book),
            research=g.research_text(run, screens),
            names=g.names_text(book, screens, links=not later, sheets=sheet),
            other_calls=blocks.other_calls_text(book, screens),
            neighbours=blocks.neighbours_text(book, screens),
            sheet=sheet,
            arrives=blocks.arrives_text(book, screens) if rows else "",
            questions=asked_text(rows),
            asked=[q for q, _, _ in rows],
            examples="" if rows else self.examples(screens),
            already="" if rows else self._keys(screens),
        )

    def _keys(self, screens: Sequence[str]) -> str:
        """The numbers of the rows of the book before this one: a screen that is written anew keeps them, because paths,
        tests and the code that was made from it name them."""
        out: list[str] = []
        for s in screens:
            old = find(self.run.final.works, s) if self.run.final else None
            if old is not None:
                out += [f"{x.id}: {x.what}" for x in (*old.parts, *old.inputs)]
                out += [f"{x.id}: “{x.label}”" for x in old.actions]
                out += [f"{x.id}: {x.moment}" for x in old.moments]
        return "\n".join(out)

    def examples(self, screens: Sequence[str]) -> str:
        """Finished sheets of this run (``examples_per_order``), the anchor of the same family first. A baseline is no example."""
        weak = {s for f in self.book.flags if f.code == "fallback" for s in f.where.split("+")}
        level = anchors(self.book)
        own = [level.get(self.family(s), "") for s in screens]
        main = [s for s in level.values() if self.book.brief(s).main]
        wanted = [s for s in dict.fromkeys([*own, *sorted(main), *sorted(level.values())]) if s]
        wanted = [s for s in wanted if s not in weak and s not in screens]
        for count in range(
            self.run.limits.examples_per_order, 0, -1
        ):  # fewer rather than one that is too long
            text = screen_given.sheets_text(self.book, wanted[:count])
            if len(text) <= self.run.limits.field_chars_max:
                return text
        return ""

    async def works(self, orders: Orders, *, round: int, wave: str, questions: Questions | None = None) -> dict[str, list[str]]:  # fmt: skip
        """The sheets of a wave. With ``questions`` each order works on the sheets that stand, and only changes rows; back
        come the questions that were closed."""
        asked = questions or {}
        closed: dict[str, list[str]] = {}
        orders = orders if asked else self.keep.without_kept(orders)
        pairs = await self.ask(WORKS, orders, lambda b: self._given(b, asked, later=round >= DEEPER), round)  # fmt: skip
        todo = [(self.keep.rest(got, batch), got) for batch, got in pairs]
        for batch, got in pairs:
            done = {
                r.question.strip()
                for r in got.output.closed
                if (r.where or r.because) and not r.still_open
            }
            for q, s, text in numbered(batch, asked):
                if q in done and not got.flagged:
                    closed.setdefault(s, []).append(text)
        if asked:  # a failed second writing changes nothing: the sheet that stands is better than a stand-in
            todo = [(mine, got) for mine, got in todo if not got.flagged]
        rows = [(n, r) for n, (mine, got) in enumerate(todo) for r in got.output.needs_names if r.screen in mine]  # fmt: skip
        names = await ask_names(self.run, [(r.screen, r.kind, r.needs, r.why, r.placeholder) for _, r in rows], wave=wave)  # fmt: skip
        for n, (mine, got) in enumerate(todo):
            made: list[str] = []
            for s in mine:  # NEW-1 is one thing on one screen and another on the next
                own = {r.placeholder: name for (k, r), name in zip(rows, names, strict=True) if k == n and r.screen == s}  # fmt: skip
                out: ScreenWorksOut = put_names(got.output, own)
                gone = {x.strip() for x in out.drop}
                self.book.decisions = [d for d in self.book.decisions if d.id not in gone or d.decided_in != "screens" or s not in d.about]  # fmt: skip
                made += [*self._sheet(s, out, again=bool(asked)), *self._decide(s, out)]
            if made:
                self.run.made(got, made)
            if asked and not got.flagged:
                self._healed(mine)
        return closed

    def _healed(self, screens: Sequence[str]) -> None:
        """A first writing that failed is no hole any more once a second one has answered everything."""
        done = {s for s in screens if not self.open(self.book.work(s))}
        self.book.flags = [
            f
            for f in self.book.flags
            if not (f.code == "fallback" and f.order.startswith(f"{WORKS.id}:") and {*f.where.split("+")} <= done)
        ]  # fmt: skip

    def _sheet(self, screen: str, out: ScreenWorksOut, *, again: bool) -> list[str]:
        before = find(self.book.works, screen)
        after = build(self.run, self.book.brief(screen), out, before if again else None)
        critics = [q for q in after.still_open if NOT_SAID not in q]
        after.still_open = [*self.open(after), *critics]
        put(self.book.works, after)
        return changed_ids(before, after)

    def open(self, works: ScreenWorks) -> list[str]:
        """The questions this sheet leaves open, one line for each row: ``SCR-003.send_order: not said: locked``."""
        depth = depth_of(self.book, works)
        by: dict[str, list[str]] = {}
        out: list[str] = []
        for key, words in zip(depth.open, open_words(self.book, works, depth), strict=True):
            record, _, question = key.rpartition(".")
            if record:
                by.setdefault(record, []).append(question)
            else:
                out.append(f"{works.id}{NOT_SAID}{words}")
        return [*out, *(f"{record}{NOT_SAID}{', '.join(keys)}" for record, keys in by.items())]

    def all_open(self, screen: str, found: Sequence[str]) -> list[str]:
        """What the checks found and what the list of questions leaves open, each once: a check asks in full."""
        asks = {q.key: q.ask for q in button_questions()}
        out = list(found)
        for row in self.open(self.book.work(screen)):
            record, _, keys = row.partition(NOT_SAID)
            said = " ".join(f for f in found if f.startswith(f"{record}:"))
            left = [k for k in keys.split(", ") if asks.get(k, NOT_SAID) not in said]
            if record == screen or left:
                out.append(row if record == screen else f"{record}{NOT_SAID}{', '.join(left)}")
        return out

    def _decide(self, screen: str, out: ScreenWorksOut) -> list[str]:
        """What a writer had to settle goes to the decisions of the book. A decision made before keeps its number."""
        new: list[Decision] = []
        have = {(d.question, d.decision) for d in self.book.decisions}
        for r in out.decisions:
            if r.screen != screen or not r.decision.strip() or (r.question, r.decision) in have:  # fmt: skip
                continue
            source = sourced(self.run, r.from_lines, origin="decided", reason=r.reason)
            old = find(self.book.decisions, r.instead_of.strip())
            old = old if old and old.decided_in == "screens" else None
            others = [*(old.about[:1] + old.holds_on if old else []), *r.also]
            also = [s for s in dict.fromkeys(others) if s != r.screen and find(self.book.briefs, s)]
            about = [r.screen, *also, *(n.partition(".")[0] for n in source["from_lines"])]
            about = [n for n in dict.fromkeys(about) if not n.startswith("WRD-")]
            new.append(
                Decision(
                    id=old.id if old else "",
                    kind="cannot_work" if r.show or r.was.strip() else "gap",
                    question=r.question,
                    decision=r.decision,
                    about=about,
                    was=r.was,
                    show=r.show,
                    holds_on=also,
                    **source,
                )
            )
        numbers = decide(self.run, "screens", new)
        self.decided |= set(numbers)
        return numbers

    # ---- what is wrong with what stands ----------------------------------------------------------------------------
    def holes(self, call: str, checks: Sequence[int], screens: Sequence[str]) -> dict[str, list[str]]:  # fmt: skip
        """What the checks find, as questions: ``{screen: ["SCR-003.total: ...", ...]}``. They read a connected copy, so
        that nobody's input changes by looking."""
        probe = self.book.model_copy(deep=True)
        connect(probe)
        out: dict[str, list[str]] = {}
        for f in run_checks(CheckInput(book=probe, limits=self.run.limits), checks):
            head, _, screen = f.order.partition(":")
            thin = f.check == 17 and f.where == screen  # said better by ``open``
            if head == call and f.severity == "hole" and screen in screens and not thin:
                out.setdefault(screen, []).append(f"{f.where}: {f.what} {f.fix}".strip())
        return out

    def thin(self, screen: str) -> bool:
        """Does it answer clearly fewer of its questions than the sheet that set the level of its family?"""
        level = find(self.book.works, anchors(self.book).get(self.family(screen), ""))
        if level is None or level.id == screen:
            return False
        wanted = self.run.limits.depth_share_min * depth_of(self.book, level).share
        return depth_of(self.book, self.book.work(screen)).share < wanted
