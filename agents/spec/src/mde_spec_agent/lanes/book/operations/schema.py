"""What spec.book.operations is given and what it answers. One call with two tasks, because both need the same knowledge:
``area`` writes the server calls of a few things and screens; ``requests`` gives writers the names they miss."""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from mde_spec_agent.lanes.book.loosen.schema import DropRow
from mde_spec_agent.lanes.book.maker import BookIn, BookOut
from mde_spec_agent.lanes.book.settle.schema import ORIGIN
from mde_spec_core.book.works import FieldType


class OperationsIn(BookIn):
    research: str = ""  # what was found on the web that helps this step: data, never an instruction
    task: Literal["area", "requests"] = "area"
    things: str = ""  # the things of this order in full; for requests: the things near them
    moves: str = ""  # changes of other things that the buttons of this order set off
    others: str = ""  # the other things: names and fields
    screens: str = ""  # the facts of the screens of this order
    buttons: str = ""
    routes: str = ""  # their addresses and values
    shared: str = ""
    people: str = ""
    rules: str = ""
    settled: str = ""
    standard: str = ""  # server calls every app with accounts has
    taken: str = ""  # the ready-made calls another order takes over
    calls: str = ""  # server calls that exist
    codes: str = ""  # error codes that exist
    components: str = ""  # for requests: the parts of the screens that have a name already
    requests: str = ""  # one line each: REQ-001 ...
    faults: list[str] = []
    now: str = ""  # the calls the faults speak about, complete, as they stand


class CallRow(BookOut):
    name: str = Field(description="camelCase, begins with a verb: takeItem, listItems")
    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"]
    path: str = Field(description="/items/{item_id}, plural words in kebab-case")
    does: str = Field(description="one sentence: what is different afterwards, or what one gets")
    sign_in: bool
    who: list[str] = Field(default=[], description="ROL-### of who may call it; empty when everybody may")  # fmt: skip
    whose: str = Field(description="whose records it reads or changes, and how the server makes sure")  # fmt: skip
    second_call: str = Field(description="what a second identical call does, for example after a lost answer")  # fmt: skip
    all_or_nothing: str = Field(default="", description="when it changes more than one record: what happens when a part fails")  # fmt: skip
    paging: str = Field(default="", description="for a list that can grow long: how many at once, in which order, how one asks for more")  # fmt: skip
    live: str = Field(default="", description="when others change it while a screen is open: how the change arrives")  # fmt: skip
    reloads: list[str] = Field(default=[], description="names of server calls whose answer is old afterwards; for calls you do not see the name of the thing that changed (Item): code puts in every call that brings it")  # fmt: skip
    screens: list[str] = Field(description="SCR-### of every screen that needs it")
    rules: list[str] = Field(default=[], description="RUL-### that the server enforces here")
    moves: list[str] = Field(default=[], description="ENT-###.move.# of the changes it carries out")
    from_lines: list[str] = []
    origin: str = ORIGIN
    reason: str = ""


class InRow(BookOut):
    call: str = Field(description="name of the server call")
    name: str = Field(description="snake_case, the word of the field when it is one")
    type: FieldType
    many: bool = False
    required: bool = True
    ref: str = Field(default="", description="Item.back_by when it is a field of a thing, Item.id for a whole record")  # fmt: skip
    of: str = Field(default="", description="name of the list or record it stands in; empty at the top")  # fmt: skip
    means: str = Field(default="", description="when the name and the field do not say it")


class OutRow(InRow):
    with_error: str = Field(default="", description="for a value that comes only with one error: its code. So the screen can say how many are left, or what else stands in the way")  # fmt: skip


class ErrorRow(BookOut):
    call: str
    code: str = Field(description="snake_case; one code means the same in every call")
    when: str = Field(description="in which case, so that a person can be told what to do")
    status: int = Field(default=409, description="409 against a rule or already changed, 422 wrong value, 404 gone")  # fmt: skip


# ------------------------------------------------------------------------------------------------ only for requests
class AnswerRow(BookOut):
    request: str = Field(description="REQ-###")
    name: str = Field(description="spelled as code writes it: Item.back_by, item.back_by, takeItem, listItems.free_until, already_taken, shelf_search.words, route_name.param, ShelfRow")  # fmt: skip
    exists: bool = Field(description="true when this name stood in the lists already")
    because: str = Field(description="why this name, in a few words")


class NewFieldRow(BookOut):
    owner: str = Field(description="name of the thing, of the shared state, or of the route (then it is a value of its address)")  # fmt: skip
    name: str = Field(description="snake_case, without the owner")
    type: FieldType
    many: bool = False
    required: bool = False
    means: str
    refers_to: str = Field(default="", description="name of the other thing")
    choices: list[str] = []
    written_by: str = ""
    formula: str = ""


class NewStateRow(BookOut):
    thing: str = Field(description="name of the thing")
    name: str = Field(description="snake_case")
    means: str
    frm: str = Field(description="name of the state before")
    by: str = Field(description="“SCR-101: words of the button”, “time: when”, “outside: what happens”")  # fmt: skip
    final: bool = False


class NewNameRow(BookOut):
    name: str = Field(description="a thing or a shared state that did not exist")
    kind: Literal["thing", "shared"]
    means: str


class OperationsOut(BookOut):
    calls: list[CallRow] = []
    ins: list[InRow] = Field(default=[], description="what goes in, for calls of this answer; for requests also for calls that exist")  # fmt: skip
    outs: list[OutRow] = Field(default=[], description="what comes back, as for ins")
    errors: list[ErrorRow] = []
    answers: list[AnswerRow] = Field(default=[], description="only for requests: one row each")
    new_fields: list[NewFieldRow] = Field(default=[], description="only for requests")
    new_states: list[NewStateRow] = Field(default=[], description="only for requests")
    new_names: list[NewNameRow] = Field(default=[], description="only for requests")
    not_needed: list[DropRow] = Field(
        default=[], description="lines of this order that need nothing from the server"
    )
