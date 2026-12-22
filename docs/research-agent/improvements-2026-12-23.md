# Research agent: small, safe improvements (2026-12-23)

Branch `feat/research-improve`, cut from `main` at `8fc4e6e` behind the safe point `pre/research-improve-20261223-0209`. Owner's brief: improve the Research agent so it gives a better result; keep it simple; nothing that can break what works; no API key, so offline only; scope is the Research agent (`agents/research/`, `apps/research-console/`); the lead decides without asking. Decision D-206.

## 1. Where the ideas come from

The context audit of 2026-12-22 ([README](../status/context-audit-2026-12-22/README.md), [research.md](../status/context-audit-2026-12-22/research.md), [findings.md](../status/context-audit-2026-12-22/findings.md)) found what is wrong with Research's output. In short: quotes are real and gaps are honest, but (a) many facts are not about the app (in a sample of 68, 35 were noise: railway refund rules filled the yoga studio's cancellation topic), (b) the label "official" also covers a vendor writing about itself and any help page, (c) a lane with nothing to measure is scored `strong`, (d) store-purchase rules are researched for apps that sell physical goods and services, and (e) three robots.txt tests fail on this Mac (D-200).

## 2. What is in scope and what is not

| Finding | Here? | Why |
| --- | --- | --- |
| D-200 robots.txt matching | **yes** | Plain code in `adapters/fetch/robots.py`; the tests already say what is right |
| RES-11 a lane with 0 required slots scored `strong` | **yes** | Plain code in `assemble/quality.py`; an additive value in the schema |
| RES-06 "official" too broad | **yes, the Research side only** | An additive `evidence_basis` on each item and in the report. The `evidence` value itself is not changed, so Spec behaves exactly as before |
| RES-05 facts not about this app | **yes, the cheap part** | Tell the extractor what kind of app it researches (the category phrase already used in queries), and stop a fact about another business from being shown as a conflict with the Brief. No new model call |
| RES-12 store-purchase rules researched for physical goods | **yes, the signal only** | A data fix in `data/capabilities.yaml` so `store_payments` fires on digital goods, not on any payment |
| RES-01 to RES-04 Spec drops most of Research | **no** | The code is in `packages/compass-intake` and `agents/spec`, outside this scope. It remains the largest gain in the project |
| RES-07 build facts, RES-08 citable providers, RES-09 pack files | **no** | A new stage or Spec code |
| RES-10 depth by module | **no** | Changes what a run spends; needs a live run to prove |
| A relevance question for the checker model | **no** | Changes a tuned call (planted-error 97.6%) and cannot be measured without a key |

## 3. The work, one subagent each (own worktree, own files)

| Stream | Files it owns | Done when |
| --- | --- | --- |
| W1 robots | `adapters/fetch/robots.py`, `tests/adapters/test_fetch_robots.py` | RFC 9309 longest match, `*` and `$` in our own code; the three failing tests pass; nothing else changes |
| W2 honest summary | `assemble/quality.py`, `assemble/items.py` (labels only), `domain/research.py`, `validators/`, `report.py`, `review.py`, `metrics.py`, `contracts/`, `apps/research-console/` | `not_measured` for a lane with no required slot; `evidence_basis` on every item, recomputed by a validator and shown in the report; the evidence ladder unchanged |
| W3 relevance | `calls/extract.py`, `calls/templates/extract.*.jinja`, the extract call's caller, `assemble/norms.py` | The extractor sees the app's category phrase (privacy-filtered like queries); a Brief conflict is raised only from a fact that is about the Brief; tests for both |
| W4 plan signals | `data/capabilities.yaml`, `plan/` | `store_payments` is planned for digital goods and paid in-app content, not for physical goods or services; checked on the saved Compass inputs with the zero-cost preview |

Every stream: mock and offline only, no live call, no `.env`, the offline Research suite green, `uv.lock` never committed, `research.v5` changed only additively.

## 4. Results

Filled in when the work is merged (section 5 of this page).
