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

Filled in when the streams are merged.
