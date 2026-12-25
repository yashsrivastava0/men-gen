"""The fixed half, whole app: people, names, routes, data, server calls, shared state, rules, messages, paths, pretend data."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import Field

from .base import Line, Rec, Sourced


# ------------------------------------------------------------------------------------------------------- app and people
class Person(Rec):
    id: str  # ROL-###
    name: str
    first_screen: str = ""  # SCR-###
    main_places: list[str] = Field(default_factory=list)  # SCR ids of their bottom row, in order
    lines: list[Line] = Field(
        default_factory=list
    )  # topics: who, wants, signs_in, may_see, may_change, never_sees


class Decision(Sourced):
    """What Spec settled. ``show`` puts it on the page of the second yes (something approved cannot work as written, or
    research contradicts it)."""

    id: str  # DEC-001
    kind: Literal[
        "guess", "find", "contradiction", "open", "cannot_work", "gap", "name", "offer"
    ] = "guess"
    question: str
    decision: str
    about: list[str] = Field(default_factory=list)  # ids of screens, rules, things ...
    was: str = ""  # what the package says, when it cannot work as written
    show: bool = False
    decided_in: str = (
        ""  # which part of the work made it: user, settle, ways, screens, paths, messages
    )
    holds_on: list[str] = Field(default_factory=list)  # other screens whose sheets must follow it


class PointOption(Rec):
    text: str
    changes: str = ""


class OpenPoint(Rec):
    """Only the user can answer it. ``stand_in`` is what is built until then; ``answer`` is given at the second yes."""

    id: str  # CHK-###
    question: str
    options: list[PointOption] = Field(default_factory=list)
    stand_in: str
    expensive: bool = False
    about: list[str] = Field(default_factory=list)
    answer: str = ""


class Offer(Sourced):
    """Something the user did not ask for. Never added silently; ``taken`` stays None until the user says so."""

    id: str  # OFF-01
    title: str
    what: str
    why: str = ""
    costs: str = ""  # what it changes: more screens, one more step
    about: list[str] = Field(default_factory=list)
    taken: bool | None = None


# ------------------------------------------------------------------------------------------------------------- names
NameKind = Literal[
    "thing",
    "field",
    "state",
    "route",
    "param",
    "operation",
    "error",
    "shared",
    "shared_field",
    "action",
    "component",
]


class Name(Rec):
    """One entry of the name book. ``name`` is written exactly as code writes it: ``Order.total`` (field),
    ``Order.sent`` (state), ``order_check`` (route), ``sendOrder`` (operation), ``price_changed`` (error),
    ``basket.lines`` (shared field), ``SCR-003.send_order`` (action), ``PriceLine`` (component)."""

    kind: NameKind
    name: str
    owner: str = ""  # the record it belongs to: ENT-001, SCR-003 ...
    meaning: str = ""
    added: str = ""  # "" = from the backbone; else the wave that asked for it


class NameRequest(Rec):
    """A writer needs a name that does not exist. It never invents one alone (prompt 16, section 7)."""

    id: str  # REQ-001
    asked_by: str  # SCR-003
    kind: NameKind
    needs: str  # what it must hold or do
    why: str
    answer: str = ""  # the name it got: an existing one or a new one
    note: str = ""


# -------------------------------------------------------------------------------------------------------------- data
FieldType = Literal[
    "id",
    "text",
    "whole_number",
    "decimal",
    "money",
    "yes_no",
    "choice",
    "date",
    "time",
    "moment",
    "phone_number",
    "email",
    "picture",
    "file",
    "place",
    "link",
    "reference",
    "list",
]


class DataField(Sourced):
    """``id`` is ``ENT-001.total``, ``name`` the code name inside the thing (``total``). Money is a whole number in the
    smallest unit; a ``moment`` carries its time zone."""

    id: str
    name: str
    type: FieldType
    means: str
    required: bool = True
    many: bool = False
    choices: list[str] = Field(default_factory=list)
    refers_to: str = ""  # Thing name for "reference"; "" else
    unit: str = ""
    limits: str = ""  # "1 to 200 characters", "0 or more"
    written_by: str = ""  # "customer when sending", "server"
    seen_by: str = ""
    formula: str = ""  # "sum(lines.quantity * lines.price)"; "" when it is not worked out
    example: str = ""


class DataState(Sourced):
    id: str  # ENT-001.sent
    name: str  # code name: sent
    label: str = ""  # the word people read
    means: str
    start: bool = False
    final: bool = False


class Move(Sourced):
    """How a thing gets from one state into another. ``by`` names a button (``SCR-003.send_order``), a server call, a time
    or an outside event; ``frm`` is "" when the thing is created."""

    id: str  # ENT-001.move.1
    frm: str = ""
    to: str
    who: str = ""
    by: str
    others_see: str = ""
    message: str = ""  # MSG-###


class Thing(Sourced):
    id: str  # ENT-###
    name: str  # code name: Order
    label: str  # the package's word
    means: str
    how_many: str = ""
    fields: list[DataField] = Field(default_factory=list)
    states: list[DataState] = Field(default_factory=list)
    moves: list[Move] = Field(default_factory=list)
    whose: str = ""  # whose records one may read
    screens: list[str] = Field(default_factory=list)  # SCR ids that show it or change it


# ------------------------------------------------------------------------------------------------- ways and shared state
class RouteParam(Rec):
    name: str
    type: FieldType = "id"
    means: str = ""
    required: bool = True


class Route(Sourced):
    id: str  # the screen: SCR-003
    name: str  # order_check
    path: str  # /order/check
    needs: list[RouteParam] = Field(default_factory=list)
    works_on: list[str] = Field(default_factory=list)  # shared state it starts from
    who: list[str] = Field(default_factory=list)  # ROL ids
    sign_in: Literal["needed", "not_needed", "either"] = "needed"
    not_allowed: str = ""  # what happens to somebody who may not enter
    when_missing: str = ""  # an old link, an empty basket: what opens instead
    back: str = ""
    after_leaving: str = ""  # whether it stays in the way back
    opened_from: list[str] = Field(default_factory=list)  # screens and action ids
    from_outside: list[str] = Field(default_factory=list)  # MSG ids, links, "first opening"
    main_place: int = 0  # 1..5; 0 = none
    main_for: list[str] = Field(default_factory=list)


class SharedField(Rec):
    name: str
    type: FieldType = "text"
    many: bool = False
    means: str
    refers_to: str = ""
    choices: list[str] = Field(default_factory=list)


class SharedState(Sourced):
    """What the phone remembers between screens."""

    id: str  # SHD-01
    name: str  # basket
    means: str
    fields: list[SharedField] = Field(default_factory=list)
    kept: str = ""  # "on this phone, also when the app is closed"
    written_by: list[str] = Field(default_factory=list)  # screens
    read_by: list[str] = Field(default_factory=list)
    emptied_when: list[str] = Field(default_factory=list)
    reload_after: list[str] = Field(default_factory=list)  # what loads again after which change


# ------------------------------------------------------------------------------------------------------ server calls
class Value(Rec):
    """One value that goes in or comes back. ``ref`` is a field of the name book (``Order.total``) when it is one."""

    name: str
    type: FieldType = "text"
    many: bool = False
    required: bool = True
    ref: str = ""
    means: str = ""
    of: str = ""  # the name of the list or record it stands in: "lines"; "" = the top
    with_error: str = ""  # comes back only with this error: "left" with "too_many"


class OpError(Rec):
    code: str
    when: str
    status: int = 409


class Operation(Sourced):
    id: str  # OP-01
    name: str  # sendOrder
    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"]
    path: str
    does: str
    sign_in: bool = True
    who: list[str] = Field(default_factory=list)  # ROL ids
    whose: str = ""  # whose records it touches
    ins: list[Value] = Field(default_factory=list)
    outs: list[Value] = Field(default_factory=list)
    errors: list[OpError] = Field(default_factory=list)
    second_call: str = ""  # what a second identical call does
    all_or_nothing: str = ""
    paging: str = ""
    live: str = ""  # how a change arrives while a screen is open
    reloads: list[str] = Field(default_factory=list)  # operations whose data is old after this one
    screens: list[str] = Field(default_factory=list)  # SCR ids that need it


# ------------------------------------------------------------------------------------------------------------ rules
class RuleExample(Rec):
    """Recalculated by code: ``formula`` over ``inputs`` (``name=number``) must give ``expected``."""

    formula: str = ""  # "2 * 480 + 40 * 55"
    inputs: list[str] = Field(default_factory=list)
    expected: str = ""
    text: str = ""  # the example as a sentence


class Rule(Sourced):
    id: str  # RUL-###
    text: str
    exceptions: str = ""
    figures: list[str] = Field(default_factory=list)
    example: RuleExample = Field(default_factory=RuleExample)
    screens: list[str] = Field(default_factory=list)
    operations: list[str] = Field(default_factory=list)
    people: list[str] = Field(default_factory=list)


# ----------------------------------------------------------------------------------------------- messages and the phone
class Message(Sourced):
    id: str  # MSG-###
    when: str
    to: list[str] = Field(default_factory=list)
    to_whom: str = ""
    channel: str = "push"  # push, text message, inside the app
    text_key: str = ""
    text: str = ""  # in the app's first language
    opens: str = ""  # SCR-###
    with_values: list[str] = Field(default_factory=list)  # "morning=Order.morning"
    switch: str = ""
    if_refused: str = ""  # what stands in for it when messages are not allowed


class PhonePart(Sourced):
    """An ability of the phone. A hint with link and date, never a fixed version."""

    id: str  # PHN-01
    ability: str
    asked_when: str = ""  # the moment the permission is asked; "" = none needed
    asks_with: str = ""
    if_refused: str = ""
    iphone: str = ""
    android: str = ""
    expo_part: str = ""
    link: str = ""
    read_on: str = ""
    screens: list[str] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------------------------ paths
class PathStep(Rec):
    screen: str  # SCR-###
    action: str = ""  # SCR-003.send_order; "" when the person only reads
    does: str
    hands_over: str = ""
    worries: str = ""


class Branch(Sourced):
    id: str  # FLW-002.b1
    at: int = 0  # the step it leaves from, 1-based; 0 = anywhere
    case: str
    way_out: str
    leads_to: str = ""  # SCR-###


class PathSheet(Sourced):
    id: str  # FLW-###
    name: str
    who: list[str] = Field(default_factory=list)
    starts: str = ""
    steps: list[PathStep] = Field(default_factory=list)
    branches: list[Branch] = Field(default_factory=list)
    left_half_way: str = ""
    others_see: str = ""
    done_when: list[Line] = Field(default_factory=list)


# ------------------------------------------------------------------------------------------------- pretend data, words
class PretendRow(Rec):
    """One record of the pretend server. Values fit the fields of the thing: a date as ``2027-01-05``, money in the
    smallest unit, a list as a list. ``set`` says in which picture of the app it stands."""

    thing: str  # code name: Order
    set: Literal["typical", "full", "broken"] = "typical"
    values: dict[str, Any] = Field(default_factory=dict)


class PretendRecipe(Rec):
    thing: str
    more: str  # how to make more of it, in one or two sentences
    empty: str = ""  # what "empty" means for it


class Word(Rec):
    """A text of the app. ``key`` is minted by code from the record it belongs to; placeholders are ``{name}``."""

    key: str
    language: str
    text: str
    where: str = ""  # the record id
    draft: str = ""  # the text of the record it was worded from; when that changes, the wording no longer counts
