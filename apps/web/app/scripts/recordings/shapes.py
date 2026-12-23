"""Small constructors that keep the curation files short and readable.

They only make plain dicts; build_recordings.py checks them and turns them into JSON. The first half
draws app screens (components/phone/types.ts), the second half writes down what we did with a question,
a line of the Brief, a fact or a screen of the plan.
"""

from __future__ import annotations

from typing import Any

Data = dict[str, Any]

ART = frozenset(
    [
        "dish-pasta",
        "dish-salad",
        "dish-bowl",
        "dish-dessert",
        "drink",
        "yoga",
        "class",
        "pass",
        "hardhat",
        "checklist",
        "hazard",
        "map",
        "person",
        "calendar",
        "receipt",
        "plant",
        "coffee",
        "bike",
        "wrench",
        "book",
        "bus",
        "chat",
        "parcel",
        "heart",
        "ticket",
        "dumbbell",
        "truck",
        "crops",
        "grapes",
        "photo",
    ]
)
ICONS = frozenset(
    [
        "home",
        "menu",
        "bag",
        "receipt",
        "user",
        "calendar",
        "search",
        "bell",
        "check",
        "chart",
        "map",
        "chat",
        "settings",
        "heart",
        "star",
        "users",
        "shield",
        "wrench",
        "book",
        "cart",
        "clock",
        "plus",
        "list",
        "truck",
    ]
)


def _only(**values: Any) -> Data:
    """The values that were given, in the order they were written."""
    return {key: value for key, value in values.items() if value is not None}


def _known(name: str | None, names: frozenset[str]) -> str | None:
    if name is not None and name not in names:
        raise ValueError(f"no drawing or icon called {name!r}")
    return name


# ---- app screens ----------------------------------------------------------------------------------


def screen(id: str, name: str, *blocks: Data) -> Data:
    return {"id": id, "name": name, "blocks": list(blocks)}


def appbar(
    title: str,
    subtitle: str | None = None,
    trailing: str | None = None,
    initials: str | None = None,
) -> Data:
    return _only(
        kind="appbar", title=title, subtitle=subtitle, trailing=trailing, initials=initials
    )


def hero(
    title: str, body: str | None = None, eyebrow: str | None = None, art: str | None = None
) -> Data:
    return _only(kind="hero", eyebrow=eyebrow, title=title, body=body, art=_known(art, ART))


def chips(*items: str, active: int = 0) -> Data:
    return {"kind": "chips", "items": list(items), "active": active}


def section(title: str, action: str | None = None) -> Data:
    return _only(kind="section", title=title, action=action)


def item(
    title: str,
    meta: str | None = None,
    price: str | None = None,
    art: str | None = None,
    qty: int | None = None,
    badge: str | None = None,
    tone: str | None = None,
) -> Data:
    return _only(
        kind="item",
        title=title,
        meta=meta,
        price=price,
        art=_known(art, ART),
        qty=qty,
        badge=badge,
        badgeTone=tone,
    )


def stat(*items: tuple[str, str]) -> Data:
    return {"kind": "stat", "items": [{"label": label, "value": value} for label, value in items]}


def row(label: str, value: str, strong: bool | None = None) -> Data:
    return _only(kind="row", label=label, value=value, strong=strong)


def progress(label: str, value: float) -> Data:
    return {"kind": "progress", "label": label, "value": value}


def notice(text: str, tone: str | None = None) -> Data:
    return _only(kind="notice", text=text, tone=tone)


def button(label: str, trailing: str | None = None, secondary: bool = False) -> Data:
    return _only(
        kind="button", label=label, tone="secondary" if secondary else None, trailing=trailing
    )


def field(label: str, value: str | None = None, icon: str | None = None) -> Data:
    return _only(kind="field", label=label, value=value, icon=icon)


def toggle(label: str, on: bool) -> Data:
    return {"kind": "toggle", "label": label, "on": on}


def calendar(title: str, active: int, marked: list[int]) -> Data:
    return {"kind": "calendar", "title": title, "active": active, "marked": marked}


def map_view(pins: int, route: bool | None = None) -> Data:
    return _only(kind="map", pins=pins, route=route)


def chat(*lines: tuple[str, str]) -> Data:
    return {"kind": "chat", "lines": [{"from": who, "text": text} for who, text in lines]}


def chart(label: str, value: str, *values: float) -> Data:
    return {"kind": "chart", "label": label, "value": value, "values": list(values)}


def tabs(active: int, *items: tuple[str, str]) -> Data:
    return {
        "kind": "tabs",
        "items": [{"label": label, "icon": _known(icon, ICONS)} for label, icon in items],
        "active": active,
    }


# ---- the interview --------------------------------------------------------------------------------


def ask(
    id: str,
    source: str,
    *,
    question: str | None = None,
    why: str | None = None,
    options: dict[str, tuple[str, str | None]] | None = None,
    leave: tuple[str, ...] = (),
    says: str | None = None,
    or_says: tuple[str, ...] = (),
    picks: tuple[str, ...] | None = None,
    own: str | None = None,
    decide: str | None = None,
    looks: dict[str, Data] | None = None,
    fields: dict[str, tuple[str, str]] | None = None,
    shows: tuple[str, int, int] | None = None,
) -> Data:
    """One question of the run (`source`, "Q-026"). Everything not given here is the run's own.

    options  new words for options, by the run's letter: (label, line under it)
    leave    letters of options we do not show
    says     the recorded answer to an open question, shortened; also its first example
    or_says  other answers a visitor can tap
    picks    the recorded picks, when they differ from the run's; own: the words typed next to them
    fields   for a short form: id -> (label, recorded value)
    shows    what the phone shows after it: (drawn screen, parts drawn, the part that lights up)
    """
    return {
        "id": id,
        "source": source,
        "question": question,
        "why": why,
        "options": options or {},
        "leave": leave,
        "says": says,
        "or_says": or_says,
        "picks": picks,
        "own": own,
        "decide": decide,
        "looks": looks or {},
        "fields": fields or {},
        "shows": shows,
    }


def group(title: str, *cards: Data) -> Data:
    return {"title": title, "cards": list(cards)}


def understood(id: str, label: str, value: str, source: str) -> Data:
    return {"id": id, "label": label, "value": value, "source": source}


def so_far(id: str, label: str, value: str | list[str], source: str, after: str) -> Data:
    """A line of "Your app so far"; `after` is a question's id, or "idea" for the start."""
    return {"id": id, "label": label, "value": value, "source": source, "after": after}


# ---- the Brief ------------------------------------------------------------------------------------


def part(id: str, title: str, *rows: Data, folded: bool | None = None) -> Data:
    return {**_only(id=id, title=title, folded=folded), "rows": list(rows)}


def line(
    label: str,
    value: str | list[str],
    source: str,
    *,
    note: str | None = None,
    quote: str | None = None,
    card: str | None = None,
    repeats: str | None = None,
    tag: str | None = None,
) -> Data:
    """`quote` must stand word for word in what the person said; `repeats` names an understood line."""
    return _only(
        label=label,
        value=value,
        note=note,
        source=source,
        quote=quote,
        cardId=card,
        understoodId=repeats,
        tag=tag,
        editable=True,
    )


def assume(
    text: str, why: str, *, effect: str | None = None, important: bool = False, source: str
) -> Data:
    """`source`: the run's own assumption behind it ("ASM-006")."""
    return {**_only(text=text, why=why, effect=effect, important=important), "source": source}


def brief_page(
    source: str,
    id: str,
    area: str,
    name: str,
    purpose: str,
    *,
    preview: str | None = None,
    pattern: str | None = None,
) -> Data:
    """A screen the Brief already names ("SCR-003"); its pattern is the run's, unless given."""
    return {
        "source": source,
        "id": id,
        "area": area,
        "name": name,
        "purpose": purpose,
        "preview": preview,
        "pattern": pattern,
    }


# ---- research -------------------------------------------------------------------------------------


def topic(source: str, label: str, helps: str, *more: str) -> Data:
    """`more`: other topics of the run shown together with this one."""
    return {"sources": [source, *more], "label": label, "helps": helps}


def fact(source: str, label: str, claim: str, under: str | None = None) -> Data:
    """A fact of the run ("RI-058") in our words; `under`: shown with another topic than the run's."""
    return {"source": source, "label": label, "claim": claim, "under": under}


def search(topic: str, text: str) -> Data:
    return {"kind": "search", "topic": topic, "text": text}


def read(source: str, text: str) -> Data:
    """Reading the page a fact came from; the page's site is taken from the run."""
    return {"kind": "read", "source": source, "text": text}


def check(topic: str, text: str) -> Data:
    return {"kind": "check", "topic": topic, "text": text}


def change(
    id: str,
    kind: str,
    text: str,
    why: str,
    *,
    facts: tuple[str, ...],
    suggested: str = "add",
    seen: str | None = None,
    added: str,
) -> Data:
    """`added`: what the plan says once the person said yes to it."""
    return {
        "id": id,
        "kind": kind,
        "text": text,
        "why": why,
        "facts": facts,
        "suggested": suggested,
        "seen": seen,
        "added": added,
    }


# ---- the plan -------------------------------------------------------------------------------------


def must(name: str, text: str) -> Data:
    return {"name": name, "text": text, "importance": "must"}


def should(name: str, text: str) -> Data:
    return {"name": name, "text": text, "importance": "should"}


def could(name: str, text: str) -> Data:
    return {"name": name, "text": text, "importance": "could"}


def role(id: str, name: str, goal: str, *sources: str) -> Data:
    """`sources`: the run's roles that are this one ("ROL-002"); several when the run repeated it."""
    return {"id": id, "name": name, "goal": goal, "sources": sources}


def area(id: str, app: str, name: str, purpose: str, source: str, *screens: Data) -> Data:
    return {
        "id": id,
        "app": app,
        "name": name,
        "purpose": purpose,
        "source": source,
        "screens": list(screens),
    }


def page(
    id: str,
    source: str,
    name: str,
    purpose: str,
    *,
    parts: list[Data] | None = None,
    states: dict[str, str] | None = None,
    actions: list[str] | None = None,
    research: list[str] | None = None,
    features: list[str] | None = None,
    roles: list[str] | None = None,
    pattern: str | None = None,
    preview: str | None = None,
    later: bool = False,
) -> Data:
    """A screen of the plan ("SCR-003"). Its pattern and who may open it are the run's, unless given."""
    return {
        "id": id,
        "source": source,
        "name": name,
        "purpose": purpose,
        "parts": parts,
        "states": states,
        "actions": actions,
        "research": research,
        "features": features,
        "roles": roles,
        "pattern": pattern,
        "preview": preview,
        "later": later,
    }


def feature(id: str, name: str, *sources: str, later: str | None = None) -> Data:
    """What a visitor can put off. `sources`: the run's features it stands for; `later`: why it can wait."""
    return {"id": id, "name": name, "sources": list(sources), "later": later}


def journey(
    id: str,
    name: str,
    goal: str,
    roles: list[str],
    *steps: tuple[str, str | None],
    exceptions: list[str] | None = None,
) -> Data:
    """`steps`: (what the person does, the screen it happens on)."""
    return {
        "id": id,
        "name": name,
        "goal": goal,
        "roles": roles,
        "steps": steps,
        "exceptions": exceptions,
    }


def record(id: str, name: str, plain: str, fields: list[str], states: list[str]) -> Data:
    """One kind of information the app keeps."""
    return {"id": id, "name": name, "plain": plain, "fields": fields, "states": states}
