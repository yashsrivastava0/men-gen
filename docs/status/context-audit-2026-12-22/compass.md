# Audit of agent 1, COMPASS (interview to approved Brief)

Read-only audit, 2026-12-22. No repo file changed, no live model call, `.env` not read.
Paths are relative to ``; code paths without a prefix are under `agents\compass\src\mde_compass\`.
Exports are in `docs\compass\research-inputs\`: YOGA = quick-yoga-studio-bengaluru, NASHIK = standard-produce-marketplace-nashik, FREIGHT = thorough-freight-fleet-india, HOSPITAL = hospital-chain-enterprise.

Labels: [V] verified in code or JSON. [R] reproduced offline by running today's pure code on the recorded facts. [I] my inference or judgement.

## 0. Verdict

Compass is good at listening and weak at carrying. What the user said is captured as short facts with verbatim quotes, and I found almost no invented business content. Between the facts and the records the code generator will use (slots, features, roles, entities, flows), a lot is lost, overwritten or replaced by a template, and nothing says so.

- 13 screens (YOGA): usable, with a missing data model for credits, capacity and pack prices.
- 28 screens (NASHIK): usable, but sign-in is wrong and the commission money flow is absent.
- 132 screens (FREIGHT): not usable as a build input. About half of it is a fallback template that the user "approved".

## 1. What the interview can capture

44 needs in `catalog/slots.yaml` [V]: idea (6), context (2), goals (2), audience (3), apps, roles, scope (4), auth (2), onboarding, brand (2), look (3), locales, devices, integrations (2), existing systems, sensitive data, constraints (5), glossary, research wanted, org (4, enterprise only).

Questions per tier (`config.py` 118-126) [V]: target 7 / 12 / 25, hard cap 10 / 15 / 30, including follow-ups, the gap question and the closing question. Follow-up depth 1. Real runs: 8 / 13 / 30 asked. HOSPITAL: 4 asked, 0 answered ("finish with defaults").

### Topics with no slot (they survive only if the user volunteers them as a free fact) [V for the absence, I for the importance]

| Topic | Why the code generator needs it from the user |
|---|---|
| Entity fields, statuses, who moves a status | tables, forms, buttons per state |
| Business rules and money formulas as records | cancel window, credit balance, commission, rate card |
| Unhappy paths (cancel, refund, no-show, delay, rejection) | half of the screens' states |
| Notifications: event, recipient, channel | push setup, inbox, preferences |
| Content and data the user already has (catalogue, price list, staff list) | seed data, import, empty states |
| Provider and account status per service (gateway, SMS, maps: which, already have one?) | real or sample connection |
| Store accounts, iOS and Android, oldest phone | build and release |
| Real volumes (400 trucks, 600 drivers) | paging, search, background sync. `context.scale_launch` has 3 values only |
| Who runs the app day to day (create class, set price, refund, block a user) | the admin side is usually forgotten by users |
| Legal duties the user knows about, account deletion, minimum age | store rejection otherwise |
| Currency, tax, branch or tenant separation, reports and exports, moderation | data model roots |

Some topics have a slot but were never asked in the real runs [V]: brand assets, reference apps and look in YOGA and NASHIK; integrations in YOGA and NASHIK although payment is a must-have; offline in all three, although FREIGHT says "weak network on the road" (FCT-138). `no_ask.yaml` forbids stack, hosting, hex colours, legal wording and database design: right for questions, but there is also no inferred or uploaded route for colours.

### Closed lists that cannot hold the answer [V]

`auth.methods` = phone_otp, email_password, no_sign_in (slots.yaml 934-939), while its own answer spec asks for "how each kind of user signs in ... a social account" with aspect `per_role` (945-946). No SSO, Google, Apple, PIN. `integrations` = payments, maps, messaging, email, kyc. `goals.success_measures` = active_users, completed_transactions, time_saved. `context.scale_launch` = 3 values. `data.sensitive` = 4 values. `locales` accepts codes only.

## 2. What the real exports contain

| | YOGA quick | NASHIK standard | FREIGHT thorough + document | HOSPITAL (trimmed) |
|---|---|---|---|---|
| Questions asked | 8 | 13 | 30 | 4, none answered |
| Features / roles / apps | 6 / 4 / 1 | 9 / 9 / 4 | 30 / 18 / 6 | 13 / 10 / 1 |
| Facts | 33 | 44 | 151 (143 unique) | 39 |
| Rule facts / number facts | 7 / 1 | 10 / 1 | 20 / 6 | 6 / 1 |
| Modules / screens / flows / entities | 4 / 13 / 4 / 5 | 5 / 28 / 7 / 10 | 11 / 132 / 20 / 22 | not in file (meta: 10 / 71 / 12 / 21) |
| Screens made by the fallback template | 0 | 0 | 68 (52%) | unknown |
| Entities that are only `name` + `details` | 0 | 0 | 15 of 22 | unknown |
| Mean fields, real entities only | 4 | 4.3 | 6 | - |
| Entities without statuses | 1 of 5 | 5 of 10 | 16 of 22 | - |
| Mean flow steps | 3 | 5.1 | 5.3 | - |
| Flows with no failure path | 0 of 4 | 0 of 7 | 14 of 20 | - |
| Screen purpose, mean words | 12 | 12.6 | 9.0 (model 10.9, template 7.2) | - |
| Screens in at least one flow | 10 of 13 | 23 of 28 | 46 of 132 | - |
| Facts that are user-stated (Locked with quote) | 33 of 33 | 44 of 44 | 149 of 151 | 35 of 39 |
| Structure records backed by the user's words | 4 of 26 | 2 of 50 | 8 of 185 | - |
| Assumptions, all "accepted" / open questions | 11 / 0 | 16 / 4 | 18 / 2 | 26 / 3 |
| Structure issues left | 1 | 4 | 76 (58 unreachable screens) | - |

How the difference is marked [V]: facts carry tier, provenance type and quote. Structure records carry `tier: Default`, provenance `model_knowledge`, confidence 0.5. After "Approve all" every structure record becomes `decision: accepted, status: confirmed`.

### 2.1 Defects, with cause

**D1. The large export is half template, and nothing on the record says so.** [V]
`calls/structure_floor.py` 342-374 answers a failed call with entities that have only `name` and `details`, every role of the module may `edit`, every other role may `view`, no states, and one acceptance line "... works from the first step to the last."
In FREIGHT the entities trip, trip_update, trip_document, truck, driver, maintenance_job, vehicle_document, invoice, payment, rate_card, compliance_record, branch, staff_user, audit_entry and integration are like that. So are screens such as "finance management: new or edit", "Create or change an item of finance management."
The template also contradicts the user on security:
- Customers may `edit` invoice, payment and rate_card.
- All 18 roles may `view` driver, trip_document and compliance_record, although the user said "Finance can see invoices but not driver personal documents" (FCT-052) and only compliance and the group administrator can view driver IDs and licences (FCT-132).
A template screen (SCR-046) and a model screen have identical metadata: Default, confirmed, 0.5, `structure:draft`, accepted. The only trace is `meta.interview.fallback_count = 9` and a one-time notice (`structure_controller.py` 304-309).
Cause of the failures: the USD 0.50 session cap, raised to 1.00 in 8c43177 (D-124). The large run was never repeated ("a full Thorough rerun with the fixed code was not made"), so there is no proof that a 100+ screen structure works.

**D2. A later answer overwrites an earlier one in list slots.** [R]
`engine/fact_projector.py` 453-474 protects only `object_list` and `geo` when a fact "sets" a value. For every other list kind, `set` replaces the whole list.
- NASHIK Q-039, "Phone code for farmers and drivers, email and password for the manager": FCT-036 sets phone_otp, FCT-037 sets email_password. Final value `["email_password"]`, Locked, 0.99. The app has no phone-code screen for farmers. I replayed the facts on today's code: same result. The Spec reader then grades this wrong value `locked`.
- FREIGHT FCT-142 `["Marathi"]` is rejected with `value_not_valid_for_slot`, so languages stay English and Hindi, although Marathi was said three times. Same result today.
- FREIGHT geography ends as `{"country": "India"}`; Pune and the five branch cities are lost from the slot. Same result today. Cause [V, slot history]: FCT-139 replaced the structured value with a sentence ("At the branches in Pune, Mumbai, ..."), then FCT-144 replaced the sentence with the country, because the part-by-part merge works only on structured values.
- YOGA `audience.segments` ends as "Members at home, Members on the go, ...", the answer to a "where" question.

**D3. "This can wait" is heard and not applied.** [V]
`engine/closing.py` 5-7: the closing question "never moves a feature to later on its own". FREIGHT: the user said in Q-030, Q-064 and Q-096 that fleet maintenance, compliance and branch dashboards follow in the second version (FCT-091, 124, 125). All 30 features are `scope_status: in`; 4 are "must", 26 "nice", 0 "later". Eight of the 30 (FTR-004, 006, 019, 020, 021, 024, 026, 027) belong to what the user deferred. The reverse is lost too: "Dispatch and driver trips must be ready on day one" (FCT-122), yet FTR-002, 013 and 015 are "nice". YOGA: FCT-033 defers reminders and the attendance list; both are in, with screens. Only NASHIK's live tracking was moved. The Spec reader confirms the effect: `deferred_by_user` is empty for YOGA and FREIGHT. Listed as open in D-124.

**D4. Contradictions are found, then filed as "accepted".** [V]
`cmp.scan_ambiguity` does find them: NASHIK ASM-016 (phone code against email), FREIGHT ASM-018 (individual accounts against company accounts) and ASM-019 (two languages against three), HOSPITAL ASM-026 (phone code against single sign-on). `service.py` 2719-2735: Approve all marks every pending assumption `accepted`, including high-impact ones, with no filter by kind. Accepting "These two do not fit together" changes nothing. It also stamps `user_tap` provenance whose quote is the model's own sentence (`self._prov(turn, "user_tap", a.claim)`) and the tier becomes Locked.

**D5. Permissions the user explained never reach the roles.** [V]
`roles[].rough_permissions` is empty for every role in all four exports. FREIGHT Q-089 answers it in detail. The critic reads that field (`structure_draft.py` 374-378), so it had nothing to check against.

**D6. Money and rule entities are missing and no hole is declared.** [V for absence]
- YOGA: rules on cancelling up to 4 hours, credit return and waiting list exist as facts, but class has no capacity field, there is no member credit balance or purchased pack, and nobody may create a pack. Pack price, validity and class size were never asked, and `open_questions` is empty.
- NASHIK: "4% commission" and the delivery fee (FCT-015, 016, 034) have no field, entity or screen. No payout, no order line, no unit for quantity or price. Order states `[placed, payment_pending, paid, cancelled]` have no delivery states.
`domain/structure.py` has no record for a rule, formula, notification or report, and `EntityRecord.states` is a plain list without transitions (l.123). ADR 0017 point 1 leaves transitions to a later stage on purpose; the user's rules that drive them still need a carrier.

**D7. Facts that were not said are stored as user-stated.** [V]
FREIGHT has eight Locked facts "Kind of app: ..." (FCT-105, 111, 113, 116, 119, 126, 130, 143) with three different categories. They come from answers to other questions: FCT-105 "travel_hospitality" has the quote "Trip and location records" from the sensitive-data question. In YOGA all six features cite the same quote "see who is coming"; in FREIGHT all document features cite "register the company with GST number, add users". TruckSetu, the user's own brand, is filed as "Apps you like" (ASM-001).

**D8. Services lose their purpose.** [V] FREIGHT names GPS devices, FASTag, e-way bill, GST e-invoice, a UPI and card gateway, SMS and WhatsApp, and Tally (FCT-049). `integrations` holds "payments" and "messaging" with empty notes. NASHIK: `integrations` is empty although online payment is a must.

**D9. Look and brand mostly do not arrive.** [V]
- Images cannot be read (`intake/pipeline.py` 102, `parsers.py` 644) and nothing in the code ever creates an `AssetRecord`, so `assets` is always empty.
- FREIGHT's "deep blue and orange; truck-and-bridge mark" lands in `brand.assets`. The Spec reader takes only `brand.name` (`packages/compass-intake/.../reader.py` 718) and the design lane looks there for a hex code (`agents/spec/.../design_data.yaml` 6). The colours never reach design. Compass may not ask for hex, and Spec accepts only hex.
- Where nobody was asked, `calm_simple` and `balanced` are filled in, and the design view shows them as plain values.

**D10. Duplicates and odd records.** [V] FREIGHT: singular and plural roles, "Fleet maintenance screens" as a role that even gets its own journey (FLW-017), and about 6 groups of duplicate features. The Spec reader removes 3 of 18 roles and 1 of 30 features. NASHIK: "Online payment" and "Pay for orders online". Every feature has `family: null`, size zeros and `capability_tier: "A"`, including live maps, camera and payments. Nothing in the code sets them.

**D11. Silent failures.** [V] YOGA: `scan_ambiguity` and `seed_research` ran 60 s with 0 tokens, yet `fallback_count` is 0 and the Brief does not say that no contradiction check ran. The Spec reader has to work this out from the spend table. Junk such as "pilot_small", "FASTag", "several locations" and "everyday users" is all that FREIGHT and HOSPITAL have as open questions; YOGA has none. Machine text is shown to the user: "ROL-002 can open SCR-005, which views ENT-001, but may only none it".

### 2.2 What the views drop

- No view contains `open_questions` [V, searched in all three exports].
- `_assumed_details` (`views/consumers.py` 237-245) skips assumptions tied to a slot, and views are "values only". So guessed sign-in, tone, devices, launch size and business model look the same as stated ones in `consumer_views`.
- The module slices keep `decision: accepted` and drop `tier` and provenance (`structure_derive.py` 39, 62-65).
- The Spec reader works from `brief`, so it still sees tiers. It does not read goals, success measures, offline, accessibility, performance, permissions, scale or brand assets (I found no use of them in its code). They survive only as free facts.

## 3. Scale: what happens at 120 screens

1. **Facts are cut before planning.** [V code, R numbers] `structure_controller.py` 177-186 passes `digest[:18000]` characters to the outline call: a raw cut, no notice. The FREIGHT ledger is 35,700 characters, so 80 of 152 active facts are cut. 20 come back as seed lines. My reconstruction from the final Brief: 60 facts missing at the outline, among them 13 rules, 9 service details and 9 constraints; 39 of them reach no drafting call at all (languages, roll-out cities, first-version choices, sensitive data).
2. **Module calls never see cross-cutting facts.** [V] `build_module_input` (`structure_draft.py` 273-279) passes only facts routed to that module. Constraints, compliance, quality needs and context (69 facts in FREIGHT, including "weak network on the road" and "data stays in India") go only to the outline. That is where failure paths and states are written, so the driver flows have no weak-network path.
3. **The outline call is at its ceiling.** [V] 3,781 of 4,000 output tokens for 11 modules, 22 entities and 20 journeys. A real 120-screen plan needs more [I].
4. **The planning range stops at 40-60 screens and 8-14 modules** (`size_bands.yaml` 51-56). It is guidance with an open top, not a cap. Modules above 12 screens are only warned about; 5 of 11 were in FREIGHT.
5. **Cost cap** USD 1.00 per session. The same mechanism caused D1. A call that fails for budget becomes a template instead of a stop or a retry later.
6. **Review.** 185 structure records plus 18 assumptions. The large band requires each module to be accepted, but one tap on Approve all satisfies that (`service.py` 2723). Realistic human review at this size is about 10 decisions, not 185 [I].
7. **Detail per screen is thinner, not comparable.** The 64 model-made FREIGHT screens are close to YOGA's (one sentence, one entity use). The 68 template screens carry almost nothing. In all three runs a screen is one sentence, a pattern, roles and an entity use, by design (`calls/draft_module/system.jinja` 1).

The good part of the design: modules are drafted in parallel in groups of about 12 screens, and slices of 1,700 to 4,500 tokens fit any later call. The approach scales; the limits and the fallback policy do not.

## 4. Restriction

Mostly good. No technology is chosen, no layout is dictated, prompts forbid invented numbers and brands, bands never pad. Points to change:
- Guessed look: `calm_simple` and `balanced` when nobody was asked (all four exports). It pushes every app to the same style. Better: say "undecided".
- Closed lists (section 1). They are the strongest funnel in Compass.
- 17 screen patterns and 12 field types (`structure_patterns.yaml` 17-36). An unknown pattern is blanked, with no wizard, feed, scanner, gallery or board. Fine as a hint; it should allow "other: ...".
- `integrations.mode` defaults to mock_first and `devices` to phones, unseen by the user except in the assumption list.
- Eight declined categories (games, AR, media editors, streaming with DRM, trading, OS utilities, safety-critical medical, special hardware): product policy, acceptable.

Silent holes: D2, D3, D6, D9, D11 and the fact cut in section 3.

## 5. What to add or change, ranked

No item adds a standing question. Effort: S = one or two files, M = one subsystem with tests, L = schema, views and the Spec reader.

1. **Never let a template pass as a plan.** Mark every record `origin: user | model | template`. Retry failed modules, or save them as "not drafted yet". Approve all must not accept template records. Template access should be empty, not "edit" and "view all". Without it: customers can edit rate cards, and Trip has no pickup, truck or driver. Then rerun the large case live. Effort M.
2. **Stop losing words in slots.** Merge on `set` for every list kind unless the fact corrects an earlier one. Keep code plus the user's words ("other: company single sign-on"). Store sign-in per role. Map language names to codes. Report every rejected effect. Without it: farmers get an email login. Not restrictive: it widens the lists. Effort S to M.
3. **Resolve contradictions instead of accepting them.** If the user's own words settle it, code fixes the slot. Otherwise show one plain either-or tap at review, outside the question budget because it settles something the user already said. Approve all skips open contradictions. Effort M.
4. **Honour "later".** A fact such as "X can follow in the second version" sets `scope_status: later` on the features it names, and screens inherit the phase. Effort S.
5. **Give the planner all facts at any size.** Replace the raw cut with a plan per area (area list first, then an outline per area) and pass constraints, compliance, offline and languages to every module call. Raise the outline output limit. Without it: 120 screens are planned from half of what the user said. Effort M.
6. **Rules and money as records.** Rule: statement, formula in the user's words, inputs, affected entities, actor, source fact. Add a check that each rule or number has a field, entity or screen that carries it, or is listed as a hole. Without it: no commission, payout, credit balance or class capacity. No code or schema prescribed. Effort M to L.
7. **One explicit "holes" list in every view.** What is unknown, a safe default, who settles it (user, research, spec), what depends on it. Mark guessed values as `assumed` in the views. Replaces the junk open questions. Without it: the generator fills pack prices and refund rules by itself. Effort M.
8. **Permissions and clean roles.** Fill `rough_permissions` from rule facts, merge singular and plural, drop app names as roles, and check drafted access against the user's rules. A "must not see" fact always wins. Effort M.
9. **Look and brand without choosing them.** Accept logo and screenshot uploads as assets, keep colour words as said ("deep blue and orange") and pass them to design, keep reference apps with what the user likes, use "undecided" instead of `calm_simple`. The Spec reader must read `brand.assets`. Effort M (uploads stored as files), L if images are to be understood.
10. **Propose the forgotten topics for approval, not as questions.** One "we assumed this" card at review with 8 to 12 drafted lines from the facts: notifications (event, who, channel), admin tasks, starting data, provider and account status, offline behaviour, platforms, volumes, account deletion. The mechanism exists (`typical` details, at most 12) but produced only 1, 5, 3 and 2 lines in the four runs. Effort M.
11. **Review by risk.** For large apps show first money, permissions, first-version scope, contradictions, holes and template records, about 10 taps. Modules stay available below. Effort M.
12. **Small honesty fixes.** Count every failed call, including scan and research seeding, and state in the Brief which checks did not run. Give each feature its own quote. Store no "Kind of app" fact from unrelated answers. Remove `family`, `size` and `capability_tier`, or fill them. Plain words instead of "ROL-002 ... may only none it". Effort S each.

## 6. What is good and should stay

- Verbatim quotes on nearly every fact; prompts that forbid inventing numbers, prices, brands and technology.
- Project-specific, mostly tap-to-answer questions within hard caps.
- Documents produce useful facts: FREIGHT's document alone gave roles, rules, retention ("8 years") and services.
- All ids resolve; entity types, enum values and references are consistent in the model-made parts.
- Model-made flows have acceptance lines and sensible failure paths (for example FLW-003, "If location data is not available, show the latest available trip status").
- Problems are detected and exported (`structure.issues`, assumptions). Detection works; acting on it is missing.
- D-124 and the research-inputs README describe the FREIGHT fallback honestly.

## 7. Docs that disagree with the code [V]

- `docs/packages/compass.md` call table: compile_brief "high 8000" (code: low 12000), plan_questions "high 7000" (low 3500), read_chunk "high 4000" (medium 8000), session budget 0.50 (1.00), batch sizes 3/4/5.
- `agents/compass/README.md` says twelve calls; `config.py` has 21. The docs also say there is no live evidence, but live exports exist.
- ADR 0017 says Approve All never creates `Locked`. True for the structure, not for assumptions.

## 8. Not verified

- How a large run behaves after the budget fix: no such export exists and live calls were out of scope.
- HOSPITAL's 71-screen structure is not in its file, so its quality is unknown.
- The fact cut was rebuilt from the final Brief. The in-run ledger at drafting time may have held a few facts fewer.
- I did not run Compass, its tests or the web page, and did not judge the synthetic, Pune or Delhi files.
- Statements about Spec cover only its reader and design input, not the finished Spec Pack.
