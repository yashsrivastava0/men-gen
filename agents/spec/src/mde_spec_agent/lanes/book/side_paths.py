"""Path sheets: who walks, every step, every branch. The package gives the steps; the call completes them."""

from __future__ import annotations

from collections.abc import Collection, Mapping

from mde_spec_agent.lanes.book.blocks import (
    line_text,
    points_text,
    refused_text,
    rules_text,
    words_text,
)
from mde_spec_agent.lanes.book.deciding import bring_back
from mde_spec_agent.lanes.book.engine import Answer, BookRun
from mde_spec_agent.lanes.book.origins import sourced
from mde_spec_agent.lanes.book.paths.schema import PathsIn, PathsOut
from mde_spec_agent.lanes.book.paths.spec import CALL as PATHS
from mde_spec_agent.lanes.book.screen_given import names_text
from mde_spec_agent.lanes.book.screen_keep import Keep, find
from mde_spec_agent.lanes.book.side_common import add_decision, add_not_needed
from mde_spec_core.book.base import Line
from mde_spec_core.book.book import put
from mde_spec_core.book.works import Branch, PathSheet, PathStep


def in_scope(run: BookRun) -> list[PathSheet]:
    return [p for p in run.book.paths if all(run.book.in_scope(s.screen) for s in p.steps)]


def _path_block(run: BookRun, p: PathSheet) -> str:
    out = [f"== {p.id} {p.name} ({', '.join(p.who)})"]
    screen_of = {x.id: (x.about or [""])[0] for x in run.book.lines if x.record == p.id}
    for x in run.book.lines:
        if x.record != p.id or x.kind not in ("step", "what_if", "done_when"):
            continue
        out.append(
            f"{x.id} [{x.mark}] {screen_of[x.id]}: {x.text}" if x.kind == "step" else line_text(x)
        )
    return "\n".join(out)


def _screen_block(run: BookRun, screen: str) -> str:
    book = run.book
    brief = next((b for b in book.briefs if b.id == screen), None)
    if brief is None:
        return f"{screen}: no screen of the app"
    route = next((r for r in book.routes if r.id == screen), None)
    out = [f"{screen} {route.name if route else ''} “{brief.name}”"]
    # the other screens are written while this runs: only what stood before both may be read
    sheet = next((w for w in book.works if w.id == screen and brief.wave == 0), None)
    if sheet:
        out.append(f"  job: {sheet.job}")
        out.append("  buttons: " + "; ".join(f"“{a.label}”" for a in sheet.actions))
        out += [f"  moment: {m.moment}: {m.happens}" for m in sheet.moments]
    else:
        mine = [x for x in book.lines if x.record == screen]
        out += [f"  {x.kind} {x.case}: {x.text}" for x in mine if x.kind in ("purpose", "action", "special")]  # fmt: skip
    return "\n".join(out)


def _given(run: BookRun, paths: list[PathSheet], questions: str = "") -> PathsIn:
    book = run.book
    screens = list(dict.fromkeys(s.screen for p in paths for s in p.steps))
    briefs = [b for b in book.briefs if b.id in screens]
    ids = [p.id for p in paths]
    words = list(dict.fromkeys([w for b in briefs for w in b.words] + [w for x in book.lines if x.record in ids for w in x.words]))  # fmt: skip
    around = [
        points_text(book, [*screens, *ids, *[f for b in briefs for f in b.features]]),
        "\n".join(
            f"{m.id} when {m.when}, opens {m.opens or 'nothing'}"
            for m in book.messages
            if m.opens in screens
        ),  # fmt: skip
        words_text(book, words),
    ]
    return PathsIn(
        paths="\n\n".join(_path_block(run, p) for p in paths),
        screens="\n".join(_screen_block(run, s) for s in screens),
        rules=rules_text(book, {r for b in briefs for r in b.rules}),
        names=names_text(book, screens),  # a path is no layout: without the components
        around="\n".join(x for x in around if x),
        refused=refused_text(book),
        questions=questions,
        research=run.research.parts(
            ids, ("in_short", "ways", "steps", "gives_up", "what_if", "messages")
        ),
        known_screens=[b.id for b in book.briefs],
    )


async def write(run: BookRun, ids: Collection[str] = (), questions: Mapping[str, list[str]] | None = None, round: int = 1) -> None:  # fmt: skip
    paths = [p for p in in_scope(run) if not ids or p.id in ids]
    if not ids:
        paths = _without_kept(run, paths)
    asked = questions or {}

    def given(batch: list[PathSheet]) -> PathsIn:
        return _given(run, batch, "\n".join(f"{p.id}: {q}" for p in batch for q in asked.get(p.id, [])))  # fmt: skip

    for batch, got in await run.ask_all(
        PATHS, paths, given, size=run.limits.portions.paths, name=lambda p: p.id, round=round
    ):
        _apply(run, batch, got, keep=not ids)


def _without_kept(run: BookRun, paths: list[PathSheet]) -> list[PathSheet]:
    """A path whose lines and whose screens are as they were keeps its sheet, and nobody is asked."""
    keep, out = Keep(run), []
    before = {p.id: p for p in run.final.paths} if run.final else {}
    for p in paths:
        old = before.get(p.id)
        same = (
            old is not None
            and bool(old.done_when or old.branches)
            and run.stays([p.id], call=PATHS.id)
        )
        if old is None or not same or not all(keep.untouched(s.screen) for s in (*p.steps, *old.steps) if find(run.book.briefs, s.screen)):  # fmt: skip
            out.append(p)
            continue
        put(run.book.paths, old.model_copy(deep=True))
        bring_back(run, "paths", p.id)
        run.note("kept", "nothing it rests on has changed", [p.id])
    return out


def _speaks_of(batch: list[PathSheet], about: Collection[str]) -> list[str]:
    """The paths a decision belongs to, so that it stays as long as one of them does: those it names, else those that walk
    over a screen it names, else all that were written together."""
    named = [p.id for p in batch if any(x.partition(".")[0] == p.id for x in about)]
    walks = [p.id for p in batch if any(s.screen in about for s in p.steps)]
    return named or walks or [p.id for p in batch]


def _apply(run: BookRun, batch: list[PathSheet], got: Answer[PathsOut], *, keep: bool) -> None:
    out = got.output
    made: list[str] = []
    kept: list[str] = []
    for p in batch:
        old = next((x for x in run.final.paths if x.id == p.id), None) if run.final else None
        if keep and old and old.done_when + old.branches and run.stays([p.id, *(s.screen for s in p.steps)], got, call=PATHS.id):  # fmt: skip
            put(run.book.paths, old.model_copy(deep=True))
            bring_back(run, "paths", p.id)
            kept.append(p.id)
            continue
        row = next((x for x in out.paths if x.path == p.id), None)
        steps = [x for x in out.steps if x.path == p.id]
        branches = [x for x in out.branches if x.path == p.id]
        done = [x for x in out.done_when if x.path == p.id]
        new = p.model_copy(
            update={
                "starts": row.starts if row else "",
                "left_half_way": row.left_half_way if row else "",
                "others_see": row.others_see if row else "",
                "steps": [
                    PathStep(
                        screen=s.screen,
                        action=s.action,
                        does=s.does,
                        hands_over=s.hands_over,
                        worries=s.worries,
                    )  # fmt: skip
                    for s in steps
                ]
                or p.steps,
                "branches": [
                    Branch(
                        id=f"{p.id}.b{n}",
                        at=b.at,
                        case=b.case,
                        way_out=b.way_out,
                        leads_to=b.leads_to,
                        **sourced(run, b.from_lines, origin=b.origin, reason=b.reason),
                    )
                    for n, b in enumerate(branches, 1)
                ],
                "done_when": [
                    Line(
                        id=f"{p.id}.d{n}",
                        text=d.text,
                        topic="done_when",
                        **sourced(run, d.from_lines, origin=d.origin, reason=d.reason),
                    )  # fmt: skip
                    for n, d in enumerate(done, 1)
                ],
            }
        )
        put(run.book.paths, new)
        made += [p.id, *[b.id for b in new.branches], *[d.id for d in new.done_when]]
        for s in (s for s in steps if not s.package_step):
            made.append(add_decision(run, "paths", f"Does {p.id} need a step on {s.screen}: {s.does}?", "The step is added.", s.reason, about=[p.id, s.screen]))  # fmt: skip
    for d in out.decisions:
        if kept and not got.earlier and not {*d.about} & {p.id for p in batch if p.id not in kept}:
            continue  # it speaks of a path that stays as it was
        own = [x for x in _speaks_of(batch, d.about) if x not in d.about]
        made.append(add_decision(run, "paths", d.question, d.decision, d.reason or "the path needs it", about=[*d.about, *own], kind="cannot_work" if d.show else "gap", show=d.show))  # fmt: skip
    add_not_needed(run, [(x.line, x.because) for x in out.not_needed])
    run.made(got, made)


def gaps(run: BookRun) -> None:
    """A screen no path walks, and a step on a screen the app does not have, are said and settled."""
    if not run.book.paths:
        return
    walked = {s.screen for p in run.book.paths for s in p.steps}
    known = {b.id for b in run.book.briefs}
    for b in run.screens():
        if b.id not in walked:
            add_decision(run, "paths", f"No path walks {b.id} ({b.name}). Is it needed?", "It stays; it is reached by the buttons and links that open it.", "the package has it as a screen of the app", about=[b.id])  # fmt: skip
    for p in run.book.paths:
        for s in p.steps:
            if s.screen not in known:
                add_decision(run, "paths", f"{p.id} walks over {s.screen}, which is no screen of the app.", "The step is left to the screen before it.", "there is nothing to build for it", about=[p.id, s.screen])  # fmt: skip
