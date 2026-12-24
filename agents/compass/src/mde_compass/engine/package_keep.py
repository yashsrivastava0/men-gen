"""What the person said stays as it is when a writer adapts the records of an edit (prompt 14, 3.6). A writer gives a
whole kind of line, or a whole rule, new; between them can stand something the person wrote earlier, on the page or in
the talk. ``keep_said`` puts every such line, rule, message and state back with the text it went in with: never
rewritten, never emptied, never dropped. Only what rests on the sentences the edit is about may be written again."""

from __future__ import annotations

from collections.abc import Collection, Iterable, Mapping
from typing import Any

from mde_compass.domain.package import AppPackage, Line, Marked
from mde_compass.engine.package_links import records
from mde_compass.engine.package_words import alike, fold, names_it

SAME_LINE = 0.5  # from here on a line of the writer is another version of the line that was there
_ONLY_ONE = ("sentence", "why", "starts", "follows", "other_side", "purpose", "done_when", "way")


class _Keeper:
    def __init__(self, before: AppPackage, about: Collection[str], fresh: Collection[str]) -> None:
        self.about, self.open = set(about), {*about, *fresh}
        self.said: Mapping[str, str] = {w.id: fold(w.answer) for w in before.user_words}
        new = set(fresh)
        self.gone = tuple(n.what for n in before.not_included if new & set(n.words))

    def stays(self, item: Marked, text: str) -> bool:
        """It was said and is not what the edit is about: it rests on none of its sentences, or it repeats one word for
        word that is not older than the edit or has nothing to do with it."""
        if item.mark != "said" or not item.words:
            return False
        if self.gone and names_it(text, self.gone):  # it speaks about what they have just left out
            return False
        if not self.open & set(item.words):
            return True
        body = f" {fold(text)} "
        own = [self.said.get(w, "") for w in item.words if w not in self.about]
        return any(answer and f" {answer} " in body for answer in own)

    def lines(self, before: Iterable[Line], after: list[Line], one: Collection[str]) -> list[Line]:
        out = list(after)
        placed: set[int] = (
            set()
        )  # the lines that stand again already: none of them is another line's new version
        by_kind: dict[str, list[Line]] = {}
        for line in before:
            by_kind.setdefault(line.kind, []).append(line)
        for kind, old in by_kind.items():
            for n, line in enumerate(old):
                if not self.stays(line, line.text):
                    continue
                mine = [i for i, x in enumerate(out) if x.kind == kind and id(x) not in placed]
                again = line.model_copy(deep=True)
                placed.add(id(again))
                at = self._version(
                    line, n, mine, out, single=kind in one or len(old) == 1 == len(mine)
                )
                if at is not None:
                    out[at] = again
                    continue
                same_kind = [i for i, x in enumerate(out) if x.kind == kind]
                out.insert(same_kind[min(n, len(same_kind) - 1)] if same_kind else len(out), again)
        return out

    @staticmethod
    def _version(
        line: Line, n: int, mine: list[int], out: list[Line], *, single: bool
    ) -> int | None:
        """Which of the writer's lines took the place of this one."""
        text, case = fold(line.text), fold(line.case)
        tests = (
            lambda x: fold(x.text) == text and fold(x.case) == case,
            lambda x: bool(case) and fold(x.case) == case,
            lambda x: x.mark == "said" and bool(set(x.words) & set(line.words)),
            lambda x: alike(f"{x.case} {x.text}", f"{line.case} {line.text}") >= SAME_LINE,
        )
        for test in tests:
            found = next((i for i in mine if test(out[i])), None)
            if found is not None:
                return found
        return mine[0] if single and mine else None


def keep_said(
    package: AppPackage,
    before: AppPackage,
    about: Collection[str] = (),
    fresh: Collection[str] = (),
) -> None:
    """``before`` is the package as the edit left it, ``package`` what the writer made of it, ``about`` the older
    sentences the edit is about, ``fresh`` the ones it brought."""
    keep = _Keeper(before, about, fresh)
    old, new = records(before), records(package)
    parts = ((before.app, package.app), (before.niche, package.niche), (before.look, package.look))
    people = ((p, new[p.id]) for p in before.people if p.id in new)
    for was, now in (*parts, *people):  # these have one line of each kind
        now.lines = keep.lines(was.lines, now.lines, {x.kind for x in was.lines})
    for i, was in old.items():
        if i in new and i[:3] in ("FTR", "SCR", "FLW"):
            new[i].lines = keep.lines(was.lines, new[i].lines, _ONLY_ONE)
    package.offline = keep.lines(before.offline, package.offline, _ONLY_ONE)
    package.rules = _records(keep, before.rules, package.rules, ("features", "screens", "people"))
    package.messages = _records(keep, before.messages, package.messages, ("features",))
    for thing in before.things:
        now = new.get(thing.id)
        if now is None:
            continue
        if keep.stays(thing, " ".join(thing.details)):
            now.details = [*thing.details, *(d for d in now.details if d not in thing.details)]
            now.mark, now.words, now.reason = thing.mark, list(thing.words), thing.reason
        if thing.how_many_mark == "said":
            now.how_many, now.how_many_mark = thing.how_many, "said"
        states = {fold(s.name): i for i, s in enumerate(now.states)}
        for n, state in enumerate(thing.states):
            if keep.stays(state, f"{state.how} {state.others} {state.then}"):
                at = states.get(fold(state.name))
                if at is None:
                    now.states.insert(n, state.model_copy(deep=True))
                    states = {fold(s.name): i for i, s in enumerate(now.states)}
                else:
                    now.states[at] = state.model_copy(deep=True)


def _records(
    keep: _Keeper, before: list[Any], after: list[Any], places: tuple[str, ...]
) -> list[Any]:
    """Rules or messages: the text as it was, with the places a writer has added; a dropped one stands again."""
    out = list(after)
    at = {r.id: i for i, r in enumerate(out)}
    for n, old in enumerate(before):
        if not keep.stays(old, old.text):
            continue
        again = old.model_copy(deep=True)
        if old.id not in at:
            out.insert(min(n, len(out)), again)
            at = {r.id: i for i, r in enumerate(out)}
            continue
        for name in places:
            more = getattr(out[at[old.id]], name)
            setattr(again, name, list(dict.fromkeys([*getattr(old, name), *more])))
        out[at[old.id]] = again
    return out


__all__ = ["keep_said"]
