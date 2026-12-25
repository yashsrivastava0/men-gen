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
out({ updateShown, posts: posts(v.log).filter(([url]) => !url.endsWith("/preview")) });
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


COST = """
const COST = (extra) => Object.assign({ mode: "live", rerun: true, estimate: { low_micros: 210000, high_micros: 640000 }, remaining_micros: 3200000, live: { allowed: true, blocked: null } }, extra || {});
const tick = async (extra) => {
  const v = await open(extra);
  await byFk(v.box, "offer-OFF-01").change(true);
  await settle();
  return { text: flat(v.box), off: "disabled" in byFk(v.box, "update").attrs, asked: posts(v.log).filter(([url]) => url.endsWith("/changes/preview")).length };
};
"""


def test_the_cost_of_a_change_and_what_is_left_stand_beside_the_button() -> None:
    r = run(
        COST
        + """
const at = "POST /api/runs/run_01/changes/preview";
const no = { allowed: false, blocked: { code: "refused_estimate", message: "This change could cost up to USD 0.64, but only USD 0.30 is left for this run.", fix: "Change less at once, or approve the book as it is." } };
out({ fits: await tick({ [at]: COST() }), refused: await tick({ [at]: COST({ live: no, refused: true }) }), offline: await tick({ [at]: COST({ mode: "offline" }) }), unknown: await tick({}) });
"""
    )
    assert "costs USD 0.21 to 0.64. USD 3.20 is left for this run." in r["fits"]["text"]
    assert r["fits"]["off"] is False and r["fits"]["asked"] == 1
    assert "only USD 0.30 is left for this run. Change less at once" in r["refused"]["text"]
    assert r["refused"]["off"] is True
    assert "costs nothing" in r["offline"]["text"] and r["offline"]["off"] is False
    assert r["unknown"]["off"] is False  # the agent refuses by itself when the change is sent


def test_a_change_that_stopped_can_go_on_or_be_taken_back() -> None:
    r = run(
        """
let status = "awaiting_g2";
const stopped = () => ({ status, book: true, can_take_back: status === "partial" });
const at = "/api/runs/run_01";
const v = await open({
  ["GET " + at]: stopped,
  ["GET " + at + "/views/looks"]: () => PAGE(stopped()),
  ["POST " + at + "/changes"]: () => { status = "partial"; return { rerun: true }; },
  ["POST " + at + "/resume"]: () => { status = "partial"; return {}; },
  ["POST " + at + "/take-back"]: () => { status = "awaiting_g2"; return {}; },
});
const said = [];
v.ctx.announce = (t) => said.push(t);
const before = !!byFk(v.box, "take-back");
await byFk(v.box, "offer-OFF-01").change(true);
await byFk(v.box, "update").click();
await until(() => byFk(v.box, "take-back"));
const text = flat(v.box);
const yesOff = "disabled" in byFk(v.box, "yes").attrs;
await byFk(v.box, "go-on").click();
await until(() => byFk(v.box, "take-back"));
await byFk(v.box, "take-back").click();
await until(() => !byFk(v.box, "take-back"));
out({ before, text, yesOff, yes: "disabled" in byFk(v.box, "yes").attrs, said, posts: posts(v.log).map(([url]) => url.split("/").pop()) });
"""
    )
    assert r["before"] is False and r["yesOff"] is True and r["yes"] is False
    assert "waits for your yes again. It costs nothing." in r["text"]
    assert r["posts"] == ["preview", "changes", "resume", "take-back"]
    assert r["said"] == ["The change stopped before the new plan was finished."] * 2 + [
        "The change is taken back. The plan waits for your yes."
    ]


def test_a_page_opened_while_the_book_is_written_again_waits_for_it() -> None:
    r = run(
        """
let left = 3; // the page itself, and twice while it waits
const status = () => (left > 0 ? "running" : "awaiting_g2");
const v = await open({
  "GET /api/runs/run_01": () => { left--; return { status: status(), book: true }; },
  "GET /api/runs/run_01/views/looks": () => PAGE({ status: status() }),
});
const said = await until(() => flat(v.box).includes("being written again"));
await until(() => !("disabled" in byFk(v.box, "yes").attrs), 5000);
out({ said, off: "disabled" in byFk(v.box, "yes").attrs });
"""
    )
    assert r == {"said": True, "off": False}


def test_the_run_page_offers_to_take_a_stopped_change_back() -> None:
    r = views.node(
        """
let status = "running";
const snap = () => ({ run_id: "run_01", book: true, offline: true, status, can_take_back: status === "partial", last_seq: 2 });
const v = await mountView("run", { name: "run", id: "run_01" }, {
  "GET /api/runs/run_01": snap,
  "GET /api/runs/run_01/events": () => { if (status === "running") { status = "partial"; return { __stream: [frame(ev(1, "run.started")), frame(ev(2, "run.partial", { reason: "stop" }))] }; } return { __stream: [frame(ev(3, "gate.opened", { gate: "g2", taken_back: true }))] }; },
  "POST /api/runs/run_01/take-back": () => { status = "awaiting_g2"; return {}; },
});
await until(() => byFk(v.box, "take-back"));
const shown = flat(v.box);
await byFk(v.box, "take-back").click();
await until(() => !byFk(v.box, "take-back"));
out({ shown, after: flat(v.box), posts: posts(v.log).map(([url]) => url) });
v.handle.unmount();
"""
    )
    assert "Take the change back" in r["shown"]
    assert r["posts"] == ["/api/runs/run_01/take-back"]
    assert "Review the spec (G2)" in r["after"]
