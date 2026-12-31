"""What the writing calls answer without a model.

``from_finds`` is the fallback of each kind: only the finds, each as a found line, and what the package itself says. It never
invents. ``mock`` is the made-up model of the offline runs: the same, and plain sentences built from the names of the order,
so that a whole mock run writes a book with every part.
"""

from __future__ import annotations

from collections.abc import Iterable

from mde_research_agent.calls.book import sheet_answers as a
from mde_research_agent.calls.book.writing import FindIn, OrderIn, WriteIn

HOW = ("how", "design", "words")
LIMITS = ("rule", "figure")
WRONG = ("wrong", "praise")
MAX_ROWS = 12


# ------------------------------------------------------------------------------------------------- small pieces
def found(f: FindIn, name: str = "") -> a.Row:
    return a.Row(text=f"{name}: {f.fact}" if name else f.fact, mark="found", finds=[f.id])


def of_kind(o: OrderIn, *kinds: str) -> list[FindIn]:
    """The order's own finds of these kinds; what was found for a neighbour stands in the neighbour's sheet."""
    return [f for f in o.finds if f.kind in kinds and not f.of][:MAX_ROWS]


def split(text: str) -> tuple[str, str]:
    """ "The entry is gone: the person reads why." -> the case and what follows."""
    head, _, rest = text.partition(": ")
    if not rest:
        head, rest = " ".join(text.split()[:6]), text
    return head.strip(" ."), rest.strip()


def told(o: OrderIn, text: str) -> str:
    """A sentence of the package, with the number it stands under."""
    text = text.rstrip(".")
    return f"{text} ({o.number})" + ("" if text.endswith(("?", "!")) else ".")


def app_of(f: FindIn, apps: Iterable[str]) -> str:
    first = f.app.split(" ", 1)[0]
    return first if first in set(apps) else ""


def ways(inp: WriteIn, o: OrderIn, name: str = "") -> list[a.WayRow]:
    rows = []
    for f in of_kind(o, *HOW):
        if app := app_of(f, inp.apps):
            rows.append(a.WayRow(app=app, **found(f, name).model_dump()))
    return rows


def states(o: OrderIn, name: str = "") -> list[a.StateRow]:
    out = [
        a.StateRow(state=f"as {f.app or 'one page'} shows it", **found(f, name).model_dump())
        for f in of_kind(o, "state")
    ]
    if o.kind == "screen":
        for text in o.what_if:
            case, then = split(text)
            out.append(a.StateRow(state=case, text=told(o, then), mark="advice"))
    return out


def in_short(o: OrderIn) -> a.Row:
    return a.Row(text=told(o, o.said) if o.said else "", mark="advice")


# ---------------------------------------------------------------------------------------------- the fallbacks
def feature_from_finds(inp: WriteIn, name: str = "") -> a.FeatureOut:
    o = inp.orders[0]
    way_rows = ways(inp, o, name)
    used = {k for w in way_rows for k in w.finds}
    away = (*LIMITS, *WRONG, "state")
    rest = [f for f in o.finds if f.id not in used and f.kind not in away and not f.of]
    return a.FeatureOut(
        in_short=in_short(o),
        ways=way_rows,
        states=states(o, name),
        limits=[found(f, name) for f in of_kind(o, *LIMITS)],
        goes_wrong=[found(f, name) for f in of_kind(o, *WRONG)],
        special=[found(f, name) for f in rest[:MAX_ROWS]],
    )


def journey_from_finds(inp: WriteIn, name: str = "") -> a.JourneyOut:
    o = inp.orders[0]
    nothing = a.Row(text="", mark="usual")
    cases = [split(t) for t in o.what_if]
    return a.JourneyOut(
        in_short=in_short(o),
        ways=ways(inp, o, name),
        steps=[
            a.StepRow(
                step=i, does=a.Row(text=told(o, t), mark="advice"), wants=nothing, fears=nothing
            )
            for i, t in enumerate(o.steps, 1)
        ],
        gives_up=[found(f, name) for f in of_kind(o, *WRONG, *LIMITS, "state")],
        what_if=[a.WhatIfRow(case=c, text=told(o, then), mark="advice") for c, then in cases],
    )


def screen_from_finds(inp: WriteIn, name: str = "") -> a.FinalScreenOut:
    o = inp.orders[0]
    content = []
    for text in o.shows:
        part, then = split(text)
        content.append(a.ContentRow(part=part, text=told(o, then), mark="advice"))
    content += [
        a.ContentRow(part=f"as {f.app or 'one page'} shows it", **found(f, name).model_dump())
        for f in of_kind(o, *HOW)
    ]
    way_rows = ways(inp, o, name)
    return a.FinalScreenOut(
        in_short=in_short(o),
        ways=way_rows,
        rules=[found(f, name) for f in of_kind(o, *LIMITS)],
        first_question=a.Row(text="", mark="usual"),
        content=content,
        buttons=[_button(o, x.does, x.follows, x.to) for x in o.acts],
        states=states(o, name),
        references=[y.id for y in o.layouts],
        advice=[found(f, name) for f in of_kind(o, *WRONG)],
    )


def _button(o: OrderIn, does: str, follows: str, to: str) -> a.ButtonRow:
    then = " ".join(x for x in (follows, f"({to})" if to else "") if x)
    return a.ButtonRow(button=does, text=told(o, does), mark="advice", follows=then)


def short_from_finds(inp: WriteIn, named: bool = False) -> a.ShortOut:
    rows: list[a.ShortRow] = []
    for o in inp.orders:
        name = o.name if named else ""

        def add(
            part: a.ShortPart, row: a.Row, name: str = "", more: str = "", of: str = o.number
        ) -> None:
            rows.append(a.ShortRow(sheet=of, part=part, name=name, more=more, **row.model_dump()))

        add("in_short", in_short(o))
        for text in o.shows:
            part, then = split(text)
            add("content", a.Row(text=told(o, then), mark="advice"), name=part)
        for x in o.acts:
            b = _button(o, x.does, x.follows, x.to)
            add("button", a.Row(text=b.text, mark="advice"), name=b.button, more=b.follows)
        for st in states(o, name):
            add("state", st_row(st), name=st.state, more=st.way_out)
        for f in of_kind(o, *HOW) if o.kind == "feature" else []:
            add("step", found(f, name))
        for f in of_kind(o, *LIMITS):
            add("limit", found(f, name))
        for f in of_kind(o, *WRONG):
            add("goes_wrong", found(f, name))
    return a.ShortOut(rows=rows)


def st_row(st: a.StateRow) -> a.Row:
    return a.Row(text=st.text, mark=st.mark, finds=st.finds)


def content_from_finds(inp: WriteIn) -> a.ContentOut:
    """Lists in a quote become entries; the words stand in the quote, so they are found."""
    o = inp.orders[0]
    rows: list[a.EntryRow] = []
    language = inp.languages[0].rpartition("(")[2].rstrip(")") if inp.languages else ""
    for thing in o.things[:1]:
        for f in of_kind(o, "content"):
            pieces = [p.strip(" .") for p in f.quote.split(",")]
            fits = len(pieces) >= 3 and all(0 < len(p.split()) <= 6 for p in pieces)
            for text in pieces if fits else [f.quote]:
                part = "entry" if fits else "longest"
                rows.append(
                    a.EntryRow(
                        thing=thing,
                        language=language,
                        part=part,
                        text=text,
                        mark="found",
                        finds=[f.id],
                    )
                )
        for f in of_kind(o, "wrong", "state", "design", "words"):
            part = "word" if f.kind == "words" else "hard_case"
            rows.append(
                a.EntryRow(thing=thing, language=language, part=part, **found(f).model_dump())
            )
    return a.ContentOut(rows=rows)


def hints_from_finds(inp: WriteIn) -> a.HintsOut:
    out = a.HintsOut()
    for f in of_kind(inp.orders[0], "build"):
        part = " ".join(f.fact.split()[:6]).rstrip(".,;")
        out.hints.append(a.HintHead(part=part, runs_in="not_sure"))
        out.rows.append(a.HintRow(part=part, kind="offer", **found(f).model_dump()))
    return out


def look_up_from_finds(inp: WriteIn) -> a.LookUpOut:
    return a.LookUpOut(
        rows=[
            a.AnswerRow(number=o.number, **found(f).model_dump())
            for o in inp.orders
            for f in [f for f in o.finds if not f.of][:4]
        ]
    )


# -------------------------------------------------------------------------------------------------- the made-up model
def _usual(text: str) -> a.Row:
    return a.Row(text=text, mark="usual")


def _ours(o: OrderIn, text: str) -> a.Row:
    """Advice that rests on the first find, or else on the record itself."""
    if o.finds:
        return a.Row(text=text, mark="advice", finds=[o.finds[0].id])
    return a.Row(text=told(o, text), mark="advice")


def _guesses(o: OrderIn) -> list[a.GuessRow]:
    out = []
    for g in o.guesses:
        f = next((f for f in of_kind(o, *LIMITS)), None)
        if f:
            row = found(f, f"{g.number} in {o.number}")
            out.append(a.GuessRow(number=g.number, verdict="fits", **row.model_dump()))
    return out


def _open(o: OrderIn) -> list[a.OpenRow]:
    return [
        a.OpenRow(question=q.question, belongs_to="user", until_then="the package stays as it is")
        for q in o.asked
        if q.answer_by == "user"
    ]


def _waiting(o: OrderIn) -> list[a.StateRow]:
    name = o.name
    return [
        a.StateRow(
            state="loading",
            text=f"While {name} loads, grey shapes stand where its entries will be.",
            mark="usual",
            way_out="none needed",
        ),
        a.StateRow(
            state="failed",
            text=f"{name} says in one line what did not work.",
            mark="usual",
            way_out="a button that tries again",
        ),
    ]


def mock_feature(inp: WriteIn) -> a.FeatureOut:
    o = inp.orders[0]
    out = feature_from_finds(inp, o.name)
    if not out.in_short.text:
        out.in_short = _usual(f"{o.name} works from one button and shows its result at once.")
    out.way_notes = [
        a.WayNote(app=x, good=f"{o.name} needs no second question in {x}.")
        for x in dict.fromkeys(w.app for w in out.ways)
    ]
    out.steps = [
        _ours(o, f"{o.name} starts with one touch on its button"),
        _ours(o, f"The screen of {o.name} then says what has changed"),
    ]
    out.states += _waiting(o)
    out.other_side = [_ours(o, f"The others see the result of {o.name} with the next look")]
    out.guesses, out.open_points = _guesses(o), _open(o)
    return out


def mock_journey(inp: WriteIn) -> a.JourneyOut:
    o = inp.orders[0]
    out = journey_from_finds(inp, o.name)
    if not out.in_short.text:
        out.in_short = _usual(f"{o.name} leads to its end without a detour.")
    for row in out.steps:
        row.wants = _usual(f"To see that step {row.step} of {o.name} is done.")
        row.fears = _usual(f"That step {row.step} of {o.name} cannot be taken back.")
    out.messages = [
        a.MessageRow(
            when=f"{o.name} is done", to="the person", **_ours(o, f"Done: {o.name}").model_dump()
        )
    ]
    out.stories = [
        a.StoryRow(
            who="Person",
            wants=f"to finish {o.name}",
            so_that="nothing stays open",
            done_when=[f"The last screen of {o.name} says that it worked"],
            finds=[o.finds[0].id] if o.finds else [],
        )
    ]
    out.guesses, out.open_points = _guesses(o), _open(o)
    return out


def _layout(o: OrderIn, name: str, idea: str, *, wide: bool) -> a.LayoutRow:
    head = a.PartRow(
        zone="Header",
        what="title",
        place="left",
        width=70,
        height=5,
        content=o.name,
        text_style="24 points, bold",
        colour="text",
    )
    entries = [
        a.PartRow(
            zone="Entries",
            what=split(text)[0],
            place="full width" if wide else "two columns",
            width=92 if wide else 45,
            height=14 if wide else 24,
            shape="softly rounded, filled",
            content=text,
            text_style="16 points",
            colour="text on card",
            tap="opens it",
            states="usual, chosen",
        )
        for text in (o.shows or [f"The entries of {o.name}"])
    ]
    button = a.PartRow(
        zone="Main button",
        what="main button",
        place="centre",
        width=92,
        height=7,
        shape="softly rounded, filled",
        content=o.acts[0].does if o.acts else "Go on",
        text_style="17 points, bold",
        colour="text on main",
        tap=o.acts[0].follows if o.acts else "goes on",
        states="grey, active, waiting",
    )
    return a.LayoutRow(
        name=name,
        idea=idea,
        fits_when="Entries have short names." if not wide else "Entries have long names.",
        trade_off="Less room for words." if not wide else "Fewer entries at once.",
        zones=[
            a.ZoneRow(name="Header", top=0, bottom=10, behaves="fixed"),
            a.ZoneRow(name="Entries", top=10, bottom=92, behaves="scrolls"),
            a.ZoneRow(name="Main button", top=84, bottom=92, behaves="floats", above="the entries"),
        ],
        parts=[head, *entries, button],
        after=["A touch on an entry opens it; the rest stays where it is."],
        colours=[
            a.ColourRow(role="ground", colour="ground"),
            a.ColourRow(role="main action", colour="main"),
        ],
        letters="The title is the largest text.",
        density="Six entries at once." if not wide else "Five entries at once.",
        states=["loading", "empty", "failed"],
        borrows=[y.id for y in o.layouts][:2],
    )


def mock_screen(inp: WriteIn) -> a.FinalScreenOut:
    o = inp.orders[0]
    out = screen_from_finds(inp, o.name)
    if not out.in_short.text:
        out.in_short = _usual(f"{o.name} answers one question and offers one next step.")
    out.first_question = _ours(o, f"What does {o.name} tell me now")
    out.states += _waiting(o)
    out.data += [_ours(o, f"{o.name} reads the list of its entries")]
    out.pictures += [_ours(o, f"{o.name} shows a small picture beside each entry")]
    if not out.rules:
        out.rules = [_ours(o, f"{o.name} lets one person change one entry at a time")]
    out.components = [
        a.OptionRow(
            part="Entry",
            option="row",
            fits_when="Names are long.",
            **_ours(o, f"In {o.name} a row has the name on the left").model_dump(),
        ),
        a.OptionRow(
            part="Entry",
            option="tile",
            fits_when="Every entry has a picture.",
            **_ours(o, f"In {o.name} a tile has the picture on top").model_dump(),
        ),
    ]
    out.guesses, out.open_points = _guesses(o), _open(o)
    if inp.stage == "final" and o.main:
        out.layouts = [
            _layout(o, "Rows", f"{o.name} as one list, a wide row for each entry.", wide=True),
            _layout(o, "Tiles", f"{o.name} as a wall, two tiles side by side.", wide=False),
        ]
    return out


def mock_short(inp: WriteIn) -> a.ShortOut:
    out = short_from_finds(inp, named=True)
    for o in inp.orders:
        rows = [r for r in out.rows if r.sheet == o.number and r.part == "in_short"]
        for r in rows:
            if not r.text:
                r.text, r.mark = f"{o.name} is short and has one thing to do.", "usual"
        if o.kind == "screen":
            q = _ours(o, f"What can I change in {o.name}")
            out.rows.append(a.ShortRow(sheet=o.number, part="first_question", **q.model_dump()))
        for st in _waiting(o):
            out.rows.append(
                a.ShortRow(
                    sheet=o.number,
                    part="state",
                    name=st.state,
                    more=st.way_out,
                    **st_row(st).model_dump(),
                )
            )
        out.guesses += [a.ShortGuessRow(sheet=o.number, **g.model_dump()) for g in _guesses(o)]
        out.open_points += [a.ShortOpenRow(sheet=o.number, **p.model_dump()) for p in _open(o)]
    return out


def mock_content(inp: WriteIn) -> a.ContentOut:
    out = content_from_finds(inp)
    o = inp.orders[0]
    have = {r.thing for r in out.rows}
    language = out.rows[0].language if out.rows else ""
    for thing in o.things:
        if thing not in have:
            out.rows.append(
                a.EntryRow(
                    thing=thing,
                    language=language,
                    part="hard_case",
                    text=f"{thing} without a picture shows its first letter.",
                    mark="usual",
                )
            )
    return out
