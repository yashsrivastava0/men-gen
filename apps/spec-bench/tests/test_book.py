"""The review of a build book, drawn under Node against scripted answers: sheets, the trail, the second yes."""

from __future__ import annotations

import importlib.util
from pathlib import Path
from typing import Any

import pytest

_spec = importlib.util.spec_from_file_location(
    "bench_views", Path(__file__).with_name("test_views.py")
)
assert _spec and _spec.loader
views = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(views)
pytestmark = pytest.mark.skipif(views.NODE is None, reason="node is not installed")

DATA = """
const HASH = "a".repeat(64);
const LOOK = (n) => ({ number: n, name: n === 1 ? "<img src=x onerror=alert(1)>" : "Look " + n, sentence: "One sentence.", recommended: n === 2,
  colours: [{ role: "main", light: "#134925", dark: "#8FCB9F" }, { role: "ground", light: "url(x)", dark: "red" }],
  typefaces: [{ name: "pair", families: ["system"] }], spoilers: [],
  drawing: n === 3 ? "https://evil.example/x.svg" : "/api/runs/run_01/drawings/SCR-001.A.svg?look=" + n });
const PAGE = (extra) => Object.assign({ status: "awaiting_g2", content_hash: HASH, looks: [LOOK(1), LOOK(2), LOOK(3)], recommended_look: 2,
  will_be_built: ["One machine."], differs: [], offers: [{ id: "OFF-01", title: "Reminder", what: "Before.", taken: false }],
  open_points: [{ id: "CHK-001", question: "How far ahead?", options: [{ text: "A week", changes: "a list" }], stand_in: "Tomorrow" }],
  answered: [], holes: [{ text: "One thing is open.", code: "B-01", count: 1, details: [{ where: "SCR-001", text: "not written" }] }] }, extra || {});
const FILES = ["START.md", "works/screens/SCR-001.md", "works/paths/FLW-001.md", "looks/look-1.md", "words/en.json", "build/plan.json", "looks/screens/SCR-001.A.svg"];
const routes = (extra) => Object.assign({
  "GET /api/runs/run_01": { status: "awaiting_g2", book: true },
  "GET /api/runs/run_01/views/g2": {},
  "GET /api/runs/run_01/views/looks": PAGE(),
  "GET /api/runs/run_01/pack/tree": { files: FILES.map((path) => ({ path })) },
  "GET /api/runs/run_01/pack/file": { __text: "# Free times\\nSee RUL-001.send here\\n\\n<script>x</script>" },
}, extra || {});
const open = async (extra) => {
  const v = await mountView("g2", { name: "g2", id: "run_01" }, routes(extra));
  await until(() => byFk(v.box, "yes"));
  return v;
};
const imgs = (box) => all(box, (n) => n.tag === "img").map((n) => n.attrs.src);
"""


def run(body: str) -> Any:
    return views.node(DATA + body)


def test_a_book_run_shows_the_second_yes_and_loads_only_its_own_drawings() -> None:
    r = run(
        """
const v = await open();
out({ text: flat(v.box), imgs: imgs(v.box), rects: all(v.box, (n) => n.tag === "rect").map((n) => n.attrs.fill),
      tags: all(v.box, (n) => n.tag === "script").length, checked: "checked" in byFk(v.box, "look-2").attrs, yes: flat(byFk(v.box, "yes")) });
"""
    )
    assert r["imgs"] == [f"/api/runs/run_01/drawings/SCR-001.A.svg?look={n}" for n in (1, 2)]
    assert r["rects"] == ["#134925"] * 3 and r["tags"] == 0
    assert "<img src=x onerror=alert(1)>" in r["text"]  # as words, never as an element
    assert r["checked"] is True and r["yes"].endswith("look 2")
    for words in ("No drawing.", "Reminder", "How far ahead?", "One thing is open.", "not written"):
        assert words in r["text"], words


def test_choices_are_sent_as_a_change_and_the_yes_carries_the_look() -> None:
    r = run(
        """
let done = false;
const v = await open({ "POST /api/runs/run_01/changes": () => { done = true; return { rerun: true }; }, "POST /api/runs/run_01/g2": {} });
await byFk(v.box, "offer-OFF-01").change(true);
await byFk(v.box, "CHK-001-0").change();
const updateShown = !!byFk(v.box, "update") && !byFk(v.box, "yes");
await byFk(v.box, "update").click();
await until(() => done && byFk(v.box, "yes"));
await byFk(v.box, "look-3").change();
await byFk(v.box, "yes").click();
out({ updateShown, posts: posts(v.log) });
"""
    )
    assert r["updateShown"] is True
    hashed = "a" * 64
    assert r["posts"] == [
        ["/api/runs/run_01/changes", {"content_hash": hashed, "offers": {"OFF-01": True}, "answers": {"CHK-001": "A week"}, "look": 2}],
        ["/api/runs/run_01/g2", {"decision": "approve", "content_hash": hashed, "look": 3}],
    ]  # fmt: skip


def test_an_old_hash_is_said_and_the_newer_page_is_shown() -> None:
    r = run(
        """
let asked = 0;
const v = await open({
  "GET /api/runs/run_01/views/looks": () => PAGE(asked ? { content_hash: "b".repeat(64) } : {}),
  "POST /api/runs/run_01/g2": () => { asked++; return { __status: 409, body: { error: { code: "conflict", message: "The book changed since you looked at it." } } }; },
});
await byFk(v.box, "yes").click();
await until(() => flat(v.box).includes("bbbbbbbb"));
out({ text: flat(v.box) });
"""
    )
    assert (
        "The book changed since you looked at it." in r["text"] and "Version bbbbbbbb" in r["text"]
    )


def test_the_page_holds_up_with_nothing() -> None:
    r = run(
        """
const v = await open({ "GET /api/runs/run_01/views/looks": { status: "awaiting_g2", content_hash: HASH } });
out({ text: flat(v.box), yes: flat(byFk(v.box, "yes")) });
"""
    )
    assert "This book has no looks." in r["text"] and "No offers." in r["text"]
    assert r["yes"] == "Yes: build it"


def test_a_line_of_a_sheet_asks_why_and_the_run_is_shown_as_a_tree() -> None:
    r = run(
        """
const v = await open({ "GET /api/runs/run_01/views/why": (init, url) => ({ text: "because " + url.split("number=")[1] }), "GET /api/runs/run_01/views/trace": { text: "run\\n  step" } });
await until(() => byFk(v.box, "sheet-works/screens/SCR-001.md"));
await byFk(v.box, "sheet-works/screens/SCR-001.md").click();
await until(() => byFk(v.box, "calls"));
const line = byClass(v.box, "book-line").find((n) => flat(n).includes("RUL-001"));
await line.click();
await until(() => flat(v.box).includes("because"));
const why = flat(v.box).includes("because RUL-001.send");
await byFk(v.box, "calls").click();
await until(() => flat(v.box).includes("because SCR-001"));
await byFk(v.box, "book-trace").click();
await until(() => flat(v.box).includes("run step"));
out({ why, sheets: all(v.box, (n) => n.tag === "summary").map(flat), svgListed: flat(v.box).includes("SCR-001.A.svg") });
"""
    )
    assert r["why"] is True and r["svgListed"] is False
    assert [s.split(" ")[0] for s in r["sheets"][:6]] == [
        "Start",
        "Works",
        "Paths",
        "Looks",
        "Words",
        "Plan",
    ]


def test_without_the_trail_addresses_the_page_says_what_to_do() -> None:
    r = run(
        """
const v = await open();
await byFk(v.box, "book-trace").click();
await until(() => flat(v.box).includes("In a terminal"));
out({ text: flat(v.box) });
"""
    )
    assert "python -m mde_spec_agent book why run_01" in r["text"]
