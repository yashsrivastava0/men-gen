# Audit of agent 2, RESEARCH (agents/research, package mde_research_agent)

Date 2026-12-22, repo at b1bee73. Read-only; nothing in the repo changed, no live calls.
Labels: [V] = I verified it by reading code/JSON or running the project's own offline readers. [I] = I infer it. [J] = my own judgment on a sample.

Path short forms
- RA = agents\research\src\mde_research_agent
- SP = agents\spec\src\mde_spec_agent
- RD = packages\compass-intake\src\mde_compass_intake\research_reader.py
- CORE = packages\spec-core\src\mde_spec_core\data
- OUT = docs\research-agent\outputs\claude-2026-11-13

Runs: yoga (small, OUT\small-yoga-bengaluru-2-with-effort-floor), porto (small, bike repair), nashik (medium, produce marketplace), freight (big, fleet India).

## 0. Verdict

Research collects a lot and quotes it faithfully, but the coder gets little from it, for three separate reasons:
1. The hand-over loses most of it. The Spec reader drops every typed payload (steps, exceptions, fields, sections, states), and the whole file when the run ended "partial", which the only big run did.
2. Nothing checks that a fact is about this app. About half of my sample was noise.
3. The facts a coder needs for integrations have no slot, and the two closest slots were empty in every run.

Reason 1 is a small code fix and comes first; the others matter less while the content is thrown away.

## 1. What the jobs ask for, and what has no slot

Slots in RA\data\jobs\*.yaml [V]:

| Job | Required | Optional |
|---|---|---|
| features | 3+ competitors with 5+ features, feature norms, references | recent changes |
| structure | 8+ typical screens, navigation, roles | |
| flows | journeys (4+ steps, 1+ alternate, 1+ exception), onboarding | empty/error/offline |
| data | 1+ entity with 6+ fields, rules | lifecycle (3+ states), compliance |
| services | 2+ providers, 3+ distinct dossier fields across them | |
| platform | 1+ constraint per capability | build effects |
| design | platform guidelines, accessibility | conventions, scripts, trends |
| screens | 3 patterns with 3+ actions and 2+ sections | states, key screens |
| local | formats | realistic samples |
| trust | | everything |

| Coder needs | Slot? | In the four outputs [V] |
|---|---|---|
| Screen anatomy | yes | 193 patterns; only 13 state any screen state; 29 have 2+ sections |
| Flow steps and failure paths | yes | 171 workflows, 84 with exceptions. The best material here |
| Field-level data shapes, valid statuses | entity yes, lifecycle optional | 35 entity patterns with almost no field types; 8 lifecycles |
| React Native / Expo support | dossier fields react_native_support, expo_build | filled in 0 of 113 dossiers |
| npm package and version, config plugin, env keys, server/client key split, return/deep-link flow, webhook signature check, provider status enum, error codes, test credentials | NO slot (RA\data\dossiers.yaml) | absent, except by luck in a claim |
| Store/privacy rules | yes, but a better static sheet already exists (see 7) | 190 platform constraints; effect_on_build null in 162 |
| Realistic content | optional, 3 entities at every size | 1 data_hint in 1,690 facts |
| Local formats | yes | 6 / 0 / 0 / 6 |
| Accessibility | yes | never run in any run |

## 2. The real outputs

### 2.1 Tally [V]
| Run | Status | Items | official | corroborated | single_source | unverified | Searches/pages | USD |
|---|---|---|---|---|---|---|---|---|
| yoga | complete | 209 | 101 | 0 | 84 | 24 | 45/73 | 0.61 |
| porto | complete | 235 | 96 | 0 | 100 | 39 | 47/78 | 0.27 |
| nashik | complete | 361 | 194 | 0 | 119 | 48 | 111/163 | 0.50 |
| freight | partial | 885 | 438 | 0 | 309 | 138 | 191/283 | 1.03 |
| all | | 1,690 | 829 (49%) | 0 | 612 (36%) | 249 (15%) | | |

- Usable as a default under the use rules (official or corroborated only): 829.
- No fact in any run is corroborated; 1,651 of 1,690 rest on one domain.
- "official" is broad. Of the 829: 409 matched as official, 334 official_inferred (gov-like suffix, or a provider's own domain about itself), 86 only a help page. RA\assemble\items.py:324-325 returns "official" for all three. The class stays visible in the item's sources, but the Spec reader keeps only source ids (RD, _item), so Spec cannot tell them apart.

### 2.2 Sample: 68 facts, seed 42, 12 random + 5 slot-filling per run [J, one rater]
- Quote support: 43 full, 25 partial (quote narrower than the claim), 0 contradicted, 0 looked invented.
- Use for building THIS app: 13 useful (19%), 20 weak (29%), 35 noise (51%).
- useful/weak/noise per run: yoga 4/4/9, porto 4/7/6, nashik 3/5/9, freight 2/4/11.

Useful: yoga RI-058 waitlist, RI-034 class pass; porto RI-062 estimate to order; nashik RI-115 no commission from farmers, RI-058 seller KYC; freight RI-042 driver tasks, RI-755 Android permissions.
Noise labelled official or filling a slot:
- yoga T-10 "cancellation" was filled by Indian Railways and airline refund rules (RI-070 to RI-089). The conflicts list then tells the owner "Your Brief says 4 (Locked); the web says 50", comparing a yoga studio's window with railway charges.
- yoga T-03 returned pulses stock limits and palm-oil duty (RI-074, 084 to 086).
- yoga calendar-sync providers include Citrix Secure Mail and OVHcloud.
- freight has Azure NetApp Files, Amazon EFS, Mendix and "Plaza Operator" as providers, and railway peak seasons (RI-248 to 252).
- nashik confuses FPO (farmer producer organisation) with a GS1 barcode term (RI-119, 122).

### 2.3 Empty or weak in every run [V]
- Never run, even in freight: accessibility, Apple HIG, Material, sign-up and first use, empty/error/offline, look and feel, trends, realistic data.
- Comparable apps: not_found in porto, nashik and freight.
- design_convention and script_need: 0 items.
- Local providers: yoga's Cashfree, Razorpay and PhonePe dossiers have 1 of 13 fields each, while Braze and Infobip have 7 to 8. porto's SIBS has 2.

### 2.4 Are gaps declared honestly?
gaps[] yes: 35, 36, 42 and 33 entries with not_run or not_found. The summary fields no [V]:
- lane "verify" is "strong" with 0 of 0 required slots in all four runs; "mock" is "strong" with 0/0 in porto and nashik (RA\assemble\quality.py: no required slots counts as a full share).
- yoga reports 19 of 19 slots filled, one of them by railway rules.
- bn_coverage says "researched" as soon as one official item maps to the need (quality.py, bn_coverage).

## 3. What "verified" means

Real [V]: code checks the quote is verbatim on the fetched page and that numbers in the claim are in the quote; a second model call judges claim against passage (planted-error test in the docs: 97.6% caught; swapped entity weakest at 89.8%). It is the same vendor, and items say so (checker_same_vendor).

What slips through:
- Relevance. Neither check asks whether the fact is about this app. The checker prompt judges only from the passage. The owner's spot-check tool has a not_relevant verdict but counts it as a pass on its "supported" measure (RA\spotcheck.py:115); the separate "ok" 90% threshold would catch it. The docs list the 60-fact hand spot-check among the open items; I found no saved result.
- One source. Official needs one page. No second-source pass exists.
- Vendor marketing. A vendor's page about itself becomes official.
- Country. 494 freight items carry geo_uncertain; region unknown on 618 of 1,690 items. Neither blocks "official"; only other_region does.
- Staleness. A flag only (24 or 60 months), 194 items; unknown dates are never stale (RA\core\prevalence.py:61). Nothing re-checks a page later.

## 4. Scale

Depth grows with Brief content, not screen count [V]: topic targets 12/24/38, hard searches 52/130/220, pages 80/180/300 (RA\data\ceilings.yaml). "deep" is the top class; nothing sits above it for 120 screens.
Flat at every size (RA\data\depth.yaml): 8 modules of screen patterns, 6 entities, 6 journeys, 3 samples. Main-store limit 40,000 tokens for all sizes; every run exceeded it, freight at 162k.
Freight used 191 of 220 searches and 283 of 300 pages and missed: comparable apps; screens for Account, Compliance, Customer Bookings (not found); Driver Expenses, Driver Trips, Finance, Fleet Maintenance (not run); role-based access; document retention. (nashik, separately, never ran its background location, map SDK and biometric platform topics.)
A 120-screen app would get about this much research spread over more modules [I].

## 5. What reaches Spec

I ran Spec's own read_research, read_for, digest and pack on the four saved files (offline) [V].

| | yoga | porto | nashik | freight |
|---|---|---|---|---|
| Items reaching an integrations call | 104 | 125 | 126 of 158 | 0 |
| Items reaching a blueprint call (3 busiest features) | 129 | 126 of 142 | 122 of 182 | 0 |
| Of those, with their typed data | 0 | 0 | 0 | 0 |
| Plan digest lines | 63 | 63 | 63 | 0 |
| Lane-decision gaps in file / seen by Spec | 6/0 | 7/0 | 5/0 | 3/0 |
| Screen patterns with a link the screen cards accept | 0 of 26 | 0 of 36 | 0 of 25 | 3 of 106 |
| Dossiers Spec may cite | 5 of 22 | 15 of 23 | 5 of 19 | 20 of 49 |

Causes:
1. ResearchItem has no data field (RD:39-52). Typed payloads are 65 to 67% of the text (data against claim + label). Workflow steps, exceptions, entity fields, states and patterns are gone; a claim of at most 40 words is left. The research contract tells Spec to use data (docs\research-agent\spec-contract.md line 33), and test_a_typed_view_and_a_raw_file_read_the_same compares only ids, so the loss is not caught.
2. status != "complete" makes the view thin (RD, read_research), and read_for and digest return nothing for a thin view (SP\lanes\product\kit\research.py:160-164, 220-224). Freight's 885 items give 0 lines. Big apps are the likeliest to end partial [I]. Screen-card "usually" lines still work on a thin view.
3. Only the first pack is read (kit\research.py:175-192). With payloads restored, about 70 items fit a pack and freight needs 11 or 12 packs, so fixing cause 1 alone is not enough.
4. gap is an object in the file but read as a string (RD: gap=s(r.get("gap"))), so every gap is lost.
5. A dossier is citable only if every one of its items is official (SP\derive\seed.py:606-616). That passes Citrix, OVHcloud, Azure NetApp Files and Mendix and drops providers with one single-source fact.
6. compliance_register is parsed and never used. The design, screens, mock and verify slices are never requested.

What the coder finally sees: the pack's global\integrations.md is provider-neutral ("The user leaves the app for the provider's own step and returns with a result"). That is right for a mock-first frontend and not enough for a backend.

No saved Spec output shows research in use: three of the four mock run.json files record "research": false, and none of the four graphs contains an RI id. The nine live reports have no research field, so for those I cannot tell.

The docs' own probe (nashik) shows value and risk: without research 0 supported / 59 assumed / 0 invented; with research 52 / 24 / 23 invented, mostly screens (10) and features (8), where research is weakest. It failed its own bar.

## 6. Restriction and design

Mostly not restricting [V]: research never sets a Locked value; layout does not reach screen cards; norms appear as at most 4 descriptive "usually" lines per screen; provider choice stays with the owner. No look-and-feel content exists in any run, so research is neither helping nor harming visual design.

Watch:
- _peer_check adds a screen as Default when a norm is common and official or corroborated (SP\derive\inventory.py:857-945). With a one-page "official" label, that is a mild push to copy.
- yoga's rank-1 item is a competitor's click path ("Click the three dots, then Edit"). Keep the capability, not the clicks.
Keep visual trends out of required research. The design lane should own look.

## 7. SDK and library facts belong elsewhere

Not in market research. It runs before the stack and providers are chosen, reads marketing-heavy pages, and its facts age by release.

A good home half-exists [V]:
- CORE\platform\capability_sheet.yaml: 26 capabilities with tier, source URL, checked_on 2026-11-14, read against Expo SDK 58, and explicit nulls for what was not verified.
- CORE\policy\store_policy_sheet.yaml: 40 store, privacy and accessibility rules with structured applies_when conditions (account deletion, purpose strings, privacy labels, contrast, target size).
These beat what research finds for the same topics, and cost nothing per run. They cover the accessibility and store-privacy gaps in 2.3. Research's platform job (190 items, 162 with no build effect) largely duplicates them. Much of it is in-app-purchase rules, because store_payments fires on any payment signal, although these apps sell physical goods and services.

Missing is a "build facts" step after Gate 2, once providers are chosen: per chosen provider and capability, read the official docs and package registry for the version the build pins, and write a dated sheet. State facts, not code to paste.

## 8. Ranked changes (effort: S = one or two files, M = one package, L = new stage)

1. Fix the reader. Carry data, use_note, source class and url; read gap as an object; treat partial as usable with gaps named; page packs per module or call. Without it: the coder gets "driver uploads proof of delivery" but not the steps, failure cases or statuses, and a big app gets nothing. Not restricting: same labels, more detail. S to M. Add a test that compares payloads and one that uses a partial run.
2. Relevance gate before a fact fills a slot or is called official: "is this about this kind of business, this topic, this country?" On no, keep it in the appendix. Without it: a yoga app inherits railway cancellation charges. S to M.
3. Build-facts step after Gate 2 (section 7): package and version, config plugin, env keys, server or client side, return URL, webhook signature, status enum, errors, sandbox data. Without it: invented package names, secret keys in the app bundle, payments marked paid on return without a webhook. L.
4. Honest evidence labels: split authority / vendor about itself / help page / one source. Second source for money, legal and limits. Without it: a hosting company's help page sets GST rules as "official". M.
5. Local providers first: start from providers the Brief names and those in its country; fetch their own docs before others. Without it: payments designed around Braze-style data while Razorpay stays empty. S to M.
6. Data depth: entity fields with types, required statuses and allowed transitions, for each core entity. Without it: free-text status and impossible transitions such as delivered to assigned. M.
7. Scale by module, role and entity instead of flat caps, researched and stored per module, with a class above deep. Without it: at 120 screens most modules get none. M.
8. Drop the platform topics the static sheets cover; spend those searches on journeys, failure paths and data shapes. Fix store_payments to fire on digital goods only. S.
9. Honest scores: 0 of 0 slots is "not measured", never "strong"; off-topic facts do not fill slots. S.
10. Peer screens as suggestions, not Defaults, until corroborated; strip competitor click paths. S.

## 9. Good, plainly
- 0 contradicted or invented-looking quotes in 68.
- Nulls carry reasons; gaps[] is complete; numbers and money are checked by code.
- pack() is well designed and keeps payloads when given the raw file: the fault is in the reader before it.
- Strong hits: Nashik market-commission caps, freight e-invoice and e-way thresholds, Porto certified invoicing, freight ID formats.
- Cheap: USD 0.27 to 1.03 per run.

## 10. Not verified
- Whether facts are true today: I compared claims with stored quotes, not live pages.
- Usefulness counts are one rater's judgment on 68 of 1,690 facts.
- Whether any live Spec run used research.
- How Spec's output changes once the reader is fixed: needs a live run.
- Only four runs, all from 2026-11-13, one search provider and model family as far as I saw.
- docs\architecture-v3\13-research-agent-design.md was searched, not read in full.
