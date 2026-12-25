"""Step 7: is the quote on the page, are the numbers in it, is it refused, is it about this app and this question?

Plain code goes first and drops what can be proved wrong. What is left goes to one model call in groups. Nothing is
dropped in silence: every dropped find comes back with its reason. A find gets its number (``K001``) only here, after all
checks, in the order of the drafts, so the same answers always give the same numbers.
"""

from __future__ import annotations

import re
from collections import Counter
from collections.abc import Sequence

from mde_research_agent.book.context import BookContext, Evidence, with_gist
from mde_research_agent.book.data_files import patterns, step_number
from mde_research_agent.book.pages import page_text
from mde_research_agent.book.query_guard import Guard
from mde_research_agent.book.question_store import known_questions
from mde_research_agent.book.repeats import known, same
from mde_research_agent.calls.book.check_finds import (
    SPEC,
    CheckFindsIn,
    FindToCheck,
    Judged,
    block,
)
from mde_research_agent.core.markdown import locate, plain
from mde_research_agent.core.numbers import figures, missing_figures
from mde_research_agent.domain.book_work import DroppedFind, DropReason, FindNote

Problem = tuple[DropReason, str]


async def check_finds(
    ctx: BookContext, ev: Evidence, drafts: list[FindNote]
) -> tuple[list[FindNote], list[DroppedFind]]:
    """Code first, then one model call for the rest: the good ones, and the others with the reason.

    A fact we have already is not kept twice: the earlier find takes over what the new one helps (also one that already
    lies in ``ev.finds``), and the new one comes back as ``repeated``."""
    dropped: list[DroppedFind] = []
    proved = _by_code(ctx, ev, drafts, dropped)
    fresh = _once(ev, proved, dropped)
    judged = await _by_sense(ctx, ev, fresh, dropped)
    good = []
    for note in judged:
        if not note.find.id:
            note.find = note.find.model_copy(update={"id": ctx.numbers.new("K")})
        good.append(note)
    if drafts:
        ctx.trace.note(
            "finds checked", f"{len(good)} good, {len(dropped)} dropped of {len(drafts)}"
        )
    return good, dropped


def drop(note: FindNote, reason: DropReason, why: str = "") -> DroppedFind:
    f = note.find
    return DroppedFind(
        fact=f.fact, quote=f.quote, page=note.page, question=note.question, reason=reason, note=why
    )


# ----------------------------------------------------------------------------------------------------- 1. by code
def _by_code(
    ctx: BookContext, ev: Evidence, drafts: Sequence[FindNote], dropped: list[DroppedFind]
) -> list[FindNote]:
    guard = Guard(ctx.work, ctx.private)
    problems = [_proved_wrong(ctx, ev, guard, note) for note in drafts]
    about_refused = _refused_pages(ev, drafts, problems)
    kept = []
    for note, problem in zip(drafts, problems, strict=True):
        if problem is None and note.page in about_refused:
            problem = "refused", "the page is about a refused thing"
        if problem is None:
            kept.append(note)
        else:
            dropped.append(drop(note, *problem))
    return kept


def _refused_pages(
    ev: Evidence, drafts: Sequence[FindNote], problems: Sequence[Problem | None]
) -> set[str]:
    """Help pages of which at least half of the facts name a refused thing: the page is about it, so the facts that do
    not say its name go too ("Messages are kept for 90 days")."""
    total = Counter(n.page for n in drafts)
    refused = Counter(
        n.page for n, p in zip(drafts, problems, strict=True) if p and p[0] == "refused"
    )
    pages = {p.id for p in ev.pages if p.kind == "help"}
    return {i for i, n in refused.items() if i in pages and 2 * n >= total[i]}


def _proved_wrong(ctx: BookContext, ev: Evidence, guard: Guard, note: FindNote) -> Problem | None:
    """The first thing that is wrong with a find, or ``None``. A good quote is stored as it stands on the page."""
    find, page = note.find, ev.page(note.page)
    both = f"{find.fact} {find.quote}"
    if speaks_to_reader(both):
        return "instruction", "speaks to the reader of the page, not to a person who uses an app"
    text = page_text(ctx.folder, page) if page else ""
    place = locate(text, find.quote) if text else None
    if page is None or place is None:
        return "quote_not_on_page", ""
    raw = text[place[0] : place[1]]
    quote = plain(raw) if "](" in raw else " ".join(_LINE_MARK.sub("", raw).split())
    missing = missing_figures(figures(find.fact, claim_side=True), figures(quote))
    known = f"{page.title}\n{text}"
    if missing := [
        f.raw
        for f in missing
        if not _explained(f.raw, find.fact) and not _part_of_a_name(f.raw, find.fact, known)
    ]:
        return "number_not_in_quote", ", ".join(missing)
    topic = page.title if page.kind in ("help", "docs") else ""  # such a page has one subject
    if refused := guard.refused_in(both) or guard.refused_in(topic):
        return "refused", refused
    asked = [ctx.work.order(i) for i in find.about]
    if not any(o and o.kind == "look_up" for o in asked) and (left_out := guard.left_out_in(both)):
        return "left_out_topic", left_out
    note.find = find.model_copy(update={"quote": quote})
    return None


_LINE_MARK = re.compile(r"^[ \t]*(?:>[ \t]?|#{1,6}[ \t]+)+", re.M)
"""A quote is kept on one line. The mark of a quoted line or a heading means something only where a line begins."""

_QUOTED = re.compile(r"[\"“„«]([^\"“”„«»]{1,60})[\"”“»]|(?<!\w)['‘]([^'‘’]{1,60})['’](?!\w)")
_SMALL = {"two": 2, "three": 3, "four": 4, "five": 5, "2": 2, "3": 3, "4": 4, "5": 5}


def _part_of_a_name(number: str, fact: str, page: str) -> bool:
    """The number belongs to a name that stands on the page ("SDK 57", "Android 13", "Material 3"): it says of what the
    fact speaks, and the quote seldom repeats it. Only when it stands behind such a name everywhere in the fact."""
    n = re.escape(number)
    names = {w.strip("(\"'“‘") for w in re.findall(rf"(\S+)\s+{n}(?![\w.,]*\d)", fact)}
    everywhere = len(re.findall(rf"(?<![\w.,]){n}(?![\w.,]*\d)", fact))
    behind = len(re.findall(rf"\S+\s+{n}(?![\w.,]*\d)", fact))
    return 0 < behind == everywhere and all(_is_name(w, n, page) for w in names)


def _is_name(word: str, number: str, page: str) -> bool:
    """A word with a capital letter that is not only the first word of a sentence ("After 30 days")."""
    w = re.escape(word)
    if not word[:1].isupper() or not re.search(rf"(?<!\w){w}\s+{number}(?!\d)", page):
        return False
    inside = re.search(rf"[^\W\d_A-Z][,;]?\s\(?{w}\s+{number}(?!\d)", page)
    return bool(inside) or not re.search(rf"(?<!\w){re.escape(word.lower())}(?!\w)", page)


def _explained(number: str, fact: str) -> bool:
    """A number that states nothing of its own: it is glued to a name ("Shed7"), or it counts the words in quotation
    marks that follow in the same fact ("two tabs: 'Active' and 'Past'")."""
    glued = re.search(rf"[^\W\d_]{re.escape(number)}(?!\w)", fact)
    if glued and not re.search(rf"(?<!\w){re.escape(number)}(?!\w)", fact):
        return True
    n = _SMALL.get(number.casefold().strip(), 0)
    return bool(n) and len(_QUOTED.findall(fact)) == n


def speaks_to_reader(text: str) -> str:
    """The words of a page that try to give orders to the machine that reads it; "" when there are none."""
    for rx in patterns("orders_to_reader", "patterns"):
        if m := rx.search(text):
            return m.group(0)
    return ""


# ------------------------------------------------------------------------------------------------ 2. said before
def _once(ev: Evidence, notes: Sequence[FindNote], dropped: list[DroppedFind]) -> list[FindNote]:
    before = [(n, known(n.find)) for n in ev.finds]
    fresh = []
    for note in notes:
        new = known(note.find)
        old = None if note.find.id else next((n for n, k in before if same(k, new)), None)
        if old is None:
            before.append((note, new))
            fresh.append(note)
            continue
        about = list(dict.fromkeys([*old.find.about, *note.find.about]))
        old.find = old.find.model_copy(update={"about": about})
        dropped.append(drop(note, "repeated", old.find.id))
    return fresh


# ---------------------------------------------------------------------------------------------------- 3. by sense
async def _by_sense(
    ctx: BookContext, ev: Evidence, notes: Sequence[FindNote], dropped: list[DroppedFind]
) -> list[FindNote]:
    size = int(step_number("check", "finds_in_call"))
    groups = [list(notes[i : i + size]) for i in range(0, len(notes), size)]
    jobs = []
    for group in groups:
        inp = _input(ctx, ev, group)
        about = list(dict.fromkeys(i for n in group for i in n.find.about))
        jobs.append(ctx.ask.ask(SPEC, inp, orders=about, takes=f"{len(group)} finds"))
    kept: list[FindNote] = []
    for group, result in zip(groups, await ctx.ask.all(jobs), strict=True):
        verdicts = {j.n: j for j in result.output.finds}
        for n, note in enumerate(group, 1):
            if _keeps(ctx, note, verdicts.get(n), dropped):
                kept.append(note)
    return kept


def _keeps(
    ctx: BookContext, note: FindNote, judged: Judged | None, dropped: list[DroppedFind]
) -> bool:
    """A find without a verdict stays: its quote is proved."""
    if judged is None:
        return True
    helps = [i for i in dict.fromkeys(judged.helps) if ctx.work.order(i)]
    if judged.verdict == "known_already" and note.find.app:
        return True  # how an app we look at does it is what the book is for, also when it does it as we do
    if judged.verdict not in ("keep", "helps_nothing"):
        dropped.append(drop(note, judged.verdict))
        return False
    if judged.verdict == "helps_nothing" and not helps:
        dropped.append(drop(note, "wrong_question"))
        return False
    if helps:
        note.find = note.find.model_copy(update={"about": helps})
    if _only_less(judged.shorter, note.find.fact):
        note.find = note.find.model_copy(update={"fact": judged.shorter.strip()})
    return True


def _only_less(shorter: str, fact: str) -> bool:
    """The checker may take something out of a fact, never put something in."""
    old, new = (re.findall(r"\w+", x.casefold()) for x in (fact, shorter))
    return (
        4 <= len(new) < len(old)
        and len(set(new) - set(old)) <= 1
        and not missing_figures(figures(shorter, claim_side=True), figures(fact, claim_side=True))
    )


def _input(ctx: BookContext, ev: Evidence, group: Sequence[FindNote]) -> CheckFindsIn:
    work = ctx.work
    questions = known_questions(ctx)
    finds = []
    for n, note in enumerate(group, 1):
        page = ev.page(note.page)
        finds.append(
            FindToCheck(
                n=n,
                fact=note.find.fact,
                quote=note.find.quote,
                page=f"{page.title} ({page.kind})" if page else "",
                app=ev.app_name(note.find.app),
                question=questions[note.question].text if note.question in questions else "",
                helps=note.find.about,
            )
        )
    return CheckFindsIn(
        app=work.app.sentence,
        kind_words=work.app.kind_words,
        apps=[f"{a.name} ({a.kind}): {a.why}" for a in ev.cast],
        refused=work.stop,
        left_out=work.left_out,
        numbers=[f"{o.id} {with_gist(o, 200)}" for o in work.orders],
        finds=finds,
        text=block(finds),
    )
