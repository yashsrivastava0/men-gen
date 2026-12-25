"""The printer, the portions and check 19, on Appendix A (the fixture) and on copies of its one full screen."""

from __future__ import annotations

import json
from pathlib import Path

from mde_spec_core.book import Book, CheckInput, PackageLine, dumps, limits, load
from mde_spec_core.book.checks import run_checks
from mde_spec_core.book.plan import PLAN_FILE, build_plan, portion, portion_files
from mde_spec_core.book.print_common import bundled, cell, clean
from mde_spec_core.book.print_looks import layouts_md
from mde_spec_core.book.printer import print_book
from mde_spec_core.book.texts import texts_of, with_words
from mde_spec_core.book.works import Decision, SharedField
from mde_spec_core.render import TokenCounter

APPENDIX = Path(__file__).parents[1] / "fixtures" / "book" / "appendix-a.json"
_WORDS = ("text", "what", "does", "decision", "means", "happens", "case", "idea", "label", "name",
          "title", "job", "then", "says", "question", "kept", "moment")  # fmt: skip


def appendix() -> Book:
    return load(APPENDIX)


def printed(book: Book) -> tuple[dict[str, str], dict]:
    files = print_book(book)
    plan = build_plan(book, files)
    files[PLAN_FILE] = json.dumps(plan)
    return files, plan


def check(book: Book, files: dict[str, str], plan: dict, **lim: int) -> list:
    changed = limits().model_copy(update=lim)
    return run_checks(CheckInput(book=book, limits=changed, files=files, plan=plan), only=(19,))


def test_the_same_records_give_the_same_bytes_and_every_record_leaves_a_trace() -> None:
    book = appendix()
    files, _ = printed(book)
    assert printed(appendix())[0] == files
    text = "\n".join(t for p, t in files.items() if p not in ("records.json", PLAN_FILE))
    for number, rec in book.ids().items():
        if isinstance(rec, PackageLine):
            continue
        values = [number] + [v for k in _WORDS if isinstance(v := getattr(rec, k, ""), str) and v]
        assert any(clean(v) in text or cell(v) in text for v in values), number


def test_the_full_screen_reads_like_appendix_a() -> None:
    files, _ = printed(appendix())
    sheet = files["works/screens/SCR-003.md"]
    for wanted in (
        "**Route:** `/order/check`, name `order_check`",
        "## Modes",
        "`basket`",
        "## What it shows, most important first",
        "- `checkOrder` POST /orders/check",
        "- `getMyOrder` GET",
        "### Send order (`SCR-003.send_order`)",
        "- **Never sends:**",
        "- **The answer got lost:**",
        "| `bread_gone` |",
        "## States and special cases",
        "## For everybody",
        "## Read aloud in this order",
        "## Done when",
        "**RUL-061**",
        "**CHK-003**",
    ):
        assert wanted in sheet, wanted
    assert "<" not in sheet.replace("&lt;", "")
    layouts = files["looks/screens/SCR-003.md"]
    assert layouts.count("## Layout ") == 3 and "SCR-003.B.svg" in layouts
    assert {f"looks/screens/SCR-003.{x}.svg" for x in "ABC"} <= set(files)
    assert "#134925" in files["looks/look-1.tokens.json"]


def test_sheets_and_words_say_the_same_and_the_records_keep_the_draft() -> None:
    book = appendix()
    button = next(a for w in book.works for a in w.actions if a.id == "SCR-003.send_order")
    drafts = texts_of(book)
    key = next(w.key for w in drafts if w.where == button.id and w.text == button.label)
    book.words = [
        w.model_copy(update={"text": "Send it now"}) if w.key == key else w for w in drafts
    ]
    files, plan = printed(book)
    assert json.loads(files["words/en.json"])[key] == "Send it now"
    sheet = files["works/screens/SCR-003.md"]
    assert "### Send it now" in sheet and "### Send order" not in sheet
    assert "Send order" in files["records.json"] and button.label == "Send order"
    assert with_words(with_words(book)) == with_words(book)
    builder = next(w["id"] for w in plan["workers"] if "SCR-003" in w["screens"])
    assert "### Send it now" in portion(plan, files, builder)
    assert not check(book, files, plan)


def test_after_the_yes_only_the_chosen_look_is_printed() -> None:
    book = appendix()
    two = book.looks[0].model_copy(update={"number": 2, "recommended": False, "name": "Other"})
    book.looks.append(two)
    before = print_book(book)
    assert {"looks/look-1.md", "looks/look-2.md"} <= set(before)
    book.meta.chosen_look, book.meta.look_chosen_by = 2, "user"
    after = print_book(book)
    assert "looks/look-2.md" in after and "looks/look-1.md" not in after
    assert "**Chosen look:** 2 (by the user)" in after["START.md"]


def test_an_empty_book_prints_and_says_nothing_empty() -> None:
    files, plan = printed(Book())
    assert {"START.md", "records.json"} <= set(files)
    assert all("| |" not in t for p, t in files.items() if p.endswith(".md"))
    assert check(Book(), files, plan) == []


def test_every_portion_fits_and_check_19_is_quiet_on_appendix_a() -> None:
    book = appendix()
    files, plan = printed(book)
    assert check(book, files, plan) == [] and plan["findings"] == []
    counter = TokenCounter(limits().chars_per_token)
    for worker in plan["workers"]:
        text = portion(plan, files, worker["id"])
        assert counter.count(text) == worker["tokens"] <= limits().portion_tokens_max
    built = [s for w in plan["workers"] for s in w["screens"]]
    assert sorted(built) == sorted(b.id for b in book.briefs)


def test_a_part_of_a_file_is_printed_from_the_records() -> None:
    files, plan = printed(appendix())
    read = [{"file": "works/global/navigation.md", "only": ["SCR-003"]}]
    plan["workers"] = [{"id": "W", "read": read}]
    text = portion(plan, files, "W")
    assert "`order_check`" in text and "`my_orders`" not in text


def test_a_rule_named_by_its_number_is_written_out_on_the_sheet() -> None:
    book = appendix()
    named = book.rules[0].model_copy(
        update={"id": "RUL-030", "text": "One phone only.", "screens": []}
    )
    book.rules.append(named)
    assert "**RUL-030** One phone only." in print_book(book)["works/screens/SCR-003.md"]


def test_check_19_finds_the_faults() -> None:
    book = appendix()
    files, plan = printed(book)
    found = check(book, files, plan, portion_tokens_max=2000)
    assert any("fit" in f.what for f in found)

    unexplained = json.loads(files[PLAN_FILE])
    for worker in unexplained["workers"]:
        worker["read"] = [r for r in worker["read"] if r["file"] != "looks/components.md"]
    lost = {f.what[:7] for f in check(book, files, unexplained) if "does not explain" in f.what}
    assert lost == {w.id for w in book.works if any(s.id == w.id for s in book.screen_looks)}

    nobody = {**plan, "background": [x for x in plan["background"] if x["file"] != "records.json"]}
    assert [f.where for f in check(book, files, nobody)] == ["records.json"]

    missing = json.loads(files[PLAN_FILE])
    missing["workers"] = [w for w in missing["workers"] if not w["screens"]]
    assert any("No worker builds" in f.what for f in check(book, files, missing))


def test_a_screen_too_big_alone_is_built_in_two_steps_and_loses_nothing() -> None:
    """First what stands there and how it looks, then what happens, with the whole sheet."""
    book = appendix()
    files = print_book(book)
    most = limits().portion_tokens_max

    def of_screen(top: int) -> tuple[dict, list[dict]]:
        plan = build_plan(book, files, limits().model_copy(update={"portion_tokens_max": top}))
        return plan, [w for w in plan["workers"] if "SCR-003" in w["screens"]]

    while (alone := of_screen(most)[1])[0]["screens"] != ["SCR-003"]:
        most = alone[0]["tokens"] - 1
    assert len(alone) == 1 and "step" not in alone[0]
    plan, (shows, does) = of_screen(alone[0]["tokens"] - 1)
    assert (shows["step"], does["step"]) == ("shows", "does") and not plan["findings"]
    assert "left_out" not in shows and "left_out" not in does
    assert {r["file"] for r in alone[0]["read"]} == {r["file"] for w in (shows, does) for r in w["read"]}  # fmt: skip
    looks = [r["file"] for r in does["read"] if r["file"].startswith("looks/")]
    assert not looks and "looks/screens/SCR-003.md" in [r["file"] for r in shows["read"]]
    sheet = {r["file"]: r for r in does["read"]}["works/screens/SCR-003.md"]
    assert "only" not in sheet  # the second step reads the whole sheet
    first = portion(plan, files, shows["id"])
    w = next(w for w in book.works if w.id == "SCR-003")
    for p in w.parts:
        assert f"| `{p.id.partition('.')[2]}` |" in first
    for a in w.actions:
        assert f"- `{a.id.partition('.')[2]}` “" in first
    assert "## Server calls" not in first and "## Done when" not in first
    assert not [f for f in check(book, files, plan) if "explain" in f.what]


def test_a_step_that_is_still_too_big_says_what_it_leaves_out() -> None:
    book = appendix()
    files = print_book(book)
    small = limits().model_copy(update={"portion_tokens_max": 6000})
    plan = build_plan(book, files, small)
    assert any("SCR-003" in x for x in plan["findings"])
    shows, does = (w for w in plan["workers"] if w["screens"] == ["SCR-003"])
    assert shows["left_out"] and does["left_out"] == ["paths", "what stands there"]
    second = portion(plan, files, does["id"]).partition("===== works/screens/SCR-003.md")[2]
    second = second.partition("\n===== ")[0]
    w = next(w for w in book.works if w.id == "SCR-003")
    whole = files["works/screens/SCR-003.md"]
    for (
        p
    ) in w.parts:  # built by the first step: here only its name, so that a sentence can speak of it
        assert f"- `{p.id.partition('.')[2]}`" in second and f"| `{p.id.partition('.')[2]}` |" not in second  # fmt: skip
    for title in ("Server calls", "Buttons", "States and special cases", "Rules that count here", "Done when"):  # fmt: skip
        assert whole.partition(f"## {title}\n")[2].partition("\n## ")[0] in second


def many(screens: int) -> Book:
    """``screens`` copies of the full screen of Appendix A, each with its own numbers."""
    book = appendix()
    text = dumps(book)
    full = json.loads(text)
    work, looks = full["works"][0], full["screen_looks"][0]
    brief = next(b for b in full["briefs"] if b["id"] == "SCR-003")
    route = next(r for r in full["routes"] if r["id"] == "SCR-003")
    full.update(works=[], screen_looks=[], briefs=[], routes=[], paths=[])
    for n in range(1, screens + 1):
        new = f"SCR-{100 + n}"
        for part, one in (("works", work), ("screen_looks", looks), ("briefs", brief), ("routes", route)):  # fmt: skip
            copy = json.loads(json.dumps(one).replace("SCR-003", new))
            if part == "routes":
                copy["name"] = f"order_check_{n}"
            full[part].append(copy)
    return Book.model_validate(full)


def test_portions_for_many_full_screens() -> None:
    for screens, fewest in ((20, 5), (30, 8), (60, 15)):
        book = many(screens)
        files, plan = printed(book)
        groups = [w for w in plan["workers"] if w["screens"]]
        assert check(book, files, plan) == [] and len(groups) >= fewest
        assert max(w["tokens"] for w in plan["workers"]) <= limits().portion_tokens_max


def test_a_screen_nobody_wrote_still_says_what_the_package_asks() -> None:
    book = appendix()
    book.works, book.briefs[2].facts = [], []
    sheet = print_book(book)["works/screens/SCR-003.md"]
    assert "This sheet was not written" in sheet and "Send order:" in sheet


def test_a_sheet_says_a_thing_once() -> None:
    """Rows that end the same share one line, a call lists what stands in a list once, a decision a row rests on is not
    told again, and an example is left out where a test checks the rule."""
    book = appendix()
    works = book.work("SCR-003")
    button = next(a for a in works.actions if a.id == "SCR-003.send_order")
    for f in button.failures:
        f.kept = "All breads."
    decided = Decision(id="DEC-501", question="Which first?", decision="The older one.", reason="Fair.", about=["SCR-003"], decided_in="screens")  # fmt: skip
    book.decisions.append(decided)
    before = print_book(book)["works/screens/SCR-003.md"]
    assert "It fails. Kept, unless the row says otherwise: All breads." in before
    assert before.count("All breads.") == 1 and ".." not in before.replace("...", "")
    assert "**DEC-501** (D) Which first? The older one." in before and "Fair." not in before
    works.parts[0].from_lines.append("DEC-501")
    after = print_book(book)["works/screens/SCR-003.md"]
    assert "Already in the rows above: DEC-501." in after and "The older one." not in after


def test_a_worker_of_screens_does_not_read_what_the_foundation_built() -> None:
    files, plan = printed(appendix())
    first = {r["file"] for w in plan["workers"] if not w["screens"] for r in w["read"]}
    later = {r["file"] for w in plan["workers"] if w["screens"] for r in w["read"]}
    whole = {"works/global/contract.yaml", "works/global/shared-state.md"}
    assert whole <= first and not whole & later
    builder = next(w for w in plan["workers"] if "SCR-003" in w["screens"])
    text = portion(plan, files, builder["id"])
    assert "# Where one can go from here" in text and "(for one screen;" in text
    assert "#134925" not in text  # the theme holds the colour values
    ready = portion_files(appendix(), plan, files)
    assert ready[builder["text"]] == text and len(ready) == len(plan["workers"])


def test_a_layout_only_begins_a_long_sentence_the_sheet_has_in_full() -> None:
    """The drawing for the user keeps it whole; what stands nowhere else is never cut."""
    from mde_spec_core.book.print_looks import _begun

    said = "there is no internet. your breads stay here. please touch it again when the internet is back."
    long = "There is no internet. Your breads stay here. Please touch it again when the internet is back."
    assert _begun(f"“{long}”", said) == "“There is no internet. …”"
    assert _begun(f"Send order; {long}", said) == "Send order; “There is no internet. …”"
    assert _begun(long, "") == long and _begun("Yes, send it", "yes, send it") == "Yes, send it"


def test_what_the_package_says_about_the_app_reads_as_a_list() -> None:
    said = {"origin": "said"}
    book = Book.model_validate(
        {
            "meta": {"name": "Shelf"},
            "app": [
                {"id": "APP.1", "topic": "place", "text": "One stairwell.", "origin": "open", "stand_in": "One stairwell."},
                {"id": "APP.2", "topic": "follows", "text": "Nobody pays.", **said},
                {"id": "APP.3", "topic": "follows", "text": "Things come back.", **said},
            ],
            "people": [{"id": "ROL-001", "name": "Neighbour", "lines": [{"id": "ROL-001.1", "topic": "never_sees", "text": "Phone numbers.", **said}]}],
        }
    )  # fmt: skip
    app = print_book(book)["works/global/app.md"]
    assert (
        "- **Place:** One stairwell. (O: this counts until it is answered)" in app
    )  # not the same sentence twice
    assert "- **Follows:**\n  - Nobody pays. (S)\n  - Things come back. (S)" in app
    assert "- **Never sees:** Phone numbers. (S)" in app


def test_whoever_builds_a_screen_reads_the_conventions_and_not_the_order_of_building() -> None:
    files, plan = printed(appendix())
    whole = files["START.md"]
    of_a_screen = portion(plan, files, next(w["id"] for w in plan["workers"] if w["job"] == "screens"))  # fmt: skip
    assert "`openedFrom()`" in whole and "`openedFrom()`" in of_a_screen
    assert "## Order of building" in whole and "## Order of building" not in of_a_screen


def test_a_sheet_describes_a_state_it_names_only_in_a_sentence() -> None:
    book = appendix()
    state = book.shared[0].model_copy(update={"name": "arrival_note", "means": "why one is here"})
    book.shared.append(state)
    assert "`arrival_note`" not in print_book(book)["works/screens/SCR-003.md"]
    book.work("SCR-003").actions[0].answer_lost = "The sentence goes into arrival_note."
    assert "- `arrival_note`: why one is here." in print_book(book)["works/screens/SCR-003.md"]


def test_two_screens_read_one_remembered_value_alike() -> None:
    """Two builders took one number for two things, because only one of the sheets said what it holds."""
    book = appendix()
    state = book.shared[0]
    fields = [
        SharedField(name="breads", type="list", many=True, refers_to="Order", means="one row each"),
        SharedField(name="who_sent", type="choice", means="customer or helper"),
        SharedField(name="tried_at", type="moment", means="when it was touched"),
    ]  # fmt: skip
    book.shared.append(state.model_copy(update={"name": "sent_copy", "fields": fields}))
    book.work("SCR-003").actions[0].answer_lost = "sent_copy.tried_at stays, sent_copy.breads too."
    told = Decision(id="DEC-901", question="When is tried_at emptied?", decision="After an answer.", about=["SCR-009"], decided_in="screens", origin="decided", reason="x")  # fmt: skip
    other = told.model_copy(update={"id": "DEC-902", "question": "Who says it?", "decision": "SCR-009 writes tried_at."})  # fmt: skip
    everybody = told.model_copy(update={"id": "DEC-903", "about": ["EVW"], "question": "Whose clock?"})  # fmt: skip
    book.decisions += [told, other, everybody]
    files = print_book(book)
    sheet = files["works/screens/SCR-003.md"]
    assert "`breads` (list of `Order`: one row each), `tried_at` (moment: when it was touched)" in sheet  # fmt: skip
    assert "not named on this sheet: `who_sent` (choice: customer or helper)" in sheet
    assert "Of a row of `Order` this sheet needs: " in sheet
    assert "DEC-901" in sheet and "DEC-902" not in sheet and "DEC-903" not in sheet
    assert "- **DEC-903** Whose clock? After an answer." in files["works/global/behaviour.md"]


def test_no_layout_is_the_default_and_the_others_are_told_in_short() -> None:
    book = appendix()
    looks = book.looks_of("SCR-003")
    first, other = looks.layouts[0], looks.layouts[1]
    whole = layouts_md(book, looks)
    assert "recommended" not in whole and "Other ways to arrange it" not in whole
    short = layouts_md(book, looks, [first.id[-1]])
    assert f"## Layout {first.id[-1]}: {first.name}" in short
    assert f"## Layout {other.id[-1]}:" not in short and f"- **{other.name}** {other.idea}" in short


def test_names_with_the_same_beginning_are_written_once() -> None:
    """The largest sheet did not fit into one portion, and a third of its table was the same beginning said again."""
    names = ["order.lines.name", "me.id", "order.lines.price", "order", "order.day", "me.id", ""]
    assert bundled(names) == "order.lines.{name, price}, me.id, order, order.day"
    assert bundled(["order.day", "order", "order.name"]) == "order, order.{day, name}"
    assert bundled(["total"]) == "total" and bundled([]) == ""
