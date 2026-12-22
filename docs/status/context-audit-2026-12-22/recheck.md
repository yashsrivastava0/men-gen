# Measure the findings again

Use this after a fix, or before trusting an old number. It reads saved files only: no model call, no network, no cost. It took 8 seconds on the saved packs and 35 on seven larger fresh ones. The labels it prints are the ids in [findings.md](findings.md).

## 1. Run it

Save the script in section 4 to a temporary file and run it from the repository root:

```
uv run python <temporary file>                      # the saved packs
uv run python <temporary file> <folder of runs>     # another set, for example agents/spec/.runtime/runs
```

A fix in Compass, Research or Spec changes nothing in the saved files. Make a new pack first, offline and free:

```
uv run python -m mde_spec_agent bench auto                                                     # lists the inputs
uv run python -m mde_spec_agent bench run --input thorough-freight-fleet-india --offline       # writes agents/spec/.runtime/runs/<id>
uv run python -m mde_spec_agent bench run --input synth:big --offline                          # 60 made-up screens
```

The scale audit measured 13 to 99 seconds per offline run. To test the Research reader inside Spec, add `--research <run folder>` with a folder from `docs/research-agent/outputs/claude-2026-11-13/`. `bench auto` does not find those by itself.

## 2. Values on 2026-12-22

| Id | Measure | Yoga (18 screens) | Marketplace (37) | Freight (65) | Synthetic (60) | Target |
| --- | --- | --- | --- | --- | --- | --- |
| CMP-01 | Compass screens / from the failure template | 13 / 0 | 28 / 0 | 132 / 68 | | 0 template |
| CMP-01 | Records / with only name and details | 5 / 0 | 10 / 0 | 22 / 15 | | 0 |
| CMP-02 | Sign-in methods kept | phone code | email only | phone code, email | | what the user said, per role |
| CMP-04 | Features / marked later | 6 / 0 | 9 / 1 | 30 / 0 | | what the user said |
| CMP-06 | Roles / with permissions | 4 / 0 | 9 / 0 | 18 / 0 | | all roles the user described |
| RES-01 | Typed data survives Spec's reader | no | no | no | | yes |
| RES-02 | Research facts / plan lines that reach Spec | 209 / 63 | 361 / 63 | 885 / 0 | | more than 0 for a partial run |
| SPC-01 | List operations / that return one object | 5 / 5 | 10 / 10 | 22 / 22 | 22 / 0 | 0 |
| SPC-03 | Create and update / with a server-owned field | 5 / 5 | 18 / 14 | 42 / 10 | 0 / 0 | 0 |
| SPC-04 | Access rows with a record scope | 0 | 0 | 0 | 0 | every "only their own" rule |
| SPC-06 | Public operations | 0 | 0 | 0 | 0 | the sign-in set |
| SPC-07 | Apps / with a sign-in screen | 1 / 1 | 4 / 1 | 5 / 1 | 1 / 0 | all |
| SPC-08 | Real screens written / waiting | 13 / 0 | 27 / 1 | 31 / 33 | | no real one waits behind a template one |
| SPC-08 | Template screens written / waiting | 0 / 0 | 0 / 0 | 25 / 43 | | 0 written |
| SPC-09 | Status operations / called by a screen | 9 / 0 | 14 / 0 | 16 / 0 | 5 / 5 | all, or "done by the system" |
| PCK-01 | Personas, stories, journeys made | 4, 6, 4 | 9, 8, 7 | 15, 17, 71 | 6, 1, 4 | |
| PCK-01 | The same, found in the pack | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | all |
| PCK-04 | Expo or React Native named | no | no | no | no | yes, dated |
| PCK-05 | Build plan in the saved pack | no | no | no | no | yes |
| DSG-02 | Directions shipped / marked chosen | 1 / 0 | 3 / 0 | 3 / 0 | 3 / 0 | 1 / 1 |
| DSG-04 | Theme file, tokens | 17,838 | 53,528 | 53,491 | 53,711 | under 3,000 |

### Values on 2026-12-23, branch `feat/spec-improve` (fresh offline packs, same inputs and Research runs)

| Id | Yoga | Marketplace | Freight | Synthetic (60) |
| --- | --- | --- | --- | --- |
| RES-01 typed data survives | yes | yes | yes | |
| RES-02 plan lines that reach Spec | 63 | 63 | 64 (was 0) | |
| SPC-01 lists returning one object | 5 / 0 | 10 / 0 | 22 / 0 | 22 / 0 |
| SPC-03 create and update with a server-owned field | 5 / 2 | 18 / 0 | 42 / 1 | 22 / 0 |
| SPC-06 public operations | 4 | 8 | 8 | 7 |
| SPC-07 apps / with a sign-in screen | 1 / 1 | 4 / 4 | 5 / 5 | 1 / 0 |
| SPC-08 real written / waiting | 11 / 2 | 27 / 1 | 32 / 32 | |
| SPC-08 template written / waiting | 0 / 0 | 0 / 0 | 16 / 52 | |
| PCK-01 personas, stories, flows with a heading | all (4, 4, 4) | all (9, 8, 7) | all (15, 15, 44) | all (6, 1, 4) |
| PCK-04 Expo or React Native named | yes | yes | yes | yes |
| DSG-02 directions in the graph / chosen (the pack ships the chosen one only) | 1 / 1 | 3 / 1 | 3 / 1 | 3 / 1 |
| DSG-04 theme file, tokens | 2,744 | 2,758 | 2,766 | 2,789 |

Read with care: the SPC-03 residue is times the user picks (`starts_at`, `ends_at`, `occurred_at`), which the script's `.*_at` pattern counts; the waiting real screens are the person's own deferrals and Compass's `extended` screens no core journey needs; freight's journeys fall from 71 to 44 because the six journeys of the features the person put in version two (maintenance, workshop, compliance, branch performance, fleet) and their variants wait with them. SPC-04 and SPC-09 are unchanged (not in this work); the synthetic graph has no sign-in screen because it skips Compass and the intake.

The packs are mock runs, so these rows show what plain code does. SPC-09 can improve with a live model. The rest cannot, except SPC-03 and SPC-04 through new fields.

## 3. Traps found while measuring

- **Do not count lists by looking for a field called `items`.** An order has one. The first version of the report was wrong because of this. Look for `next_cursor`.
- **The synthetic packs hide faults.** They skip Compass, the reader and the release step, and their lists are correct. Test fixes on the three real exports.
- **Mock text is a placeholder.** Judge structure and numbers, never wording.
- **`git diff c6d5872 HEAD` over `agents/spec`, `packages/spec-core` and `packages/compass-intake` was empty** when the audits ran, so the saved packs show the code of `b1bee73`. After any fix they are history.
- **The freight export is a broken run.** Its interview facts are good. Its structure is half template. Use it to test repair, not to judge Compass at full strength.
- **The real-key scan in `tests/security` is skipped** where no `.env` exists.

## 4. The script

```python
"""Measure the context-audit findings again from saved files. Read-only, no model call. Run from the repo root."""
import json
import re
import sys
from pathlib import Path

import yaml

COMPASS = Path("docs/compass/research-inputs")
RESEARCH = Path("docs/research-agent/outputs/claude-2026-11-13")
PACKS = Path(sys.argv[1] if len(sys.argv) > 1 else "docs/spec-agent/outputs/mock-2026-11-14")
LOADER = getattr(yaml, "CSafeLoader", yaml.SafeLoader)  # the fast version of the same safe loader
TEMPLATE = re.compile(r"^(Browse and pick from |See one item of .+ in full\.|Create or change an item of |See where .+ stands\.)")
SERVER_OWNED = re.compile(r"^(status|role|is_admin|.*_total|total|.*_fee|settled_amount|listing_eligible|.*_at)$")


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def row(name, value):
    print(f"  {name:<66}{value}")


def template(screen):
    return bool(TEMPLATE.match(screen["purpose"]))


for f in sorted(COMPASS.glob("*.json")):
    b = load(f)["brief"]
    if not b.get("screens"):  # exports made before Compass drafted screens
        continue
    print(f"\nCOMPASS {f.stem}")
    stubs = sum({x["key"] for x in e["fields"]} <= {"name", "details"} for e in b["entities"])
    row("CMP-01 screens / from the failure template", f"{len(b['screens'])} / {sum(map(template, b['screens']))}")
    row("CMP-01 entities / with only name and details", f"{len(b['entities'])} / {stubs}")
    row("CMP-02 sign-in methods kept", b["access"].get("auth_methods", {}).get("value"))
    row("CMP-04 features / marked later", f"{len(b['scope'])} / {sum(x['scope_status'] == 'later' for x in b['scope'])}")
    row("CMP-06 roles / with permissions", f"{len(b['roles'])} / {sum(bool(r['rough_permissions']) for r in b['roles'])}")
    tone = b["experience"].get("tone_words", {})
    row("CMP-10 tone, and how it was obtained", f"{tone.get('value')} {tone.get('status')}")

for d in sorted(RESEARCH.iterdir()):
    if not (d / "research.json").exists():
        continue
    r = load(d / "research.json")
    labels = {}
    for i in r["items"]:
        labels[i["evidence"]] = labels.get(i["evidence"], 0) + 1
    print(f"\nRESEARCH {d.name}")
    row("RES-06 evidence labels", labels)
    try:
        from mde_compass_intake.research_reader import read_research
        from mde_spec_agent.lanes.product.kit.research import digest

        view = read_research(r)
        row("RES-01 typed data survives Spec's reader", any(getattr(i, "data", None) for i in view.items))
        row("RES-02 status / items / plan lines that reach Spec", f"{r['status']} / {len(r['items'])} / {len(digest(view, max_items=40).lines)}")
    except Exception as exc:  # the reader changed: say so and keep measuring
        row("RES-01 and RES-02 could not run Spec's reader", f"{type(exc).__name__}: {exc}")

for run in sorted(p for p in PACKS.iterdir() if (p / "graph.json").exists()):
    pack, source = run / "pack", load(run / "run.json").get("compass_id", "?")
    g = {k: list(v.values()) if isinstance(v, dict) and k != "meta" else v for k, v in load(run / "graph.json").items()}
    prose = "\n".join(p.read_text(encoding="utf-8") for p in pack.rglob("*.md"))
    ops, screens = g["operations"], g["screens"]
    print(f"\nPACK {source}  ({len(screens)} screens, {len(g['apps'])} apps)")

    answers = {}
    for file in (pack / "contract/resources").glob("*.yaml"):
        for item in yaml.load(file.read_text(encoding="utf-8"), Loader=LOADER).values():
            for op in item.values() if isinstance(item, dict) else []:
                if isinstance(op, dict) and "operationId" in op:
                    answers[op["operationId"]] = json.dumps(op["responses"].get("200", {}))
    lists = [o["id"] for o in ops if o["paged"]]
    # Test for next_cursor. Do not test for "items": an order has a field of that name.
    row("SPC-01 list operations / that return one object", f"{len(lists)} / {sum('next_cursor' not in answers[i] for i in lists)}")
    writes = [o for o in ops if o["kind"] == "crud" and o["request"]]
    unsafe = sum(any(SERVER_OWNED.match(x["key"]) for x in o["request"]) for o in writes)
    row("SPC-03 create and update operations / with a server-owned field", f"{len(writes)} / {unsafe}")
    row("SPC-04 access rows with a record scope", sum("scope" in a for e in g["entities"] for a in e["access"]))
    row("SPC-06 public operations (sign-in needs at least one)", len(load(pack / "contract/auth-matrix.json")["public_operations"]))
    signin = {a for s in screens if re.search(r"(?i)\bsign.?in\b", s["name"]) for a in (s.get("app_ids") or [s["app_id"]])}
    row("SPC-07 apps / with a sign-in screen", f"{len(g['apps'])} / {len(signin)}")
    if (COMPASS / f"{source}.json").exists():
        kept, approved = {s["id"] for s in screens}, load(COMPASS / f"{source}.json")["brief"]["screens"]
        real, padding = [s for s in approved if not template(s)], [s for s in approved if template(s)]
        row("SPC-08 real screens written / waiting", f"{sum(s['id'] in kept for s in real)} / {sum(s['id'] not in kept for s in real)}")
        row("SPC-08 template screens written / waiting", f"{sum(s['id'] in kept for s in padding)} / {sum(s['id'] not in kept for s in padding)}")
    called = json.dumps([s["actions"] for s in screens])
    moves = [o["id"] for o in ops if o["kind"] == "custom"]  # lifecycle moves; `standard` operations are sign-in and the like
    row("SPC-09 status operations / called by a screen", f"{len(moves)} / {sum(i in called for i in moves)}")
    for key in ("personas", "stories", "flows"):
        found = sum(bool(re.search(rf"(?m)^#+ .*{x['id']}", prose)) for x in g[key])
        row(f"PCK-01 {key} made / with their own heading in the pack", f"{len(g[key])} / {found}")
    row("PCK-04 Expo or React Native named", bool(re.search(r"(?i)\bexpo\b|react native", prose)))
    row("PCK-05 build plan is in the saved pack", (pack / "build/build-plan.json").exists())
    row("DSG-02 directions shipped / marked chosen", f"{len(g['directions'])} / {sum(bool(x.get('chosen')) for x in g['directions'])}")
    row("DSG-04 theme file in tokens (characters / 3)", len((pack / "global/tokens.dtcg.json").read_text(encoding="utf-8")) // 3)
```
