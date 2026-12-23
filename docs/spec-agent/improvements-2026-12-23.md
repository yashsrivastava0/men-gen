# Spec agent: repair the context it hands over (2026-12-23)

Branch `feat/spec-improve`, cut from `main` at `8fc4e6e` behind the safe point `pre/spec-improve-20261223-0220`. Owner's brief (2026-12-23, night): work on the Spec agent, optimise and improve it so it works better, without changing it too much; check it against what Compass and Research hand it and what the code generator needs; decide without asking; it must work in the morning. No API key on this Mac, so everything is offline and mock. The Compass session (prompt 13, `feat/compass-context-fixes`) and the Research session (`feat/research-improve`, D-206) work at the same time on their own agents; this branch touches only Spec's packages.

## 1. Where the work comes from

The context audit of 2026-12-22 ([README](../status/context-audit-2026-12-22/README.md), [findings](../status/context-audit-2026-12-22/findings.md)). Its "fix these first" list is plain code with no model call, and wrong in every run, live or mock. The Research session left RES-01 to RES-04 to Spec on purpose: the code is Spec's reader.

Baseline, measured again with the [re-check](../status/context-audit-2026-12-22/recheck.md) on fresh offline packs of this commit (same numbers as the audit):

| Id | Yoga | Marketplace | Freight | Synthetic 60 |
| --- | --- | --- | --- | --- |
| RES-01 typed Research data reaches Spec | no | no | no | |
| RES-02 Research items / plan lines that reach Spec | 209 / 63 | 361 / 63 | 885 / 0 | |
| SPC-01 list operations / returning one object | 5 / 5 | 10 / 10 | 22 / 22 | 22 / 0 |
| SPC-03 create and update / with a server-owned field | 5 / 5 | 18 / 14 | 42 / 10 | 0 / 0 |
| SPC-06 public operations | 0 | 0 | 0 | 0 |
| SPC-07 apps / with a sign-in screen | 1 / 1 | 4 / 1 | 5 / 1 | 1 / 0 |
| SPC-08 real screens written / waiting | 13 / 0 | 27 / 1 | 31 / 33 | |
| SPC-08 template screens written / waiting | 0 / 0 | 0 / 0 | 25 / 43 | |
| PCK-01 personas, stories, flows with a heading in the pack | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 |
| PCK-04 Expo or React Native named | no | no | no | no |
| DSG-02 directions shipped / chosen | 1 / 0 | 3 / 0 | 3 / 0 | 3 / 0 |
| DSG-04 theme file, tokens | 17,839 | 53,477 | 53,536 | 53,711 |

## 2. Scope

In: the audit's orders 1 to 4 that are Spec's own code, and the Spec half of the Research hand-over. Out: anything that needs a model to judge (prompt templates, model output schemas), the Design step (DSG-10, new scope), access scopes and lifecycle actors (SPC-04, SPC-05: graph and model-schema work that needs live proof), the second release phase and partial regeneration (SCL-06, SCL-07), Compass and Research code.

| Stream | Findings | Files it owns |
| --- | --- | --- |
| A contract | SPC-01, SPC-02, SPC-03, SPC-06, SPC-10, SPC-12, SPC-20 | `packages/spec-core/.../contract.py`, the operation and route parts of `agents/spec/.../derive/seed.py`, new validators |
| B intake | RES-01 to RES-04, RES-06 (Spec side), RES-08, SPC-17, DSG-01 | `packages/compass-intake` (Research reader, brand mapping), `agents/spec/.../lanes/product/kit/research.py`, the design lane's input |
| C release and screens | SPC-07, SPC-08, SPC-18, PCK-11, SCL-01 | `agents/spec/.../derive/release.py`, `derive/inventory.py`, the screen mapping of the reader, the gate views |
| D pack delivery | PCK-01 to PCK-05, PCK-09, DSG-02, DSG-03, DSG-04 | `packages/spec-core/.../pack.py`, `bn.py`, `render.py`, the token writer, `.gitignore` |

Every stream: offline and mock only; no `.env`; no `.jinja` or model output schema edits; same input gives the same bytes; the Spec, Verify, intake, Bench and edge suites green; new graph fields are optional with a default and never appear in a call's output schema; Compass's newer marks (`structure:floor` provenance, feature `priority`) are read when present and old exports load exactly as before.

## 3. Results

All four streams are merged into `feat/spec-improve` (B `195d71a`, A `6af0f17`, D `e27554c`, C `410e483`, then fixes for what only the combined branch showed). Decisions D-225 to D-230. Rows marked in [findings](../status/context-audit-2026-12-22/findings.md).

### Before and after (fresh offline packs, same inputs and Research runs; the [re-check](../status/context-audit-2026-12-22/recheck.md))

| Id | Yoga | Marketplace | Freight | Synthetic 60 |
| --- | --- | --- | --- | --- |
| RES-01 typed Research data reaches Spec | no → yes | no → yes | no → yes | |
| RES-02 plan lines that reach Spec | 63 → 63 | 63 → 63 | 0 → 64 | |
| RES-04 lane gaps seen by Spec (file has 6, 5, 3) | 0 → 6 | 0 → 5 | 0 → 3 | |
| SPC-01 lists returning one object | 5 → 0 | 10 → 0 | 22 → 0 | 0 → 0 |
| SPC-03 create and update with a server-owned field | 5 → 2 | 14 → 0 | 10 → 1 | 0 → 0 |
| SPC-06 public operations | 0 → 4 | 0 → 8 | 0 → 8 | 0 → 7 |
| SPC-07 apps with a sign-in screen | 1 of 1 | 1 → 4 of 4 | 1 → 5 of 5 | 0 of 1 |
| SPC-08 template screens written while a real one of the same feature waits | 0 | 0 | yes → none | |
| PCK-01 personas, stories, journeys with a heading in the pack | none → all | none → all | none → all | none → all |
| PCK-04 Expo SDK and React Native versions in the pack | no → yes | no → yes | no → yes | no → yes |
| DSG-02 design directions shipped, one chosen | 1, none → 1, chosen | 3, none → 1, chosen | 3, none → 1, chosen | 3, none → 1, chosen |
| DSG-04 theme file, tokens | 17,839 → 2,744 | 53,477 → 2,758 | 53,536 → 2,766 | 53,711 → 2,789 |

Also: the freight Brief now reads as 68 template screens of 132 (a banner says so at G1.5 and G2); the person's own priorities move freight from 34 core, 98 extended, 0 later screens to 52, 70, 10 with Dispatch Board and Assign Truck Driver in core, and the first release from 65 to 57 screens; freight's journeys go from 71 to 44 because the six journeys of the features the person put in version two wait with them, and G1.5 lists each waiting screen and shortened journey with its reason. Freight's "deep blue and orange" and its logo reach the design call. Every task card's claimed reads equal its real reads (the foundation claimed 7,886 and read 63,749 on freight before). The SPC-03 residue is times the user picks.

### Checks on the merged branch

- `spec check` passes on the four packs (0 blockers; marketplace, freight and the synthetic pack each have one V-26 warning: the build plan is over its 8,000-token warning size).
- The combined offline suite (spec-core, compass-intake, Spec, Verify, Bench, edge, evals/spec, intake parity, security) before the last fixes: 2,336 passed, 9 failed, 39 xfailed. The 9 came from the streams meeting (each stream's own suites were green) and are fixed in the commits after the merges: a fake key in a new test without its fixture marker, the intake parity on the person's priorities (now a recorded difference), the auth matrix passing its cap after a G1.5 move, a research test that assumed every call overflows, and the one-file form decided on the tree's total instead of the one file. The final run on `8840ee0`: 2,345 passed, 0 failed, 2 skipped, 39 xfailed (one fewer than before: GAP-BG-1 is closed). The Bench server on this branch took an offline freight run through G1.5 (template banner, 83 waiting screens, 9 shortened journeys) and G2 to an approved pack.
- Ruff, format, import layers (11 kept) and docs check pass. Pyright on the 41 changed source files: the same 12 errors as at `e6f6d85`, none new.

### What is still open

- Nothing here was run with a model: wording, and whether live models use the new inputs well, is unproven until a live run (rule 13, owner or lead).
- SPC-04 (access scopes), SPC-05 (lifecycle actors), SPC-09 (screen actions for status moves), SPC-13 (samples valid against their schema), SCL-03 (split the auth matrix and the other contract file near 100 to 120 screens; the auth matrix sits just under its 4,000-token cap on freight), PCK-06 to PCK-08, PCK-10, PCK-12, PCK-13, DSG-05 to DSG-10.
- Partly done: RES-08 (Razorpay still not citable for yoga), SPC-16, SPC-17 (the brand words are not yet printed in the pack), PCK-11 (waiting screens are in the G1.5 view, not in the pack's scope ledger), SCL-02 (the estimate is not refreshed).
- The saved packs under `docs/spec-agent/outputs/` are history; make new ones with `bench export` to see this branch's output.
