"""What the pack delivers to the builder (context audit 2026-12-22): one chosen look in full, a small theme in React
Native units, and the dated stack. Offline, code only."""

from __future__ import annotations

import json
import re

from mde_spec_core.direction import chosen_direction, mark_chosen
from mde_spec_core.graph import Direction, SpecGraph
from mde_spec_core.pack import assemble
from mde_spec_core.platform_data import default_capability_sheet
from mde_spec_core.render import TokenCounter
from mde_spec_core.synth import make_graph
from mde_spec_core.tokens import build_tokens, token_names
from mde_spec_core.validators.base import VocabView


def _with_directions(n: int = 3) -> SpecGraph:
    g = make_graph("small")
    for i in range(n):
        d = Direction(
            id=f"DIR-S{i + 1:03d}",
            name=f"Look {i + 1}",
            mood="calm",
            audience_context=f"audience {i + 1}",
            voice_line=f"voice {i + 1}",
            avoid=[f"avoid {i + 1}"],
            emotional_goals=[f"Act: goal {i + 1}"],
            seed_hue=40.0 + 100 * i,
        )
        g.add("directions", d)
        g.tokens[d.id] = build_tokens(d)
    return g


def test_one_direction_is_marked_chosen_with_a_reason_and_marking_is_idempotent():
    g = _with_directions(3)
    picked = chosen_direction(g)
    assert (
        picked is not None and picked.id == "DIR-S001"
    )  # unmarked graphs (old checkpoints) give the same pick
    first = mark_chosen(g.directions.values())
    assert first is not None and first.id == "DIR-S001" and first.chosen and first.chosen_reason
    assert sum(d.chosen for d in g.directions.values()) == 1
    assert mark_chosen(g.directions.values()) is first  # a second call changes nothing
    g.directions["DIR-S001"].chosen = False
    g.directions["DIR-S002"].chosen = True  # a recorded pick wins over the first-by-id rule
    picked = chosen_direction(g)
    assert picked is not None and picked.id == "DIR-S002"


def test_the_pack_ships_only_the_chosen_direction_with_every_filled_field():
    g = _with_directions(3)
    mark_chosen(g.directions.values())
    text = assemble(g).files["global/design-direction.md"]
    assert "DIR-S001" in text and "DIR-S002" not in text and "DIR-S003" not in text
    for want in (
        "chosen:",
        "audience 1",
        "voice 1",
        "avoid 1",
        "Act: goal 1",
        "density",
        "imagery",
    ):
        assert want in text
    assert re.search(
        r"mood \S+?;.*?motion \S+?;", text.splitlines()[0]
    )  # the one-line form is kept


def test_the_theme_is_one_direction_roles_only_in_react_native_units_and_small():
    g = _with_directions(3)
    mark_chosen(g.directions.values())
    p = assemble(g)
    raw = p.files["global/tokens.dtcg.json"]
    theme = json.loads(raw)
    names = token_names(theme)
    assert theme["$extensions"]["spec"]["direction"] == "DIR-S001"
    assert "color.light.primary" in names and "color.dark.on_surface" in names
    assert not [n for n in names if n.startswith("color.palette.")]  # the raw ramps stay in the run
    assert not {"names", "refs", "contrast", "report"} & set(theme)  # evidence is not shipped
    assert "px" not in raw  # numbers, not CSS strings
    body = theme["type"]["body"]["$value"]
    assert isinstance(body["fontSize"], int) and body["lineHeight"] > body["fontSize"]
    assert TokenCounter(3.0).count(raw) < 3000
    # same graph, same bytes
    assert assemble(g).files["global/tokens.dtcg.json"] == raw


def test_a_graph_without_directions_ships_an_empty_theme_and_no_direction_text():
    p = assemble(make_graph("small"))
    assert p.files["global/tokens.dtcg.json"] == "{}\n"
    assert p.files["global/design-direction.md"].strip() == ""


def test_platform_file_is_dated_from_the_sheet_and_the_manifest_pins_the_stack():
    sheet = default_capability_sheet()
    p = assemble(_with_directions(1))
    text = p.files["global/platform.md"]
    assert f"Expo SDK {sheet.stack.expo_sdk_read}" in text
    assert f"React Native {sheet.stack.react_native_read}" in text
    assert sheet.checked_on in text and "at project creation" in text
    pin = p.manifest["stack_kit"]
    assert pin["checked_on"] == sheet.checked_on and pin["expo_sdk"] == sheet.stack.expo_sdk_read
    assert pin["verify_at_project_creation"] is True
    banned = VocabView().banned_library_names
    assert not [n for n in banned if re.search(rf"(?<![\w-]){re.escape(n)}(?![\w-])", text, re.I)]


def test_platform_file_names_the_capabilities_features_need_and_cited_store_rules():
    from mde_spec_core.graph import Feature, Prov

    g = make_graph("small")
    cap = default_capability_sheet().capabilities[0].id
    feat = Feature(id="FTR-S900", name="needs a capability", capability=cap)
    g.add("features", feat)
    screen = next(iter(sorted(g.screens.values(), key=lambda s: s.id)))
    screen.provenance.append(Prov(kind="policy", ref="policy:POL-APPLE-DELETION@2026-11-14"))
    text = assemble(g).files["global/platform.md"]
    assert feat.capability is not None and feat.capability in text and feat.id in text
    assert "POL-APPLE-DELETION" in text


def test_personas_stories_and_journeys_have_headings_and_reach_the_tasks_that_cite_them():
    from mde_spec_core.graph import Persona

    g = make_graph("small")
    role = sorted(g.roles)[0]
    g.add(
        "personas", Persona(id="PER-S900", role_id=role, goal="get it done", context="on the move")
    )
    p = assemble(g)
    prose = "\n".join(t for path, t in p.files.items() if path.endswith(".md"))
    items = [*g.personas.values(), *g.stories.values(), *g.flows.values()]
    assert items
    for item in items:
        assert re.search(rf"(?m)^#+ {re.escape(item.id)}\b", prose), item.id
    reads = {sid: set() for sid in g.screens}
    for t in p.tasks:
        for sp in t["reads"]["screens"]:
            reads[sp.removeprefix("screens/").removesuffix(".md")] |= set(t["reads"]["global"])
    for sid, s in g.screens.items():
        if s.status != "in":
            continue
        for story in s.stories:  # a card cites a story: its task reads the file that defines it
            assert any(re.search(rf"(?m)^## {story}\b", p.files[f]) for f in reads[sid]), (
                sid,
                story,
            )
        if role in s.role_ids:
            assert "global/personas.md" in reads[sid]


def test_the_foundation_claims_what_it_really_reads():
    p = assemble(_with_directions(3))
    counter = TokenCounter(p.manifest["tokenizer_chars_per_token"])
    prefix = counter.count(p.files["prefix.bundle.md"])
    allowance = next(t for t in p.tasks if t["wave"] == "W0")["read_tokens"]["front_end"]
    for t in p.tasks:
        r = t["reads"]
        listed = [*r["global"], *r["screens"], *([r["module"]] if r["module"] else [])]
        real = prefix + sum(counter.count(p.files[f]) for f in listed) + allowance
        if t["wave"] == "W0":
            assert "global/tokens.dtcg.json" in r["global"]
            assert t["read_tokens"]["total"] == real  # no hidden file: claimed equals real
        assert t["read_tokens"]["total"] <= real  # screen tasks only subtract repeated block bodies


def test_a_foundation_too_big_for_one_task_is_split_and_a_file_too_big_fails_loudly():
    import pytest

    from mde_spec_core.config import default_config
    from mde_spec_core.pack import PackBreach, _foundation_cards

    g = _with_directions(1)
    b = default_config().budgets
    files = {
        "global/tokens.dtcg.json": "x" * 30,
        "global/platform.md": "x" * 30,
        "global/routes.json": "x" * 30,
    }
    counter = TokenCounter(3.0)
    app = sorted(g.apps)[0]
    budget = 100 + b.front_end_allowance + 25  # room for two of the three 10-token files
    cards = _foundation_cards(g, app, files, counter, 100, b, budget)
    assert len(cards) == 2 and all(c["read_tokens"]["total"] <= budget for c in cards)
    owned = [o for c in cards for o in c["owns"]]
    assert len(owned) == len(set(owned))
    with pytest.raises(PackBreach):
        _foundation_cards(g, app, files, counter, 100, b, 100 + b.front_end_allowance + 5)


def test_every_file_is_on_a_reading_list_or_marked_data_or_evidence():
    p = assemble(_with_directions(3))
    unread = p.manifest["not_read_by_tasks"]
    read = {"MANIFEST.json", "index.json", "build/build-plan.json", "prefix.bundle.md"}
    for t in p.tasks:
        r = t["reads"]
        read |= {*r["global"], *r["screens"], *r.get("on_demand", [])}
        read |= {r["module"]} if r["module"] else set()
    plan = json.loads(p.files["build/build-plan.json"])
    read |= set(plan["prefix_files"])
    marked = set(unread["data"]) | set(unread["evidence"])
    assert set(p.files) - read == marked and not (marked & read)
    assert all(
        x.startswith(("global/copy/", "contract/schemas/", "contract/openapi.yaml"))
        for x in unread["data"]
    )
    foundation = next(t for t in p.tasks if t["wave"] == "W0")["reads"]["global"]
    for need in ("global/behaviors.md", "global/navigation.md", "global/roles-and-access.md"):
        assert need in foundation
    assert not [x for x in p.files if x.endswith(".could.md") and x not in read]


def test_agents_md_says_deny_and_ask_for_access_money_and_status_and_keeps_design_free():
    a = assemble(make_graph("small")).files["AGENTS.md"]
    assert "how the app looks or is laid out, you decide" in a
    rule = next(line for line in a.splitlines() if line.startswith("Access, money and status"))
    assert "deny" in rule and "raise_decision" in rule


def test_brief_words_in_a_story_never_carry_a_number_a_key_or_an_email_into_the_pack():
    g = make_graph("small")
    story = sorted(g.stories.values(), key=lambda s: s.id)[0]
    story.so_that = "call +91 98200 12345 or 9820012345, key sk-A1b2C3d4A1b2C3d4A1b2C3d4, mail a@b.in"  # secret-scan: allow
    packed = "".join(assemble(g).files.values())
    for leak in ("98200 12345", "9820012345", "sk-A1b2C3d4", "a@b.in"):  # secret-scan: allow
        assert leak not in packed
    assert "[number removed]" in packed
