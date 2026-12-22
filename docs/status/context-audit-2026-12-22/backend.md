# Audit: can the backend engine build from the Spec Pack?

Date 2026-12-22. Read-only audit. Repo root: `the repository root` (paths below are relative to it).

Packs audited, all under `docs/spec-agent/outputs/mock-2026-11-14/`:

| Name here | Folder | Profile | Screens | Entities / fields | Operations | Contract tokens / all tokens |
|---|---|---|---|---|---|---|
| freight | `run_01M7E28H15VZPHZKPQBFNDDS9Y` | deep, 5 apps | 65 (52 app + 13 system) | 22 / 94 | 107 (73 now, rest later) | 113,082 / 330,781 |
| produce | `run_01M7E28A6JCX8XWHJHTXSY9NNX` | standard, 4 apps | 37 | 10 / 53 | 59 | 68,954 / 213,872 |
| yoga | `run_01M7E287S369C9XM0WQXBV09MP` | compact, 1 app | 18 | 5 / 25 | 26 | 28,311 / 82,201 |

Labels used on every weakness:

- **[MOCK]** only in the mock run; a live model would normally write it better.
- **[LIVE]** same in a live run, because plain code makes it and no model call can change it.
- **[SCHEMA]** the field does not exist, so no model could state it even if it knew.
- **[COMPASS]** comes from the interview output that Spec starts from, so a live Spec run starts with it too.

**V** = I verified it (ran or read it). **I** = I infer it. No live pack is committed in the repo, only live reports, so every statement about live quality beyond the code path is an inference.

---

## 0. Verdict

Not yet. A backend generated from this folder alone would compile, start, pass the OpenAPI validator and be **insecure and wrong in its core money and status logic**.

- **20 screens (yoga):** buildable with about a dozen guesses. Members could mark their own payment as paid.
- **60 screens (freight, 65):** not buildable. 15 of 22 entities have no real fields, including Trip, Truck, Driver, Invoice and Payment. 
- **120 screens:** worse than linear. The missing things (row ownership, roles, state actors, calculations) grow with roles times entities. The contract alone would be about 190,000 to 225,000 tokens (I: linear from 1,570 to 1,860 tokens per screen), and there is no backend slice or backend build plan to split it.

The shape is good. OpenAPI 3.1, one error model, idempotency, ETag, cursor pagination and an auth matrix are the right skeleton, and most problems below are fixable in a few places in code. The main point: **six of the worst defects are in deterministic code, so a better or more expensive model will not remove them.**

---

## 1. What I ran

### 1.1 Structural check of the OpenAPI files (V)

Scripts: `oas.py`, `graph.py`, `sec.py`, `sim.py`, `cover.py`, `viol.py`, `lost.py` in this scratchpad.

| Check | freight | produce | yoga |
|---|---|---|---|
| `openapi_spec_validator` | valid | valid | valid |
| Paths / operations / `$ref`s | 60 / 107 / 848 | 34 / 59 / 474 | 19 / 26 / 215 |
| Bad refs, duplicate operationIds, path-param mismatches | 0 | 0 | 0 |
| **List operations whose 200 body is not a list** (no `next_cursor`) | **22 of 22** | **10 of 10** | **5 of 5** |
| PATCH bodies that have required fields | 20 of 20 | 8 of 8 | 2 of 2 |
| Create/update ops where the client can set a sensitive field | 12 of 42 (30 of the 42 are on stub entities; on the other 12 it is **10 of 12**) | **16 of 18** | **5 of 5** |
| Entity schema files that any path references | 0 of 42 | 0 of 18 | 0 of 7 |
| Schema `examples` that are valid against their own schema | **0 of 42** | **0 of 30** | **0 of 15** |
| Inline body type differs from the entity schema | 30 field cases, 12 ops | 0 | not counted |
| Upload, auth, session, `me`, device-token, report or search paths | 0 | 0 | 0 |

So the file is syntactically valid and semantically broken. The validator that runs today proves only the first.

### 1.2 Offline simulation of a live patch (V, `sim.py`)

I took the freight graph and did what a live PROD-MODULE answer does: added `booking_id`, `total`, `status` and a lifecycle to Invoice, then called the real `build_contract`.

```
ENT-015 schema props: booking_id, created_at, details, id, name, status, total, updated_at, version
POST  /invoices       req [details, name]   res [details, id, name]
GET   /invoices/{id}                        res [details, id, name]
GET   /invoices                             res [details, id, name]   filters filter[status], filter[total], ...
PATCH /invoices/{id}  req [details, name]
```

**The good fields a live model writes never reach the API.** The list can be filtered by `total` but never returns it. `findings: 0`: nothing notices. This is the single most important live finding.

Second simulation: when SPEC-PLAN denies drivers access to Invoice, the entity row becomes `none`, but `roles_allowed(...)` for `GET /invoices` **still allows drivers**. V-30 reports it as a *warning*, so the pack ships.

---

## 2. Question 1: area by area

| Area | What the pack gives | Verdict | Consequence for the backend | Label |
|---|---|---|---|---|
| Entities, fields, types | `data-model/*.md`, `contract/schemas/*.json`, 13 types | produce/yoga partial; **freight missing**: 15 of 22 entities are `name` + `details` | No Trip, Truck, Driver, Invoice or Payment table can be written | [COMPASS] `structure_floor.py:348-372`; a live Spec adds at most 6 fields per entity |
| Field detail | `FieldDef` = key, type, required, enum, ref, derived, constraint, media | partial. `constraint` is empty on all 172 fields | No lengths, ranges, units. `quantity_available` has no kg or quintal | [SCHEMA] no unit/min/max/default/pii |
| Relations, cardinality | `ref` with target entity | partial: many-to-one only; no on-delete, no polymorphic ref (`seller_ref` points only at Farmer though `seller_type` may be FPO) | Join tables and delete behaviour guessed | [SCHEMA] |
| Line items, nested data | `Order.items` is `list` = array of strings | **missing** | An order cannot say which listing, how much, at what price, from which seller | [COMPASS] + [SCHEMA]: `OpFieldRec` has no nested objects |
| Uniqueness, indexes | nothing | **missing** | Duplicate phones, GST numbers and accounts; slow lists | [SCHEMA] |
| Expected volumes | `Entity.typical_count/max_count` exist, empty for all 37 entities | missing | No partitioning or index choices | [MOCK] partly; nothing requires it |
| Enums | status enums and typed enums | sufficient where present | Good | |
| State transitions | from, to, roles | **wrong**: chained in listing order, see 3.3 | Illegal moves allowed, needed ones impossible | [LIVE] baseline `seed.py:208`; a live model may replace it; system actors [SCHEMA] |
| Authorization, role level | matrix role x entity x verb, default deny | partial: clear format, wrong content | See section 3 | [COMPASS] content |
| Authorization, row level (own, company, branch) | nothing, `AccessRow` = role + actions | **missing** | Any customer reads every company's bookings | [SCHEMA] |
| Field-level visibility | nothing | **missing** | "Finance sees invoices but not driver personal documents" (RUL-S011) cannot be stated | [SCHEMA] |
| Tenant model | doc 15 promises "tenancy and account model" in `roles-and-access`; the file has only role to apps | **missing** | Company and branch scoping guessed | [SCHEMA] |
| Authentication | `bearerAuth` on the document; one prose rule per role (RUL-S016, good) | **missing** as an API: no sign-in, OTP, refresh, sign-out, reset, `me` | Frontend and backend will each invent it | [LIVE] `public_operations: []` is hard-coded, `contract.py:939` |
| Business rules | `rules.md`, one sentence each | partial: readable, not executable. 80 rules in three packs, 5 with a value, 0 with a condition | Every rule is re-interpreted by a model | [LIVE]: draft text and number are kept; [SCHEMA]: no entity link, no formula |
| Calculations | prose only (RUL-S021 "The charge depends on distance, weight and truck type...") | **missing** | Price of a booking cannot be computed | [SCHEMA] |
| Money | `{amount: integer minor units, currency}` | sufficient for storage. Good | | |
| Tax, rounding, commission base | nothing (GST mentioned in facts) | **missing** | Wrong invoices | [SCHEMA] |
| Transactions, stock, capacity | nothing | **missing** | Overselling, double-booked trucks | [SCHEMA]: no effects or guards on transitions |
| Idempotency, concurrency | Idempotency-Key on creates, ETag/If-Match 412 | sufficient and good; missing: key lifetime, replay answer | Small guesses | |
| List endpoints | cursor, limit, sort, `filter[...]` | **wrong**: response is one object, see 1.1. No text search | Every list screen breaks at integration | [LIVE] `contract.py:778` |
| Files | `file` type: "bytes go through the media route" | **missing**: no media route exists | Proof of delivery, receipts, claims evidence cannot be uploaded | [LIVE] `contract.py:231` |
| Realtime | `Region.live` exists; `none` in all 190 regions | missing in the mock | Trip map would never move | [MOCK]; no channel format [SCHEMA] |
| Notifications, jobs, schedules | generic prose in `behaviors.md` | **missing**: no trigger, recipient, template, device token | Reminders (yoga) and "waitlist gets the spot" (RUL-S006) never run | [SCHEMA] |
| Integrations | provider-neutral flow, interruption, pending text; mode mock | partial for payments, **empty for messaging** (INT-S002 has blank flow, interruption and timeout) | | [MOCK] partly |
| Webhooks | OpenAPI `webhooks` + `events.json` | **wrong**: bearer auth is inherited, no signature, no path match, no mapping to a state | See flow C | [LIVE] `contract.py:824-844, 986-999` |
| Secrets | names of credentials | partial, enough at this stage | | |
| Audit log | an entity whose rows 8 roles can create and **edit** | **wrong** | RUL-S012 "Every change to a rate or trip assignment must be logged" is defeated by `PATCH /audit_entries/{id}` | [COMPASS] matrix; no "append-only" [SCHEMA] |
| Retention, residency | prose: "Documents are kept for 8 years", "Data stays in India" | partial | Easy to miss; the number 8 is not extracted because `_RULE_NUMBER` does not know "years" | [LIVE] `seed.py:66` |
| Admin operations | generic CRUD | missing: approve seller, spot-check, confirm POD, settle advance | | [LIVE]: one generic verb set |
| Dashboards | `figures` regions bind `status` only | **missing**: no count, sum or group operation | Every dashboard number is invented by the app or computed on the phone from pages | [SCHEMA]: no aggregate field kind |
| Seed data | `examples` in schemas | **wrong**: 0 of 87 valid | Seeding fails | [LIVE] code-made examples; `fixtures/` "absent until fixtures are written" |
| Error model | one Error shape, stable codes, recovery per code | **sufficient, good** | Missing: domain codes such as `out_of_stock` | |
| Versioning | constant `0.1.0`, server `/` | missing | No way to detect a mismatch | [LIVE] `contract.py:857` |
| Non-functional targets | user metrics as prose rules | missing: latency, availability, peak load | | [SCHEMA] |
| Environments | nothing | missing; correct to leave to the backend engine | | |

---

## 3. Question 2: security

### 3.1 Can the client set what it must not? Yes (V)

`seed.py:512`: `writable = [f for f in e.fields if f.key != "id" and f.derived is None]`. The same list is used for create, update and response. Counted over CRUD create/update operations:

| Client can set | freight (of 42) | produce (of 18) | yoga (of 5) |
|---|---|---|---|
| `status` directly, bypassing transitions | 10 | 8 | 5 |
| owner or tenant reference (`customer_company_id`, `buyer_account`, `member_id`, ...) | 8 | 9 | 2 |
| privilege (`role`, `is_admin`, `listing_eligible`) | 2 | 6 | 0 |
| computed money (`produce_total`, `delivery_fee`, `settled_amount`) | 1 | 3 | 0 |
| payment amount | 2 (as `name` typed money) | 1 | 1 |
| server time (`paid_at`, `reviewed_at`, `requested_at`) | 1 | 3 | 0 |
| **any of these** | **12** | **16** | **5** |

These fields are also *required* in the create body where the entity requires them, so the generated app must send them. Label [LIVE]: no model call re-writes CRUD bodies.

Concrete attacks that the contract allows, literally:

1. produce: `PATCH /users/{id}` with `role: "Manager side"`. All 9 roles may create and edit User. (The enum holds display words, not role ids: "Manager side" here, "Manager" as ROL-005. The backend must guess that they are the same.)
2. produce: `POST /payments` with `status: succeeded, paid_at: now`. A buyer pays nothing.
3. produce: `POST /orders` with `produce_total: 1 paisa`. The screen SCR-012 even has `produce_total` and `delivery_fee` as required *inputs*.
4. produce: a farmer sends `listing_eligible: true`. RUL-S004 says "Our marketplace manager checks every FPO and farmer before they can list".
5. freight: customers create and edit Invoice, Payment and Rate Card (all 9 cells granted).

### 3.2 Does the matrix express the user's own rules? Mostly no (V)

RUL-S041 in the freight pack: "Drivers see only their own trips and documents. Dispatchers and branch managers see the trips of their branch. Only compliance and the group administrator can view driver IDs and licences. Finance sees invoices and payments but not driver personal documents. Customers see only their own bookings, invoices and trip locations."

| Rule | Matrix | Result |
|---|---|---|
| Customers see only bookings, invoices, trip locations | 27 of 27 cells that should be denied are granted (truck, driver, staff, audit, ...) | violated |
| Drivers see only own trips and documents | 10 of 10 cells beyond that are granted | violated |
| Only compliance and group admin view driver IDs and licences | 15 of 15 roles view Driver | violated |
| Dispatchers see trips of their branch | no branch on Trip, no scope in the schema | cannot be expressed |
| Finance manages advances and settlements (FCT-044) | finance has no access to Advance or Expense; the **driver** approves and settles | reversed |
| Claims are handled by staff | no staff role can even view Claim or Quote Request | reversed |

The user's rule and the matrix sit in the same folder and contradict each other, and no validator compares them. In 240 of 330 freight cells access is granted, and none says "own".

Two sources: Compass's fallback gives `"edit" if r.id in editors else "view"` to **every** role (`structure_floor.py:372`), and `AccessRow` cannot hold a scope. The Compass drafting prompt does say "People see only what is theirs", so the intention exists and is lost because there is no field for it.

### 3.3 Transitions (V)

`seed.py:208` chains the non-negative states in the order they were listed, hangs negative states off the previous happy state, and gives them to every role with edit rights.

| Pack | Transitions | Wrong actor or wrong edge (my judgement) | Examples |
|---|---|---|---|
| freight | 16 | 14 | customer confirms own booking; booking can be cancelled only after `delivered`; driver approves own advance |
| produce | 14 | 8, plus 1 arguable | seller publishes own listing; buyer moves payment to `succeeded`; `succeeded -> failed`; seller review rejected only after approval; delivery fails only after delivery |
| yoga | 9 | 6 | member goes `booked -> waitlisted`; a `booked` member cannot attend or cancel; member marks own payment `paid` |

A live model may submit better lifecycles, and the live report shows it tries: `run_01M7CQCXT7XKPQKGVVT7JGYTQH.report.json` has first errors "ENT-015: transition issued->paid names no role" and "ENT-016: transition pending->succeeded names no role". **The model was right**: a payment provider does that, not a person. The schema has no `system` actor, so the validator called it an error, and the repair code (`repair.py:306-372`) gives the transition the draft's human roles or drops it. This is a case of the pipeline making a good answer worse.

### 3.4 Good security points

Default deny; every operation lists its roles; `forbidden` is a standard error; the payments text says the app never handles card data; session text says secure storage and quiet renewal; notifications "do nothing sensitive before the user signs in".

---

## 4. Question 3: does the API serve the screens?

No screen names the operation that loads its data: **0 of 46 freight, 0 of 25 produce, 0 of 9 yoga** data screens (V). Screens bind fields (`ENT-006.status`) and the builder must infer the read. In freight only 15 of 73 current operations are called by a screen action. Zero custom (transition) operations are called by any screen in all three packs, so no button approves, cancels, confirms or delivers anything. [MOCK] for the missing buttons, [LIVE] for the lack of any check.

| # | Screen | Needs | API offers | Verdict |
|---|---|---|---|---|
| 1 | freight SCR-004 Bookings | my company's bookings, status | `GET /bookings`, one object, all companies, company as an id | broken shape, leak |
| 2 | freight SCR-015 Trip map | live truck position | nothing bound, no position field, no channel | blocked |
| 3 | freight SCR-017 Delivery proof | proof photo for a trip | Trip Document `name`, `details`; no file, no link to Trip | blocked |
| 4 | freight SCR-031 Trip costs (dashboard) | totals of expenses and advances | two lists; "figures" bind `status` | client must page and sum |
| 5 | freight SCR-032 Record expense | my trips to choose from, receipt upload | no "my trips" operation, no upload | blocked in part |
| 6 | freight SCR-034 Report incident | incident type, place, photo | saves an **Expense** (`create_expense`) | wrong entity |
| 7 | freight SCR-066 Branch performance | km, revenue, on-time % per branch | Trip.name, Truck.name | blocked |
| 8 | freight SCR-083 Dispatch assignment | free trucks and drivers, assign | PATCH `/trips` with name, details | blocked |
| 9 | freight SCR-102 Trip status update | trip status | saves a **Driver** (`update_driver`) | wrong entity |
| 10 | freight SCR-130/131/132 People, invite | users, invite | no bindings, no operation | missing |
| 11 | produce SCR-005 Weekly produce | listing + seller name, this week | listing with `seller_farmer` id | N+1, one call per seller |
| 12 | produce SCR-012 Review order | cart lines, server-side total | free text items, totals typed by the buyer | wrong |
| 13 | produce SCR-014 Pay for order | payment methods, a payment session | methods region bound to `GET /payments` (past payments); `POST /payments` returns no provider session or URL | wrong |
| 14 | produce SCR-016 Seller orders | only orders with my produce | all orders; no seller on Order | leak, blocked |
| 15 | produce SCR-024 Marketplace overview | counts, sales | no binding, no operation | missing |
| 16 | yoga SCR-003 Timetable | classes + free places + my booking | Class without capacity | partial |
| 17 | yoga SCR-012 Class attendance | names of members booked | `member_id` typed text | names not available |
| 18 | sign-in, reset, delete account, notification settings (33 system screens) | auth and account operations | 0 operations | missing |

Joins: 14 of 127 freight, 30 of 135 produce and 5 of 44 yoga bindings are raw references that return only an id. The contract has no `expand` or embedded summary, so each such list is N+1 by construction. [SCHEMA]

---

## 5. Question 4: will separately generated frontend and backend fit?

Today: **no, and nothing would detect it before integration.**

What exists (V): one OpenAPI file for both sides, deterministic bytes, a content hash, structural validation, stable operationIds, `Error` codes shared with the screens. That is a good base.

What is missing:

- **Contradictions inside the contract.** Inline bodies and entity schemas disagree and neither references the other (0 of 67 schema files used). The frontend will take types from one, the backend tables from the other.
- **Mock data.** 0 of 87 examples validate. A mock server from this file serves invalid data, so the frontend would be tested against shapes the backend never returns.
- **No contract tests, no mock server** in the pack, and no instruction to make either.
- **Consumer check.** `mde spec simulate-consumer` walks the frontend build only. No check asks "can a backend be built?".
- **Change flow** is designed but not delivered. `docs/architecture-v3/04-spec-package-and-handoffs.md` sections 7 to 10 describe exactly the right thing: usage map, additive reconciliation, frozen Contract v1, golden-journey replay, conformance tests, fixtures as seed data. None of it is in the pack: no `fixtures/`, no `scenarios/`, no manifest, no `state-and-sync` and no `errors` file, although doc 15 lists them.
- **Path style is mixed**: `/customer_users` and `/customer-users/{id}/removed`. [MOCK] for the second.
- **`AGENTS.md` addresses only a UI builder** ("HOW it looks is yours"). It says "Anything this pack does not say, you decide". That is good for design and dangerous for authorization, money and status rules, where silence must mean "deny and ask".

Risk if the frontend goes first: it will work around every gap (typed totals, status in PATCH, client-side sums). Contract v1 is then extracted from *its* calls, so the insecure shape becomes the approved shape. **Fix the contract before the frontend engine starts, not after.** (I)

---

## 6. Doing it for real

### 6.1 Schema drafted from the pack only

`G` = guess, `C` = conflict with the user's rules, `B` = blocked.

**Marketplace (produce)**

```sql
create type order_status as enum ('placed','payment_pending','paid','cancelled');
create type payment_status as enum ('pending','succeeded','failed');
create type delivery_status as enum ('unassigned','assigned','picked_up','delivered','unable_to_deliver');
create type listing_status as enum ('pending_review','available','unavailable','sold_out');

create table app_user (id uuid primary key, name text not null,
  phone text unique,                         -- G unique; login id for farmers
  email citext unique,                       -- G
  role text not null,                        -- G one role per person? C client may set it
  preferred_language text);
create table business_account (id uuid primary key, business_name text not null, business_type text,
  owner_id uuid not null references app_user);
create table business_staff (account_id uuid references business_account, user_id uuid references app_user,
  primary key (account_id, user_id));        -- G pack has staff = array of strings
create table farmer (id uuid primary key, user_id uuid unique references app_user,  -- G no link to User in the pack
  farmer_name text not null, listing_eligible boolean not null default false);
create table fpo (id uuid primary key, fpo_name text not null, listing_eligible boolean not null default false);
create table fpo_member (fpo_id uuid, user_id uuid, farmer_id uuid);                -- G not in the pack
create table produce_listing (id uuid primary key, produce_name text not null,
  quantity_available numeric not null check (quantity_available >= 0),
  unit text not null,                        -- G kg? quintal? crate?
  price_minor bigint not null, currency char(3) not null,  -- G per unit or per lot?
  available_from date, available_to date,    -- G pack has free text availability_period
  seller_farmer_id uuid references farmer, seller_fpo_id uuid references fpo,
  check (num_nonnulls(seller_farmer_id, seller_fpo_id) = 1),   -- G both are optional in the pack
  status listing_status not null);
create table orders (id uuid primary key,
  buyer_account_id uuid references business_account,           -- B required, but individual buyers have no account (RUL-S011)
  placed_by uuid not null references app_user,                 -- G
  delivery_day date not null, produce_total_minor bigint not null, delivery_fee_minor bigint not null,
  status order_status not null);
create table order_line (order_id uuid references orders, listing_id uuid references produce_listing,
  qty numeric not null, unit_price_minor bigint not null, commission_minor bigint not null); -- G whole table
create table payment (id uuid primary key, order_id uuid not null references orders, amount_minor bigint not null,
  provider_ref text unique,                  -- G not in the pack, needed for the webhook
  status payment_status not null, paid_at timestamptz);
create table payout (id uuid primary key, order_id uuid, seller_id uuid, gross_minor bigint, commission_minor bigint, net_minor bigint, status text); -- G no payout anywhere
create table delivery (id uuid primary key, order_id uuid not null references orders,
  transport_partner_id uuid,                 -- optional in the pack, correct: the first state is unassigned
  delivery_fee_minor bigint, pickup geography, dropoff geography, status delivery_status not null); -- B one pickup, many sellers
create table seller_review (id uuid primary key, seller_type text, farmer_id uuid, fpo_id uuid, status text, review_notes text, reviewed_at timestamptz);
```

14 guesses, 1 conflict, 2 blocks for 10 entities, most of them on the path that moves money.

**Freight**: writable from the pack are only `customer_company`, `customer_user`, `quote_request`, `booking`, `claim`, `expense`, `advance`. The other 15 come out as `(id, name text, details text)`. To build the product I would have to invent: `trip(booking_id?, truck_id, driver_id, branch_id, status, eta, started_at, closed_at)`, `trip_event`, `trip_document(kind, file, uploaded_by, confirmed_by)`, `truck(registration, type, capacity_kg, branch_id)`, `driver(user_id, licence_no, licence_expiry, branch_id)`, `invoice(number, booking_id, lines, gst, total)`, `invoice_line`, `payment(invoice_id, amount, provider_ref)`, `rate_card(customer_id, truck_type, per_km, ...)`, `branch`, `staff_user(role, branch_id)`, append-only `audit_event`. **B** for every one: these are the business.

### 6.2 Authorization drafted from the user's rules (the matrix cannot be used as is)

| Table | Role | Policy I would write | Source |
|---|---|---|---|
| booking | customer user, admin | select/insert where company = my company | RUL-S009; matrix has no scope |
| booking | dispatcher, branch manager | select, confirm where branch = mine | B booking has no branch |
| trip | driver | select where driver = me | RUL-S010; B no driver on Trip |
| trip | dispatcher, branch manager | all where branch = mine | RUL-S041 |
| driver (licence fields) | compliance, group admin | select; others name only | RUL-S041; C matrix gives all 15 |
| invoice, payment | customer | select where company = mine | C matrix gives edit |
| invoice, payment | finance | manage | RUL-S011 |
| rate_card | finance | manage + audit event | C matrix gives customers edit |
| advance, expense | driver | insert, select own; no status | C matrix lets the driver approve |
| advance, expense | finance | select all, approve, settle | C matrix gives none |
| claim | staff (which role?) | select, decide | B nobody named |
| audit_event | group admin | select; writes by the server only | C matrix gives 8 roles write |
| produce listing | seller | own; cannot set `available` first time | RUL-S004/S005; C |
| orders | buyer | own account; seller: orders containing own lines | B Order has no seller |
| app_user | everyone | self only; role by manager | C all 9 roles edit all |

### 6.3 State machines I would need (actor in brackets)

Freight
- Booking: submitted -> confirmed (dispatcher) -> in_transit (system, on trip start) -> delivered (system, on POD confirmed); cancelled from submitted or confirmed (customer or dispatcher; fee rule G). Pack: all by the customer, cancel after delivered. **C**
- Trip: assigned -> accepted -> reached -> loaded -> in_transit -> delivered -> closed. Pack: no states. The user gave "reached, loaded, in transit, delivered" (FCT-037) and "accept trips" (FCT-036); both facts are lost. **B**
- Advance: requested -> approved or rejected (finance) -> settled (finance). Pack: driver does all; reject only after approve. **C**
- Invoice: draft -> issued -> part_paid -> paid; overdue (timer). Pack: no states. **B**
- Claim: submitted -> reviewing -> resolved or rejected (staff). Pack: customer decides, reject after resolved. **C**

Marketplace
- Listing: pending_review -> available (manager, or automatic after seller eligibility, **G**) <-> unavailable (seller); sold_out (system when quantity reaches 0). Pack: seller publishes; sold_out only via unavailable; no way back. **C**
- Order: placed -> payment_pending -> paid (webhook) -> fulfilled; cancelled before paid (buyer or timeout); refund after paid (**B** no refund state). 
- Payment: pending -> succeeded or failed (webhook only). Pack: buyer moves it; `succeeded -> failed`. **C**
- Delivery: unassigned -> assigned (manager) -> picked_up -> delivered or unable_to_deliver (partner). Pack: fails only after delivered; partner can assign himself. **C**
- Seller review: pending -> approved or rejected (manager), sets `listing_eligible`. Pack: reject only after approve; no link to eligibility. **C/G**

### 6.4 Flow A: place an order with stock and money (marketplace)

1. `POST /orders` with Idempotency-Key. Good, given.
2. Resolve the buyer account from the token. **B** an individual buyer has none; the field is required.
3. Read lines. **B** `items` is a list of strings: no listing, quantity or price.
4. Lock listings `for update`, check quantity. **G** unit; **G** whether stock is held at order or at payment, and for how long.
5. Compute the total on the server. **C** the contract requires the client to send `produce_total` and `delivery_fee`.
6. Delivery fee. **B** "The buyer pays a delivery fee." No amount, distance or weight rule, and no open decision raised for it.
7. Commission "About 4%". **G** exact or about; on produce or total; rounding; who receives the remainder and when.
8. Split by seller. **G** one delivery has one pickup point, an order may have several sellers.
9. If stock is gone: **G** the error is generic `conflict`; the screen says "Something in the order changed", good wording but no machine-readable line that changed.
10. Release stock on payment failure or timeout. **B** no timer and no `expired` state.

10 steps: 4 B, 4 G, 1 C, 1 clean.

### 6.5 Flow B: driver trip update, offline, with proof upload (freight)

1. Driver opens own trips. **B** Trip has no driver; `GET /trips` returns one object for all.
2. Change status "loaded" offline. **B** Trip has no status; the screen for it (SCR-102) saves the *Driver* record.
3. Queue the action. Given: "queued actions are sent in order when the network returns". Then "queued only where a screen says they may be": **no screen says it**. **C**
4. Replay on reconnect. Idempotency-Key exists on create. **G** key lifetime (a truck can be offline for a day); **G** device time against server time, no `occurred_at` on Trip Update.
5. Two updates out of order, or the dispatcher reassigned meanwhile. If-Match exists, but updates are inserts. **G** who wins.
6. Upload the photo. **B** no upload operation; `behaviors.md` promises "uploads can be retried and resumed".
7. Link the photo to the trip. **B** Trip Document has only `name` and `details`.
8. Dispatcher confirms the proof before the trip closes (RUL-S019). **B** no field, state, operation or screen.
9. Notify the customer. **B** no trigger and no device token.

Result: this flow, the main job of the driver app, cannot be built from the pack.

### 6.6 Flow C: invoice, payment, webhook (freight)

1. Create the invoice after delivery. **B** Invoice has `name` and `details`; trigger unstated.
2. Amount from distance, weight, truck type, customer rate card, waiting and extra stops (RUL-S021). **B** no numbers, no distance source, Rate Card is a stub and is `later`.
3. GST. **B** rate, HSN/SAC code, who registers, invoice number series.
4. Release order. **C** RUL-S037/S038 want dispatch and invoices/payments on day one; the scope ledger puts "Invoicing and rates" and "Finance operations" in `later`. The entities are still in the contract as `now`.
5. Customer pays. **C** `POST /payments` takes `name` (typed money) and `details`; there is no invoice reference and no provider session in the response. No freight screen has a pay step.
6. Webhook arrives. **C** OpenAPI key is `INT-S001-callback`, `events.json` says `/callbacks/payments`; the document-level `bearerAuth` applies, so a literal backend answers 401 to the provider. **G** signature check, because none is mentioned. `dedupe_on: event id` is given, good.
7. Map the event to a payment. **B** payload is `data: object`, no provider reference on Payment.
8. `succeeded` moves Payment and Invoice. **B** no system actor, no effect on another entity.
9. Partial payment, refund, late success after "unknown". **B**, except that the pending text is given and good.

---

## 7. What is good (V)

- Strict typed graph, deterministic output, content hash, provenance on every node, `confirm` marks. A backend engine can trust *where* each statement came from.
- Contract conventions are correct and complete for the base: RFC 3339 UTC, integer minor units with ISO currency, E.164, one error shape, idempotency, ETag, cursor, default deny.
- The produce pack shows that when Compass does its real job, the entities are mostly right (10 entities, 53 fields, 0 stubs). The freight pack is what the fallback looks like.
- Provider-neutral integration text including interruption and pending result. Many human specs omit this.
- Rules are quoted from the user, not invented. The model is told never to invent a number. This is right: the fix is to *ask*, not to fill in.
- Nothing is tied to a backend stack. Keep that.
- Doc 04 already designs the correct bridge. The gap is delivery, not thinking.

---

## 8. Question 5: ranked fixes upstream

Effort: S = up to a day, M = several days, L = one to two weeks for a person. My estimates (I). None of them chooses a backend stack.

| # | Fix | Bug it prevents | How, stack-neutral | Where | Effort |
|---|---|---|---|---|---|
| 1 | List operations return `{items, next_cursor}` | 37 of 37 lists return one object; every list screen fails | Decide the envelope by verb, not by whether `response` is empty; add a test with a seeded graph, not only `synth.py` | `contract.py:778` | S |
| 2 | Build CRUD bodies from the **final** entities; `$ref` the entity, create and patch schemas | A live model adds `invoice.total`; the API never carries it | Re-derive CRUD request/response after the Product lane; use the already generated `ENT-x.patch.json`; blocker if an inline body differs from the entity | after merge, before `build_contract` | S-M |
| 3 | Mark who writes each field: `client`, `client_on_create`, `server`, `role:<ids>` | Buyer sets `status: succeeded`; user sets his own `role` to the manager value | New `written_by` on `FieldDef`. Code defaults: status, totals, timestamps, owner refs = server. The model may loosen with a reason. Status moves only through transitions. Validator: no server field in a body or in screen inputs | `graph.py:98`, `seed.py:512` | M |
| 4 | Row scope on access: `all`, `own`, `company`, `branch`, `assigned`, plus the reference path (`booking.customer_company_id = me.company`) and hidden fields | Customer A reads customer B's bookings; finance reads licences | Extend `AccessRow`; PROD fills it from the user's visibility facts; validator: a role with a "only their own" rule and scope `all` is a **blocker**; make V-30 a blocker | `graph.py:122`, Compass access schema, prompts | M |
| 5 | Compass fallback must not guess access or entities | 15 stub entities; 240 granted cells; customers edit invoices | Unknown access = `none` + open question. Mark the entity `degraded`. Retry the draft per module instead of accepting `name/details`. Block Gate 2 (as an ordinary spec check) when an in-scope entity is still a stub | `structure_floor.py:307-393` | M |
| 6 | Transition actors and effects: `actor: role / system / provider event / timer`, `guard`, `sets`, `effects` | Payment never becomes paid, or a buyer does it; stock never falls | Extend `Transition`; replace the order-based chain with "states known, transitions to confirm"; stop repair from giving system moves to people | `graph.py:109`, `seed.py:190-216`, `repair.py:306` | M |
| 7 | Carry all user facts, not five kinds | Trip states (FCT-037), staff SSO, e-way bills disappear: only 61 of 151 freight fact statements are in the pack | Every fact must end in a node or in a visible "not used, because" list. Coverage check per fact | `cleaning.yaml:28`, reader | M |
| 8 | Standard operations as library content: sign-in methods, refresh, sign-out, `me`, device token, delete account, **upload** | 33 system screens with no operation; proof of delivery cannot be sent | Data-driven "contract kit" added when a role signs in or a `file` field exists; fill `public_operations` | `contract.py:231, 939`, `data/` | M |
| 9 | Webhook contract: real path, `security: []`, signature required, event to transition map, provider reference | Provider gets 401; or a forged call marks an invoice paid | One path in both files; add `verification: required` and `applies: Payment pending -> succeeded` | `contract.py:824, 986` | S-M |
| 10 | Typed nested fields and line items; units; uniqueness | Order has no lines; 5 quintal sold as 5 kg | `object`/`array of` in `FieldDef` and `OpFieldRec`; `unit`, `unique`, `min`, `max` | `graph.py`, `prod_module/schema.py` | M |
| 11 | Rules as records with open decisions: `applies_to`, inputs, formula, rounding, who confirms | Delivery fee and freight charge are invented by the code generator | Keep the user's sentence and add the structure; an unknown number becomes a question before Gate 2, never a default. Same for tax and refund | `Rule`, PROD-MODULE, Compass question bank | M-L |
| 12 | Each region names the operation that loads it, plus `expand` and aggregate reads | Dashboards with invented figures; N+1 on every list | Code derives read operations from bindings; adds embedded `{id, label}` for a ref and `count/sum/group` reads for figures; validator: data region without a read is an error | SCRN lane, `contract.py` | M |
| 13 | Valid fixtures and a mock server recipe from the same OpenAPI | Frontend tested on shapes the backend never sends | Generate from the schema; validate each one; fail on the first invalid example (0 of 87 pass today) | fixtures hook, `contract.py` | M |
| 14 | Backend consumer check | Repeat of all of the above, unseen | `simulate-consumer --backend`: build tables, policies, transitions and the three flows; report guess, conflict, blocked counts as a metric per run | `mde_spec_core` | M |
| 15 | Contract version and change request flow | Frontend adds a field, backend never hears | Version from the content hash; `usage-map.json` out of the frontend; additive merge; approval for breaking changes. Already in doc 04 section 7 | pack + engines | M |
| 16 | Backend entry point: `AGENTS-backend.md` (or a section), backend slices per entity, "if access, money or status is not stated: deny and raise a decision" | The generator "decides" a security rule | One slice per entity: fields, access, transitions, rules, operations, events; keeps 120 screens within context | `pack.py` | S-M |
| 17 | Notifications, jobs, retention, append-only | Reminders never sent; audit rows edited; 8 years forgotten | Records: trigger, recipient, channel; `retention`, `residency`, `append_only` on Entity; add "years" to the number reader | `graph.py`, `seed.py:66` | M |

**Order I would do them in:** 1, 2, 3, 9 (code only, small, true in every run), then 5, 4, 6, 7 (they decide whether the backend is secure and about the right business), then 8, 10, 12, 13, 14, then the rest.

**On not restricting the generator.** None of these binds the design or the stack. They add facts that only the user or the domain can supply: who owns a row, who may move a status, how a price is made. Let the engines choose tables, framework, layout and libraries. If a fact is unknown, say "unknown, ask", as the pack already does with `confirm`.

---

## 9. Limits of this audit

- All three packs are mock runs. I did not run a live model. I labelled as [LIVE] only what I traced in code; the contract drift (1.2) and the access mismatch I also reproduced offline.
- The counts "wrong actor or edge" in 3.3 and the screen verdicts in section 4 are my judgement against the user's rules and common practice.
- Fact coverage (61 of 151) is a text match, so facts that were reworded count as missing. Treat it as a lower bound.
- Token projection for 120 screens is linear extrapolation.
- I changed nothing in the repo.
