"""The second reading and the one repair (D-285).

The reader gets only the printed package, in parts with an index of all numbers, and says what one who builds from it
would stumble over. Then each finding goes to one repair call, and each record may be written by one call only, so two
repairs never fight. One round, side by side. A finding counts as repaired when its call says so and one of its records
really changed; everything else goes on: to a question for the person, or to ``reading.left``.
"""

from __future__ import annotations

import asyncio
import re
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Any

from mde_compass.domain.package import Finding, Line, Package
from mde_compass.engine import package_floor as floor
from mde_compass.engine import package_join as join
from mde_compass.engine.package_marks import settle_marks
from mde_compass.engine.package_plan import left_out_rows, plan_rows, word_rows
from mde_compass.engine.package_walk import PARTS, numbers_in, text_spots
from mde_compass.engine.package_wire import (
    ROOM,
    DoubtOut,
    PartLineOut,
    ReadInput,
    RepairInput,
    RepairOutput,
    blocks,
)
from mde_compass.views.package_doc import Printer

MAX_RECORDS = 10  # what one repair call may write again
MAX_CALLS = 14
MAX_NEAR = (
    6  # and so many records beside them that nobody else writes: a repair often needs its neighbour
)
WITHOUT_NUMBER = frozenset({"app", "niche", "pretend_world", "offline"})
NOT_REPAIRED = frozenset("GNACOLU")  # decided by the person or by code


@dataclass
class ReadResult:
    findings: list[Finding] = field(default_factory=list)
    doubts: list[DoubtOut] = field(default_factory=list)


@dataclass
class RepairResult:
    done: list[Finding] = field(default_factory=list)
    left: list[Finding] = field(default_factory=list)


# ------------------------------------------------------------------------------------------------ the reading
def reading_parts(pack: Package) -> list[list[str]]:
    """The printed package in parts of at most one field each: groups with everything that touches them, then what
    belongs to everybody. A group that is too big alone is more than one block of the same part, never cut."""
    pr = Printer(pack)
    groups = [_group_text(pack, pr, g.id, g.name) for g in pack.groups]
    parts: list[list[str]] = []
    now = ""
    for text in (g for g in groups if g):
        if now and len(now) + len(text) + 2 > ROOM:
            parts.append(blocks([now]))
            now = text
        else:
            now = f"{now}\n\n{text}" if now else text
    if now:
        parts.append(blocks([now]))
    common: list[str] = []
    paths = [row for p in pack.paths for row in ("", *pr.path(p))]
    for n, body in (
        (1, pr.app()),
        (2, pr.niche()),
        (3, pr.people_table()),
        (5, pr.left_out()),
        (6, paths),
        (7, pr.rules()),
        (8, pr.messages()),
        (9, pr.things_and_world()),
        (10, pr.outside()),
        (11, pr.look()),
        (13, pr.guesses()),
    ):
        if body:
            common += [f"## {n}. {pr.t(f'part_{n}')}", *body, ""]
    parts.append(blocks(common))
    return parts


def _group_text(pack: Package, pr: Printer, group: str, name: str) -> str:
    features = [f for f in pack.features if f.group == group]
    ids = {f.id for f in features}
    screens = [s for s in pack.screens if s.group == group or ids & set(s.features)]
    ids |= {s.id for s in screens}
    touching = {r for f in features for r in (*f.rules, *f.remembers)}
    touching |= {r for s in screens for r in (*s.rules, *s.comes_from)}
    rules = [r for r in pack.rules if r.id in touching]
    things = [x for x in pack.things if x.id in touching]
    touching |= {s.message for x in things for s in x.states}
    messages = [m for m in pack.messages if m.id in touching or m.opens in ids]
    rows = [f"### {name}"]
    for f in features:
        rows += ["", *pr.feature(f)]
    for s in screens:
        rows += ["", *pr.screen(s)]
    for body in (pr.rules(rules), pr.messages(messages), pr.things(things)):
        rows += ["", *body] if body else []
    return "\n".join(rows)


async def read_package(pack: Package, run: Any) -> tuple[ReadResult, bool]:
    """What other eyes find, and whether there were any: without a model only the checks by code ran."""
    parts = reading_parts(pack)
    index, left_out, words = plan_rows(pack), left_out_rows(pack), word_rows(pack)
    jobs = [
        run.call(
            "read",
            run.ports.package_reader,
            ReadInput(
                language=pack.language,
                part=i,
                of=len(parts),
                document=part,
                index=index,
                left_out=left_out,
                words=words,
            ),
            floor.floor_read,
        )
        for i, part in enumerate(parts, 1)
    ]
    answers = await asyncio.gather(*jobs)
    out = ReadResult()
    known = {r.id for r in pack.records()}
    for answer, _ in answers:
        for f in answer.findings:
            text = f.text.strip()
            if not text:
                continue
            named = [*f.ids, *numbers_in(text), *numbers_in(f.fix)]
            ids = [i for i in dict.fromkeys(named) if i in known or i in WITHOUT_NUMBER]
            choices = [a for a in f.answers if a.strip()]
            if f.only_person and f.question.strip() and len(choices) >= 2:
                out.doubts.append(
                    DoubtOut(
                        question=f.question,
                        why=text,
                        about=ids,
                        answers=choices,
                        proposal=f.proposal,
                        weight=f.bad,
                    )
                )
                continue
            full = f"{text} -> {f.fix.strip()}" if f.fix.strip() else text
            out.findings.append(Finding(code=f.kind, text=full, ids=ids, serious=f.bad >= 2))
    return out, bool(answers) and all(by_model for _, by_model in answers)


# ------------------------------------------------------------------------------------------------- the repair
@dataclass
class Job:
    home: str
    findings: list[Finding] = field(default_factory=list)
    writes: list[str] = field(default_factory=list)  # records only this call may change
    reads: list[str] = field(default_factory=list)


def repair_jobs(
    pack: Package, findings: Sequence[Finding], owners: dict[str, str]
) -> tuple[list[Job], list[Finding]]:
    """Which call repairs what: by the piece a record came from, at most ten records each, no record twice.
    Returns the calls and what found no call."""
    known = {
        r.id: r
        for r in pack.records()
        if r.id[0] not in NOT_REPAIRED and not getattr(r, "edited", False)
    }
    claimed: dict[str, Job] = {}
    jobs: list[Job] = []
    over: list[Finding] = []
    for f in sorted(findings, key=lambda f: not f.serious):
        ids = [i for i in f.ids if i in known]
        free = [i for i in ids if i not in claimed]
        first = next((i for i in f.ids if i in known or i in WITHOUT_NUMBER), "")
        home = "shared" if first in WITHOUT_NUMBER else owners.get(first, "shared")
        # a finding goes to the call that may already write one of its records: only then can it change all of them
        having = Counter(id(claimed[i]) for i in ids if i in claimed)
        near = sorted((j for j in jobs if id(j) in having), key=lambda j: -having[id(j)])
        if (
            first in claimed
        ):  # it says itself which record should change: only this call may write it
            job = claimed[first]
            free = free[: max(0, MAX_RECORDS - len(job.writes))]
        elif near and not free and first not in WITHOUT_NUMBER:
            job = near[0]
        else:
            job = next(
                (
                    j
                    for j in (*near, *(j for j in jobs if j.home == home))
                    if first not in WITHOUT_NUMBER or j.home == home
                    if len(j.writes) + len(free) <= MAX_RECORDS
                ),
                None,
            )
        if job is None:
            if len(jobs) >= MAX_CALLS:
                over.append(f)
                continue
            job = Job(home=home)
            jobs.append(job)
        for i in free:
            claimed[i] = job
        job.writes += free
        job.reads += [i for i in f.ids if i not in job.writes and i not in job.reads]
        job.findings.append(f)
    for job in jobs:
        near = {x for i in job.writes for x in _neighbours(known[i])}
        job.reads += sorted(x for x in near if x not in job.writes and x not in job.reads)
        beside = [i for i in job.reads if i in known and i not in claimed][:MAX_NEAR]
        for i in beside:
            claimed[i] = job
        job.writes += beside
        job.reads = [i for i in job.reads if i not in beside]
    return jobs, over


def _neighbours(rec: Any) -> list[str]:
    names = ("screens", "features", "rules", "remembers", "comes_from")
    return [x for n in names for x in getattr(rec, n, [])]


def record_rows(pack: Package, ids: Sequence[str]) -> list[str]:
    """Records as one JSON line each."""
    rows = [pack.find(i) for i in ids if i[:1] != "U"]
    return blocks(r.model_dump_json(exclude_defaults=True) for r in rows if r is not None)


def part_rows(pack: Package) -> list[str]:
    """The lines without a number, as ``path | mark | text``."""
    return blocks(
        f"{_path(s.owner, s.path)} | {getattr(s.holder, 'mark', '')} | {s.value}"
        for s in text_spots(pack)
        if s.owner in PARTS and s.owner != "look" and s.field == "text"
    )


def _path(owner: str, path: str) -> str:
    path = path.removesuffix(".text") if path != "text" else ""
    return f"{owner}{path}" if path.startswith("[") or not path else f"{owner}.{path}"


def put_part_lines(pack: Package, rows: Sequence[PartLineOut]) -> set[str]:
    """Lines without a number, written again: ``app.goal``, ``niche.consequences[1]``, ``offline[0]``."""
    changed: set[str] = set()
    for row in rows:
        m = re.fullmatch(r"(\w+)(?:\.(\w+))?(?:\[(\d+)\])?", row.path.strip())
        if m is None or m[1] not in PARTS or m[1] == "look" or not row.text.strip():
            continue
        holder: Any = getattr(pack, m[1])
        if m[2]:
            holder = getattr(holder, m[2], None)
        if m[3] and isinstance(holder, list):
            holder = holder[int(m[3])] if int(m[3]) < len(holder) else None
        if not isinstance(holder, Line) or holder.mark == "said":
            continue
        new = join.line(row)
        if (holder.text, holder.mark) != (new.text, new.mark):
            holder.text, holder.mark, holder.words = new.text, new.mark, new.words
            holder.reason = new.reason
            changed |= {row.path.strip(), m[1]}
    return changed


async def repair_package(
    pack: Package,
    findings: Sequence[Finding],
    numbers: join.Numbers,
    run: Any,
    *,
    owners: dict[str, str],
) -> RepairResult:
    result = RepairResult()
    if not findings:
        return result
    jobs, over = repair_jobs(pack, findings, owners)
    result.left += over
    requests = [_request(pack, job) for job in jobs]
    answers = await asyncio.gather(
        *(run.call("repair", run.ports.package_repairer, r, floor.floor_repair) for r in requests)
    )
    for job, (out, _) in zip(jobs, answers, strict=True):
        _take(pack, job, out, numbers, run, result)
    settle_marks(pack)
    return result


def _request(pack: Package, job: Job) -> RepairInput:
    said = {i for f in job.findings for i in f.ids if i[0] == "U"}
    parts = part_rows(pack) if job.home == "shared" else []
    return RepairInput(
        language=pack.language,
        findings=blocks(
            f"{n} | {f.code} | {', '.join(f.ids) or '-'} | {' '.join(f.text.split())}"
            for n, f in enumerate(job.findings, 1)
        ),
        change=[*record_rows(pack, job.writes), *parts],
        around=record_rows(pack, [i for i in job.reads if i not in said]),
        plan=plan_rows(pack),
        left_out=left_out_rows(pack),
        words=word_rows(pack),
    )


def _take(
    pack: Package,
    job: Job,
    out: RepairOutput,
    numbers: join.Numbers,
    run: Any,
    result: RepairResult,
) -> None:
    changed = join.apply_records(pack, out, numbers, allowed=set(job.writes))
    changed |= put_part_lines(pack, out.lines)
    mine = {i for f in job.findings for i in f.ids}
    for n in out.no_place:
        said = pack.find(n.id) if n.id in mine and n.id.startswith("U") else None
        if said is not None and n.why.strip():
            said.no_place = n.why.strip()
            changed.add(n.id)
    placed = {w for i in changed if (r := pack.find(i)) for w in getattr(r, "words", [])}
    outcome = {o.n: o for o in out.outcome}
    for n, f in enumerate(job.findings, 1):
        o = outcome.get(n)
        touched = bool(changed & set(f.ids) or placed & set(f.ids) or (not f.ids and changed))
        if o is not None and o.done and touched:
            result.done.append(f)
            continue
        if o is not None and o.question.strip() and len([a for a in o.answers if a.strip()]) >= 2:
            run.doubts.append(
                DoubtOut(
                    question=o.question,
                    why=o.why or f.text,
                    about=f.ids,
                    answers=o.answers,
                    proposal=o.proposal,
                    weight=2 if f.serious else 1,
                )
            )
            continue
        result.left.append(f)


__all__ = [
    "Job",
    "ReadResult",
    "RepairResult",
    "part_rows",
    "put_part_lines",
    "read_package",
    "reading_parts",
    "record_rows",
    "repair_jobs",
    "repair_package",
]
