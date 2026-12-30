# Lens C: data, API and logic (backend developer and tester)

Lens note. Written by reading the Spec prompts and schemas, the two sample books and the harness code. Where a document and the code disagree, the code and the samples win.

**Samples.** Two books, read from `docs/spec-agent/outputs/`, never copied into the repo:

| Short name | Path | Screens in book | Operations | Things | Rules | Tests |
|---|---|---|---|---|---|---|
| MB (Morning Bread, medium) | `stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book/records.json` | 7 of 30 (`meta.only`) | 52 | 9 | 105 | 134 |
| GC (Gym Classes, small) | `stand-in-2026-12-31/gym-classes/book/records.json` | 8 | 10 | 3 | 7 | 8 |

GC is a hand-written stand-in. MB is a stand-in run too (`meta.label` = STAND-IN). Neither is a measured pipeline output at 20, 60 or 120 screens.

**Scope note.** Other collectors cover the same ground. I cite their IDs and do not repeat them: G-1401, G-1402, C-1402, C-1403, B-1401, B-1402, B-1403 (agent 5 notes), G-2101 to G-2111 and B-2101 (trace list), G-1201 (agent 3), G-1301 (agent 4).

---

## Contents

1. Coverage table (one row per line of my lens)
2. What the expert would complain about
3. Findings (block 32)
4. NOT CHECKED
5. Counts and method

---

## 1. Coverage table

Grades: **GOOD** = Spec produces it, it reaches `records.json`, and agent 5 reads it (I give the reader). A finding ID = a gap or problem. **NOT CHECKED** = I did not verify it.

Column "agent 5 reads?" names the harness reader, or says NOT READ with the proof of the gap.

### 1a. Things, fields, types, links, ownership, deletion

| # | Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|---|
| 1 | Things: names and meaning | 3 | `things[].name`, `means` | Name yes (`harness/src/context/records.ts:89-98`). `means` no; see C-1402 | GOOD for names; meanings see G-1402 |
| 2 | Things: how many (e.g. "14 in the week") | 3 | `things[].how_many` | NOT READ: no reader in `harness/src` (grep, SEEN) | C-3201 |
| 3 | Fields: name, type, required, many | 3 | `things[].fields[]` | Yes, `records.ts:89-98` | GOOD (GC 3/3 things, MB 129 fields) |
| 4 | Field limits (length, range, "before 12 noon") | 3 | `fields[].limits` | Only in `shared/generated` (`harness/src/generators/data/things.ts:40`). Not in the prompts. | C-1402 (cited) |
| 5 | Links between things (`refers_to`) | 3 | `fields[].refers_to` | Yes, shown in `thingLine` (`records.ts:95`) | GOOD. GC: 0 dangling refs (SEEN, own check). MB: 448 links point to screens outside the 7-screen partial book, explained by `meta.only` |
| 6 | Field written by (server or role) | 3 | `fields[].written_by` | Kept in app model (`harness/src/intake/convert/things.ts`), not printed in worker text | GOOD on the book side (MB 129/129). Reader gap: C-3202 |
| 7 | Field seen by | 3 | `fields[].seen_by` | Kept in app model only; not printed in `harness/src/context` | C-3202 |
| 8 | Ownership of a thing: who reads and changes which rows | 3 | `things[].whose` | NOT READ: `thingLine` (`records.ts:89-98`) prints no `whose`; no other reader in `harness/src` | G-3204 |
| 9 | Ownership per call | 3 | `operations[].whose` | Yes (`records.ts:58-61`) | GOOD for the call. Row-level rule: G-3204 |
| 10 | Deletion of a thing (states removed, deleted, taken off) | 3 | `things[].states`, `Bread.removed_at`, `Person` state `deleted` | Yes, state names in `thingLine` | GOOD (MB: `Person` deleted, `Bread` removed, `MorningBread` taken_off) |
| 11 | Deletion of personal data: what is erased, what is kept, how long | 1 (Compass line FTR-030), 3 | `lines` (not read), `things[Person]` | `lines` not read (C-1403). No erasure rule | G-3206 |

### 1b. Server operations

| # | Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|---|
| 12 | Call name, method, path | 3 | `operations[].name, method, path` | Yes (`records.ts`, `calls.ts`) | GOOD (MB 52/52, GC 10/10) |
| 13 | Inputs: name, type, required, reference | 3 | `operations[].ins[]` | Yes (`intake/convert/calls.ts:42`) | GOOD |
| 14 | Input choice values | 3 | `ins[].ref` (values come from the thing field) | Choices lost when `ref` is empty (`calls.ts:48-50`); fallback to free text (`generators/data/fields.ts:13,27`) | B-3202 |
| 15 | Input limits (length, range) | 3 | no field: `operations/schema.py:59-67` has no `limits` | No source | G-3208 |
| 16 | Outputs: name, type, `with_error` | 3 | `operations[].outs[]` | Yes | GOOD |
| 17 | Errors: code, when, status | 3 | `operations[].errors[]` | Yes (`records.ts:57`, `:60`). Status default 409 (`operations/schema.py:78`) | GOOD (MB: 30 distinct codes in 52 calls; codes shared across calls via `commonErrors`, `records.ts:19-30`) |
| 18 | Sign-in and who may call | 3 | `operations[].sign_in, who` | Yes (`records.ts:58-61`) | GOOD |
| 19 | Paging | 3 | `operations[].paging` | Yes (`records.ts:64`) | GOOD (MB 11/52 with a rule; GC "none" on all 10) |
| 20 | Search | 3 | prose in `paging` and in screen parts | Yes, as prose. No search field | GOOD in MB ("search for a name ... without internet"). No search rule in GC |
| 21 | Filter | 3 | `operations[].ins` (GC `listClasses.kind`, `day`) | Filter exists, but its values are lost | B-3202 |
| 22 | Sort | 3 | `paging` text (MB: 7 calls state the order) | Yes (in `paging`) | GOOD |
| 23 | Double tap, repeated call | 3 | `operations[].second_call` (MB 52/52; GC 0/10) | Yes (`records.ts:63`). Tests generated: TC-06 "two fast taps send one call" (`harness/src/checks/typed/index.ts:54`) | GOOD (MB). GC: P-3201 |
| 24 | Lost answer | 3 | `actions[].answer_lost` (MB) | Tests generated: TC-08 (`checks/typed/index.ts:55`) | GOOD |
| 25 | Two people at once | 3 | `errors` `changed_meanwhile` (MB, 5 calls); `last_changed_at` on `Order` | Error codes yes. No generic rule | G-3203 |
| 26 | Live updates (others change it while a screen is open) | 3 | `operations[].live` (MB 45/52; GC 0/10) | Yes (`records.ts:64`) | GOOD (MB). GC: see B-2101 (trace list) |
| 27 | Reloads after a write | 3 | `operations[].reloads` (MB 25/52; GC 0/10, `bookClass` `[]`) | Yes (`records.ts:65`) | P-3201 |
| 28 | All or nothing | 3 | `operations[].all_or_nothing` (MB 18/52) | Yes (`records.ts:63`) | GOOD |
| 29 | Limits on the server (rate, counts, quota) | 3 | `errors` `too_many_codes`, `too_many_tries` (GC, MB) | Yes as error text | GOOD for the error. The counting rule is prose only |

### 1c. Business rules, sums, status changes, time, cancel, refund

| # | Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|---|
| 30 | Business rules (text, exceptions, figures) | 3 | `rules[]` | Yes (`records.ts:69-78`; `used.ts:29-33`) | GOOD (MB 105, GC 7). All 210 rule links in MB tests resolve (SEEN, own check) |
| 31 | Formulas and sums | 3 | `fields[].formula` (MB 8), `rules[].example` | Compiled, no `eval` (`generators/data/formulas.ts`); checked by `intake/checks/calculator.ts` | GOOD (MB: `Order.total = sum(breads.count * breads.price)`) |
| 32 | Status changes: states and moves | 3 | `things[].states`, `things[].moves` | States yes. Moves reach the worker only through the screen's actions (`context/sheet/behaviour.ts:43-64`). No reachability check in harness | GOOD for MB (all 6 state machines pass, SEEN). GC `Booking`: B-3203 |
| 33 | Time zones | 3 | MB `BakeryDetails.time_zone`; the rule "days and hours are those at the bakery" in `everywhere` | MB: `everywhere` is in the app text (`app-block.ts:33`). GC: no zone at all | G-3201 (GC gap) |
| 34 | Money: whole number in the smallest unit | 3 | prompt `things/system.jinja:8` ("money is a whole number in the smallest unit") | Type yes. Backend `bigint` (`harness/src/backend/schema-file.ts:42`) | GOOD (rule present) |
| 35 | Money: currency and decimals | 3 | MB `BakeryDetails.currency`, `currency_decimals` | Decimals: NOT READ (no reader). Currency comes from the command line answers (`intake/convert/app-facts.ts:21`) | G-3202 |
| 36 | Money: where the currency is decided | 1 and 3 | MB `BakeryDetails.currency = USD` in the typical rows | Intake still asks "Which currency?" (`harness/src/intake/report.ts:10`) | B-3201 |
| 37 | Prices copied at the time of the order | 3 | MB `OrderLine.price` ("the price for one piece when the order was sent") | Yes as prose | GOOD. Price change error `price_changed` (MB) |
| 38 | Tax, rounding, VAT | none | none | none | G-3207 |
| 39 | Cut-off times and days | 3 | MB `everywhere`, `BakeryDetails` hours, rule "before 8 in the evening" | Yes (`app-block.ts:33`) | GOOD |
| 40 | Cancel | 3 | MB `Order.cancelled_at`; GC `cancelBooking`, RUL-004 | Yes | GOOD (GC RUL-004: cancel 2 hours before start, gives the place back) |
| 41 | Refund | 1 and 3 | none in both books. Compass rule `structure_rules.yaml:81-85` asks for a refund path when money words appear | Not in book | G-3207 |
| 42 | Waiting list and promotion (GC) | 3 | GC RUL-003 (text); `Booking.waiting` has no move | Rule yes. The move that promotes is missing | B-3203 |

### 1d. Samples, worked examples, outside services

| # | Line | Agent | records.json key | Agent 5 reads? | Grade |
|---|---|---|---|---|---|
| 43 | Realistic sample data, typical set | 3 | `pretend[]` with `set: typical` (MB 25 rows, GC 18) | Yes: demo rows, story day (`intake/convert/app-facts.ts:6-13`) | GOOD (both samples realistic: "Berger", "Morning Flow", names and prices) |
| 44 | Sample data: full, broken, empty sets | 3 | `pretend[].set` (MB: typical 25, broken 12, full 9; GC: typical only) | Starting-state names read by the harness (see agent 5 notes, section 3) | G-3209 |
| 45 | Recipes for each thing (more, empty) | 3 | `recipes[]` (MB 9, GC 3) | Reader NOT CHECKED | NOT CHECKED |
| 46 | Worked examples for formula rules | 3 | `rules[].example` | Yes (`records.ts:70-78`) | GOOD for formula rules (MB 9/105 have one; each formula has one) |
| 47 | Worked examples for numeric rules without a formula | 3 | `rules[].example` (GC 2/7) | Yes if present | G-3210 |
| 48 | Test lines (given, when, then, rules) | 3 | `works[].tests[]` (MB 134, GC 8) | Yes (`context/sheet/test-lines.ts:9-16`) | GOOD |
| 49 | Outside services: name, what for, features | 1 (Compass part 10) | Compass `services`; no `services` key in either `records.json` | Spec reads it (agent 1 notes, `book_package.py:244-273`), but the book does not keep it | G-3205 |
| 50 | Messages to the phone (SMS code, notices) | 3 | `messages[]` (MB MSG-001: "as a text message") | Yes via screens | GOOD |
| 51 | Outside service down: what the bakery sees | 3 | `things[Notice].states` (`not_reached`) | Yes (state names) | GOOD for the bakery side |
| 52 | Outside service down: what the code and the user see; timeout, retry | 3 | none | Calls default refresh 10 s (`harness/src/generators/data/calls.ts:15-17`) | G-3205 |
| 53 | No internet | 3 | `everywhere`, `works[].actions[].no_internet`, `tests` | Yes; test TC-11 generated (`checks/typed/index.ts:56`) | GOOD |
| 54 | The change reader and SMS or real payment | 5 | n/a | `harness/src/changes/wishes/read-wish.ts:35,80` refuses SMS codes and real payments as not possible. The book builds SMS sign-in (MB MSG-001) | B-3205 |
| 55 | Generated server: row-level checks | 5 | n/a | No generated row check found (`harness/src/backend/*` has no reader of `whose`; SEEN) | G-3204 |
| 56 | Time type | 3 | `fields[].type = time` (MB 15 fields) | Stored as text: no case in `backend/schema-file.ts:36-48`, default `ctext`; SQL default text (`backend/sql.ts`) | B-3204 |

---

## 2. What the expert would complain about

1. **"Which time is it?"** A class or a cut-off is compared with "now", but the gym book has no time zone and no zone rule. The bakery book has one. The fix is one app-level zone. (G-3201)
2. **"Two currencies."** The book says USD in `BakeryDetails`, and the intake asks the owner for the currency again. The app's currency comes from the question, not from the book. Decimals are never read. Money shows wrong. (B-3201, G-3202)
3. **"Where is the list of kinds?"** Filters and state inputs have no values, so the screen shows free text and the server accepts anything. Intake and generator fall back silently. (B-3202, P-3203)
4. **"A booking that waits forever."** `Booking.waiting` has no way in and no move. The book checks pass it. The gym waiting list can never promote. (B-3203)
5. **"Customer B sees customer A's order."** Row-level rules sit in prose (`things[].whose`). Agent 5 never reads that field, and no generated check uses it. (G-3204, P-3202)
6. **"Two people press at once."** The owner and a helper both change the same order. There is an error code, but no rule that says what the write must carry. The gym's last place is the same race. (G-3203)
7. **"After I book, the list is stale."** Writes do not say which lists go old. Gym `bookClass` has `reloads: []`. (P-3201, symptom B-2101)
8. **"Nothing stops a bad value at the server."** Call inputs have no limits. `week_start` takes any date. (G-3208)
9. **"Empty and broken data?"** The small book has only typical rows. Screens cannot be tested in the empty or failure state from data. (G-3209)
10. **"What if the SMS provider is down?"** Outside services are a Compass part that never reaches a book key. The retry, timeout and wording for a down service are not written. (G-3205)
11. **"Delete my account means what?"** The book says "Deleted account" on a name. Nobody says what is erased or kept. (G-3206)
12. **"Tax, rounding, refund."** Nobody asks. A paid app will need them. The bakery is cash at the counter, so it does not. (G-3207)
13. **"Give me numbers to test."** Numeric rules have no worked example in the small book. (G-3210)
14. **"Time is just text."** Times are stored as free text, so 25:99 is accepted. (B-3204)
15. **"Read my data."** 28% of `records.json` is never read (agent 5 notes, C-1403). `how_many` and `seen_by` are two of the unread fields. (C-3201, C-3202)
16. **"Changes that the app already has are refused."** The change reader refuses SMS and real payment although the bakery book builds SMS sign-in. (B-3205)

What is good, honestly: calls, errors, paging, double tap, lost answer, no internet, rules with links, state machines in the medium book, prices copied at order time, test lines that link to rules, and the generated tests from actions. These are real strengths for 60 screens.

---

## 3. Findings (block 32)

Levels: MUST, WORTH IT, IDEA. Kinds: FIXED, SUGGESTION, AGENT 5 DECIDES. Sizes S, M, L.

### G-3201 · No time zone for times that are compared with now

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | apps that compare a time with "now", or show a time of day | FIXED | S | SEEN |

- Missing: one zone for the place where times are meant, stated once in the book and read by every worker.
- Proof: GC `things[GymClass].fields` `starts_at` has type `time` with "local time" in `means`; GC `things[Booking].fields` `booked_at` and `cancelled_at` are type `moment` with no zone (SEEN); GC `operations[OPR-005].errors` has `class_started`; GC rule RUL-005 "A class cannot be booked once it has started"; `agents/spec/src/mde_spec_agent/lanes/book/things/system.jinja:8` says a moment "has a time zone". MB `BakeryDetails.time_zone` and `everywhere` show the fix exists (SEEN).
- Harm: a member books a class that started, or is refused a class that has not started, when the phone is in another zone. A screen example: the "Book" button on Morning Flow is enabled at 09:55 local time, but the gym is in another zone.
- Filled by: Spec, by assume and show. Take the zone from the Compass place, show it for approval, and write it in `BakeryDetails`-style once.
- Simplest fix: one app-level "time zone" thing or app line, filled from the place, and a rule that every `time` field means that zone.
- Cost: no question if the place is known. One line to show for approval if not. No model call.
- My decision: MUST for apps with times. Fix in the Spec prompt, not as a new step.

### G-3202 · Money display: currency and decimals have no single source

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 and 5 | apps with money | FIXED | S | SEEN |

- Missing: one money record (currency, decimals, symbol, rounding) that agent 5 reads.
- Proof: MB `pretend` typical row `BakeryDetails` has `currency: USD` and `currency_decimals: 2`; no reader of `currency_decimals` in `harness/src` (grep, SEEN); `harness/src/intake/convert/app-facts.ts:21` takes currency from the answers only.
- Harm: the app stores 980 and shows "980 USD" in one screen and "9.80 USD" in another. The owner's answer and the book can disagree.
- Filled by: Spec writes the money thing once. Agent 5 reads currency and decimals from the book (code, no question).
- Simplest fix: read `currency` and `currency_decimals` from the book's money thing into the app facts. Keep the CLI answer only when the book lacks them.
- Cost: no question, no call. Small code change in agent 5.
- My decision: MUST for money apps. Pair with B-3201.

### G-3203 · Two people at once: no rule for shared records

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | apps where two people can change the same record (owner and helper, customer and admin, two members and one class) | FIXED | M | SEEN |

- Missing: a rule that a write to a shared record carries the moment the writer last saw it. If it is older, the server answers `changed_meanwhile`.
- Proof: MB `errors` `changed_meanwhile` in 5 calls; MB `Order.last_changed_at` and `last_counter_touch_at` (SEEN); GC `bookClass` has no rule for the last place (`operations[OPR-005]`, RUL-002 only says "a place is free while the booked count is below the capacity") (SEEN).
- Harm: two members book the last place of Morning Flow at the same second, both get a place, and the class has 11 booked for 10 places. Screen example: the class list shows "1 place" to both.
- Filled by: Spec, by a rule in the operations prompt. No question.
- Simplest fix: add one sentence to the operations prompt and one field per shared thing (`last_changed_at`, already common in MB). Agent 5 generates the check.
- Cost: one moment field per shared thing, about 30 words per write call in the prompt.
- My decision: MUST only where two roles or two people write the same record. Single-user apps do not need it.

### G-3204 · Row-level access is prose that agent 5 never reads

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 and 5 | every app with more than one role or a user's own data | FIXED | M | SEEN |

- Missing: a row rule for each thing: which rows each role reads and changes, and that the server checks it.
- Proof: MB `things[Order].whose` "A customer reads only their own orders"; `things[MorningBread].whose` "Customers read only the sta..." (SEEN); `agents/spec/src/mde_spec_agent/lanes/book/things/schema.py:33` asks for it in the schema only; `operations/area.jinja:15` says the server checks it; `harness/src/context/records.ts:89-98` prints no `whose`; no other reader of `thing.whose` in `harness/src` (grep, SEEN).
- Harm: a worker writes `listMyOrders` without a filter on the caller, and every customer sees all orders. Screen example: "My orders" shows the whole bakery's orders.
- Filled by: Spec writes it. Agent 5 reads it into the thing text and the generated server check.
- Simplest fix: print `whose` in `thingLine` and ask for it in the things prompt (P-3202).
- Cost: a few words per thing. No question.
- My decision: MUST for multi-role apps. Harness and prompt both.

### G-3205 · Outside services have no record: failure, timeout, retry

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps that call a service: SMS, payment, maps, mail | SUGGESTION | M | SEEN |

- Missing: one row per outside service in the book: name, what for, what the user sees when it is down, timeout, and whether a retry is safe.
- Proof: Compass part 10 `services` is read by Spec (agent 1 notes, `book_package.py:244-273`); neither `records.json` has a `services` key (SEEN); MB `MSG-001` sends the code "as a text message" with no provider rule (SEEN); MB `Notice.not_reached` is the bakery side only (SEEN).
- Harm: the SMS code request fails. The Sign in screen shows "Something went wrong" with no retry rule, so the owner taps "Send code" five times and the code limit (`too_many_tries`) locks them out.
- Filled by: Spec, from Compass part 10. It only needs what Compass already has, plus one default per service.
- Simplest fix: keep Compass `services` in the book as `services[]` with four fields. Default timeout 10 s, retry only when the call is safe (`second_call` says so).
- Cost: small. No question for the defaults; ask only when a service is unknown.
- My decision: WORTH IT. It is cheap and stops the wrong default.

### G-3206 · Personal data erasure and retention are not stated

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 and 3 | apps with accounts | SUGGESTION | S | SEEN |

- Missing: which personal fields are erased when an account is deleted, which are kept (anonymised), and for how long.
- Proof: MB `lines` FTR-030 "‘Deleted account’ stands where the name was" (SEEN, lines not read by agent 5, C-1403); `things[Person].states` has `deleted` (SEEN); Compass `feature_card.yaml:49` offers "Delete my account and my details" (SEEN); no retention rule in either book (SEEN).
- Harm: the phone number of a deleted customer stays in every old order. The screen shows "Deleted account" and the number is still in the list export.
- Filled by: assume and show. Default: erase name, phone and free text on delete; keep order totals with "Deleted account". The owner checks the retention period.
- Simplest fix: one rule in `rules` with the erase and keep lists, and one retention figure.
- Cost: one question for the period if the app holds personal data (optional, can be assumed and shown). No calls.
- My decision: WORTH IT. It is a legal question; the owner decides.

### G-3207 · Money rules: tax, refund and rounding are not asked

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 1 | apps that take money online or with tax | SUGGESTION | S | SEEN |

- Missing: whether prices include tax, the tax rate or rule, rounding, and the refund path.
- Proof: Compass frame `03_business_model.yaml` asks how money flows, not tax or refund; Compass `structure_rules.yaml:81-85` adds a receipt and refund screen when money words appear; neither MB nor GC has tax or refund rules (SEEN, `rules` lists).
- Harm: a payment app shows prices without tax. A refund path is built where the shop has none, or none where it has one.
- Filled by: ask the user, one question, only when money exists. Otherwise assume "no tax, no online refund" and show.
- Simplest fix: one question card in Compass frame 03 ("Are prices with or without tax, and can a customer get money back?"), and one rule in `rules`.
- Cost: one question, only for money apps. No extra call.
- My decision: WORTH IT. Only for money apps.

### G-3208 · Call inputs have no limits

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app with a server | FIXED | S | SEEN |

- Missing: a `limits` text for each call input, or a reference to the thing field's limits.
- Proof: `agents/spec/src/mde_spec_agent/lanes/book/operations/schema.py:59-67` (`InRow`) has no `limits`; GC `listClasses.week_start` (date, no range), `bookClass.class_id` (id, no check) (SEEN).
- Harm: the server accepts a week that is 40 years away. The screen has a limit and the server does not.
- Filled by: Spec, by reference: the call input points to a thing field (as `ref` does) and inherits its limits.
- Simplest fix: inherit `limits` from the referenced field in agent 5 (code, as choices are inherited at `calls.ts:48-50`).
- Cost: no question, no call.
- My decision: WORTH IT. Code change in agent 5 only.

### G-3209 · Sample data: empty, full and broken sets are missing in the small book

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every app (each screen has an empty and a failure state) | FIXED | S | SEEN |

- Missing: `pretend` rows in sets `full`, `broken` and `empty` for every thing that a screen shows.
- Proof: MB `pretend` sets typical 25, broken 12, full 9 (SEEN); GC `pretend` set typical only, 18 rows (SEEN). GC is a hand-written stand-in, so the cause is not known (GUESS: the stand-in writer skipped the sets).
- Harm: the Classes screen is never tested with "No classes match" or a full week. The empty state is built but the data is not there.
- Filled by: Spec, by a checklist line in the pretend step. No question.
- Simplest fix: the pretend step writes a row for each set of each thing that a screen shows, and a check counts them.
- Cost: more rows, about 20 per app. No call beyond the existing step.
- My decision: MUST. Check the real Spec output before trusting this; GC may be a stand-in artefact.

### G-3210 · Numeric rules have no worked example

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | apps with limits and time windows | SUGGESTION | S | SEEN |

- Missing: a worked example (inputs, expected, text) for numeric rules that are not formulas: "2 hours or more before the start", "at most 5 codes in 10 minutes".
- Proof: GC `rules[].example` present for 2 of 7 (RUL-001 and RUL-004 only, SEEN); MB 9 of 105 have one (SEEN). The Spec prompt asks for examples for formula rules and for rules "listed for this order" (`things/system.jinja`, examples section).
- Harm: the cut-off rule is built one hour off. A test built from the rule passes the wrong boundary.
- Filled by: Spec, by prompt. No question.
- Simplest fix: the prompt asks for an example for every numeric rule with a limit or a window, not only formulas.
- Cost: about 40 words per rule.
- My decision: WORTH IT. Cheap, and it becomes a test.

### B-3201 · Intake asks for the currency the book already holds

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 5 (intake) | money apps | FIXED | S | SEEN |

- Reproduce: run intake on MB with no `--currency` answer. The report asks "Which currency?" (`harness/src/intake/report.ts:10`), though `BakeryDetails.currency` is `USD` in the typical row. Two sources can disagree.
- Proof: `harness/src/intake/report.ts:6-10`; `harness/src/intake/convert/app-facts.ts:21`; MB `pretend` typical `BakeryDetails` (SEEN).
- Harm: the owner answers "EUR" and the book's prices are USD. The app shows the answer's currency with the book's numbers.
- Filled by: agent 5, by code.
- Simplest fix: skip the question when the book's money thing has a currency; warn if the answer differs.
- Cost: none.
- My decision: MUST, with G-3202.

### B-3202 · Choice inputs lose their values and fall back to free text

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 and 5 | every app with a filter or a state choice | FIXED | S | SEEN |

- Reproduce: run intake on GC. `listClasses.kind`, `listClasses.day`, `getClass.kind`, `bookClass.state`, `getBooking.state`, `cancelBooking.state` are `choice` with `ref` = "" (SEEN, `operations[]`). `choicesOf` returns `[]` for an empty ref (`harness/src/intake/convert/calls.ts:48-50`). The generator writes `string` or `f.text` (`harness/src/generators/data/fields.ts:13,27`). The demo check treats an empty list as "any value is fine" (`harness/src/intake/checks/demo.ts:44`).
- Harm: the Classes screen shows a text box for "kind", so a typo "Yoga " is accepted. The state output has no values, so the screen cannot show "Booked" or "Waiting" as words.
- Filled by: Spec (prompt, P-3203) and agent 5 (a check that refuses an empty choice list).
- Simplest fix: P-3203, and a check that a choice with no values is an error.
- Cost: none.
- My decision: MUST.

### B-3203 · States with no way in pass the book checks

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 (validator) and 5 (check) | every app with states | FIXED | S | SEEN |

- Reproduce: GC `things[Booking]` has states `booked` (start), `waiting`, `cancelled` (final) and **0 moves** (SEEN, my own check). Every non-start state lacks a way in. The medium sample passes the same check (all six state machines, SEEN).
- Proof: GC `things[Booking].moves` empty; RUL-003 "When a booked member cancels, the first person on the waiting list ..." (SEEN). No state reachability check in `harness/src/checks` or `harness/src/intake/checks` (grep, SEEN). Spec's prompt already asks for "every state needs a way in" (`things/system.jinja`), so the writer was told and did not comply. Spec validator: NOT CHECKED.
- Harm: a waiting member is never promoted. The "waiting" row stays forever. Screen example: "My bookings" shows "Waiting, 1st on the list" for a class that has already started.
- Filled by: agent 5 code (a check) and Spec (a validator).
- Simplest fix: a check in agent 5 that every non-start state has an incoming move and every non-final state has an outgoing one; refuse otherwise.
- Cost: none.
- My decision: MUST. The medium book shows the check passes when the writer obeys.

### B-3204 · Time fields are stored as free text

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 | apps with opening hours, schedules or time inputs | FIXED | S | SEEN |

- Reproduce: a `time` field "25:99" is written to the generated table. `harness/src/backend/schema-file.ts:36-48` has no `time` case; default is `ctext`. `harness/src/backend/sql.ts` maps `time` to text by default.
- Harm: the bakery's Saturday closing "25:99" is saved, and the cut-off compares text.
- Filled by: agent 5, by code.
- Simplest fix: map `time` to a time type with a check, or at least a regular-expression check on write.
- Cost: none.
- My decision: WORTH IT.

### B-3205 · The change reader refuses features the book already builds

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (change requests) | apps with SMS or payment after the first build | FIXED | S | SEEN |

- Reproduce: after a build, the owner asks "send codes by SMS" or "add real payment". `harness/src/changes/wishes/read-wish.ts:35,80` lists "codes by SMS" and "real payment" as not possible.
- Proof: that list (SEEN); the practice harness sends SMS (`harness/src/compose/practice/calls.ts:204`); MB `MSG-001` is an SMS sign-in code (SEEN).
- Harm: the owner is refused a change that the app already does, or told "not possible" for a feature the book has.
- Filled by: agent 5. It needs a product decision on what is refused.
- Simplest fix: make the refusal list match what the build does, or say "needs an account with a provider" instead of "not possible".
- Cost: none.
- My decision: WORTH IT. Owner decides the policy.

### P-3201 · Writes must say which lists go old, and their double-tap rule

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every app with lists and writes | FIXED | S | SEEN |

- Old text (operations prompt, `agents/spec/src/mde_spec_agent/lanes/book/operations/requests.jinja`, the rule for a new server call): "a full row in calls with ins, outs and errors: the server says who may do it, what a second identical call does, what is old afterwards."
- New text: "a full row in calls with ins, outs and errors. Every call that writes names the calls whose answer it makes old (reloads), and says what a second identical call does (second_call). A list that shows the thing the call changed is named in reloads, even when the screen is not open."
- Reason: GC `bookClass` has `reloads: []` and `second_call: ""` (SEEN). MB has both filled in most calls (52/52 and 25/52). B-2101 (trace list) is the symptom.
- Cost: about 30 words in the prompt. No call, no money.
- My decision: MUST.

### P-3202 · Things prompt: say who reads each thing and which rows

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | multi-role apps | FIXED | S | SEEN |

- Old text (`agents/spec/src/mde_spec_agent/lanes/book/things/system.jinja`): the prompt has no line for `whose`; only the schema (`things/schema.py:33`) has it.
- New text: "whose: say which rows each kind of person may read and change, for example 'a customer reads only their own orders'. The server checks it."
- Reason: G-3204. MB wrote it in 9 of 9 things (SEEN), so the writer does it, but the prompt does not ask.
- Cost: about 25 words.
- My decision: WORTH IT. It makes the writer's habit a rule.

### P-3203 · Choice inputs must point to their values

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 | every app with a choice input or output | FIXED | S | SEEN |

- Old text (operations requests prompt): "a value a server call has to bring or take: a row in outs or ins with the existing call."
- New text: "a value a server call has to bring or take: a row in outs or ins with the existing call. A choice takes its values from a thing's field: give the reference (`ref`) to that field, for example `GymClass.kind` for `listClasses.kind` and `Booking.state` for `bookClass.state`. A choice without a reference is not allowed."
- Reason: B-3202. The schema has no `choices` on call inputs (`operations/schema.py:59-67`), so the reference is the only route.
- Cost: none.
- My decision: MUST.

### C-3201 · Cut: `things[].how_many` has no reader

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 | every app (the field is written every time) | SUGGESTION | S | SEEN |

- Proof: GC `things[].how_many` "14 in the week" (SEEN); no reader in `harness/src` (grep, SEEN). Spec writes it via `lanes/book/backbone_things.py:136-158`.
- Harm if cut: none that a worker sees. The demo row count might use it; not checked.
- Simplest fix: stop writing it, or make it the demo row count.
- Cost saved: a short line per thing.
- My decision: WORTH IT (cut).

### C-3202 · Cut or use: `fields[].seen_by` is kept but never printed

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 and 5 | every app | SUGGESTION | S | SEEN |

- Proof: MB `seen_by` filled in 44 of 129 fields (SEEN). Read in `harness/src/intake/convert/things.ts`, `app-model/ops/field.ts`; not printed in `harness/src/context` (grep, SEEN).
- Harm if cut: a worker does not know who sees a field. That is a gap only if a screen shows it. G-3204 has the same question for rows.
- Simplest fix: print `seen_by` with `whose` (G-3204), or stop writing it.
- Cost saved or spent: a short line per field.
- My decision: WORTH IT. Decide together with G-3204.

### I-3201 · Money as a 53-bit number in the generated server

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 | apps with large sums | AGENT 5 DECIDES | S | GUESS |

- Missing: a check that money stays under 2^53 in the generated server.
- Proof: `harness/src/backend/schema-file.ts:42` maps `money` to `bigint(..., { mode: 'number' })` (SEEN).
- Harm: a very large sum loses its last digit. Not a risk for a bakery.
- Filled by: agent 5, by a note.
- Cost: none.
- My decision: IDEA only.

### I-3202 · Run each rule's worked example as a test

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 | apps with many numeric rules | AGENT 5 DECIDES | M | INFERRED |

- Missing: generated tests from `rules[].example` (the harness already computes formulas, `generators/data/formulas.ts`).
- Harm if missing: a wrong boundary is found by a user first.
- Filled by: agent 5, by code.
- Cost: a test file per app; no call.
- My decision: IDEA. Could be WORTH IT after G-3210.

### I-3203 · A who-sees-what matrix for the verifier

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 4 | multi-role apps | AGENT 5 DECIDES | M | GUESS |

- Missing: a table of role by thing by read or write, made from `whose`, for Verify to check.
- Harm if missing: a row leak is found only by a tester.
- Filled by: agent 4 or agent 5, by code.
- Cost: code only.
- My decision: IDEA. It depends on G-3204.

### I-3204 · A generated seat race test

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 | apps with limited places or stock | AGENT 5 DECIDES | S | INFERRED |

- Missing: a generated test that two parallel writes on the last place give one winner. The harness already generates a double-tap test (`checks/typed/index.ts:54`).
- Harm if missing: G-3203 is not tested.
- Filled by: agent 5, by code.
- Cost: one test per limited thing.
- My decision: IDEA.

### I-3205 · Time zone in one place for every worker

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 | apps with several places | AGENT 5 DECIDES | M | GUESS |

- Missing: a place record per location, with its own zone, when the app has more than one place.
- Harm if missing: a bakery with two shops shows one zone.
- Filled by: ask the user only when there are two places.
- Cost: one question for multi-place apps.
- My decision: IDEA. Not needed for one place.

---

## 4. NOT CHECKED

- Real model output: none. I read sample books only. No model call, no keys.
- Books at 20, 60 and 120 screens: none exist. My checks are on 7 and 8 screens.
- The full Spec validator set (V-01 to V-09): I did not read every validator. Only the state reachability question was checked against the samples.
- The generated server: I read the schema and the SQL types, not the handler code. Whether a worker writes a row check from prose (G-3204) is not measured.
- The moment display in the worker's screens (time zone conversion in the generated client): not checked.
- Search and sort semantics in the generated server: not checked.
- `recipes[]` reader in the harness: not checked.
- Refund and tax in a real payment app: not checked (no sample has it).
- The Compass `services` section content in its sample export (`docs/compass/outputs/stand-in-package-medium-trek-partners.md`, part 10): I saw that it exists, not its content.
- Verify and the generated test runs: not run.
- Test suites (`pnpm test`, `uv run pytest`): DID NOT RUN. I did not run any test in this lens.
- The cross-screen reference check on MB: I ran it once on the partial book; 448 dangling links are explained by `meta.only`. I did not check whether the harness handles a partial book correctly.

---

## 5. Counts and method

**Findings written:** 

| Kind | MUST | WORTH IT | IDEA | Total |
|---|---|---|---|---|
| G (gaps) | 5 (G-3201, G-3202, G-3203, G-3204, G-3209) | 5 (G-3205 to G-3208, G-3210) | 0 | 10 |
| B (bugs) | 3 (B-3201, B-3202, B-3203) | 2 (B-3204, B-3205) | 0 | 5 |
| P (prompt) | 2 (P-3201, P-3203) | 1 (P-3202) | 0 | 3 |
| C (cuts) | 0 | 2 (C-3201, C-3202) | 0 | 2 |
| I (ideas) | 0 | 0 | 5 (I-3201 to I-3205) | 5 |
| **Total** | **10** | **10** | **5** | **25** |

**Self-test of MUSTs.** For each MUST I asked: would a real team need this, or is it overdoing it? I kept all ten and marked the conditions in "Needed by". G-3202 and G-3203 apply only to money apps and to apps with shared records; their "Needed by" says so. I did not downgrade any MUST after the test. G-3209 may be a stand-in artefact (see its proof); I kept it because empty and failure data is needed for every screen.

**What was checked, in order:**
1. Read `BRIEF.md` and the six collector notes (headings and the agent 5 note sections 1 to 4).
2. Read the Spec prompts for operations and things (`lanes/book/operations/*.jinja`, `lanes/book/things/system.jinja`, `lanes/book/shared/origins.jinja`) and their schemas (`operations/schema.py`, `things/schema.py`).
3. Read the harness readers: `harness/src/context/records.ts`, `context/app-block.ts`, `intake/convert/calls.ts`, `intake/convert/app-facts.ts`, `intake/report.ts`, `generators/data/fields.ts`, `generators/data/formulas.ts`, `checks/typed/index.ts`, `backend/schema-file.ts`, `backend/sql.ts`, `changes/wishes/read-wish.ts`.
4. Ran small Python reads of both sample `records.json` files (field fill rates, state machines, choice refs, cross-reference links, sets, rule examples). All of these were read-only and printed to the terminal. One temporary script was written under the notes folder, run once and deleted; no file was kept.
5. Did not open `.env`. Did not run any model, test suite or harness command.

**Method limit.** The samples are stand-ins. Field fill rates and state checks describe these two books, not the pipeline's output at scale. Each claim is marked SEEN, INFERRED or GUESS where it matters.
