# Audit: information flow inside the Spec agent (approved input -> Spec Pack)

Read-only audit at HEAD (b1bee73), 2026-12-22. No repo change, no git write, no live call, `.env` not read.

## 0. Scope, method, labels

**Inputs.** Compass exports `standard-produce-marketplace-nashik.json` ("Nashik", standard) and `thorough-freight-fleet-india.json` ("freight", deep).

**Packs.** `docs/spec-agent/outputs/mock-2026-11-14/run_01M7E28A6JCX8XWHJHTXSY9NNX` (Nashik) and `run_01M7E28H15VZPHZKPQBFNDDS9Y` (freight). Agent code that made them is identical to HEAD (empty diff c6d5872..HEAD over agents/spec, spec-core, compass-intake).

**Labels.**
- **(a)** mock placeholder only. Not reported as a finding.
- **(b)** deterministic code output or a code-fixed limit. A live run gives the same result unless noted.
- **(c)** the field does not exist in the schema.
- **[V]** I verified it by script or by reading the code. **[I]** I infer it.

**Limits of this audit.**
- Both packs had no Research (`research_path: null`). Research flow was checked separately, offline, by deriving with the saved `research.json` files.
- No live *pack* is in the repo, only nine live *reports* (counts, costs, first errors). So I could not see what a live SCRN call adds to a card. Region, action and input counts in the mock packs equal the deterministic baseline (regions 58/58 and 99/99, actions 56/56 and 90/90). "(b)" for card structure therefore means "this is the draft the model is handed, and no check forces it to improve".
- Everything rests on two inputs.

File shorthand: `seed.py`, `inventory.py`, `release.py` = `agents/spec/src/mde_spec_agent/derive/`; `slots.py` = `agents/spec/src/mde_spec_agent/lanes/screens/scrn/slots.py`; `pack.py`, `render.py`, `contract.py`, `graph.py` = `packages/spec-core/src/mde_spec_core/`; `reader.py`, `formats.py` = `packages/compass-intake/src/...`.

## 1. Verdict

The architecture is sound and design freedom is well protected: the pack does not dictate looks. The problem is the opposite of over-restriction in design. **The pack is thin on what the app does and heavy on generic text.** Three causes:

1. Real approved content is lost by code before any model sees it (screens, stories, flows, facts, purposes, labels).
2. Content that is produced and paid for is never written to the pack, or is written to files no build task reads.
3. More than half of every screen card is library text that is the same for every app.

A code generator reading these packs would build correct error states around screens that often lack the action, the data or the rule that is the point of the screen.

## 2. Field-by-field flow

### 2.1 Table

| Information | Nashik in -> out | Freight in -> out | Where it goes | Verdict |
|---|---|---|---|---|
| Screens | 28 -> 27 (1 merged) + 10 added = 37 | 132 -> 56 + 9 system = 65 | screens/ | freight: 76 approved screens absent (75 deferred, 1 merged) (b)[V] |
| Purpose of absent screens | n/a | 0 of 76 | nowhere | DROPPED (b)[V] |
| Features | in / later in scope-ledger.json | same | scope-ledger | in features carry outline "" (b)[V] |
| Feature intent (in-scope) | 1 of 7 | 1 of 17 | module calls only | DROPPED from pack (b)[V] |
| Story text | 1 of 8 | 1 of 17 | graph only | DROPPED; cards cite `US-...` ids that resolve nowhere (b)[V] |
| Flows / journeys | 7 flows, 36 steps -> graph 7 / 34 | 20 / 106 -> graph 72 / 396 (52 per-role copies made by code) | **0 files in pack** | DROPPED (b)[V] |
| Flow acceptance | 0 of 20 | 0 of 30 | nowhere | DROPPED (b)[V] |
| Flow alternates (what if) | 0 of 11 | 0 of 12 | nowhere | DROPPED (b)[V] |
| Goals | 0 of 7 | 0 of 20 | nowhere | DROPPED (b)[V] |
| Personas | 0 of 9 | 0 of 15 | graph only | DROPPED (b)[V] |
| Entities | 10 -> 10 | 22 -> 22 | data-model/, contract/ | kept |
| Fields | 43 -> 53 (only `id` added) | 72 -> 94 (only `id` added) | same | kept, not enriched by code |
| Entity purpose | 0 of 10 | 0 of 22 | no schema field | DROPPED (c)[V] |
| Field display name | differs from key 18 of 43 | 40 of 72 | no schema field | DROPPED (c)[V] |
| Statuses | 5 of 10 entities | 6 of 22 | lifecycle | names kept; transitions INVENTED (section 6.2) |
| Roles | 9 | 15 | roles-and-access.md | name + goal + apps, and "apps" is wrong (6.1) |
| Role x entity access | kept | kept | auth-matrix.json, x-access | kept, but record scope is not expressible (c) |
| Facts: rule-like kinds | 14 -> rules.md | 51 -> rules.md | in every task's prefix | kept, noisy (2.4) |
| Facts: other | 28 of 44 in no .md | 99 of 151 in no .md | nowhere, or scope-ledger.json | DROPPED (b)[V] |
| Assumptions the user accepted | 16 | 18 | citable ids only | text DROPPED (b)[V] |
| User's own words (quotes) | only a `has_quote` flag | same | reader.py:161-184 | DROPPED at intake (b)[V] |
| Tone, density, brand words | DSGN call only | same | design-direction.md, trimmed | partly DROPPED |
| Languages | en, hi, mr | brief facts say en, hi, mr; pack has en, hi | copy, i18n | CONTRADICTION passed on (freight) |
| Integrations | INT lines | INT lines | integrations.md | mode, need, mock behaviour, events, providers omitted (b)[V] |
| success_measures, scale_launch, problem_value, traits, onboarding_approvals, constraints.must_use, open_questions, uploads/sources, glossary synonyms/avoid, references borrow/avoid | present in brief | present | not carried by intake (formats.py ~457-516, reader.py:769) | DROPPED (b)[V] |
| Compass research view | only `consumer_views.research` read | same | evidence | partly used |
| Research items | see 2.5 | see 2.5 | prompts; max 2 lines per card | mostly DROPPED |

### 2.2 Screens: the largest single loss (freight) (b)[V]

- `release.py` starts from Compass `phase: core` (34 screens), pulls in 20 more, and defers the rest. All 132 were `decision: accepted`.
- **It keeps generic CRUD screens and defers the real ones.** Kept: "dispatch assignment" list/details/new or edit/status, "fleet management" x4, "compliance management" x4, "finance management" x4, "Invoices and payments" x4, with purposes such as "Browse and pick from X" and "See one item of X in full" (these are Compass padding screens). Absent: Dispatch Board, Open Bookings, Booking Dispatch, Assign Truck Driver, Branch Availability, Reassign Trip, Fleet Overview, Truck Details, Edit Truck, Expiring records, Company users, Request a quote.
- The user's own fact is in the pack: "Dispatch and driver trips must be ready on day one" (RUL-S037). The Dispatch Board is not.
- **Silent loss.** 29 absent freight screens (1 in Nashik) serve a feature whose ledger status is `in`. The ledger lists features, not screens, so 11 of those 29 names appear nowhere in the pack. The code generator cannot know they were approved.
- **FTR-008 "Quote requests" is `in` with no real screen.** It counts as served by Sign in / Verify / Profile, because `inventory.py:428` gives a screen with no features "the features of its flow or module". SCR-011 "Request a quote" is gone and release.py reports the feature as having a screen.
- The operator can change scope at G1.5, but nothing at that gate says "29 screens of in-scope features are cut" [I, from the ledger's content; I did not open the G1.5 view].

### 2.3 Entities

- **16 of 22 freight entities are stubs already in the Compass export**: only `name` + `details` (Trip, Trip Update, Truck, Driver, Invoice, Payment, Rate Card, Branch, Vehicle Document, ...). The root cause is upstream, but Spec passes them on **without a flag** (b)[V].
- A live PROD-MODULE call may add at most 6 fields per entity (`prod_module/validate.py:22`). A Trip or an Invoice needs more than 6 (b)[V for the limit].
- Effect: freight "Trip Status" (SCR-028) is a form asking for `name` and `details`. "My Trips" shows `Trip.name` and `Driver.name`, with **0 actions**. "Trip Details" shows `Trip.details` and has 0 actions. The driver cannot accept a trip or say reached / loaded / delivered.

### 2.4 Global files

**rules.md** (in the prefix of every task) (b)[V]
- Each line is "subject: statement", where the subject is the first 6 words of the statement (`seed.py:550`). Result: "TruckSetu has 400 trucks: TruckSetu has 400 trucks."
- Seven freight lines begin "What must be in the first: ...". Duplicates: S027-029 / S036-038 / S045-051; Nashik S003 / S013.
- Contradictions pass unflagged: a rule says English, Hindi and Marathi but copy has en, hi; S030/S039/S040 say fleet maintenance, compliance and branch dashboards come later, while 12 screens of them are in the release.
- 0 of 68 rules have a structured `condition`; 2 per app have a `value`.
- A live model cannot repair rule text: `prod_module/patch.py` keeps the base rule's wording.

**glossary.md** (b)[V]: "term: term" duplicates, raw `entities.ENT-x: {"statuses": ...}` and `verbs.cancel: cancel` padding.

**Facts that disappear completely** (b)[V]
- Freight: FCT-086 "Staff sign in through the company single sign-on with email" ("single sign" occurs in 0 pack files); FCT-030 "Customers can book a load with pickup and drop addresses, material, weight and date"; the Mumbai/Chennai roll-out; brand colours deep blue and orange with the truck-and-bridge logo; "Some users are new to apps".
- Nashik: Pune, grapes.
- Only in scope-ledger.json, which no task reads: GPS/telematics, FASTag, Tally, WhatsApp, e-invoice, split or merge loads, approval limits, refunds, expiry reminders.
- Facts reaching neither a rule nor any module call: Nashik 5, freight 30.

**design-direction.md** (b)[V]
- One line per direction: mood, ambition, motion, voice (`pack.py:420-425`). Personality, emotional goals, depth, shape, density, imagery, type character, seed colour, avoid-list and role variants are generated by the model, paid for, then dropped.
- Three candidate directions are listed. **No field or line says which one was chosen** (grep for a chosen/selected direction in both packages: 0 hits).
- Brand colour counts only if Locked AND written as a hex (`brief.py brand_facts`). "Deep blue and orange" is ignored and the model is told no brand colour is locked.

### 2.5 Research

Checked offline with the saved Nashik run (complete, 361 items) and freight run (partial, 885 items) [V].

- Items eligible for a card's `usually` lines: **28 of 361** and **33 of 885** (main store and six item kinds only). The cap is 2 lines per card, 4 offered.
- With the typed view the pipeline really uses (`run/steps_code.py:62`), 24 of 26 Nashik screens and 48 of 52 freight screens get at least one offered item. So this path works.
- A partial Research run contributes **nothing** to the product lane: `is_thin` returns early (`lanes/product/kit/research.py:160, 220`). The freight run's 126 rules and 70 workflows are ignored there.
- Deriving with Research adds 0 rules by code. Rules come only if a model cites them.
- Provider ids attached to integrations are poor: payments gets "Microsoft Dynamics 365 Finance", "PayPal", "Rajmargyatra"; messaging gets "Cybersource".
- `platform_constraints` (18 / 134), `compliance_register` (4 / 2) and `lane_decisions` (23 / 23) never reach the screen lane and have no file in the pack. The code generator is not told app-store, permission or consent constraints that were researched.

## 3. What each model call sees and may write

All (b) for what is seen, (c) for missing output fields. [V] by reading code.

| Call | Sees (caps) | Does not see | May not write |
|---|---|---|---|
| SPEC-PLAN | clipped lines: idea 300 chars, module purpose 160, persona goal 120, assumption 80, integration 120; research 40 items x 160 chars | user quotes, success measures | module purpose or role goal unless empty |
| PROD-MODULE | 5 entities, 12 stories, 20 rules per call; feature intent 160, story 100-120, rule 200, stage 50, fact 220 chars; 60 facts per module by id; 15,000-char chunks | entity purposes, field labels, user quotes, assumption texts | field label or description; op fields only key/type/required (no enum, ref, constraint); more than 6 new fields; new non-join entities |
| PROD-JOURNEYS | flows | | acceptance; and **its whole output never reaches the pack** |
| SCRN | up to 4 cards per call; idea, apps, roles + goal, modules, entity names + statuses; per screen: feature intents, entity fields as key:type, operations, linked screens, up to 3 moments, 4 norms, 2 delights, up to 3 rules **only if flagged confirm** (`slots.py:362-366`) | **the business rules**, Brief facts, stories and their acceptance, flow alternates, entity purposes, field labels, refs and constraints, user words | see 3.1 |
| BEHAV | 12 rules, 700 chars per behaviour | | result goes to behaviors.md, which no task reads |
| DSGN | category, brand words, tone, density, 12 entities | brand assets, non-hex colours | result trimmed (2.4) |
| MOCK-HERO | entities | | **result never reaches the pack** |

The SCRN gap matters most. Nashik's 4% commission and freight's "Drivers can see only their own trips" are invisible to the call that writes the screens.

**Waste in the one full live freight run** (`live-2026-11-14/run_01M7CQCXT7XKPQKGVVT7JGYTQH.report.json`)[V]: PROD-JOURNEYS cost USD 0.089 and 159,376 output tokens, 4 of 5 calls fell back, and nothing of it is in the pack. MOCK-HERO cost USD 0.019 and is also not in the pack. Together about 20% of that run's USD 0.538.

### 3.1 Fields missing from the screen schema (c)[V]

- **Calculation:** no way to say "total = sum of lines + delivery fee + 4%".
- **Conditional display** per region, input or action (only a card-level `role_conditions` string, which code fills with "what each role sees and may do here differs; the access rows...").
- **First use versus empty versus no results:** one `empty` state. States are written by code; the model cannot add a domain state.
- **Default sort, available filters, search scope.** 0 of 11 Nashik and 0 of 14 freight list screens have a filter, sort or search action, though the API contract has filters and sorts.
- **Real time:** `live` exists on regions and is `none` on 58 of 58 and 99 of 99, including the trip map.
- **State shared across screens** (cart, draft booking, selected account).
- **Per-type data** for map, chat, calendar, media and checkout. Shapes have attributes (columns, grouping, selection, stream) but `render.py:77-94` does not print them in the card; they are only in needs.json. 18 of 58 and 24 of 99 regions have such attributes.
- **Upload endpoint, auth endpoints** (sign in, OTP, reset): none in openapi (c).

## 4. Hard caps and silent trims

"Reported" means a reader of the pack can tell something was cut.

| Cap | Value | Place | Reported? |
|---|---|---|---|
| Entities per screen | 2 | seed.yaml, `seed.py:852` | no |
| Key / text / media / money / date / location fields per region | 5 / 2 / 2 / 3 / 2 / 2 | `seed.py:134-144` | no |
| Regions per screen | 8 | `seed.py:878` | no |
| Form inputs | 7 phone, 14 web | `seed.py:1131-1135` | no (0 fields lost on these two inputs) |
| Mobile fit | 3 primary regions, 8 regions, 4 columns | spec-config; `validators/screens.py:363-442` | warning, not in pack |
| Effect steps per action | 3 | graph, `seed.py:1190` | no |
| New fields per entity | 6 | `prod_module/validate.py:22` | re-ask, then fallback |
| Facts per module call | 60 by id | slices.py | no |
| Rules shown to SCRN | 3, confirm only | `slots.py:366` | no |
| Rules shown to BEHAV | 12 | behav lane | no |
| Norms / delights / moments per screen | 4 / 2 / 3 | lane.yaml | no |
| `usually` lines per card | 2 | lane.yaml | no |
| Extra acceptance lines | 1 / 2 / 3 by profile | lane.yaml | R-code log, not in pack |
| COULD ideas | 2-3 per screen; 5 / 12 / 30 per app | lane.yaml | R-code log, not in pack |
| Purpose | 2 sentences | schema | re-ask |
| Contract filters / sorts | 8 / 8 | `contract.py:96-97` | no |
| Glossary | 700 tokens | spec-config | no |
| Screens per app and phase | 60 | spec-config | yes, consent at G1.5 |
| Card / task / prefix budgets | 3,000 / 28,000 / 10,000 | spec-config | yes, raises instead of cutting |

The two-entity cap has a visible victim: the freight branch dashboard promises "utilisation, on-time delivery and revenue per truck" but binds only Trip.name and Truck.name, because Invoice was the third entity.

## 5. Boilerplate (measured)

Method: replace the screen name with a token; a line or unit that repeats on 5 or more screens counts as generic.

| | Nashik (37 screens) | Freight (65 screens) |
|---|---|---|
| Card characters that are generic | **53.8%** | **63.9%** |
| Non-system median / min / max | 55% / 29% / 72% | 65% / 50% / 81% |
| States, share of card | 16% | 15% |
| Distinct state texts | 28 texts for 266 states | 32 texts for 474 states |
| Acceptance, share of card | 23% | 34% |
| Library acceptance lines | 173 of 203 | 495 of 565 |
| Copy, share of card | 12% | 11% |
| Purpose + regions (the app-specific core) | **16%** | **12%** |

Samples. Nashik: SCR-014 29%, 008 41%, 021 49%, 020 50%, 012 53%, 010 55%, 013 60%, 023 64%, 024 66%, 016 68%, 018 70%. Freight: 031 50%, 033 55%, 066 58%, 109 61%, 051 63%, 123 64%, 108 67%, 107 71%, 081 74%, 048 76%, 069 81%.

**Task tokens** (as declared by the build plan) [V]
- Nashik: 23 tasks, average 11.9k of 28k, max 20.5k. Freight: 41 tasks, average 12.7k, max 27.5k (live freight max 27,868). So the average task has room for more real content, but the largest freight tasks do not. Remove boilerplate first, then add.
- The prefix is 27% of all freight reads (3,917 tokens x every task), and half of that prefix is rules.md.

**The W0 foundation task understates its read by about 8 to 9 times (b)[V].** It lists `global/routes.json` and `global/tokens.dtcg.json` as reads (`pack.py:763`), but its `read_tokens` is only prefix + allowance (`pack.py:767`).

| | Declared | Real (prefix + allowance + routes + tokens file) | Budget |
|---|---|---|---|
| Nashik | 6,500 | about 61,200 | 28,000 |
| Freight | 7,917 | about 63,700 | 28,000 |

The tokens file alone is 53.5k tokens, because it holds three full candidate directions with contrast reports. The budget check passes only because these files are not counted.

**Files no task reads:** 75 of 140 (Nashik) and 137 of 242 (freight), including roles-and-access.md, navigation.md, behaviors.md, integrations.md, needs.json, assets.json, scope-ledger.json, auth-matrix.json, events.json, openapi.yaml, copy files, app.md and all COULD files. W0 is titled "types, API client" and is not given openapi.yaml or components.yaml.

**Other build-plan points**
- W7 is "run the scenarios on the mock profiles" (`pack.py:837`). The pack contains neither scenarios nor mock profiles.
- There are no backend tasks.
- The saved example packs in docs/ have no `build/build-plan.json`: `.gitignore` line 18 (`build/`) excludes it. If a hand-off repo ever inherits that ignore rule, the plan would be lost there too [I].

## 6. Correctness of deterministic output (b)

All measured over all screens [V].

### 6.1 Apps, roles, navigation

- **Shared screens belong to one app only.** `shared_apps` exists in `inventory.py:58, 451, 1023` but never reaches the graph's `Screen` (`graph.py:295-322` has only `app_id`). Nashik: 3 of 4 apps have no Sign in, Profile or Language screen. Freight: 4 of 5 have no Sign in, Verify or Profile, and the Customer portal lacks 12 of its 23 screens. Nothing in the pack says a screen is shared. A generator working per app will build apps with no way in.
- **Every role is listed in every app:** 9 x 4 and 15 x 5 (`seed.py:364-385`).
- 6 freight actions jump to a screen of another app (customer Bookings -> Finance portal; Driver Profile -> Register company in the Customer portal).
- 9 Nashik and 15 freight screens are reachable only through a `leads_to` line; no screen has an action that opens them. No screen is completely unreachable (good).
- The driver app's home is a generated list, "trip updates and delivery proof" (SCR-092), not "My Trips".

### 6.2 Business actions and lifecycles

- **No lifecycle transition can be performed from any screen:** 0 of 14 (Nashik) and 0 of 12 (freight). Approve a seller, accept or deliver an order, confirm a booking, resolve a claim: none has an action.
- **Transitions are invented as a straight chain through the status list** (`seed.py:205-215`). Examples: paid -> cancelled, delivered -> cancelled, delivered -> unable_to_deliver, approved -> rejected, succeeded -> failed. They are not marked as assumed in the pack.
- `validate.py:122` refuses a lifecycle without a terminal status, so a genuine cycle (available <-> unavailable) is rejected. The live run hit it: "entity ENT-006: no terminal status".
- 14 of 56 and 36 of 90 actions are just "go to X". 45 of 59 and 92 of 107 operations are used by no screen.
- 2 of 8 Nashik create/edit screens have no saving action (Business account, Account profile).

### 6.3 Forms

- **Foreign keys asked of the user with no lookup:** 14 of 14 ref inputs. A buyer "chooses" their own buyer account; a customer "chooses" their own company on New booking; a transport partner picks the order and the partner on Update delivery (SCR-021), whose purpose is to update the **status**, which is not on the form.
- **Computed values asked of the user:** Nashik SCR-012 "Review order" requires the buyer to type `produce_total` and `delivery_fee`. 0 fields in either graph are marked derived. The 4% commission is on no card.
- SCR-026 "Review seller" records "an eligibility decision", but the decision is not an input. It asks for `reviewed_at`, which the server should set.
- 5 Nashik and 8 freight edit screens PATCH `/{id}` with `params: []`, so the record is unknown (for example SCR-021).
- Labels come from field keys, not the approved field name: 16 of 38 and 27 of 58. Ten end in "id" ("Transport partner id").

### 6.4 Data and contract

- Screens bound to no data: 10 of 37 and 19 of 65 (Marketplace overview, Trip Map, People, Performance filters).
- `status` is in the create/update body of 8 of 19 and 10 of 43 write operations, including `paid` on POST /orders. Only `id` and derived fields are excluded (`seed.py:512`).
- **CRUD bodies are copied once at seed** (`seed.py:520-521`). I proved the effect in memory: adding a required `delivery_address` to Order gives an entity schema that requires it and a POST /orders body without it. Validators report 0 new findings. In a live run every field PROD-MODULE adds would be missing from the write body, which also forbids extra properties.
- **30 of 30 and 42 of 42 schema examples fail their own JSON schema** (missing ids, money as "₹1,415.00" instead of an object, dates as "now+1d").
- Cards point to `mock: {profiles, hero}`; neither is in the pack.
- Record-level scope ("own bookings only", "trips of their branch") exists only as prose in rules.md. auth-matrix has no way to say it (c).

### 6.5 Sign-in

- Freight Sign in asks for `identifier: email` + `secret`. The Brief says customers and drivers use phone codes and staff use SSO.
- "Verify phone code" is guarded by `signed_in`: the user must be signed in to finish signing in. There are two verify screens (SCR-002, SCR-079).
- `submit_credentials` only navigates.

## 7. Ranked fixes

Effort: S up to a day, M a few days, L a week or more. None of these tells the generator how the app looks.

| # | Fix | Files | Why the generator suffers | How, without dictating looks | Effort |
|---|---|---|---|---|---|
| 1 | Release keeps real screens over generic CRUD padding; no borrowed features; every absent screen listed with name, purpose, reason, and shown at G1.5 | release.py, inventory.py:428, pack.py ledger | It builds "dispatch assignment list" and never learns a Dispatch Board was approved | Rank by user evidence and named screens; the ledger is facts, not design | M |
| 2 | Shared screens and true role-to-app mapping | inventory.py, graph.py Screen (`app_ids`), seed.py:364-385, render, pack | 3 of 4 and 4 of 5 apps have no sign-in | Membership only | M |
| 3 | Give SCRN what the screen is for: module rules, story + acceptance, flow alternates, entity purpose, field labels, refs, relevant facts | slots.py, scrn templates and schema | Cards miss the commission, scope limits and unhappy paths | More facts in, no form words out (that check exists) | M |
| 4 | Every transition a role may perform needs an action on some screen, or an explicit "done by system/outside"; add the validator | seed.py, validators/screens.py | Nobody can approve, accept, deliver or confirm | States the ability, not the control | M |
| 5 | Contract correctness: server-owned status, timestamps and totals; rebuild CRUD bodies after the product lane; lookup operation for each ref; own-record refs filled from session; route params on edit screens; auth, OTP and upload operations | seed.py:512-523, 1086-1135; contract.py; prod_module/patch.py | Forms ask for ids and totals; new fields cannot be saved; no auth API | Pure data semantics | M-L |
| 6 | Write stories, journeys and personas to the pack (one short file per module) and put them, plus behaviours, roles and integrations, into the reads of the tasks that need them | pack.py:366-432, 745-823 | Cited ids resolve nowhere; end-to-end intent is lost; paid model output is thrown away | Intent and acceptance only | M |
| 7 | Move library states and acceptance to one file, cited by id; cards keep only what is specific | render.py, library loaders, pack.py | 54-64% of each card hides the 12-16% that matters | Same content once; frees the room fixes 3 and 6 need | M |
| 8 | Honest W0: split tokens per direction, name the chosen one, count the files, give W0 openapi and components | pack.py:748-773, tokens writer | The first task reads about 61-64k against a 28k budget | The chosen direction stays Default, still overridable | S-M |
| 9 | Do not invent lifecycles: ask, or mark `assumed` in the pack; allow cycles; flag stub entities and lift the 6-field cap for them | seed.py:205-215; validate.py:22, 122 | It codes "delivered -> cancelled" as a rule and a Trip with `name` + `details` | Honesty label plus better data | M |
| 10 | Carry what intake drops: quotes, field labels, entity purposes, success measures, accepted assumptions, must-use, SSO and other access facts, colour words, avoid-lists | compass-intake, graph.py, seed.py | The user's own words and named constraints vanish | Carried as evidence with a trust grade | M |
| 11 | Clean rules.md: only rules, real subjects, no duplicates, contradictions flagged `[confirm]` | seed.py:538-559, prod_module/patch.py | Every task pays for noise and conflicting instructions | n/a | S |
| 12 | Add screen fields: calculation, `shown_when`, first-use and no-results, default sort/filter/search, live need, shared state, per-type data; print region attrs | graph.py, scrn schema, render.py:77-94 | Maps, chat, checkout and lists arrive with no behaviour | Says what data and when, not which widget. All optional, so the model is not forced to fill them | L |
| 13 | Valid examples; mock profiles, hero records and scenarios in the pack | contract.py:1059-1069, pack.py | 72 of 72 examples are invalid; W7 cannot run | Data only | M |
| 14 | Full design-direction text; use brand colour words | pack.py:420-425, brief.py | The generator gets one line of the feel that was written | Feel and avoid-list, still Default or Open | S |
| 15 | Research: partial runs feed what is verified; platform and compliance items reach a pack file; filter provider ids by integration need | kit/research.py:135-220, pack.py | Verified permission and consent constraints are lost; wrong vendors suggested | Marked as evidence, never as a rule | M |

**Order.** 1, 2, 4 and 5 are wrong output and come first. 7 and 8 make room. Then 3, 6 and 10 add context. 12 last, since a richer schema is of little use while SCRN cannot see the rules.

**Over-restriction check.** I found little in the design area. Restrictions worth relaxing are functional: two entities per screen, the terminal-status rule, six new fields, three effect steps, code-only states, and "keep the draft rule text". Each forces a live model back to a poorer draft.

## 8. HANDOFF.md section 6: status at HEAD

| Gap | Status |
|---|---|
| No type-specific screen fields | Still true. Shape attributes exist but are not printed in cards [V] |
| G1.5 "change" moves not applied | Fixed (`steps_code.py:72` passes `moves_in_force`) [V] |
| Verify only final stage, class A patches | Not checked |
| critic_vendor always "same" | Changed per commit message; not checked in code |
| Limiter not halved on 429 | Changed per commit message; not checked in code |
| No change controller | Not checked |
| Exports without structure give 0 entities | Still true by code reading [I] |
| Bench never opened in a browser | Closed per docs; not re-run |
| Partial Research match for freight | Still true, and it silences the product lane [V] |

## 9. What is good

- Trust grading is honest: a value is Locked only when tied to the user's words, else Default, Open or assumed.
- The packager raises on a budget breach instead of cutting text, and detail files keep whole texts.
- Unknown operations are marked `unspecified`; unknown bindings are dropped with a note. Validators reject numbers that no fact states (seen working in the live report: "never invent a number").
- Design freedom is real: AGENTS.md says "HOW it looks is yours", form words ("side by side", "bounce") are refused, regions are alphabetical with "the order carries no meaning".
- The contract layer is strong: per-list filters and sorts, cursor paging, error codes with recovery, idempotency, roles on lifecycles, auth matrix.
- Every approved entity and field survives; every screen has some entrance; merges are recorded; output is byte-stable.
- Cost is low: USD 0.54 for the full live freight run. There is ample room to send more context.
