"""What the person types on the approval page (D-285): "take that out", "three weeks, not two", "who sees my address?".

One call reads the text against the plan of the package and names touches, in the vocabulary of a touch with the finger
(``domain/events.PackageAction``) plus two: something new, and records that have to be written again. The call decides
nothing. Code checks every touch, carries all of them out on ONE copy and lets everything that depends on them follow
(``engine/package_change``), so a sentence is one change set, one undo and one ``U`` record, word for word.

* A line the model could not see is not changed by it; a figure, a contact or a claim that stands neither in the person's
  words nor in the old line is not taken over.
* What was not done is said, with the piece of the text it came from. Nothing is dropped silently.
* A question changes nothing and gets an answer out of the package.
"""

from __future__ import annotations

from dataclasses import dataclass

from pydantic import ValidationError

from mde_compass.catalog.fact_kinds import words_of
from mde_compass.domain.brief import Brief
from mde_compass.domain.events import PackageAction
from mde_compass.domain.package import FeatureCard, Line, NotIncluded, Package
from mde_compass.engine.package_back import Earlier
from mde_compass.engine.package_change import (
    LOOKS,
    REWRITTEN,
    ChangePlan,
    Refused,
    Work,
    bring_in,
    finish,
    line_at,
    short_plain,
    touch,
)
from mde_compass.engine.package_marks import invented_facts, numerals
from mde_compass.engine.package_plan import left_out_rows, look_rows, plan_rows
from mde_compass.engine.package_repair import part_rows, record_rows
from mde_compass.engine.package_text import content_words, fold, t
from mde_compass.engine.package_typed import floor_text
from mde_compass.engine.package_walk import text_spots
from mde_compass.engine.package_wire import TextInput, TextOutput, TouchOut, blocks
from mde_compass.engine.package_write import Run
from mde_compass.engine.ports import Ports, TurnContext

MAX_TOUCHES = 6
MAX_NEAR = 12
SHOWN = 160  # letters of the person's text that a notice repeats
PARTS = ("app", "niche", "pretend_world", "offline")
# the lines every request shows; other lines of a record can only be touched when the whole record was shown
ALWAYS = {("R", "text"), ("F", "name"), ("S", "name"), ("W", "name")}
NAMES = ("name", "what")


@dataclass(frozen=True)
class _Seen:
    """What the call was shown, and the text it read."""

    text: str
    about: str
    near: frozenset[str]


async def plan_text(
    brief: Brief,
    text: str,
    ports: Ports,
    ctx: TurnContext,
    *,
    turn_id: str = "",
    about: str = "",
    earlier: Earlier | None = None,
) -> ChangePlan:
    """The plan for what somebody typed. ``about`` is the number (or the path) of the line they were looking at. Without
    ``ops`` nothing is changed: then ``reply`` answers, or ``notices`` say what was not understood."""
    old = brief.package
    if old is None or not old.written:
        return ChangePlan(error=t(ctx.language, "error.no_package"))
    text = text.strip()
    if not text:
        return ChangePlan(error=t(old.language, "error.no_text"))
    about = about.split(".")[0].strip()
    known = old.find(about) if about else None
    if known is None and about not in PARTS:
        about = ""
    near = _near(old, text, about)
    seen = _Seen(text=text, about=about, near=frozenset(near))

    run = Run(ports=ports, ctx=ctx)
    out, _ = await run.call(
        "text", ports.package_text_reader, text_input(old, text, about, near), floor_text
    )
    work = Work(
        pack=old.model_copy(deep=True),
        action=PackageAction(event_id="typed", action="change_line"),
        turn_id=turn_id,
        sentence=text,
        sentence_about=_called(known),
        earlier=earlier or {},
        asked=[t(old.language, "change.typed", text=text)],
    )
    before = old.model_dump_json()
    told = _carry_out(work, out, seen)
    if work.pack.model_dump_json() == before and not work.speak:
        plan = ChangePlan(used_fallback=bool(run.fallbacks))
    else:
        plan = await finish(old, work, run)
        names = [_called(work.pack.find(i)) for i in work.again if i in work.changed]
        if names:
            told.append(work.t("notice.rewritten", names=", ".join(f'"{n}"' for n in names if n)))
    plan.reply = short_plain(old, out.reply)
    if not (plan.ops or plan.reply or told or plan.notices):
        told.append(work.t("notice.not_understood", text=_short(text)))
    plan.notices = list(dict.fromkeys([*told, *plan.notices]))
    return plan


# -------------------------------------------------------------------------------------------- what the call is shown
def text_input(pack: Package, text: str, about: str, near: list[str]) -> TextInput:
    rec = pack.find(about) if about else None
    size = f"size: {pack.size} ({len(pack.screens)} screens)"
    return TextInput(
        language=pack.language,
        text=blocks([text]),
        about=f"{about} | {_called(rec)}" if about else "-",
        near=record_rows(pack, near),
        lines=part_rows(pack),
        plan=plan_rows(pack),
        left_out=left_out_rows(pack),
        assumed=blocks(
            f"{a.id} | {a.text} | {', '.join(a.about)} | {a.state}" for a in pack.assumed
        ),
        checks=blocks(
            f"{c.id} | {c.question} | {'; '.join(f'{a.id}: {a.text}' for a in c.answers)}"
            f" | {c.own_words or c.answer or c.proposal}"
            for c in pack.please_check
        ),
        open_points=blocks(f"{o.id} | {o.question} | {o.stand_in}" for o in pack.open_points),
        look=[*look_rows(pack), size],
    )


def _near(pack: Package, text: str, about: str) -> list[str]:
    """The record they look at, the people (who may see what), and the records that share most words with the text."""
    want = content_words(text)
    share: dict[str, set[str]] = {}
    for spot in text_spots(pack):
        if spot.owner[0] in REWRITTEN and spot.owner[1:].isdigit():
            share.setdefault(spot.owner, set()).update(want & content_words(spot.value))
    hits = sorted((i for i, w in share.items() if w), key=lambda i: -len(share[i]))
    first = [about] if about[:1] in REWRITTEN and about[1:].isdigit() else []
    return list(dict.fromkeys([*first, *(w.id for w in pack.people), *hits[:MAX_NEAR]]))


def _called(rec: object) -> str:
    """What a person calls a record."""
    names = ("name", "what", "text", "question", "when")
    return next((v for n in names if isinstance(v := getattr(rec, n, ""), str) and v), "")


def _short(text: str) -> str:
    text = " ".join(text.split())
    return text if len(text) <= SHOWN else text[:SHOWN].rsplit(" ", 1)[0] + " ..."


# ------------------------------------------------------------------------------------------------ the touches
def _carry_out(w: Work, out: TextOutput, seen: _Seen) -> list[str]:
    """Every touch on the same copy; returns what the person is told about each."""
    told: list[str] = []
    done: set[tuple[str, ...]] = set()
    for touched in out.touches[:MAX_TOUCHES]:
        key = (touched.action, touched.target, touched.value, touched.text, touched.name)
        if key in done and touched.action != "other":
            continue
        done.add(key)
        said = touched.said.strip() if _is_theirs(touched.said, seen.text) else seen.text
        before = w.pack.model_dump_json()
        try:
            if said != touched.said.strip():  # it comes from nothing they wrote
                raise Refused("error.not_said")
            note = _one(w, touched, said, seen)
            if touched.action != "other" and w.pack.model_dump_json() == before:
                raise Refused("error.so_already")
        except Refused as exc:
            why = w.t(exc.key, **exc.values)
            told.append(w.t("notice.not_done", text=_short(said), why=why))
        except ValidationError:  # longer than a touch may be, or no form of it
            why = w.t("error.no_value")
            told.append(w.t("notice.not_done", text=_short(said), why=why))
        else:
            told += [note] if note else []
    if more := out.touches[MAX_TOUCHES:]:
        rest = "; ".join(dict.fromkeys(f'"{_short(x.said or x.text or x.name)}"' for x in more))
        told.append(w.t("notice.too_many", most=MAX_TOUCHES, text=rest))
    for piece in dict.fromkeys(x.strip() for x in out.unclear if x.strip()):
        shown = piece if _is_theirs(piece, seen.text) else seen.text
        told.append(w.t("notice.not_understood", text=_short(shown)))
    return told


def _is_theirs(piece: str, text: str) -> bool:
    """A quote of the text. A corrected letter or a left out word does no harm, another sentence is no quote."""
    words = words_of(piece)
    if not words:
        return False
    there = set(words_of(text))
    return fold(piece) in fold(text) or sum(w in there for w in words) * 5 >= len(words) * 4


def _one(w: Work, x: TouchOut, said: str, seen: _Seen) -> str:
    """Check one touch and carry it out; returns the sentence that tells it, when the touch does not tell it itself."""
    target, text = x.target.strip(), x.text.strip()
    own = (
        text if text and fold(text) in fold(seen.text) else said
    )  # words that stand as theirs are theirs
    if x.action == "add_feature":
        return _add(w, x, seen)
    if x.action == "refuse_new":
        return _refuse_new(w, x, seen)
    if x.action == "other":
        return _again(w, x, said, seen)
    if x.action == "set_feature":
        rec = w.pack.find(target)
        if x.value == "first" and isinstance(rec, FeatureCard):
            raise Refused("error.there_already", name=rec.name)
        text = ""
    elif x.action == "change_line":
        _check_line(w, target, text, seen)
    elif x.action == "assumed":
        row = next((a for a in w.pack.assumed if a.id == target), None)
        if row is not None and text:
            _only_theirs(w, text, row.text, seen)
        elif row is not None and seen.about != row.id and not _speaks_of(said, row.text):
            raise Refused("error.not_said")  # "yes to everything" accepts no line nobody named
    elif x.action == "answer_open":
        text = own
    elif x.action == "answer_check":
        check = next((c for c in w.pack.please_check if c.id == target), None)
        ready = check is not None and x.value in {a.id for a in check.answers}
        text = "" if ready else own
    elif x.action == "change_look":
        if target not in LOOKS:
            raise Refused("error.no_target")
        text = own
    question = _called(w.pack.find(target))
    w.action = PackageAction(
        event_id="typed", action=x.action, target=target, value=x.value.strip(), text=text
    )
    touch(w)
    return _told(w, question)


def _told(w: Work, question: str) -> str:
    do = w.action
    if do.action == "assumed" and not do.text:
        row = w.pack.find(do.target)
        if row is not None:
            row.words = list(dict.fromkeys([*row.words, w.say("", "")]))
    if do.action in ("change_line", "assumed"):
        return w.t("notice.now", text=do.text or question)
    if do.action == "change_look":
        return w.t("notice.look", text=_short(do.text))
    if do.action in ("answer_open", "answer_check"):
        rec = w.pack.find(do.target)
        ready = next((a.text for a in getattr(rec, "answers", []) if a.id == do.value), "")
        return w.t("notice.answered", question=question, text=do.text or ready)
    return ""  # a feature and the size say it themselves


def _speaks_of(said: str, line: str) -> bool:
    return bool(content_words(said) & content_words(line)) or bool(numerals(said) & numerals(line))


def _check_line(w: Work, target: str, text: str, seen: _Seen) -> None:
    _, name, _, value = line_at(w.pack, target)
    head = target.split(".")[0]
    if head not in PARTS and head not in seen.near and (head[0], name) not in ALWAYS:
        raise Refused("error.not_said")
    if (name in NAMES) and fold(text) not in fold(seen.text):
        raise Refused("error.not_said")  # a name is theirs, letter for letter
    _only_theirs(w, text, value.text if isinstance(value, Line) else value, seen)


def _only_theirs(w: Work, new: str, old: str, seen: _Seen) -> None:
    """The model wrote the line: a figure or a fact of the business in it comes from the person or stood there before."""
    said = " ".join([seen.text, old])
    if numerals(new) - numerals(said):
        raise Refused("error.not_said")
    if invented_facts(new, " ".join([said, *(u.text for u in w.pack.words)])):
        raise Refused("error.not_said")


def _same_thing(name: str, other: str) -> bool:
    mine = content_words(name)
    return fold(name) == fold(other) or (bool(mine) and mine == content_words(other))


def _add(w: Work, x: TouchOut, seen: _Seen) -> str:
    name = " ".join(x.name.split()).strip(" .\"'")
    if not name or len(name) > 80:
        raise Refused("error.not_said")
    there = next((f for f in w.pack.features if _same_thing(name, f.name)), None)
    if there is not None:
        raise Refused("error.there_already", name=there.name)
    left_out = next(
        (
            n
            for n in w.pack.not_included
            if any(_same_thing(name, a) for a in (n.what, *n.also_called))
        ),
        None,
    )
    if left_out is not None:  # it was left out under this name: they want it back
        w.action = PackageAction(
            event_id="typed", action="set_feature", target=left_out.id, value="first"
        )
        touch(w)
        return ""
    sentence = x.text.strip()
    try:
        _only_theirs(w, sentence, "", seen)
    except Refused:
        sentence = ""  # the name is theirs; what was added to it is not
    entry = NotIncluded(id=w.pack.new_id("N"), what=name, kind="later")
    w.pack.last["N"] -= 1  # it only carries the name and never stands in the package
    bring_in(w, entry, w.say("", ""), group_id=x.target.strip(), sentence=sentence)
    return ""


def _refuse_new(w: Work, x: TouchOut, seen: _Seen) -> str:
    """A "no" to something the package does not have. It is kept like any other refusal, so no later agent brings it."""
    name = " ".join(x.name.split()).strip(" .\"'")
    if not name or len(name) > 80 or fold(name) not in fold(seen.text):
        raise Refused("error.not_said")
    there = next((f for f in w.pack.features if _same_thing(name, f.name)), None) or next(
        (
            n
            for n in w.pack.not_included
            if any(_same_thing(name, a) for a in (n.what, *n.also_called))
        ),
        None,
    )
    if there is not None:
        w.action = PackageAction(
            event_id="typed", action="set_feature", target=there.id, value="no"
        )
        touch(w)
        return ""
    name = name[:1].upper() + name[1:]
    entry = NotIncluded(
        id=w.pack.new_id("N"), what=name, kind="refused", mark="said", words=[w.say("", "")]
    )
    w.pack.not_included.append(entry)
    w.touched.append(entry.id)
    return w.t("notice.refused", name=name)


def _again(w: Work, x: TouchOut, said: str, seen: _Seen) -> str:
    ids = [i.strip() for i in x.ids or [x.target]]
    records = [i for i in ids if i[:1] in REWRITTEN and w.pack.find(i) is not None]
    parts = [i for i in ids if i in PARTS]
    if not records and not parts:
        raise Refused("error.no_target")
    w.say("", "")
    if fold(said) != fold(seen.text):
        w.asked.append(w.t("change.typed", text=said))
    w.speak += [*records, *parts][:MAX_TOUCHES]
    w.again |= set(records[:MAX_TOUCHES])
    return ""


__all__ = ["plan_text", "text_input"]
