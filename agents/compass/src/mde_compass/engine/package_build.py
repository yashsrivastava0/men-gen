"""Building the complete package (prompt 14, 3.5 and 3.6): one call plans, several write side by side, code puts it
together, checks it, a second reader who sees only the printed document reads it, and one repair closes what was found.

``build_package`` never raises for a model that fails: each call has a deterministic floor, and a package is always
returned. What is still wrong stands in ``package.findings``; what only the person can decide in ``package.open_points``."""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable, Container, Mapping, Sequence
from dataclasses import dataclass, field

from mde_compass.calls.plan_package.fallback import wire_fallback as plan_floor
from mde_compass.calls.review_package.fallback import wire_fallback as review_floor
from mde_compass.calls.write_package.fallback import wire_fallback as write_floor
from mde_compass.catalog.loader import load_catalog
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import AppPackage, PackageFinding
from mde_compass.engine.package_answers import already_answered
from mde_compass.engine.package_checks import (
    FeatureDecision,
    errors,
    finding,
    owed_checks,
    run_checks,
)
from mde_compass.engine.package_fix import (
    add_point,
    change_kind,
    close_holes,
    keep_decided,
    take_back,
)
from mde_compass.engine.package_frame import (
    ChecklistMark,
    KnownPerson,
    PackageInputs,
    frame,
    look_text,
    plan_input,
    prepare,
    words_table,
)
from mde_compass.engine.package_links import (
    APP,
    LOOK,
    NICHE,
    OFFLINE,
    SHORT_IN_TEXT,
    WRITTEN_PARTS,
    long_id,
    records,
)
from mde_compass.engine.package_merge import Merger, count_size, settle
from mde_compass.engine.package_slices import (
    Background,
    Slice,
    cut,
    slice_input,
    slices_of,
)
from mde_compass.engine.package_wire import (
    PackageReviewInput,
    PackageReviewOutput,
    PackageSliceOutput,
    ReviewRow,
    cells,
)
from mde_compass.engine.package_words import business_facts, numbers_in
from mde_compass.engine.ports import CallResult, Ports, TurnContext
from mde_compass.views.package_document import document_parts, was_cut
from mde_core.logging import get_logger

log = get_logger(__name__)
MAX_ISSUES = 40  # one writer cannot close more in one go


@dataclass
class PackageBuild:
    """The package and what it took. ``fallbacks`` names the calls that were answered by code."""

    package: AppPackage
    calls: int = 0
    fallbacks: list[str] = field(default_factory=list)
    slices: int = 0
    repaired: int = 0  # how many slices went through the repair
    found_by_checks: int = 0  # errors before the repair
    found_by_reading: int = 0

    @property
    def used_fallback(self) -> bool:
        return bool(self.fallbacks)


class _Builder:
    def __init__(self, ports: Ports, ctx: TurnContext, ids: IdLedger, max_parallel: int) -> None:
        self.ports, self.ctx, self.ids = ports, ctx, ids
        self.gate = asyncio.Semaphore(max(1, max_parallel))
        self.calls = 0
        self.fallbacks: list[str] = []

    async def ask[O](
        self, name: str, call: Callable[[], Awaitable[CallResult[O]]], floor: Callable[[], O]
    ) -> O:
        """One call behind the gate. A port that raises is answered by the floor, like a call that failed."""
        async with self.gate:
            self.calls += 1
            try:
                result = await call()
            except Exception as exc:  # the package must come, whatever went wrong inside a port
                log.warning("package_call_failed", call=name, reason=type(exc).__name__)
                self.fallbacks.append(name)
                return floor()
        if result.used_fallback:
            self.fallbacks.append(name)
        return result.output

    async def write(
        self,
        package: AppPackage,
        pieces: Sequence[Slice],
        background: Background,
        issues: Sequence[Sequence[str]] | None = None,
    ) -> list[PackageSliceOutput]:
        """The slices side by side. With ``issues`` it is the repair: each writer also gets the lines as they stand."""

        async def one(n: int, piece: Slice) -> PackageSliceOutput:
            wrong = issues[n] if issues else ()
            request = slice_input(
                package, piece, background, issues=wrong, current=issues is not None
            )
            name = f"write_package.{'repair' if issues else 'slice'}{n + 1}"
            return await self.ask(
                name,
                lambda: self.ports.package_writer.write(self.ctx, request),
                lambda: write_floor(request),
            )

        return list(await asyncio.gather(*(one(n, p) for n, p in enumerate(pieces))))

    async def read(self, package: AppPackage) -> tuple[list[ReviewRow], list[PackageFinding]]:
        """The second reading. It gets the printed document and nothing else."""
        t = load_catalog().t
        parts = document_parts(package)
        request = PackageReviewInput.of(package.language, parts)
        before = len(self.fallbacks)
        out: PackageReviewOutput = await self.ask(
            "review_package",
            lambda: self.ports.package_reader.read(self.ctx, request),
            lambda: review_floor(request),
        )
        notes: list[PackageFinding] = []
        if len(self.fallbacks) > before:
            notes.append(finding("reading_missing", "no second reading: only code checked it"))
        if was_cut(package, parts):
            notes.append(finding("not_all_was_read", t("package.cut", "en")))
        return [r for r in out.findings if r.text.strip()], notes


def _issue(f: PackageFinding) -> str:
    return f"{f.code}: {f.text}" + (f" [{' '.join(f.targets)}]" if f.targets else "")


@dataclass
class _Found:
    """One finding of the second reading on its way through the repair."""

    row: ReviewRow
    targets: list[str]
    writers: list[int] = field(default_factory=list)  # the slices that were asked to close it
    not_mine: int = 0  # how many of them said that they cannot
    closed: bool = False  # by code alone

    def left(self, before: Mapping[str, str], after: Mapping[str, str]) -> bool:
        """Still there: nobody could close it, or nothing it names has changed."""
        if self.closed:
            return False
        given_up = self.not_mine >= len(self.writers)
        return given_up or all(before.get(t) == after.get(t) for t in self.targets)

    def finding(self) -> PackageFinding:
        code = f"reading_{self.row.kind}"
        return PackageFinding(code=code, text=self.row.text, targets=self.targets, source="reading")


def _targets(row: ReviewRow, package: AppPackage) -> list[str]:
    """The records a finding names, by their numbers, and the parts without records, by their words."""
    known = records(package)
    found: list[str] = []
    for text in row.targets:
        word = text.strip().casefold()
        found.append(word if word in WRITTEN_PARTS else long_id(text))
    return [t for t in dict.fromkeys(found) if t in known or t in WRITTEN_PARTS]


def _by_code(package: AppPackage, f: _Found) -> bool:
    """What no writer owns: the mark of something nobody said, and under which kind something is left out. True when
    nothing is left for a writer."""
    row = f.row
    if row.kind == "invented":
        done = take_back(package, f.targets, row.text)
        rest = [t for t in f.targets if t not in done]
        if done and not rest:
            return not any(business_facts(row.text))
        f.targets = rest or f.targets  # where the mark still claims too much, a writer has to look
        return False
    changed = change_kind(package, f.targets, row.text, row.fix)
    rest = [t for t in f.targets if t not in changed]
    f.targets = rest or f.targets
    return bool(changed) and not rest


def _reading_issue(f: _Found, known: Container[str]) -> str:
    """The finding for its writer, who knows the records by their long ids and not by the printed ones."""
    fix = f" Write instead: {f.row.fix}" if f.row.fix else ""
    text = SHORT_IN_TEXT.sub(
        lambda m: long_id(m[0]) if long_id(m[0]) in known else m[0], f"{f.row.text}{fix}"
    )
    return f"{f.row.kind}: {text} [{' '.join(f.targets)}]"


def _snapshot(package: AppPackage) -> dict[str, str]:
    parts = {APP: package.app, NICHE: package.niche, LOOK: package.look}
    out = {i: r.model_dump_json() for i, r in {**records(package), **parts}.items()}
    return {**out, OFFLINE: " ".join(x.model_dump_json() for x in package.offline)}


def _for_the_person(row: ReviewRow, package: AppPackage) -> bool:
    """Only they can decide it, and they have not done so already."""
    question = row.question.strip()
    if not row.only_the_user or not question:
        return False
    return not already_answered(question, package.user_words)


def _ask_the_person(package: AppPackage, rows: Sequence[ReviewRow], ids: IdLedger) -> None:
    for row in rows:
        options = [(a, b) for a, b in (cells(x, 2)[:2] for x in row.options) if a]
        add_point(
            package,
            ids,
            row.question.strip(),
            options,
            targets=_targets(row, package),
            safe=row.safe.strip() or (options[0][0] if options else ""),
            expensive=True,
            source="reading",
        )


async def build_package(
    ports: Ports,
    ctx: TurnContext,
    inputs: PackageInputs,
    *,
    ids: IdLedger,
    max_parallel: int,
) -> PackageBuild:
    """The whole way from the talk to the finished package. ``ids`` is the ledger of the Brief: it gets the new
    numbers. The calls run at most ``max_parallel`` at a time."""
    run = _Builder(ports, ctx, ids, max_parallel)
    inputs = prepare(inputs, ids)
    request = plan_input(inputs)
    floor = plan_floor(request)
    plan = await run.ask(
        "plan_package", lambda: ports.package_planner.plan(ctx, request), lambda: floor
    )
    framed = frame(inputs, plan, floor, ids)
    package = framed.package
    decided = [pair for c in inputs.checklist for pair in c.decided]
    taken = keep_decided(package, decided, ids)
    background = Background(
        project_card=f"Name of the app: {package.app.name}\n{inputs.project_card}".strip(),
        user_words=words_table(inputs.user_words, inputs.look_words),
        facts=inputs.facts,
        look=look_text(inputs.look),
        switches=", ".join(s.strip() for s in plan.switches if s.strip()),
        things=framed.things,
        states=framed.states,
        buttons=framed.buttons,
    )
    pieces = cut(package, framed.things)
    merger = Merger(package, ids)
    for piece, out in zip(pieces, await run.write(package, pieces, background), strict=True):
        merger.merge(out, piece.allowed)
    settle(package)
    count_size(package)

    found = [
        *errors(run_checks(package, inputs.features)),
        *owed_checks(package, framed.buttons),
    ]
    rows, notes = await run.read(package)
    for_person = [r for r in rows if _for_the_person(r, package)]
    read = [_Found(r, _targets(r, package)) for r in rows if r not in for_person]
    known = records(package)
    issues: dict[int, list[tuple[str, _Found | None]]] = {}
    for f in read:
        f.closed = _by_code(package, f)
        f.writers = [] if f.closed else slices_of(pieces, package, f.targets)
        for n in f.writers:
            issues.setdefault(n, []).append((_reading_issue(f, known), f))
    for f in found:
        for n in slices_of(pieces, package, f.targets):
            issues.setdefault(n, []).append((_issue(f), None))
    before = _snapshot(package)
    if issues:
        order = sorted(issues)
        wrong = [[text for text, _ in issues[n][:MAX_ISSUES]] for n in order]
        concerned = [pieces[n] for n in order]
        outs = await run.write(package, concerned, background, wrong)
        for n, piece, out in zip(order, concerned, outs, strict=True):
            merger.merge(out, piece.allowed)
            given_up = {int(x) for text in out.not_mine for x in numbers_in(text) if x.isdigit()}
            for number, (_, f) in enumerate(issues[n], 1):
                if f is not None and (number in given_up or number > MAX_ISSUES):
                    f.not_mine += 1
        settle(package)
    _ask_the_person(package, for_person, ids)
    keep_decided(package, decided, ids, taken)
    repaired = _snapshot(package)
    close_holes(
        package,
        ids,
        things=framed.things,
        look_words=inputs.look_words,
        buttons=framed.buttons,
    )
    count_size(package)
    left = [f.finding() for f in read if f.left(before, repaired)]
    package.findings = [
        *run_checks(package, inputs.features),
        *owed_checks(package, framed.buttons),
        *left,
        *notes,
    ]
    return PackageBuild(
        package=package,
        calls=run.calls,
        fallbacks=run.fallbacks,
        slices=len(pieces),
        repaired=len(issues),
        found_by_checks=len(found),
        found_by_reading=len(rows),
    )


__all__ = [
    "ChecklistMark",
    "FeatureDecision",
    "KnownPerson",
    "PackageBuild",
    "PackageInputs",
    "build_package",
]
