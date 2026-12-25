"""The lane as a whole: every call is registered with a portable schema, no vendor and no kind of app in it, the order of the
steps, the estimate, whole offline runs, resume, the limit of 60 screens, and the old way unchanged."""

from __future__ import annotations

import json
import re
from pathlib import Path

import pytest

from evals.spec_book import mock_inputs
from mde_compass_intake.book_package import read_book_package
from mde_llm_gateway.render import PromptRenderer
from mde_spec_agent.calls.registry import all_calls, all_steps
from mde_spec_agent.lanes import book as lane
from mde_spec_agent.lanes.book.step_connect import repairs
from mde_spec_agent.run.pipeline import BOOK_LAYOUT
from mde_spec_agent.service import BadRequest
from mde_spec_agent.views.book_estimate import book_calls, book_estimate
from mde_spec_core.book import loads
from mde_spec_core.book.trace import read_trace
from mde_spec_core.callkit.schema_check import analyse_model, check_all
from mde_spec_core.profiles import load_profiles

LANE = Path(lane.__file__).parent
CORE = Path(__file__).resolve().parents[4] / "packages/spec-core/src/mde_spec_core"
VENDORS = re.compile(r"openai|anthropic|claude|\bgpt|gemini|haiku|sonnet|\bopus|llama|mistral|qwen|deepseek", re.I)  # fmt: skip
# no word of any kind of app or country in code, prompts or data (the examples in prompts are of no kind of app)
KINDS = re.compile(
    r"\b(dating|bakery|bakeries|restaurants?|salon|fitness|gym|yoga|e-?commerce|marketplace|fintech|banking app|"
    r"delivery app|taxi|hotel|india|indian|germany|german|usa|american|brazil|japan)\b",
    re.I,
)


def test_every_call_and_step_is_registered():
    ids = [c.id for c in lane.CALLS]
    assert len(ids) == len(set(ids)) == 20 and all(i.startswith("spec.book.") for i in ids)
    assert set(ids) <= {c.id for c in all_calls()}
    in_layout = [n for names in BOOK_LAYOUT for n in names]
    assert sorted(in_layout) == sorted(lane.STEPS) and set(in_layout) <= set(all_steps())
    assert set(repairs()) <= {i.removeprefix("spec.book.") for i in ids}


@pytest.mark.parametrize("call", lane.CALLS, ids=lambda c: c.id)
def test_every_call_follows_the_rules(call):
    s = call.spec
    metrics, issues = analyse_model(s.output_model)
    assert issues == [] and metrics.depth <= 4 and metrics.nullable_fields <= 16
    assert check_all({call.id: s.output_model}, load_profiles()).ok
    assert s.route in ("fast", "standard", "deep") and not s.tools
    assert s.untrusted_inputs and set(s.untrusted_inputs) <= set(s.input_model.model_fields)
    for name in (s.system_template, s.user_template):
        assert (Path(s.template_root) / name).is_file()
    assert isinstance(
        call.fallback(s.input_model()), s.output_model
    )  # a baseline from nothing: empty, no crash


@pytest.mark.parametrize("folder", [LANE, CORE / "book"], ids=["lane", "core"])
def test_no_vendor_and_no_kind_of_app_in_code_prompts_or_data(folder: Path):
    files = [p for p in folder.rglob("*") if p.suffix in (".py", ".jinja", ".yaml")]
    files += [CORE / "data/book-limits.yaml", *CORE.glob("data/book-questions.yaml")]
    for p in files:
        text = p.read_text(encoding="utf-8")
        assert not VENDORS.search(text), p.name
        assert not KINDS.search(text), (p.name, KINDS.search(text))


def test_the_estimate_counts_every_call_and_grows_with_the_app(small):
    p = read_book_package(small["brief"])
    assert p is not None
    kinds = {c.id.rsplit(".", 1)[-1] for c in lane.CALLS}
    assert kinds <= set(book_calls(p))
    writer = load_profiles().get("weak-default")
    sizes = [book_estimate(p, writer, screens=n) for n in (20, 30, 60)]
    assert sizes[0]["total_calls"] < sizes[1]["total_calls"] < sizes[2]["total_calls"]
    one = book_estimate(p, writer, only=["SCR-001"])
    assert one["total_calls"] < book_estimate(p, writer)["total_calls"]


def test_an_offline_run_goes_from_start_to_approval(small, whole_run, research_file: Path):
    folder = whole_run(small, research_path=research_file)
    records = json.loads((folder / "book/records.json").read_text(encoding="utf-8"))
    assert records["schema"] == "spec.book.v1" and records["meta"]["label"] == "MOCK"
    assert not (folder / "pack").exists()
    steps = [x.name for x in read_trace(folder) if x.kind == "step"]
    assert sorted(steps) == sorted(lane.STEPS)
    numbers = json.loads((folder / "book-checks.json").read_text(encoding="utf-8"))["numbers"]
    events = [json.loads(x) for x in (folder / "events.jsonl").read_text(encoding="utf-8").splitlines()]  # fmt: skip
    told = [e["data"] for e in events if e["type"] == "validators.done"]
    assert told[-1]["blockers"] == sum(n["holes"] for n in numbers.values())
    assert told[-1]["warnings"] == sum(n["notes"] for n in numbers.values())


def test_the_same_input_gives_the_same_bytes(small, whole_run):
    one, two = whole_run(small, name="one"), whole_run(small, name="two")
    files = sorted(p.relative_to(one) for p in (one / "book").rglob("*") if p.is_file())
    assert files and all((one / f).read_bytes() == (two / f).read_bytes() for f in files)


def test_a_partial_book_says_so(small, whole_run):
    folder = whole_run(small, only=["SCR-001"])
    records = json.loads((folder / "book/records.json").read_text(encoding="utf-8"))
    assert records["meta"]["only"] == ["SCR-001"]


def test_sixty_screens_run_and_sixty_one_get_a_clear_message(whole_run):
    folder = whole_run(mock_inputs.big(60), name="sixty")
    assert (folder / "book/records.json").is_file()
    with pytest.raises(BadRequest, match="one build book holds at most 60"):
        whole_run(mock_inputs.big(61), name="more")


def test_the_switch_brings_the_old_way_back(small, whole_run, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("SPEC_BOOK", "off")
    folder = whole_run(small)
    assert (folder / "pack").is_dir() and not (folder / "book").exists()


@pytest.mark.parametrize("call", lane.CALLS, ids=lambda c: c.id)
def test_an_empty_input_shows_no_block_about_earlier_names(call):
    """The renderer wraps an empty untrusted text too, so ``{% if text %}`` is always true: templates ask for
    ``text|striptags|trim``."""
    render = PromptRenderer(max_untrusted_chars=120_000).render
    given = call.spec.input_model()
    assert "OTHER PARTS HOLD ON TO THESE NAMES" not in render(call.spec, given).user
    kept = given.model_copy(update={"already": "Item.taken_at"})
    prompt = render(call.spec, kept).user
    assert "OTHER PARTS HOLD ON TO THESE NAMES" in prompt and "Item.taken_at" in prompt


def test_the_package_of_the_other_agent_1_becomes_a_whole_book_too(whole_run):
    """Short numbers, a field per line, and agent 2's book for the same app (D-411): nothing falls back, the book speaks
    of long numbers only, and a screen may be named the short way."""
    root = Path(__file__).parents[4]
    tools = root / "packages/compass-intake/tests/fixtures/package/toolshelf-export.json"
    research = Path(__file__).parents[1] / "fixtures/book/research-book-by-agent-2.json"
    export = json.loads(tools.read_text(encoding="utf-8"))
    folder = whole_run(export, research_path=research, only=["S05"])
    book = loads((folder / "book" / "records.json").read_text(encoding="utf-8"))
    # the app has two languages, and the answer without a model translates nothing: that one call says so
    fell_back = [f.text for f in book.flags if f.code == "fallback"]
    assert all(x.startswith("spec.book.words ") for x in fell_back), fell_back
    assert book.meta.only == ["SCR-005"] and [w.id for w in book.works] == ["SCR-005"]
    assert len(book.lines) > 300 and not [x for x in book.lines if re.match(r"[A-Z]\d", x.id)]
    sheet = (folder / "book" / "works" / "screens" / "SCR-005.md").read_text(encoding="utf-8")
    assert not re.search(r"\b[SFPRTM]\d{2}\b", sheet)
