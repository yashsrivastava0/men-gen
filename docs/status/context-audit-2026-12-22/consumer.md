# Consumer audit: can a front-end code generator build a good app from the Spec Pack?

Role taken: the future Expo / React Native engine. Input: the four mock packs in `docs/spec-agent/outputs/mock-2026-11-14/` (the fourth, synth60, is in git history only, last in commit `a10cbafb`).
Short names: yoga (287S, 18 screens, compact), market (28A6, 37 screens, 4 apps, standard), freight (28H1, 65 screens, 5 apps, deep), synth60 (28TP, 60 screens, 1 app, deep).

Evidence tags: **[V]** I verified it in a file, in code, or by running a read-only script. **[I]** I infer it. **[M]** seen in a mock run and may differ live.

---

## 0. Verdict

| Size | With only this folder | Why |
| --- | --- | --- |
| about 20 screens, one app, one role | Buildable as a working prototype. I would guess the stack, navigation shape, auth API, fixtures and the look. | One foundation task plus four screen tasks, so one or two workers can keep it consistent by hand. |
| about 60 screens, several roles or apps | Not good as is. Screens would compile alone and not fit together. | No owner for shared components, no navigation tree, no sign-in in apps 2 to 5, lists with no load call, broken list types. |
| about 120 screens | Not demonstrated. No 120-screen pack exists here; `app.md` states a cap of 60 per app phase. | [I] Every gap below multiplies by the number of parallel workers. |

The idea is sound: a typed graph, deterministic files, small screen slices, provenance, states and error recovery. Most of the failures are **plumbing**: the graph already holds the information and the renderer or the build plan drops it. Fixing that costs no model calls. A smaller set is information nobody upstream produces yet (metric definitions, sign-in contract, validation limits, stack pin, live location).

### How I checked
- `pack/build/` is **not in the saved folders** [V]. `git check-ignore -v` reports `.gitignore:18:build/`. I rebuilt the plan in scratch from each `graph.json` with `mde_spec_core.pack.assemble`. Content and package hashes match for all four runs and every other file except `MANIFEST.json` is byte-identical, so the rebuilt plan is faithful.
- The project's own checker rejects the saved market pack [V]: `python -m mde_spec_core check .../pack` ends `RESULT: BLOCKED`, with `BN-12 ... missing: screens are in scope but the build plan has no tasks`.
- I did not check whether the real hand-off (outside this repository's ignore rules) keeps `build/`.
- Token figures use the repo's own rule, characters / 3.
- The repository was not changed (`git status --short` is empty). No live calls. No `.env` read.

---

## 1. Coverage table

| Area | What the pack gives | Grade | What I would guess |
| --- | --- | --- | --- |
| Product intent | One-line purpose per screen, scope ledger, rules in the user's words | Partial | Who the users are and what matters most. 4/9/15/6 personas and 6/8/17/1 stories are in the graph and not rendered; cards still cite `stories: [US-S002]`, which opens nothing [V] |
| Screens | One card each: purpose, regions, actions, inputs, states, acceptance | Sufficient in structure | Priority of content inside a screen |
| Navigation | `routes.json`: id, name, path, params. `navigation.md`: edges | **Missing** the tree | Tabs, stack, drawer or modal; primary destinations; which routes belong to my app (`routes.json` has no app id and no guard) [V] |
| Flows | `reached_from`, `leads_to` | Partial | 4/7/71/4 flows with goals, moments that matter and unhappy paths are in the graph, not in the pack [V] |
| Data model | Entities, fields, types, lifecycle, access | Partial | What a `ref` points to (the target prints only in the JSON schemas, which no task reads) [V]; 15 of 22 freight entities have only id, name, details [V]. The Compass input already has 2 fields for Trip, Truck, Driver, Invoice [V] |
| Rules and calculations | Rule sentences | Partial | Every formula. No on-time, utilisation, delivery-fee or surcharge formula. Rules are repeated: freight RUL-S027, S036, S045 say the same thing [V] |
| API contract | OpenAPI split by resource, error shape, cursor, idempotency, ETag | Good conventions, **wrong** lists | List shape (section 4) |
| Auth and session | Sign-in screens, `bearerAuth` on every operation | **Missing** | All auth endpoints, tokens, refresh, sign-out. `public_operations: []` is a constant in contract.py [V] |
| Permissions and roles | Access rows per entity and role, default deny | Sufficient at entity level | Row-level scope ("own", "own branch") lives only in rule sentences |
| States and errors | Full state list per screen, recovery per error | Sufficient, repetitive | Little |
| Offline and sync | General sentences in `behaviors.md`, which no task reads | Partial | What is cached, queued, conflict policy. Freight drivers have "weak network on the road" (RUL-S043) |
| Realtime | Nothing. `live: none` on every region in all packs; events are `"delivery":"internal"` [V] | **Missing** | Polling interval, or a socket |
| Notifications | One general sentence | Partial | Triggers, payloads, deep-link targets, token registration route |
| Integrations | One paragraph per integration; mode, need key and mock behaviour are dropped at render [V] | Partial | Provider, SDK, redirect link |
| Media and files | "bytes go through the media route" | **Missing** | The media route does not exist in any path list [V] |
| Forms and validation | Input type and required | Partial | Limits. Inputs with a constraint: 0/8, 1/38, 3/58; entity fields with one: 0/25, 0/53, 0/94, 0/308 [V] |
| Search, filter, sort | No such intent in any of the four packs, across 4/10/11/8 list screens [V][M] | **Missing** | Everything, including query parameters |
| i18n and formats | Languages, copy files per language, conventions for money, time, phone | Mostly sufficient | Enum labels: hi/mr store them as JSON strings under `glossary.entities.*`; en has none [V] |
| Copy | Keys and English text for titles, actions, states | Sufficient for states | Placeholders, field errors, enum labels, permission strings |
| Design tokens | Light and dark semantic roles, contrast checked, script fallbacks | Good content, wrong form | CSS shapes: `"16px"`, a font stack array, hover opacity, elevation as CSS [V] |
| Design direction | One line per direction, up to three directions, **no selection recorded** [V] | Partial | Which one. Audience, avoid list, density, shape, imagery and type personality are in the graph and dropped [V] |
| Assets | `assets.json` with subject, fallback and licence rule; no files | Partial | All artwork; no task reads the file [V] |
| Accessibility | Touch size, contrast, announce lines on some cards | Mostly sufficient | Focus order, large-text behaviour |
| Performance | Nothing found | Missing | Targets for mid-range Android (RUL-S042) |
| Analytics | Event names on some cards | Partial | Properties, tool, consent |
| Mock data | Hero ids and profile names on cards | **Missing and wrong** | See section 4. The checker still reports BN-07 "present, 100 hero records filled" with an empty file list [V] |
| Build order | Waves, reads, owned folders, token totals | Partial | Foundation is one oversized task; sign-in comes after the pilots |
| Shared components | `needs.json` clusters identical needs; no task reads it or owns them [V] | **Missing** | Who writes ListRow, MoneyText, StatusBadge |
| Testing and acceptance | GIVEN/WHEN/THEN per screen | Partial | 565 lines in freight reduce to 41 distinct GIVEN texts, 203 to 25 in market [V]; `self-check: run the scenarios` names files that do not exist |
| Store release | Nothing | **Missing** | Bundle id, scheme, permission strings, privacy labels, account deletion route |
| Stack and versions | `"stack_kit": "unpinned"` [V] | **Missing** | Everything (section 7) |

---

## 2. Six screens, drafted for real

Common choices I had to make for all six, none of them in the pack: expo-router, TanStack Query, react-hook-form with zod, a generated client, SecureStore.

### 2.1 Sign in and code entry. Market SCR-001 and SCR-S004 (task T-0017)
Read: 20,487 tokens, 10 screens in the task.
- Files: `app/(auth)/sign-in.tsx`, `app/(auth)/verify.tsx`, `features/auth/{useRequestCode,useVerifyCode,session.ts}`.
- State: identifier, code, resend countdown, attempts left. Session in SecureStore.
- Schema: `identifier: z.string().email()` by the card; phone by the rule.
- API: **none exists**.
- Errors: network and session only. No wrong code, expired code or lockout.

Blocked, conflict or guess (**9 to 10**): (1) no request-code or verify endpoint; (2) no token, refresh or sign-out; (3) CONFLICT: card says `identifier, type: email`, RUL-S016 says farmers and transport partners use phone codes; (4) method for Buyer, Owner, Staff and FPO coordinator unstated; (5) CONFLICT: `submit_credentials` has `effect: [go SCR-007]` (My listings) for every role, while `leads_to` lists four homes; (6) those homes are in other apps; (7) nothing goes to SCR-S004 and it gets no phone number; (8) no sign-up although accounts can be created in the app; (9) code length, expiry, cooldown, lockout; (10) the multi-role choice screen is in another app.
The right answer to 5 is in the graph: `Role.home_screen` maps each role. It is not rendered [V].

### 2.2 Data-entry form. Market SCR-008, new or edit listing (T-0006)
Read: 17,828 tokens (prefix 2,500, shards 8,586, module 127, slice 2,615, allowance 4,000).
- Files: `app/(tabs)/listings/edit.tsx`, `features/listings/{ListingForm,useSaveListing,schema}.ts(x)`.
- Schema: `produce_name` string, `quantity_available` number, `price` money, `availability_period` string. No limits are known.
- API: POST and PATCH listing with Idempotency-Key and If-Match. Query keys `['listing', id]`, `['listings']`.

Blocked (**8**): quantity unit; price per what; `availability_period` is free text; `status` is a **required field in the POST body** [V]; edit mode has no id parameter and no load call; the seller choice has no source; save goes to Seller orders, not My listings; `cancel` means "leave without saving" but its effect is `[stay]`. Also unknown: photos, and the "listing eligible" gate, which is not on the card.

### 2.3 List with search and filters. Market SCR-005, weekly produce (T-0008)
Read: 8,601 tokens, of which 414 are the data shard.
- Files: `app/(tabs)/index.tsx`, `useProduceList.ts` (infinite query), `ProduceRow.tsx`.
- Query key: `['listings', {week, q, sort}]`, which I invented.

Blocked (**6**): no operation is named, so the resource file is not in my reads; the list response type is a single object; are `pending_review` items visible to buyers; "this week" cannot be filtered on a text field; `seller_farmer` is an id and buyers have no access to Farmer, so no seller name can be shown; search, filter and sort are absent. It also links to Settings in the Farmer app.

### 2.4 Live tracking map. Freight SCR-015 (T-0030)
Read: 9,457 tokens; the list of global files is empty.
- Files: `app/trips/map.tsx`, `TripMap.tsx`, `useTripPosition.ts`.

Blocked (**7 to 8**): the only region is `{key: summary, shape: text, what: what this screen is for}`; no trip parameter; no location field or operation; no channel or interval; no map provider or key; the states describe the *user's own* location ("You can still search for a place by name"), which is wrong for tracking a truck; `surface: web`; the next screen needs a `trip_id` nobody supplies. **This screen cannot be built from the pack.**

### 2.5 Checkout and payment. Market SCR-012, 014, 015 (T-0021)
Read: 18,166 tokens, 4 screens.
- Files: `app/checkout/{review,pay,result}.tsx`, `usePayOrder.ts`, resume check on app start.

Blocked (**8**, plus 2 on SCR-012): `/pay_for_order` has no order id; the payment-methods region binds `list_payment` (past payments, not methods); no provider; `POST /payments` returns no checkout link or client secret; no return link; the client sends `amount` and `status`; `/payments/{id}/succeeded` is callable by buyers [V][M]; pending limit is only "on the confirm list". CONFLICT: the copy says "No order was placed" though the order is created before payment. The offline acceptance says queued actions are sent later, which is unsafe for a payment.
On SCR-012 the buyer is asked to **type** `produce_total`, `delivery_fee` and `buyer_account` as required inputs, and `items` is a list of strings with no quantity, so a bulk order cannot be expressed [V].

### 2.6 Dashboard. Freight SCR-066, branch performance (T-0018)
Read: 10,497 tokens.
- Files: `app/(tabs)/performance.tsx`, `KpiTile.tsx`, `useBranchPerformance.ts`.

Blocked (**8**): the purpose names trips, utilisation, on-time delivery and revenue per truck, but the regions are recent trips and recent trucks bound only to `name`; no metric definitions; no aggregate operation; no period; Trip has only id, name, details; the filter screen SCR-069 has **zero inputs** and does not return here; the detail route needs a `trip_id` for a branch; "what each role sees differs; the access rows say how", and they do not; `surface: web`.
Also CONFLICT: RUL-S040 says "Branch dashboards can follow in the second version", while "Branch dashboards" is `in` and these screens are in the plan [V]. The same holds for compliance and fleet (RUL-S030, S039).

**Blocking count: about 48 across six screens, average 8.** [M] Some come from the mock baseline (thin regions). These do not: auth endpoints, list shape, required status, dropped role homes, missing live channel, missing validation limits, no fixtures.

---

## 3. Foundation (wave 0), drafted for real

Card [V]: "Foundation of Farmer or FPO app: tokens, route map, types, API client". Reads `global/routes.json` and `global/tokens.dtcg.json`. Owns `app/APP-001/foundation`. Checks: tsc, lint.

| Piece | What I would write | Status |
| --- | --- | --- |
| Scaffold and versions | Expo app, TypeScript strict | GUESS all versions and packages |
| Navigation tree | expo-router groups `(auth)`, `(tabs)` | GUESS; no tabs, no primary destinations, routes not marked by app |
| Auth gate | Redirect in the root layout | BLOCKED: no session API |
| Deep links | Scheme and universal links | GUESS; the pack requires links to work and gives no scheme |
| Theme | Convert px strings, pick one direction | GUESS the direction |
| Typed client | Generate from OpenAPI | The contract is **not in the reads**. Names would be `OP-S4046` style [V] |
| Mock server | MSW or an in-app adapter with fixtures | BLOCKED: `contract/fixtures` is absent; openapi.yaml itself says "absent until fixtures are written" |
| State | Query cache plus a small store | GUESS |
| i18n | Copy files | Exist, not in the reads |
| Push, analytics | Adapters | GUESS |
| app.json | Name, bundle id, permission strings, icons, splash | GUESS; assets are described, not supplied |
| EAS, env, CI | Profiles, variables | GUESS |
| Folder convention | Only `app/<APP>/screens/<SCR>` is owned | GUESS for shared code |
| Shared components | | **No owner** |

- Claimed size 6,500 tokens. Real size with the tokens file is 24,054 / 61,178 / 63,735 / 62,066 against a budget of 28,000 [V]. `pack.py` counts only the prefix and the allowance.
- Four or five foundation tasks run in parallel, one per app, with no shared package. The market project would get four themes, four clients and four sets of types.
- AGENTS.md says "Visual consistency across parallel workers is NOT guaranteed by the pack: build the pilot screens first and write your own design-language record". No task writes that record, and the pilots run in parallel (12 in market, 25 in freight).
- Market apps 2 to 4 and freight apps 2 to 5 have no sign-in, settings or help screen in any task, though INDEX lists the account module under every app [V].
- 39 of 65 freight screens are `surface: web` [V]. The older stack profile says "The stack builds phone apps for iOS and Android only." Nothing in the pack says how web screens are to be built.

---

## 4. Contract defects (also hit the backend engine)

1. **Lists return one object** [V]. Paged list operations returning a single object: 5 of 5, 10 of 10, 22 of 22, 0 of 22 (corrected by the lead; the audit first said 9 of 10, because an order has a field called `items`). `contract.py` uses the `{items, next_cursor}` wrapper only when `op.response` is empty, and `derive/seed.py` always fills it. This is product code, not mock text.
2. **Clients send server-owned fields** [V]. `status` is required in the POST body of 3, 5, 6 and 0 resources.
3. **Fixtures break their own schema** [V]. Schema examples with the wrong type: 21 of 51, 33 of 99, 33 of 120, 360 of 858. Example: Order `delivery_fee: "₹1,415.00"` where the schema wants `{amount, currency}`; `delivery_day: "now+1d"` where it wants a date-time. Produce names include "Om Varughese", a person.
4. **Same resource spelled two ways** [V][M]: `/produce_listings` and `/produce-listings/{id}/available` (2 resources in market, 2 in freight).
5. **Lifecycles follow the order of the words** [V]. `seed.py` chains the states and says so ("lifecycle transitions follow the order of the states"). Results: `unavailable -> sold_out` but no `available -> sold_out`; `paid -> cancelled` but no `placed -> cancelled`.
6. No auth, upload, device-token or current-user route in any pack [V].
7. The backend engine also lacks: row-level scope as data, uniqueness and indexes, job and retention rules as data, webhook signatures and order state ownership [I].

---

## 5. Is the volume right?

Plan totals: 82,201 / 213,872 / 330,781 / 342,636 tokens. Largest task: 16,944 / 20,487 / 27,541 / 27,529 of 28,000.

The amount is fine. The distribution is not.

| Part | Size | Useful to me |
| --- | --- | --- |
| Screen slice | 876 to 2,981, average 1,267 to 2,065 | About half. 52 / 59 / 63 / 57 percent of slice text repeats on 10 percent or more of the screens [V] |
| Prefix | 1,702 to 3,917 | Partly. Freight rules are 1,932 tokens in every task, many repeated |
| Resource YAML | Up to 2,350 for one file | Little: it repeats the one-line operations in the slice (about 85 to 90 percent, my reading) |
| Never in any task's reads | 26,144 / 46,485 / 89,887 / 95,110 tokens (32, 22, 27, 28 percent of plan size) | **High**: `behaviors.md`, `integrations.md`, `navigation.md`, `roles-and-access.md`, `assets.json`, `needs.json`, copy files, all schemas, `openapi.yaml` |

For SCR-008 I read about 13,800 tokens before my own code and used roughly 3,000 to 4,000 [I]. For SCR-015 I read 9,457 and learned almost nothing specific. So: too much repetition, too little that is particular to the screen. Moving repeated states and acceptance into one shared file would free about 600 to 900 tokens per slice for real detail [I].

---

## 6. Hands tied, and too open

**Tied in ways that hurt**
- Every create, view, edit and status step is its own screen: "finance management: new or edit", "finance management: status". A designer would use a sheet or an inline change.
- "Performance filters" is a separate screen; "Permission explanation" is a route with no caller.
- One region per entity gives two "amount due" regions on the payment screen.
- Order is created before payment, fixed by the flow with no reason given.
- Every state is listed on trivial screens; an offline "Showing what was saved last" appears on sign-in.

**Not tied, and good**: regions are alphabetical with "the order carries no meaning"; no layout, component or colour is dictated on a card. This respects the owner's wish not to restrict design.

**Too open for parallel workers**: which direction; navigation pattern; shared components; icon set; libraries; query-key rule; formatters; folders; fixtures. Twelve workers will write twelve price rows.

**The rule I would use**: fix the plumbing (types, routes, keys, formatters, stack, owners), leave the look open, and give intent.

### Visual reference
There is none [V]: no reference app, no picture, no screenshot, no imagery brief in any reads. The minimum I want, none of which dictates a layout:
1. The chosen direction, one only, with the fields the graph already holds: audience, avoid list, emotional goals, density, depth, shape, imagery, type personality.
2. Two or three reference apps with one sentence each on what to borrow and what not to.
3. For each screen, the user's main job, and what must be seen first.
4. One correct, realistic data set shared by all screens.
5. Any logo, brand colour or photo the user has, or "none" stated plainly.
6. One task that turns the pilots into a shared design record before the other screens start.

---

## 7. Stack, versions, allow-list

- `packages/spec-core/src/mde_spec_core/data/platform/capability_sheet.yaml` has cited facts checked 2026-11-14: Expo SDK 58 (package 58.0.25), React Native 0.88.1, Reanimated 4.7.1, capability tiers with links. Used for gate flags and delight tiers only [V].
- `packages/content/src/mde_content/data/stack-profile.yaml` (older engine) has `pinned_at_build`, a screen guide of 50, and which features need a development build. Not used by `agents/spec` [V].
- **Neither reaches the pack** [V]. A search for expo or react native across the packs gives 0 hits, and MANIFEST says `"stack_kit": "unpinned"`.
- The pack's own audit expects `global/platform.md` (BN-11, BN-15). The file is not emitted, and BN-11 reports "the standard stack applies (library)" although no stack is described [V].
- No package allow-list exists in the repo. The design mentions "allowlisted packages and icons"; the stack-pin item OI-30 is open [V].
- `recipes.yaml` and `themes.yaml` in the content package hold useful patterns (list with filters, OTP sign-in, approvals queue) and are also unused by the pack [V].

---

## 8. Top 15 changes, ranked

| # | Change | What goes wrong today |
| --- | --- | --- |
| 1 | **Bind a load operation to every screen that shows data, and make it a blocker check.** Screens showing data with no GET: 9/18, 26/37, 46/65, 7/60 [M] | The worker invents `GET /produce?week=current`; the server has no such route |
| 2 | **Fix the list response** in `contract.py` / `seed.py` | Generated type is `Promise<ProduceListing>`; `data.items.map` crashes, or each worker casts to `any` |
| 3 | **Add the auth contract**: request code, verify, refresh, sign out, current user with roles, delete account, device token. Render the role-to-home map | Buyers land on "My listings", a farmer screen |
| 4 | **Render what the graph holds**: flows, personas, stories, full direction, ref targets, constraints, region attributes, transition roles, integration mode | A picker shows `ent_004_91f` because the card said only "(ref)" |
| 5 | **Navigation as data**: app id and guard per route, primary destinations, source of each parameter, id on edit routes, no edges across apps (18 of 59 market, 49 of 131 freight edges cross) | `router.push('/settings')` from the Buyer app opens "Unmatched Route" |
| 6 | **Valid fixtures**: emit `contract/fixtures`, typed to the schema, linked records, all states | `price.amount` is undefined on "₹400.00", so every price shows NaN |
| 7 | **Split the foundation**: shared package (types, client, theme, formatters, fixtures), then navigation and auth, then components. Correct token counts, right reads | Four clients, four themes; foundation task needs 61,178 tokens against 28,000 |
| 8 | **Give shared components an owner** using `needs.json`, and a design-record task between pilots and the rest | Twelve price rows with four currency formats |
| 9 | **Pin the stack** and emit `platform.md`: versions, allowed packages, permission strings, scheme, bundle id, build profiles, web answer | One worker uses expo-maps, another react-native-maps; the build fails |
| 10 | **Shared modules in every app's plan** (sign-in, settings, help) | The Buyer app has no way to sign in |
| 11 | **Mark server-owned and calculated fields**: status, totals, fees, owner | The buyer types the delivery fee; the client posts `status: "paid"` |
| 12 | **Metrics and live data**: metric name, formula, unit, period, source operation; live kind, interval, stale limit | The performance dashboard shows two lists of names |
| 13 | **Payment as a sequence**: methods, session, return link, webhook decides the status, resume | The app shows "Paid" when the user closes the bank page |
| 14 | **Limits, units, choice sources, search, filter, sort, enum labels**. Unknowns become flagged questions | Quantity "13" of what; badge shows `pending_review` |
| 15 | **Hygiene**: keep `build/` in saved packs and list it in the MANIFEST; put `behaviors.md` and `integrations.md` slices in the reads; move repeated text to one file; remove dangling ids; define where `raise_decision` goes; record the chosen direction; cut the 53,000-token tokens file to the chosen direction in React Native form; flag scope against "can follow in the second version" | A worker is told to "raise a decision" and has no channel, so it guesses |

Items 2, 4, 6, 7, 8, 10 and 15 are mostly deterministic work on data that exists [I]. Items 1, 5, 11, 12, 14 need the Spec lanes to ask and a check to enforce. Items 3, 9 and 13 need library data plus owner decisions. Thin entities (Trip with a name and details) start in Compass and cannot be repaired by rendering.

### Where each gap starts
- **Compass**: thin entities, metric meaning, units, sign-in method per role, references and brand assets, first-version scope.
- **Research**: limits and formats from the real domain (GST, e-way bill), reference apps with what to borrow, provider facts.
- **Spec lanes**: load bindings, parameters, search and filter, live data, server-owned fields, lifecycles.
- **Spec renderer and packer**: dropped graph fields, list wrapper, fixtures, reads, foundation split, token counts, build folder.
- **Nobody yet**: stack pin, auth contract, media route, component ownership, channel for questions.

---

## 9. What is good, plainly

- Same graph gives the same bytes. I rebuilt four packs and the hashes matched.
- Screens describe what must be communicated, not how. Design freedom is real.
- Slices are small, and all screen tasks fit their token budget.
- Error recovery per operation, a single error shape, idempotency, ETag, integer money, default-deny access.
- Interrupted payment and pending timeout are thought through in `behaviors.md`.
- Tokens have light and dark roles, checked contrast and Indic font fallbacks.
- Unknown numbers are marked `[confirm]`, not invented.
- `needs.json`, pilots, and separate "could" files are the right ideas; they lack an owner or a reader.

## 10. What I did not verify
- Live runs. These packs are mocks; region richness, search intents and custom operations may be better live. I found no check that forces a load binding in the code I read, so I infer it can also happen live.
- Whether any validator stops buyers calling `/payments/{id}/succeeded`. Nothing visible in the pack did.
- The real hand-off path for `build/`.
- A 120-screen pack: none exists to test.
- I did not compile any app. The outlines are drafts on paper.
