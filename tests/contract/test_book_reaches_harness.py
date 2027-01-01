"""A book of agent 3 passes the harness's ``check``: both sides are the real ones, offline.

Agent 3's own example book (18 screens) gets the faults real models wrote into books. Each has to be refused by the
harness as it stands (so the checks there are not weakened) and accepted after ``fit_for_builder``, the last step before
printing. A fault only a writer can mend must be named by check 21, or nobody would ask the writer."""

from __future__ import annotations

import json
import shutil
import subprocess
from collections.abc import Callable
from pathlib import Path

import pytest

from mde_spec_agent.lanes.book.step_print import book_hash, render_book
from mde_spec_agent.service import run_to_end
from mde_spec_core.book import RECORDS_FILE, Book, dumps, load
from mde_spec_core.book import screens as sc
from mde_spec_core.book.builder import fit_for_builder
from mde_spec_core.book.checks_intake import intake_problems
from mde_spec_core.book.screens import Action, Input, Part, Send
from mde_spec_core.book.works import DataField, OpError, Thing, Value, Word

ROOT = Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / "docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH"
PACKAGE = ROOT / "docs/compass/outputs/stand-in-package-small-laundry-room.json"
NODE = shutil.which("node", path="/opt/node24/bin") or shutil.which("node")

pytestmark = pytest.mark.skipif(
    NODE is None or not (ROOT / "harness/node_modules/zod").is_dir(),
    reason="the harness is not installed here (pnpm install in harness/)",
)


def button(book: Book, number: str) -> Action:
    return next(a for w in book.works for a in w.actions if a.id == number)


def sheet(book: Book, number: str):
    return book.work(number)


def phone_thing(book: Book) -> None:
    """The thing of the real book whose two values came from nowhere."""
    if book.thing("Phone"):
        return
    rows = (("device_token", "text", "where messages go"), ("locked_until", "moment", "no code before this"))  # fmt: skip
    fields = [DataField(id=f"ENT-900.{n}", name=n, type=t, means=m, required=False) for n, t, m in rows]  # type: ignore[arg-type]  # fmt: skip
    book.things.append(Thing(id="ENT-900", name="Phone", label="Phone", means="a phone", fields=fields))  # fmt: skip


# -------------------------------------------------------------------------------------- what code mends before printing
def two_writes(book: Book) -> None:
    one, two = book.operation("changeMyMessages"), book.operation("takeTask")
    assert one and two
    a = button(book, "SCR-018.set_reminders")
    a.operation = "changeMyMessages and takeTask"
    a.sends += [Send(name=v.name, comes_from="fixed") for v in two.ins if not v.of]


def device_token(book: Book) -> None:
    phone_thing(book)
    op = book.operation("changeMyMessages")
    assert op
    op.ins.append(Value(name="device_token", ref="Phone.device_token"))
    for a in (a for w in book.works for a in w.actions if a.operation == op.name):
        a.sends.append(Send(name="device_token", comes_from="Phone.device_token"))


def device_token_not_sent(book: Book) -> None:
    op = book.operation("markTaskDone")
    assert op
    op.ins += [Value(name="device_token"), Value(name="platform")]


def lock_time(book: Book) -> None:
    phone_thing(book)
    op = book.operation("verifyCode")
    assert op
    op.errors.append(OpError(code="too_many_tries", when="too many tries", status=429))
    part = Part(id="SCR-002.locked", what="until when", says="Wait until {locked_until}.", sources=["Phone.locked_until"])  # fmt: skip
    sheet(book, "SCR-002").parts.append(part)
    book.words.append(Word(key="enter_code.locked", language="en", text=part.says, where=part.id))


def value_of_a_thing(book: Book) -> None:
    sheet(book, "SCR-007").parts[0].sources = ["Task.title"]


def inside_a_list(book: Book) -> None:
    sheet(book, "SCR-006").parts[0].sources = ["listTasks.title"]


def opens_itself(book: Book) -> None:
    a = button(book, "SCR-007.done")
    a.leads_to, a.hands_over = "SCR-007", []


def forgets_the_number(book: Book) -> None:
    a = button(book, "SCR-008.save_change")
    a.leads_to, a.hands_over = "SCR-007", []


def other_spelling(book: Book) -> None:
    button(book, "SCR-007.done").sends[0].name = "taskId"


def reads_shared_state_anew(book: Book) -> None:
    button(book, "SCR-007.done").reloads = ["me", "getTask.title"]


def typed_into_a_thing(book: Book) -> None:
    row = Input(id="SCR-007.remark", what="a remark", required=False, writes="Task.note")
    sheet(book, "SCR-007").inputs.append(row)


def numbers_to_nowhere(book: Book) -> None:
    works = sheet(book, "SCR-007")
    works.parts[0].rules, works.parts[0].modes = ["RUL-999"], ["as_a_guest"]
    works.parts[1].in_place_of = "SCR-007.gone"
    works.reader_order.append("SCR-007.gone")
    works.tests.append(
        sc.Test(id=works.tests[0].id, given="g", when="w", then="t", rules=["RUL-999"])
    )
    book.paths[0].steps[0].action = f"{book.paths[0].steps[0].screen}.gone"


MENDED = (two_writes, device_token, device_token_not_sent, lock_time, value_of_a_thing, inside_a_list, opens_itself,
          forgets_the_number, other_spelling, reads_shared_state_anew, typed_into_a_thing, numbers_to_nowhere)  # fmt: skip


# ------------------------------------------------------------------------------------------- what only a writer can mend
def no_such_call(book: Book) -> None:
    button(book, "SCR-007.done").operation = "finishEverything"


def no_such_value(book: Book) -> None:
    sheet(book, "SCR-007").parts[0].sources = ["getTask.weather"]


def not_taken(book: Book) -> None:
    button(book, "SCR-007.done").sends.append(Send(name="mood", comes_from="fixed"))


def no_such_screen(book: Book) -> None:
    button(book, "SCR-007.done").leads_to = "SCR-099"


def word_of_the_language(book: Book) -> None:
    book.things[0].fields[2].name = "class"


def no_such_component(book: Book) -> None:
    book.looks_of("SCR-007").layouts[0].zones[0].parts[0].component = "Nothing"


ASKED = (no_such_call, no_such_value, not_taken, no_such_screen, word_of_the_language, no_such_component)  # fmt: skip


# ------------------------------------------------------------------------------------------------------------ both sides
def put(folder: Path, book: Book, *, whole: bool = False) -> str:
    """The harness reads the records and the start page; printing every page each time would take minutes."""
    start = EXAMPLE / "book/START.md"
    files = {RECORDS_FILE: dumps(book), start.name: start.read_text(encoding="utf-8")}
    if whole:
        files, _ = render_book(book)
    for name, text in files.items():
        path = folder / "book" / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")
    (folder / "run.json").write_text(json.dumps({"package_hash": book_hash(files)}))
    return str(folder)


def refused(work: Path, *runs: str) -> dict[str, list[str]]:
    """What the harness would stop at; the hash counts too."""
    script = Path(__file__).with_name("book_intake.mjs")
    got = subprocess.run([str(NODE), str(script), str(work), *runs], capture_output=True, text=True, timeout=300)  # fmt: skip
    assert got.returncode == 0, got.stderr[-2000:]
    return json.loads(got.stdout)


def example(*faults: Callable[[Book], None]) -> Book:
    book = load(EXAMPLE / "book/records.json")
    for f in faults:
        f(book)
    return book


def test_what_code_mends_is_refused_before_and_accepted_after(tmp_path: Path) -> None:
    before, after = {}, {}
    for fault in MENDED:
        book = example(fault)
        before[fault.__name__] = put(tmp_path / f"{fault.__name__}-before", book)
        assert intake_problems(book) or fault is numbers_to_nowhere, fault.__name__
        fit_for_builder(book)
        once = book.model_dump_json()
        fit_for_builder(book)
        assert book.model_dump_json() == once, f"{fault.__name__}: a second time changes more"
        assert intake_problems(book) == [], fault.__name__
        after[fault.__name__] = put(tmp_path / f"{fault.__name__}-after", book)
    together = example(*MENDED)
    fit_for_builder(together)
    after["together"] = put(tmp_path / "together", together, whole=True)
    said = refused(tmp_path / "work", *before.values(), *after.values())
    assert [n for n, run in before.items() if not said[run]] == []
    assert {n: said[run] for n, run in after.items() if said[run]} == {}


def test_what_only_a_writer_can_mend_stays_refused_and_is_asked(tmp_path: Path) -> None:
    runs = {}
    for fault in ASKED:
        book = example(fault)
        fit_for_builder(book)
        found = intake_problems(book)
        assert found and all(f.order for f in found), fault.__name__
        runs[fault.__name__] = put(tmp_path / fault.__name__, book)
    said = refused(tmp_path / "work", *runs.values())
    assert [n for n, run in runs.items() if not said[run]] == []


def test_a_practice_run_from_the_package_of_compass_is_accepted(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:  # fmt: skip
    """Sort to second yes as the service does it, with the hash it stores itself."""
    monkeypatch.setenv("SPEC_DATA_DIR", str(tmp_path / "data"))
    got = run_to_end(compass_path=PACKAGE, offline=True)
    run = str(got["run_dir"] if isinstance(got, dict) else got.run_dir)
    assert refused(tmp_path / "work", run) == {run: []}
