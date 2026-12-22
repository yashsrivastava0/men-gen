# Findings register: every known gap, once

This is the working list. The eight audits describe the same defects under different numbers; here each one has a single id, its place in the code, the change, and the test that proves it fixed. Start here instead of researching again.

- **State on 2026-12-22: every finding is open.** When one is fixed, write `fixed <commit>` after its id in the same commit.
- **Read at** commit `b1bee73`. Line numbers move: run `git diff b1bee73 --stat -- <file>` first, and search for the named function if the file changed.
- **Checked** says who confirmed the cause. `code` = the lead read that code or data on 2026-12-22. `audit` = one audit reported it and the lead did not repeat the check.
- **Measure again** with [recheck.md](recheck.md). It takes seconds and costs nothing. The ids it prints are the ids below.

Path short forms: `CM` = `agents/compass/src/mde_compass`, `RA` = `agents/research/src/mde_research_agent`, `SP` = `agents/spec/src/mde_spec_agent`, `SC` = `packages/spec-core/src/mde_spec_core`, `CI` = `packages/compass-intake/src/mde_compass_intake`.

## Fix these first

They produce wrong output in every run, live or mock. They are plain code and need no model call.

| Order | Findings | Why first |
| --- | --- | --- |
| 1 | SPC-01, SPC-02, SPC-03, SPC-06, SPC-12 | The API contract is wrong or unsafe for every app of every size |
| 2 | RES-01 to RES-04 | Research that is already paid for reaches Spec |
| 3 | SPC-07, SPC-08, SPC-18, CMP-14 | Real screens are written before template ones, every app can sign in |
| 4 | PCK-01 to PCK-05, DSG-01 to DSG-04 | Facts that already exist reach the builder |

Changes to `mde_contracts` are not needed for any of these. Changes to the Spec graph (`SC/graph.py`) are needed for SPC-04, SPC-05, SPC-07 and DSG-02.

## CMP: Compass

| Id | What is wrong | Where | Change | Proved fixed when | Checked |
| --- | --- | --- | --- | --- | --- |
| CMP-01 | When a drafting call fails, a template is saved as if it were the plan. Freight: 68 of 132 screens, 15 of 22 entities (`name` and `details` only). "Approve all" accepts it. The only sign is a one-time notice | `CM/calls/structure_floor.py:342-374`, `CM/engine/structure_controller.py:304-309`, `CM/engine/service.py:2719-2735` | Mark each record `origin: user, model or template`. Draft failed modules again. "Approve all" skips template records. Template access is empty, never "everyone may view" | The re-check prints 0 template screens and 0 stub entities for a new large run | code |
| CMP-02 | A later answer replaces an earlier one in list answers. "Phone code for farmers and drivers, email and password for the manager" became `["email_password"]`. Only `object_list` and `geo` merge | `CM/engine/fact_projector.py:453-474` | Merge for every list kind unless the fact corrects an earlier one. Report every rejected answer | Replaying the marketplace facts gives both methods. "Marathi" is kept in freight | code |
| CMP-03 | Closed lists cannot hold the answer. Sign-in allows phone code, email and password, or none: no company single sign-on, Google, Apple or per-role method, although the question asks for it | `CM/catalog/slots.yaml:934-946` | Keep the code plus the user's words ("other: company single sign-on"). Store sign-in per role | Freight "staff sign in through company single sign-on" reaches the Spec Pack | code |
| CMP-04 | "This can follow later" and "ready on day one" change nothing. Freight has 30 features and 0 marked later | `CM/engine/closing.py:5-7` (stated as intended there) | A fact that names a feature and a phase sets `scope_status` on it, and its screens inherit it | The re-check shows later features for freight | code |
| CMP-05 | Contradictions are found, then stored as accepted by "Approve all" | `CM/engine/service.py:2719-2735` | Settle from the user's own words when they decide it. Otherwise show one either-or tap. "Approve all" skips open contradictions | An export never has an accepted "these two do not fit together" | code |
| CMP-06 | `rough_permissions` is empty for every role in every export, synthetic ones included. The review step reads it and finds nothing | read at `CM/engine/structure_draft.py:374-378` | Fill it from the visibility facts. "May not see" always wins over "may see" | The re-check shows roles with permissions | code |
| CMP-07 | Rules, formulas, notifications and reports have no record type. The marketplace's 4% commission has no field, entity or screen | `CM/domain/structure.py:112-125` | Add a rule record: statement, inputs, formula in the user's words, affected entities, who acts, source fact. Every number or rule must be carried somewhere or listed as a hole | Commission and delivery fee appear as rules with "unknown" marks where the user gave no number | code |
| CMP-08 | The fact list is cut at 18,000 characters before planning, without a notice. Freight has about 35,700 | `CM/engine/structure_controller.py:177-186` | Plan per area, then an outline per area. No raw cut | No fact is missing from every planning call | code |
| CMP-09 | Calls that write one module see only facts routed to it. "Weak network on the road", "data stays in India" and languages never reach them | `CM/engine/structure_draft.py:270-279` | Pass constraints, compliance, offline and languages to every module call | Driver flows contain a weak-network path | code |
| CMP-10 | Images cannot be read, `assets` is always empty, and tone is filled with `calm_simple` without asking. All three real exports have the same tone | `CM/intake/pipeline.py:101-102`, `CM/catalog/slots.yaml:1164-1186` | Store logo and screenshots as files. Ask one look batch ([context-contract.md](context-contract.md), section 4). Write "undecided" when nobody was asked | Tone is `stated` or `undecided`, never an unmarked default | code |
| CMP-11 | What is still unknown is not handed on. No view contains `open_questions`, and guessed answers look like stated ones in the views | `CM/views/consumers.py:237-245` | One list of holes in every view: what, safe default, who settles it, what depends on it. Mark guesses `assumed` | Pack price and class size show as holes in the yoga export | code |
| CMP-12 | Topics nobody asks about: units and quantities, volumes, notifications, admin tasks, existing data, store accounts, unhappy paths | `CM/catalog/slots.yaml` (absent) | Not more questions. One "we assumed this" card at review with 8 to 12 drafted lines | The card appears and its lines carry `assumed` | audit |
| CMP-13 | Smaller faults: failed checks are not counted, "kind of app" facts are taken from unrelated answers, `family` and `size` are never filled | see [compass.md](compass.md) D7, D10, D11 | Fix one by one | Per item | audit |
| CMP-14 | Near-duplicate features and roles are kept apart: "dispatch assignment" and "Dispatch management", "dispatcher" and "dispatchers", "driver" and "drivers". Freight has about six feature pairs. The screens are split between the twins, and this is how SPC-08 happens | feature and role merging in `CM/engine` | Merge twins before drafting screens and keep both names as aliases | Freight has one dispatch feature and one dispatcher role | code for the effect, audit for the count |

## RES: Research

| Id | What is wrong | Where | Change | Proved fixed when | Checked |
| --- | --- | --- | --- | --- | --- |
| RES-01 | Spec's reader drops the typed `data` block: flow steps, exceptions, fields, states. That is about 65% of the text | `CI/research_reader.py:40-52` | Carry `data`, `use_note`, source class and link | The re-check prints `True` for typed data. A test compares payloads, not only ids | code |
| RES-02 | A run marked `partial` gives nothing to the product calls. Freight: 885 items become 0 lines | `CI/research_reader.py:213`, `SP/lanes/product/kit/research.py:160-164, 220-224` | Use what is verified and name the gaps | The freight run gives more than 0 digest lines | code |
| RES-03 | Only the first pack of facts is read per call. With full data about 70 facts fit in one pack and freight needs 11 or 12 | `SP/lanes/product/kit/research.py:175-176` | Page packs by module or call. Needed as soon as RES-01 is fixed | Facts for the last module reach its call | code |
| RES-04 | Every lane-decision gap is lost, because the file holds an object and the reader expects text | `CI/research_reader.py:204` | Read the object | Gaps in the file equal gaps seen by Spec (6, 7, 5 and 3 in the saved runs) | code for the reader, audit for the counts |
| RES-05 | Nothing checks that a fact is about this app. Railway refund rules filled the yoga studio's cancellation topic. In a sample of 68: 13 useful, 20 weak, 35 noise | `RA/assemble/items.py:316-328` decides the label without relevance | Ask one more question before a fact fills a slot: this kind of business, topic and country? On "no" it goes to the appendix | The same 68 facts judged again: noise under 15% | code for the label, one reviewer for the sample |
| RES-06 | "Official" also covers a vendor writing about itself and any help page. No fact in four runs is `corroborated` | `RA/assemble/items.py:322-325` | Separate labels: authority, vendor about itself, help page, one source. Money, legal and limits need a second source | The labels appear in Spec, not only in Research | code |
| RES-07 | No place for the facts a coder needs: package and version, config plugin, keys and which side holds them, return link, webhook signature, status list, test data. React Native or Expo support: 0 of 113 dossiers | `RA/data/dossiers.yaml` | Not market research. A separate dated build-facts file, written after providers are chosen, from official docs | Each chosen provider has the file, with a date and links | code |
| RES-08 | A provider may be cited only if every one of its facts is official. Citrix and Azure NetApp pass, Razorpay fails | `SP/derive/seed.py:606-616` | Judge per fact, not per provider. Start from providers the Brief names and those in its country | Razorpay is citable for the India apps | code |
| RES-09 | Platform limits, the compliance register and the design part never reach the pack | no reader in `SP`; no file in `SC/pack.py` | Write them to a pack file marked as evidence | Android permission facts are in the pack | audit |
| RES-10 | Depth is flat: 8 modules, 6 entities, 6 journeys and 3 samples at every size, and nothing above `deep` | `RA/data/depth.yaml`, `RA/data/ceilings.yaml` | Scale by module, role and entity | A 120-screen app has findings for each main module | audit |
| RES-11 | A lane with 0 required slots is scored `strong` | `RA/assemble/quality.py:65` | "Not measured" | The verify lane is never `strong` with 0 of 0 | code |
| RES-12 | Searches are spent on platform facts the repo already has in two dated sheets, and competitor screens can become defaults | `SC/data/platform/capability_sheet.yaml`, `SC/data/policy/store_policy_sheet.yaml`, `SP/derive/inventory.py:857-945` | Use the sheets. Spend the searches on journeys and data shapes. Peer screens are suggestions | No platform topic repeats a sheet row | audit |

## SPC: Spec, wrong or missing content

| Id | What is wrong | Where | Change | Proved fixed when | Checked |
| --- | --- | --- | --- | --- | --- |
| SPC-01 | List operations return one object instead of a list: 37 of 37 in the packs made from real inputs, 0 of 22 in the synthetic one | `SC/contract.py:764-795`: the list wrapper is used only when `response` is empty, and `SP/derive/seed.py:521` always fills it | Decide by operation kind, not by an empty field. Test with a seeded graph, because the synthetic one hides the fault | The re-check shows 0 wrong in every pack | code |
| SPC-02 | Create, read, update and list bodies are copied once from the draft. A field a model adds later appears in the entity and never in the API, and no check notices | `SP/derive/seed.py:512-523` | Build the bodies again from the final entities, or reference the entity schema. A difference is a blocker | Add a field in a test: it appears in all four bodies | code |
| SPC-03 | The client can set payment status, totals, delivery fee, a user's role and server times | `SP/derive/seed.py:512` (every field that is not `id` or derived), `SC/graph.py:98` | Add "who writes this field" to the field record. Default for status, totals, times and owner: the server | The re-check shows 0 operations with a server-owned field | code |
| SPC-04 | Access has no scope. "Customers see only their own bookings" and "dispatchers see their branch" exist only as sentences, and the matrix contradicts them | `SC/graph.py:122-124` | Add scope (all, own, company, branch, assigned), the path that decides it, and hidden fields. A user rule with "only their own" and scope `all` is a blocker | Freight: a customer cannot read another company's booking, finance cannot read driver licences | code |
| SPC-05 | Status moves are invented by chaining the states in the order they were listed: `delivered` to `cancelled`, a driver approving their own advance. A payment provider or a timer cannot be the actor, and a real cycle (available, unavailable) is refused | `SP/derive/seed.py:205-215`, `SC/graph.py:109-113`, `SP/lanes/product/prod_module/validate.py:109, 122` | Actor: role, system, provider event or timer. Add guard and effect. Unknown moves are marked `assumed`. Allow cycles | Payment becomes paid only by a provider event | code |
| SPC-06 | No operations for sign-in, code check, refresh, sign-out, current user, device token, account deletion or upload. File fields point to a "media route" that does not exist | `SC/contract.py:230-231, 939` (`public_operations` is a constant empty list) | A ready set added when a role signs in or a file field exists | Every system screen names a real operation | code |
| SPC-07 | A screen belongs to one app only. Sign-in, profile and settings exist in 1 of 4 marketplace apps and 1 of 5 freight apps | `SC/graph.py:295-297`; `shared_apps` reaches roles at `SP/derive/seed.py:368` and never the screen | Let a screen list its apps and give each app its tasks for shared screens | The re-check shows sign-in in every app | code |
| SPC-08 | The first release writes template screens and postpones real ones. Freight: 25 template screens written, 33 real approved ones waiting. For "dispatch assignment" it wrote 0 of 5 real screens and 4 of 4 template ones. Dispatch Board and Assign Truck Driver wait under the near-duplicate feature "Dispatch management", although the user wanted dispatch on day one. A screen without a feature also borrows its module's features, so an empty feature looks covered | `SP/derive/release.py:7, 223` starts from Compass's `core` mark, `SP/derive/inventory.py:421-429` | Rank by user evidence and by origin (CMP-01). Merge near-duplicate features first (CMP-14). No borrowed cover | The re-check never shows a template screen written while a real one of the same feature waits | code |
| SPC-09 | No screen can approve, accept, deliver or confirm. 0 of 39 status operations are called by a screen, and no check requires it | screen drafting, `SC/validators/` | Every move a role may make needs an action on a screen, or "done by the system" | The re-check shows called operations | code for the count (mock), audit for the missing check |
| SPC-10 | Edit and payment screens do not receive the record's id | `SP/derive/seed.py:1086-1135` | Route parameters from the operation's path | No screen calls `/{id}` without a parameter | audit; the lead saw it on `SCR-083` |
| SPC-11 | No screen names the operation that loads its data, and nothing checks it | screen record, `SC/validators/` | Derive the read from the bindings. A data region without one is an error | Every data screen names a read | audit |
| SPC-12 | Provider callbacks inherit the user login, so a provider gets "not signed in". One sentence says the call is signed, but no scheme, header or key is named, and no status move follows | `SC/contract.py:824-844` | Real path, no user login, signature required, event linked to a status move | A test callback moves a payment to paid | code |
| SPC-13 | Sample records do not match their own schema: 0 of 87 valid | `SC/contract.py:1059-1069` | Generate from the schema and validate each one | 0 invalid samples | audit |
| SPC-14 | The call that writes screens never sees the business rules. It gets at most 3, and only those marked "confirm" | `SP/lanes/screens/scrn/slots.py:362-366` | Pass the module's rules, the story with its acceptance, unhappy paths and field names | The commission and "only their own trips" appear on the right cards | code |
| SPC-15 | Low limits cut content silently: 2 entities per screen, 6 new fields per entity | `SP/derive/seed.py:852`, `SP/lanes/product/prod_module/validate.py:22` | Raise them, lift the field limit for stub entities, and record every cut | A trip can have ten fields. Cuts are visible | code |
| SPC-16 | `rules.md` repeats and contradicts itself, uses the first six words as the subject, and misses "8 years" because years are not a known unit | `SP/derive/seed.py:66-68, 550` | Only rules, no duplicates, conflicts marked. Add years, tonnes, quintals | "Kept for 8 years" has the value 8 | code |
| SPC-17 | Spec's reader drops what Compass saved: brand sentence, user traits, where the app is used, what to borrow or avoid from liked apps, quotes, field names, entity purpose, success measures | `CI/reader.py:718, 769` and the rest of the mapping | Carry them with a trust mark | "deep blue and orange" occurs in the pack | code |
| SPC-18 | The reader works out that a Brief is part template (`mixed` or `fallback`) and nothing in Spec reads that value | `CI/formats.py:351-361`, no use in `SP` | Show it at the gate and enrich thin entities before writing screens | A template-heavy Brief gives a visible warning | code |
| SPC-19 | The screen record cannot say: calculation, conditional display, first use against no results, default sort and filters, live data, state shared between screens, data for maps, chat, calendar and checkout | `SC/graph.py:295-322` | Optional fields only, after SPC-14 | A map screen says what moves, how often and when it is stale | audit |
| SPC-20 | Two screens can get the same route. No check | `SP/derive/`, `SC/validators/` | A check plus a stable suffix | Duplicate paths are a blocker | audit |

## PCK: made, then not delivered

| Id | What is wrong | Where | Change | Proved fixed when | Checked |
| --- | --- | --- | --- | --- | --- |
| PCK-01 | Journeys, personas and stories are never written. Cards cite story ids that no file defines. Freight: 71 flows, 15 personas, 17 stories | `SC/pack.py` (reads `graph.flows` once, at line 190) | One short file per module | The re-check finds every id | code |
| PCK-02 | About half of the files are on no task's reading list: behaviours, integrations, roles, navigation, copy, assets | `SC/pack.py:745-823` | Name them on the tasks that need them | Every file is read by a task or marked evidence | audit |
| PCK-03 | The first task claims 5,000 to 8,000 tokens and really reads 60,000 or more | `SC/pack.py:763, 767` | Count every listed file. Fix DSG-04 | Claimed equals real | code |
| PCK-04 | Expo SDK and React Native versions are known in the repo and the pack says `unpinned`. Its own checklist expects `global/platform.md`, which is never written | `SC/pack.py:593`, `SC/bn.py:117, 126` | Write a dated `platform.md` from the sheet. The builder verifies it at project creation | The re-check prints `True` for stack versions | code |
| PCK-05 | Saved packs have no build plan, because `.gitignore` ignores every `build/` folder | `.gitignore:18` | Rename the folder or add an exception | `build-plan.json` is in git | code |
| PCK-06 | Nobody owns shared components. The wave for them is always empty. In a 140-screen test 18 shared parts were each built by 2 to 4 tasks | `SC/pack.py:828-842`: tasks are only ever given waves W0, W2 and W3 | Owned tasks for shared parts, types and client, frozen before the screens | Each shared part has one owner | code for the empty wave, audit for the count |
| PCK-07 | No check that a whole journey works across tasks. The last two waves are one line of text each | `SC/pack.py:836-837` | One task per main journey and a check after each wave | A journey task exists for each main journey | code |
| PCK-08 | 54 to 64% of a screen card is the same text on every card | `SC/render.py`, state and acceptance libraries | One shared file cited by id. Do this before adding content | Generic share under 25% | audit (mock) |
| PCK-09 | "Anything this pack does not say, you decide" also covers access and money | `SC/pack.py:645` | For access, money and status: deny and ask | The sentence is in `AGENTS.md` | code |
| PCK-10 | `raise_decision` is one sentence. Nothing receives it | `SC/pack.py:649` | A decision inbox with an owner and an answer | A raised question reaches a person and comes back | code |
| PCK-11 | Cuts are silent: 11 approved freight screens are named nowhere, and dropped journeys are computed and shown to nobody | `SP/derive/seed.py:724, 763` (`flows_dropped`) | List each waiting screen and shortened journey, with the reason, at the scope gate | Ledger lists all 76 absent screens | code |
| PCK-12 | No navigation tree: tabs, main destinations, which app a route belongs to, where each role lands | `global/routes.json`, `navigation.md` | Add app, guard, importance, role home and parameter source | A builder needs no guess for the app shell | audit |
| PCK-13 | Nothing is written for the backend engine: no entry page, no slice per entity, no check that a backend can be built | `SC/pack.py` | After the SPC contract fixes: entity slices, access tests, a backend consumer check | The check reports 0 blocked steps for the three flows in [backend.md](backend.md) section 6 | audit |

## DSG: design

| Id | What is wrong | Where | Change | Proved fixed when | Checked |
| --- | --- | --- | --- | --- | --- |
| DSG-01 | The user's look is lost. "Deep blue and orange; truck-and-bridge mark" is nowhere in the output. A colour counts only as a hex code inside the app's name | `CI/reader.py:718`, `SP/lanes/design/data/design_data.yaml:6` | Carry colour words, logo, references and context of use | Both colours reach the design call | code |
| DSG-02 | Standard and large packs ship three directions, none marked. Copy is written in the voice of the first one | `SC/graph.py:377-401`, `SC/data/spec-config.yaml:45`, `SP/lanes/screens/common.py:128` | One chosen direction with a reason. Send only that one | The re-check shows 1 shipped, 1 chosen | code |
| DSG-03 | Six of about 16 direction fields are printed. Audience, avoid list, density, shape, imagery and type character are paid for and dropped | `SC/pack.py:420-425` | Print all of the chosen one | Every filled field is in the file | code |
| DSG-04 | The theme file is about 53,000 tokens for three directions. One usable theme is about 1,700 | `SC` token writer, `global/tokens.dtcg.json` | One theme, roles only, in React Native units. Move contrast reports and name maps to evidence | The re-check shows under 3,000 | code for the size, audit for 1,700 |
| DSG-05 | The design call may not use words about looks. In cards, one such word replaces a specific sentence with a generic one or drops the idea | `SP/lanes/design/dsgn/system.jinja:15` (rule 12), `SP/lanes/screens/scrn/build.py:312-329, 561-566` | Remove it from the design call. In cards warn, never replace | A specific sentence survives with a warning | code |
| DSG-06 | What matters most on a screen is thrown away: regions are sorted by name and labelled "the order carries no meaning". Region details are not printed | `SC/render.py:77-94, 154-155` | Print by importance, with a rank and one line "what the user asks first". Say that rank is not position | Primary regions come first | code |
| DSG-07 | Fixed rules push looks away from the brand: candidates must differ by 60 degrees of hue, and every phone app counts as "consumer" | `SC/data/spec-config.yaml:89`, `SP/lanes/design/data/design_data.yaml:9` | Drop the hue rule when any brand colour is known. Take audience from the role | A driver's work app is not "consumer" | code |
| DSG-08 | Status colours can look like the brand colour, strong oranges turn brown, touch size is 44 where Android asks for 48 | token derivation, see [design.md](design.md) 1.1 | Add these three checks | No status colour is confusable with the brand | audit |
| DSG-09 | The user approves Gate 2 without seeing a colour | `SP/views/g2.py` (no look in it) | A look tab. Depends on DSG-10 | The approval stores the chosen look | code |
| DSG-10 | No step turns facts into one approved look, and there are no example screens | does not exist | Design step: facts, 2 or 3 drawn looks, the user picks, `DESIGN.md`, one theme, pilot screens. **New scope: needs the owner's yes.** Run the test in section "Prove it" first | The blind test in [design.md](design.md) section 6 | proposal |

## SCL: size and change

| Id | What is wrong | Where | Change | Proved fixed when | Checked |
| --- | --- | --- | --- | --- | --- |
| SCL-01 | Over 60 screens per app the check blocks even when the user accepted it | `SC/validators/release.py:86-97` | Accept recorded consent | A 61-screen app with consent passes | code |
| SCL-02 | "Everything in one release" leaves 75 freight screens waiting and says it is recorded | `SP/derive/release.py:429-434` | Include them or rename the choice. Refresh the estimate | Freight writes all approved screens | code for the branch, audit for the count |
| SCL-03 | Two contract files pass their 4,000-token limit near 100 to 120 screens and end the run | `SC/data/spec-config.yaml:16`, `SC/bn.py` | Split them like the resource files | A 120-screen synthetic run is approved | audit |
| SCL-04 | Tokens are counted at 3.0 characters for every reader, about 20% too few for one profile | `SC/data/spec-config.yaml:22` | Use the reader profile's own numbers | No task is over budget at 2.5 | audit |
| SCL-05 | A task limits what is read, not what is written. The largest writes 12 screens | `SC/pack.py` task grouping | A limit on screens per task | No task writes more than about 6 | audit |
| SCL-06 | After approval any change is a full new run | `SP` service | Regenerate by changed input. The base is good: one new field changes 12 of 182 files | A field change rewrites only its files | audit |
| SCL-07 | The second release phase exists only in the docs | `docs/architecture-v3/15`, `19` | Build it on SCL-06 | Waiting screens can be generated without a new run | audit |
| SCL-08 | The only real large export is a broken run, and it was never repeated after its cost limit was raised from USD 0.50 to 1.00 | `docs/compass/research-inputs/thorough-freight-fleet-india.json` | One live large interview after CMP-01 to CMP-08. Owner or lead only | A new export with 0 template records | code |
| SCL-09 | The 28,000-token task size was chosen, not measured | `SC/data/spec-config.yaml:14` | Test the same card at 15k, 28k and 60k. Needs live budget | A measured number with its report | audit |

## Prove it

Nobody has built a screen from a pack. Before any large new part (DSG-10, SCL-06, SCL-07), run the three-screen test: driver home, dispatch list and yoga booking, each built from (a) today's pack, (b) the pack with the facts restored and one small theme, (c) that plus `DESIGN.md` and one example screen. The owner ranks nine screenshots blind. If (c) does not clearly beat (a), do not build the Design step.

## Corrections to the audits

The lead checked the audits against the code. Where they differ, this page is right.

| Audit text | Correct |
| --- | --- |
| [consumer.md](consumer.md) section 4: 9 of 10 marketplace lists are wrong. The first version of the [README](README.md) said 36 of 37 in total | **10 of 10, so 37 of 37.** An order has a field called `items` (its order lines). Counting "has `items`" mistakes that for a list. Test for `next_cursor` |
| [backend.md](backend.md): the callback has no signature | The contract has the sentence "Signed by the provider". It names no scheme, header or key, so the defect stands |
| [spec-flow.md](spec-flow.md): 16 stub entities in freight | 15 |
| [spec-flow.md](spec-flow.md): `shared_apps` never reaches the graph's `Screen` | True, but it does reach the roles' app list, which is why every role is listed in every app |
| [backend.md](backend.md): the client can set a sensitive field in 16 of 18 and 12 of 42 operations | The re-check prints 14 and 10. It does not count owner references. Both are right for what they count |
