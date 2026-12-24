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

## 4. Results (what changed, as merged)

| Change | Decision | Commit | Proof offline |
| --- | --- | --- | --- |
| **robots.txt** is read by our own RFC 9309 matcher, not `urllib.robotparser` (which takes the first matching rule and has no wildcards). Groups by exact product token (case-insensitive), else the `*` groups; `*` and a final `$` against path plus query; longest pattern wins, Allow wins a tie; percent-encoding normalised; only the first 512 KiB read, and a line cut there is dropped; plain string search, so a hostile file cannot slow the fetcher. 4xx and unreachable still allow everything, 5xx still blocks | D-207 | 8e1e314 | The three tests that failed on this Mac (D-200) pass unchanged; 13 new tests; 200,000 random pattern and path pairs agreed with a reference |
| **Store-purchase rules** (`store_payments`) are planned only when the Brief implies digital goods or paid content or features in the app. The `payments` signal and plain money words no longer imply it; the signal still drives the payments provider research and the payment-security rules | D-208 | ac4e320 | On the nine saved Compass inputs the topic went from 9 of 9 to 0 of 9; each freed slot went to another topic (for example Porto's payment record data shape, Nashik's farmer-group roles). A Brief with "a paid plan unlocks recorded classes" still plans it |
| **The extractor knows what kind of app it researches**: one line `App: <category phrase>` in the untrusted topic block (the phrase queries already use, through the same privacy guard, at most 80 characters) and one prompt line: a rule, fee, limit or policy of a different kind of business is noise, while facts about providers, platforms and authorities the app would use are kept. `rsch.extract.*` is version 3 | D-209 | 00d9737 | 11 tests (the phrase reaches every extraction; a category naming the brand sends no line; no Brief word enters the system prompt). The effect on live output is **not measured** |
| **A "your Brief" conflict comes only from a fact about this app**: never from a fact flagged as about another country or company; a fact code could not tie to any Brief id is compared with a Locked number only when its unit is one the Locked statement uses | D-209 | a9f4c19 | Replayed on the five saved runs: the three Brief conflicts (consumer-court fees and railway cancellation charges against a yoga studio's "cancel up to 4 hours") are gone and no legitimate one is lost; the marketplace commission case (9 percent against the Brief's 4%) still fires |
| **Honest lane score**: a lane with items but no required slot is `not_measured`, never `strong` (it was `strong` with 0 of 0 slots in every saved run) | D-210 | 6b27fb0 | New tests; the console shows "Not measured (no required facts)" |
| **What "official" rests on**: every item has `evidence_basis` (`registry`, `official_pattern`, `docs_site`, `vendor_self`, `help_page`; `independent_sources`, `one_source`, `none` for the other labels), recomputed by RV-23 and shown in the report and review as, for example, `OFFICIAL (vendor about itself)`. The `evidence` label and its ladder are unchanged, so Spec reads exactly what it read before | D-210 | 35e0c12 | New tests, including an old file without the field; JSON Schema regenerated (additive) |
| **The second extraction try now sees its retry keys.** It was built with `model_copy`, which runs no validator, so the topic block kept the first try's empty "Retry keys:" line while the system prompt said the keys were listed. Found while reviewing D-209; older than this work | D-211 | 424c04c | 4 tests, one pinning the old trap |

`research.v5` changed only additively (one optional item field, one lane value). Nothing outside `agents/research/` and `apps/research-console/` changed, apart from docs.

## 5. Not proven, and what is next

- **No live run was made** (no key). The extraction prompt change (D-209) and the freed platform slots (D-208) can only be measured by a live run: re-run the Small yoga Brief and check that the cancellation topic holds class-cancellation facts, not railway rules. Old extraction cassettes no longer replay (their key holds the spec version and prompt); offline tests do not use them.
- **The largest gain is still outside this scope**: RES-01 to RES-04 (Spec's reader drops the typed data, a `partial` run gives Spec nothing, only the first pack is read, every lane-decision gap is lost). Research's output is better than what Spec takes from it.
- Seen and left alone (D-208): stop words collapse some other capability phrases ("app link" is "link", "kids app" is "kid", "mobile money" is "money"). Named providers that contain a need word ("Card and MB WAY payments") fold into the generic need topic and are never searched by name, and nothing ranks a country's own providers first (audit change 5).
- The `rules` question template (`data/jobs/data.yaml`) carries no category, which is likely why railway pages were found at all. Adding the category there changes searches and needs a live comparison first.
