"""From the talk to the frame of the package (prompt 14, 3.5): what goes into the plan call, and how its answer becomes
records with ids. After this step every name stands: features, screens, people, paths, things, what is left out. What
the plan forgot, code completes from the person's decisions and from the plan code would have made (``floor``), with
honest marks. The slices then only write inside this frame."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, field, replace
from itertools import pairwise
from typing import Any

from mde_compass.calls.plan_package.fallback import templates
from mde_compass.catalog.checklist import checklist
from mde_compass.catalog.package_groups import package_groups
from mde_compass.catalog.package_words import package_words
from mde_compass.domain.ids import IdLedger
from mde_compass.domain.package import (
    AppPackage,
    AppPart,
    CheckOption,
    FeatureCard,
    GroupAnswer,
    Line,
    LookPart,
    LookUp,
    NicheConsequence,
    NichePart,
    NotIncluded,
    OpenPoint,
    PackageSize,
    PathRecord,
    PathStep,
    PersonCard,
    Rule,
    ScreenSheet,
    Service,
    SizeBand,
    Thing,
    UserWords,
)
from mde_compass.engine.package_answers import (
    LEFT_TO_US,
    SAID,
    already_answered,
    answer_to,
    line_id,
    speaks_about,
    written_later,
)
from mde_compass.engine.package_checks import (
    MAX_MAIN_PLACES,
    MIN_CONSEQUENCES,
    FeatureDecision,
    forbidden,
)
from mde_compass.engine.package_links import (
    APP,
    NICHE,
    OFFLINE,
    WAY,
    home_screen,
    in_row_of,
    links_of,
    main_screens,
    records,
)
from mde_compass.engine.package_merge import Refs, figures_of, marked
from mde_compass.engine.package_text import refusals_in
from mde_compass.engine.package_wire import (
    NoRow,
    PackagePlanInput,
    PackagePlanOutput,
    PartRow,
    cells,
    row,
    table,
)
from mde_compass.engine.package_words import fold, names_it, real_words, shared, stems

MAX_EXPENSIVE = 5
MAX_BUTTONS = 8  # so many buttons of a screen are planned


@dataclass(frozen=True)
class KnownPerson:
    """A kind of person the talk already named. ``id`` is the ROL-### of the Brief, "" for a new one."""

    name: str
    goal: str = ""
    id: str = ""
    words: tuple[str, ...] = ()


@dataclass(frozen=True)
class ChecklistMark:
    """One line of the checklist as the talk left it: ``state`` is a word like said, follows, usual, only_you."""

    line: str
    state: str
    text: str = ""
    words: tuple[str, ...] = ()  # the WRD ids of the answers; "" = found by their text
    decided: tuple[tuple[str, str], ...] = ()  # left to us: (what was asked, what we took)


@dataclass(frozen=True)
class PackageInputs:
    """Everything the package is built from. The engine fills it from the talk; nothing is read from the session here.

    ``user_words`` are verbatim and carry their WRD ids. ``features`` holds every option of the feature card with its
    decision, the person's own features included. ``refused`` is what the person refused in their own words and what
    was said to be impossible (id "" = new)."""

    project_card: str
    language: str = "en"
    app_name: str = ""
    app_name_words: tuple[str, ...] = ()
    user_words: tuple[UserWords, ...] = ()
    look_words: frozenset[str] = frozenset()  # the WRD ids that are about the look only
    ticks: frozenset[str] = (
        frozenset()
    )  # the WRD ids that are ticks on the feature card, not words to quote
    facts: str = ""
    checklist: tuple[ChecklistMark, ...] = ()
    people: tuple[KnownPerson, ...] = ()
    features: tuple[FeatureDecision, ...] = ()
    refused: tuple[NotIncluded, ...] = ()
    open_points: tuple[OpenPoint, ...] = ()
    look: LookPart = field(default_factory=LookPart)
    size_by_user: SizeBand | None = None


def words_table(words: Iterable[UserWords], look_words: Iterable[str] = ()) -> str:
    look = set(look_words)
    return table(row(w.id, w.asked, w.answer, "look" if w.id in look else "") for w in words)


def look_text(look: LookPart) -> str:
    """The chosen look in a few lines with the values of its colours, for a writer who has to fit words and pictures
    to it."""
    picks = (("style", look.style), ("colours", look.colours), ("main screen", look.main_screen))
    out = [
        row(label, p.name, p.description, "must be so" if p.strength == "rule" else "a wish")
        for label, p in (*picks, ("an app they like", look.liked_app))
        if p.name or p.description
    ]
    if look.palette is not None:
        values = look.palette.model_dump(exclude={"name"})
        out.append(
            row("colour values", ", ".join(f"{k.replace('_', ' ')} {v}" for k, v in values.items()))
        )
    return table(out)


def speaks_of(sentence: str, name: str) -> bool:
    """Whether a sentence names something: it holds every word of the name that means something. One word in common
    ("after", "person") puts nothing into the person's mouth."""
    wanted = real_words(name) or set(stems(name))
    return bool(wanted) and wanted <= set(stems(sentence))


def prepare(inputs: PackageInputs, ids: IdLedger) -> PackageInputs:
    """Every feature and person gets its number before the plan is asked for, so the plan can name it. The same feature
    under the same name is one feature; the person's own decision wins over a pre-set one. A kind of person rests only
    on sentences that name it."""
    features: dict[str, FeatureDecision] = {}
    for f in inputs.features:
        if not f.name.strip():
            continue
        key = fold(f.name) or f.name
        old = features.get(key)
        if old is None or (f.from_user and not old.from_user):
            features[key] = replace(f, id=f.id or (old.id if old else ""))
    people: dict[str, KnownPerson] = {}
    said = {w.id: w.answer for w in inputs.user_words}
    for p in inputs.people:
        if p.name.strip():
            words = tuple(w for w in p.words if speaks_of(said.get(w, ""), p.name))
            people.setdefault(fold(p.name) or p.name, replace(p, words=words))
    for item in (*features.values(), *people.values(), *inputs.user_words):
        ids.note_existing(item.id)
    refused, user_words = _without_taken_back(inputs, tuple(features.values()))
    return replace(
        inputs,
        user_words=user_words,
        checklist=tuple(_settled_or_not(c, user_words) for c in inputs.checklist),
        refused=tuple(one_row_each(refused, user_words)),
        features=tuple(replace(f, id=f.id or ids.allocate("FTR")) for f in features.values()),
        people=tuple(replace(p, id=p.id or ids.allocate("ROL")) for p in people.values()),
    )


def _without_taken_back(
    inputs: PackageInputs, features: tuple[FeatureDecision, ...]
) -> tuple[list[NotIncluded], tuple[UserWords, ...]]:
    """ "No chat." in the first message and "We want chat after all" on the page: the package is built again with both,
    and the later one wins. The refusal goes, and with it a sentence that says nothing else. Only a sentence from the
    page is later for sure; a tick on a card never takes a "no" away."""
    no = {w.id: refusals_in(w.answer) for w in inputs.user_words}
    later = {w.id for w in inputs.user_words if written_later(w)}

    def for_it(f: FeatureDecision) -> bool:
        said = [{fold(x) for x in no[w][0]} for w in f.words if w in later]
        return f.decision == "first" and f.from_user and any(fold(f.name) not in x for x in said)

    wanted = {fold(f.name) for f in features if for_it(f)}
    back = {fold(n.what) for n in inputs.refused} & wanted
    stay = [n for n in inputs.refused if fold(n.what) not in back]
    used = {w for x in (*stay, *features) for w in x.words}

    def only_no(w: UserWords) -> bool:
        things, rest = no[w.id]
        return bool(things) and not rest and {fold(x) for x in things} <= back

    return stay, tuple(w for w in inputs.user_words if w.id in used or not only_no(w))


def _settled_or_not(c: ChecklistMark, user_words: tuple[UserWords, ...]) -> ChecklistMark:
    """A line of the first two parts whose answer speaks about something else is not answered: whoever writes the
    plan reads the sentence among the others and writes the line."""
    of, about = line_id(c.line), checklist().line(line_id(c.line))
    if c.state != SAID or about is None or of not in package_words().answers:
        return c
    found = answer_to(of, c.text, user_words, c.words)
    said = [w for w in user_words if found is not None and w.id in found.words]
    if not said or speaks_about(of, said):
        return c
    return replace(c, state=about.unsaid, text="", words=())


def one_row_each(
    entries: Iterable[NotIncluded], user_words: Iterable[UserWords]
) -> list[NotIncluded]:
    """The same refusal can arrive twice, once cut off. The shorter one goes when their sentences name it only as the
    beginning of the longer one ("no chat, no chat groups" are two); its other names stay."""
    said = {w.id: f" {fold(w.answer)} " for w in user_words}
    out = [n for n in entries if n.what.strip()]
    for cut in sorted(out, key=lambda n: len(fold(n.what))):
        begin = f" {fold(cut.what)} "
        text = "".join(said.get(w, "") for w in cut.words)
        for whole in out:
            full = f" {fold(whole.what)} "
            same = whole is not cut and whole.kind == cut.kind and set(whole.words) & set(cut.words)
            if not same or len(full) <= len(begin) or not full.startswith(begin):
                continue
            if text.count(begin) > text.count(full):
                continue
            whole.also_called = list(dict.fromkeys([*whole.also_called, *cut.also_called]))
            whole.falls_away = whole.falls_away or cut.falls_away
            whole.instead = whole.instead or cut.instead
            out = [n for n in out if n is not cut]
            break
    return out


def _checklist_row(c: ChecklistMark, user_words: tuple[UserWords, ...]) -> str:
    """The line with the sentences that answer it, so nobody has to look for them."""
    if c.decided and c.state != SAID:
        taken = " ".join(f"{asked} We took: {choice}." for asked, choice in c.decided)
        return row(c.line, c.state, f"they left it to us. {taken}")
    said = answer_to(line_id(c.line), c.text, user_words, c.words) if c.state == SAID else None
    if said is None:
        return row(c.line, c.state, c.text)
    return row(c.line, c.state, said.text, " ".join(said.words))


def plan_input(inputs: PackageInputs) -> PackagePlanInput:
    groups = package_groups()
    left_out = [n for n in inputs.refused if n.what]
    return PackagePlanInput(
        language=inputs.language,
        app_name=inputs.app_name,
        project_card=inputs.project_card,
        user_words=words_table(inputs.user_words, inputs.look_words),
        facts=inputs.facts,
        checklist=table(_checklist_row(c, inputs.user_words) for c in inputs.checklist),
        people=table(row(p.id, p.name, p.goal) for p in inputs.people),
        features=table(
            row(
                f.id,
                f.group,
                f.name,
                f.decision,
                "user" if f.from_user else "usual",
                " ".join(f.words),
                f.sentence,
            )
            for f in inputs.features
        ),
        not_included=table(
            row(n.what, n.kind, " ".join(n.words), n.quote, n.reason, n.instead, n.group)
            for n in left_out
        ),
        open_points=table(
            row(o.question, o.safe, "yes" if o.expensive else "no") for o in inputs.open_points
        ),
        look=look_text(inputs.look),
        groups=table(row(g.id, g.asks) for g in groups.groups),
        feature_questions=table(groups.feature_questions),
    )


# ----------------------------------------------------------------------------------------------- the frame


class _Frame:
    def __init__(
        self,
        inputs: PackageInputs,
        plan: PackagePlanOutput,
        floor: PackagePlanOutput,
        ids: IdLedger,
    ) -> None:
        self.inputs, self.plan, self.floor, self.ids = inputs, plan, floor, ids
        self.t = templates(inputs.language)
        self.why = str(self.t["reason"])
        self.p = AppPackage(
            language=inputs.language,
            user_words=[w.model_copy() for w in inputs.user_words],
            look=inputs.look.model_copy(deep=True),
        )
        if inputs.size_by_user is not None:
            self.p.size = PackageSize(band=inputs.size_by_user, set_by="user")
        self.refs = Refs(self.p)
        self.planned: dict[str, list[str]] = {}  # screen -> its buttons as the plan wrote them
        self.states: dict[str, list[str]] = {}  # thing -> the names of its states
        self.buttons: dict[str, list[tuple[str, str]]] = {}
        places = package_words().answers
        # the kinds of line the talk has settled, each with the group it decides
        self.settled = {
            place.kind: place.group
            for c in inputs.checklist
            if (place := places.get(line_id(c.line))) and c.state in (SAID, LEFT_TO_US)
        }

    def build(self) -> AppPackage:
        self._left_out()
        self.refs.refresh(self.p)
        self._people()
        self._features()
        self._screens()
        self._things()
        self._paths()
        first = [self.refs.one(r.first_screen, "SCR") for r in self.plan.people]
        set_places(self.p, wanted=first)
        cover_features(self.p, self.ids)
        self._cover_paths()
        self._parts()
        self._rules()
        self._rest()
        return self.p

    # ---------------------------------------------------------------------------------- what is left out
    def _left_out(self) -> None:
        """Every option that was not taken and everything refused, whatever the plan says."""
        entries = [n.model_copy(deep=True) for n in self.inputs.refused if n.what.strip()]
        quotes = {w.id: w.answer for w in self.inputs.user_words if w.id not in self.inputs.ticks}
        for f in self.inputs.features:
            if f.decision == "first":
                continue
            # the card shows every row as First, Later or No and is sent with what one sees. "Later" is later, touched
            # or not; a "no" that we had set and nobody touched refuses nothing
            theirs = f.from_user or bool(f.words)
            entries.append(
                NotIncluded(
                    id="",
                    what=f.name,
                    kind="later" if f.decision == "later" else "refused" if theirs else "offered",
                    quote=" ".join(quotes[w] for w in f.words[:1] if w in quotes),
                    mark="said" if f.words else "usual",
                    words=list(f.words),
                    feature=f.id,
                    group=f.group,
                )
            )
        by_name: dict[str, NotIncluded] = {}
        for n in entries:
            by_name.setdefault(fold(n.what) or n.what, n)
        first = {fold(f.name) for f in self.inputs.features if f.decision == "first"}
        for r in self.plan.not_included:
            key = fold(r.what)
            if not key or key in first:
                continue
            known = by_name.get(key) or self._same_left_out(r, list(by_name.values()))
            if known is None:
                # only what somebody said no to is refused; what we left out ourselves is not in, and that is all
                nobody = r.kind == "refused" and not self.refs.many(r.words, "WRD")
                by_name[key] = NotIncluded(
                    id="",
                    what=r.what.strip(),
                    kind="offered" if nobody else r.kind,
                    instead=r.instead.strip(),
                    falls_away=r.falls_away,
                    also_called=r.also_called,
                    quote=" ".join(
                        quotes[w] for w in self.refs.many(r.words, "WRD")[:1] if w in quotes
                    ),
                    **marked(r, self.refs),
                )
            else:
                known.instead = known.instead or r.instead.strip()
                known.falls_away = known.falls_away or r.falls_away
                names = [*known.also_called, *([] if fold(known.what) == key else [r.what.strip()])]
                known.also_called = list(dict.fromkeys([*names, *r.also_called]))
        entries = one_row_each(by_name.values(), self.inputs.user_words)
        for n in entries:
            if n.id:
                self.ids.note_existing(n.id)
            n.id = n.id or self.ids.allocate("NIN")
            # another name that is the name of something in the first version would forbid the thing itself
            n.also_called = [x for x in n.also_called if fold(x) and fold(x) not in first]
        self.p.not_included = entries

    def _same_left_out(self, r: NoRow, entries: list[NotIncluded]) -> NotIncluded | None:
        """The entry that a row of the plan means under another name: the row says so itself, or both are of one kind,
        rest on the same sentence, speak about the same, and the sentence does not name the row ("no A and no B" are
        two things)."""
        cited = set(self.refs.many(r.words, "WRD")) - self.inputs.ticks
        about = " ".join([r.what, *r.also_called, *r.falls_away])
        names = {fold(x) for x in r.also_called}
        for n in entries:
            if fold(n.what) in names:
                return n
            same = cited & set(n.words)
            if not same or n.kind != r.kind:
                continue
            sentences = " ".join(w.answer for w in self.inputs.user_words if w.id in same)
            both = shared(about, " ".join([n.what, *n.also_called, *n.falls_away]))
            if both and not speaks_of(sentences, r.what):
                return n
        return None

    # ------------------------------------------------------------------------------------ the names
    def _people(self) -> None:
        given = {p.id: p for p in self.inputs.people}
        for r in self.plan.people or self.floor.people:
            known = next(
                (p for p in given.values() if r.ref == p.id or fold(r.name) == fold(p.name)), None
            )
            pid = known.id if known else self.ids.allocate("ROL")
            self.refs.alias(r.ref, pid)
            if pid in {p.id for p in self.p.people} or not r.name.strip():
                continue
            fields = marked(r, self.refs)
            if known and known.words:
                fields = {"mark": "said", "words": list(known.words), "reason": ""}
            name = known.name if known else r.name.strip()
            self.p.people.append(PersonCard(id=pid, name=name, **fields))
        for p in self.inputs.people:
            if p.id not in {x.id for x in self.p.people}:
                self.p.people.append(
                    PersonCard(
                        id=p.id,
                        name=p.name,
                        mark="said" if p.words else "guess",
                        words=list(p.words),
                        reason="" if p.words else self.why,
                    )
                )
        self.refs.refresh(self.p)

    def _features(self) -> None:
        groups = package_groups().ids
        given = {f.id: f for f in self.inputs.features}
        out = {fold(n.what) for n in self.p.not_included}
        planned = {self._given(r.ref, r.name): r for r in self.plan.features if r.name.strip()}
        cards: list[FeatureCard] = []
        rows = [(fid, r) for fid, r in planned.items() if fid] + [
            ("", r) for r in self.plan.features if not self._given(r.ref, r.name)
        ]
        done: set[str] = set()
        for fid, r in rows:
            f = given.get(fid)
            name = f.name if f else r.name.strip()
            if (f and f.decision != "first") or not fold(name) or fold(name) in done | out:
                continue
            done.add(fold(name))
            new = fid or self.ids.allocate("FTR")
            self.refs.alias(r.ref, new)
            group = r.group if r.group in groups else (f.group if f else "")
            fields = marked(r, self.refs)
            if f:
                fields = self._decided(f, fields["words"])
            sentence = r.sentence.strip() or (f.sentence if f else "") or name
            card = FeatureCard(
                id=new,
                name=name,
                group=group if group in groups else "main_thing",
                people=self.refs.many(r.people, "ROL"),
                **fields,
            )
            card.lines = [Line(kind="sentence", text=sentence, **fields)]
            cards.append(card)
        for f in self.inputs.features:
            if f.decision == "first" and fold(f.name) not in done:
                done.add(fold(f.name))
                fields = self._decided(f, [])
                card = FeatureCard(
                    id=f.id,
                    name=f.name,
                    group=f.group if f.group in groups else "main_thing",
                    **fields,
                )
                card.lines = [Line(kind="sentence", text=f.sentence or f.name, **fields)]
                cards.append(card)
        cards.sort(key=lambda c: groups.index(c.group))
        self.p.features = cards
        self.refs.refresh(self.p)

    def _given(self, ref: str, name: str) -> str:
        """The FTR id of a decided feature that a row of the plan means, by its id or its name."""
        for f in self.inputs.features:
            if ref.strip() == f.id or fold(name) == fold(f.name):
                return f.id
        return ""

    def _decided(self, f: FeatureDecision, more: list[str]) -> dict[str, Any]:
        words = list(dict.fromkeys([*f.words, *more]))
        if words and (f.from_user or f.words):
            return {"mark": "said", "words": words, "reason": ""}
        return {"mark": "usual", "words": [], "reason": ""}

    def _screens(self) -> None:
        groups = package_groups().ids
        features = {f.id: f for f in self.p.features}
        names: set[str] = set()
        for r in self.plan.screens:
            serves = self.refs.many(r.features, "FTR")
            serves = [f for f in serves if f in features]
            if not r.name.strip():
                continue
            if not serves:  # it may serve something left out: then it goes with it
                same = [f.id for f in self.p.features if f.group == r.group]
                if r.features or not same:
                    continue
                serves = same[:1]
            name = self._free(r.name.strip(), features[serves[0]].name, names)
            sid = self.ids.allocate("SCR")
            self.refs.alias(r.ref, sid)
            self.planned[sid] = r.buttons
            group = r.group if r.group in groups else features[serves[0]].group
            self.p.screens.append(
                ScreenSheet(
                    id=sid,
                    name=name,
                    group=group,
                    features=serves,
                    people=self.refs.many(r.people, "ROL"),
                    main_place=min(max(r.main_place, 0), MAX_MAIN_PLACES),
                    start=r.start.strip(),
                    mark="usual",
                )
            )
        served = {f for s in self.p.screens for f in s.features}
        for f in self.p.features:
            if f.id not in served:
                self.p.screens.append(
                    ScreenSheet(
                        id=self.ids.allocate("SCR"),
                        name=self._free(f.name, "", names),
                        group=f.group,
                        features=[f.id],
                        people=list(f.people),
                        mark="guess",
                        reason=self.why,
                    )
                )
        self.refs.refresh(self.p)
        self._buttons()
        everybody = [p.id for p in self.p.people]
        for s in self.p.screens:
            if not s.people:
                own = [p for f in s.features for p in features[f].people]
                s.people = list(dict.fromkeys(own)) or everybody
        for f in self.p.features:
            if not f.people:
                own = [p for s in self.p.screens if f.id in s.features for p in s.people]
                f.people = list(dict.fromkeys(own)) or everybody
        self.refs.refresh(self.p)

    def _buttons(self) -> None:
        """The planned buttons with their screens. One that leads to a screen that went, or to something refused, goes."""
        refused = [name for x in forbidden(self.p) for name in x.names]
        for sid, rows in self.planned.items():
            found: dict[str, tuple[str, str]] = {}
            for label, ref in (cells(x, 2)[:2] for x in rows):
                to = self.refs.one(ref, "SCR") if ref else sid
                if fold(label) and to and not names_it(label, refused):
                    found.setdefault(fold(label), (label, to))
            self.buttons[sid] = list(found.values())[:MAX_BUTTONS]

    @staticmethod
    def _free(name: str, more: str, names: set[str]) -> str:
        """Two screens never have the same name: the second one says to what it belongs."""
        tries = [name, *([f"{name}: {more}"] if more else [])]
        tries += [f"{name} {n}" for n in range(2, 50)]
        found = next(x for x in tries if fold(x) not in names)
        names.add(fold(found))
        return found

    def _things(self) -> None:
        names: set[str] = set()
        for r in self.plan.things:
            if not r.name.strip() or fold(r.name) in names:
                continue
            names.add(fold(r.name))
            tid = self.ids.allocate("ENT")
            self.refs.alias(r.ref, tid)
            inside = [f.id for f in self.p.features if f.group == r.group][:1]
            self.p.things.append(
                Thing(id=tid, name=r.name.strip(), features=inside, **marked(r, self.refs))
            )
        self.refs.refresh(self.p)
        self.groups_of_things = {
            self.refs.one(r.ref, "ENT"): (r.group, bool(r.states)) for r in self.plan.things
        }
        self.states = {self.refs.one(r.ref, "ENT"): r.states for r in self.plan.things if r.states}

    # ------------------------------------------------------------------------------------- the ways
    def _paths(self) -> None:
        steps: dict[str, list[PathStep]] = {}
        for s in self.plan.steps:
            screen = self.refs.one(s.screen, "SCR")
            if screen:
                step = PathStep(screen=screen, action=s.action.strip())
                steps.setdefault(s.path.strip().casefold(), []).append(step)
        have = {f.id for f in self.p.features}
        for r in self.plan.paths:
            walk = steps.get(r.ref.strip().casefold(), [])
            if len(walk) < 2 or not r.name.strip():
                continue
            features = [f for f in self.refs.many(r.features, "FTR") if f in have]
            if not features:
                on = {step.screen for step in walk}
                features = [f for s in self.p.screens if s.id in on for f in s.features[:1]]
            pid = self.ids.allocate("FLW")
            self.refs.alias(r.ref, pid)
            people = self.refs.many(r.people, "ROL") or [self.p.people[0].id]
            self.p.paths.append(
                PathRecord(
                    id=pid,
                    name=r.name.strip(),
                    people=people,
                    features=list(dict.fromkeys(features)),
                    steps=walk,
                    **marked(r, self.refs),
                )
            )

    def _cover_paths(self) -> None:
        """Who walks a path may open its screens, and everybody has a first screen they may open."""
        screens = {s.id: s for s in self.p.screens}
        for path in self.p.paths:
            who = path.people[0]
            for step in path.steps:
                if who not in screens[step.screen].people:
                    screens[step.screen].people.append(who)
        wanted = {
            self.refs.one(r.ref, "ROL"): self.refs.one(r.first_screen, "SCR")
            for r in [*self.floor.people, *self.plan.people]
        }
        home, rows = home_screen(self.p), links_of(self.p).row_of
        for person in self.p.people:
            first = wanted.get(person.id, "")
            mine = rows.get(person.id, [])
            person.first_screen = first or next(iter(mine), home.id if home else "")
            if person.first_screen and person.id not in screens[person.first_screen].people:
                screens[person.first_screen].people.append(person.id)

    # ------------------------------------------------------------------------- the first two parts, the rest
    def _lines(self, of: str) -> list[Line]:
        def rows(plan: PackagePlanOutput) -> dict[str, PartRow]:
            found: dict[str, PartRow] = {}
            for r in plan.lines:
                if r.of.strip().casefold() == of and r.text.strip():
                    found.setdefault(r.kind.strip().casefold(), r)
            return found

        own, floor = rows(self.plan), rows(self.floor)
        out: list[Line] = []
        for kind, r in floor.items():
            mine = own.get(kind)
            if mine is not None and of == APP and kind in self.settled and not self._cites(mine, r):
                mine = None  # the talk answered it: nothing else can stand there
            row = mine or r
            out.append(Line(kind=kind, text=row.text.strip(), **marked(row, self.refs)))
        return out

    def _cites(self, mine: PartRow, answer: PartRow) -> bool:
        if answer.mark != "said":  # the person let us decide: any decision is one, "open" is none
            return mine.mark != "open"
        return mine.mark == "said" and bool(set(mine.words) & set(answer.words))

    def _parts(self) -> None:
        named = self.inputs.app_name.strip()
        words = list(self.inputs.app_name_words)
        self.p.app = AppPart(
            name=named or self.plan.app_name.strip(),
            name_mark="said" if named and words else "guess",
            name_words=words if named else [],
            lines=self._lines(APP),
        )
        have = {f.id for f in self.p.features}
        follows = [
            NicheConsequence(
                text=c.text.strip(),
                features=[f for f in self.refs.many(c.features, "FTR") if f in have],
                **marked(c, self.refs),
            )
            for c in self.plan.consequences
            if c.text.strip()
        ]
        shown = {f for c in follows for f in c.features}
        rest = sorted(
            (f for f in self.p.features if f.id not in shown),
            key=lambda f: (f.group != "niche", f.mark != "said"),
        )
        while len([c for c in follows if c.features]) < MIN_CONSEQUENCES and rest:
            f = rest.pop(0)
            follows.append(
                NicheConsequence(
                    text=self.t["consequence"].format(feature=f.name),
                    features=[f.id],
                    mark=f.mark if f.mark == "said" else "guess",
                    words=f.words,
                    reason="" if f.mark == "said" else self.why,
                )
            )
        self.p.niche = NichePart(lines=self._lines(NICHE), follows=follows)
        self.p.offline = [line for line in self._lines(OFFLINE) if line.kind == WAY]
        self._groups()

    def _groups(self) -> None:
        filled = {f.group for f in self.p.features}
        floor = {r.group: r for r in self.floor.groups}
        rows = {**floor, **{r.group: r for r in self.plan.groups}}
        for group in package_groups().ids:
            r = rows.get(group)
            if r is not None and r.answer == "open" and group in self.settled.values():
                r = floor.get(group, r)
            if r is None:
                continue
            fields = marked(r, self.refs)
            answer = r.answer
            if group in filled:
                answer = "in"
            if group in filled and r.answer != "in":
                fields = {"mark": "usual", "words": [], "reason": ""}
            self.p.groups.append(GroupAnswer(group=group, answer=answer, **fields))

    def _rules(self) -> None:
        for r in self.plan.rules:
            if r.text.strip():
                features = self.refs.many(r.features, "FTR")
                self.p.rules.append(
                    Rule(
                        id=self.ids.allocate("RUL"),
                        text=r.text.strip(),
                        exceptions=r.exceptions.strip(),
                        figures=figures_of(r.text, r.figures),
                        people=self.refs.many(r.people, "ROL"),
                        features=features,
                        screens=self.refs.many(r.screens, "SCR"),
                        **marked(r, self.refs),
                    )
                )
                self.refs.alias(r.ref, self.p.rules[-1].id)

    def _rest(self) -> None:
        have = {f.id for f in self.p.features}
        for s in self.plan.services:
            if s.name.strip():
                self.p.services.append(
                    Service(
                        name=s.name.strip(),
                        used_for=s.used_for.strip(),
                        preview=s.preview.strip(),
                        features=[f for f in self.refs.many(s.features, "FTR") if f in have],
                        **marked(s, self.refs),
                    )
                )
        self._open_points()
        for q in self.plan.look_ups:
            if q.question.strip():
                helps = [*self.refs.many(q.helps, "FTR"), *self.refs.many(q.helps, "SCR")]
                self.p.look_ups.append(
                    LookUp(id=self.ids.allocate("RR"), question=q.question.strip(), helps=helps)
                )

    def _open_points(self) -> None:
        points = [o.model_copy(deep=True) for o in self.inputs.open_points if o.question.strip()]
        for r in self.plan.open_points:
            same = next((o for o in points if _same_question(o.question, r.question)), None)
            options = [
                CheckOption(text=text, changes=changes)
                for text, changes in (cells(x, 2)[:2] for x in r.options)
                if text
            ]
            targets = [x for k in ("FTR", "SCR", "ROL") for x in self.refs.many(r.targets, k)]
            targets = [x for x in targets if x in records(self.p)]
            if same is not None:
                same.options = same.options or options
                same.targets = same.targets or targets
                same.safe = same.safe or r.safe.strip()
            elif r.question.strip():
                points.append(
                    OpenPoint(
                        id="",
                        question=r.question.strip(),
                        options=options,
                        safe=r.safe.strip(),
                        expensive=r.expensive,
                        targets=targets,
                        **{**marked(r, self.refs), "mark": "open"},
                    )
                )
        # nothing is asked twice, whoever wrote the question
        points = [o for o in points if not already_answered(o.question, self.p.user_words)]
        expensive = 0
        for o in points:
            if o.id:
                self.ids.note_existing(o.id)
            o.id = o.id or self.ids.allocate("CHK")
            o.mark = "open"
            expensive += o.expensive
            o.expensive = o.expensive and expensive <= MAX_EXPENSIVE
        self.p.open_points = points


def set_places(package: AppPackage, wanted: Iterable[str] = ()) -> None:
    """Every kind of person has a bottom row of their own, with at most five screens. A screen keeps the place it has
    when that is free in the row of everybody who has it there, else it gets the next one; who has five already does
    not get a sixth. The app always has somewhere to stand. ``wanted``: where people land when no screen has a place."""
    if not package.screens:
        return
    main = main_screens(package)
    if not main:
        first = set(wanted)
        landing = next((s for s in package.screens if s.id in first), None)
        groups = ("main_thing", "between_people", "niche")
        own = [s for g in groups for s in package.screens if s.group == g]
        main = [landing or next(iter(own), package.screens[0])]
        main[0].main_place = 1
    row_of: dict[str, list[int]] = {}
    for s in main:
        theirs = [p for p in in_row_of(s) if len(row_of.get(p, [])) < MAX_MAIN_PLACES]
        if not theirs:
            s.main_place, s.main_for = (0, []) if s.people else (s.main_place, [])
            continue
        taken = {place for p in theirs for place in row_of.get(p, [])}
        free = [x for x in range(1, MAX_MAIN_PLACES + 1) if x not in taken]
        after = [x for x in free if x >= s.main_place]
        # two rows can need the same number twice; then the order of the screens decides
        s.main_place, s.main_for = next(iter([*after, *free]), s.main_place), theirs
        for p in theirs:
            row_of.setdefault(p, []).append(s.main_place)
    if not any(s.start for s in package.screens):
        entry = next((s for s in package.screens if s.group == "getting_in"), None)
        landing = entry or home_screen(package) or package.screens[0]
        landing.start = str(templates(package.language)["first_opening"])


def cover_features(package: AppPackage, ids: IdLedger) -> None:
    """A feature whose screen is walked over belongs to that path. The rest gets a path of its own per group."""
    t = templates(package.language)
    for path in package.paths:
        on = {step.screen for step in path.steps}
        crossed = [f for s in package.screens if s.id in on for f in s.features]
        at = links_of(package).paths_of_feature
        path.features += [f for f in dict.fromkeys(crossed) if f not in at]
    home = home_screen(package)
    if home is None:
        return
    for group in package_groups().ids:
        at = links_of(package)
        left = [f for f in package.features if f.group == group and f.id not in at.paths_of_feature]
        if not left:
            continue
        screens = [
            s for s in package.screens if s.id != home.id and any(f.id in s.features for f in left)
        ]
        walk = [home, *screens] if screens else [home, home]
        steps = [
            PathStep(screen=a.id, action=t["step_open"].format(name=b.name))
            for a, b in pairwise(walk)
        ]
        steps.append(PathStep(screen=walk[-1].id, action=t["step_done"]))
        who = next(iter(left[0].people), package.people[0].id if package.people else "")
        taken = {fold(p.name) for p in package.paths}
        titles = [t["path"].format(name=f.name) for f in left]
        titles += [f"{titles[0]} {n}" for n in range(2, len(taken) + 3)]
        package.paths.append(
            PathRecord(
                id=ids.allocate("FLW"),
                name=next(x for x in titles if fold(x) not in taken),
                people=[who] if who else [],
                features=[f.id for f in left],
                steps=steps,
                mark="guess",
                reason=str(t["reason"]),
            )
        )


def _same_question(a: str, b: str) -> bool:
    return fold(a) == fold(b) or shared(a, b) >= 4


@dataclass
class Frame:
    package: AppPackage
    things: dict[str, tuple[str, bool]]  # ENT id -> (group whose writer describes it, has a life)
    states: dict[str, list[str]]  # ENT id -> the names of its states
    buttons: dict[str, list[tuple[str, str]]]  # SCR id -> (name of a button, where it leads)


def frame(
    inputs: PackageInputs, plan: PackagePlanOutput, floor: PackagePlanOutput, ids: IdLedger
) -> Frame:
    """The package with every name in place and nothing written out yet. ``inputs`` come from ``prepare``."""
    f = _Frame(inputs, plan, floor, ids)
    package = f.build()
    return Frame(package=package, things=f.groups_of_things, states=f.states, buttons=f.buttons)


__all__ = [
    "MAX_EXPENSIVE",
    "ChecklistMark",
    "Frame",
    "KnownPerson",
    "PackageInputs",
    "cover_features",
    "frame",
    "look_text",
    "plan_input",
    "prepare",
    "set_places",
    "speaks_of",
    "words_table",
]
