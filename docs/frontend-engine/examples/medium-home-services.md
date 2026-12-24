# Medium example: a home services program

Three phone apps with 58 screens. This page shows what the front-end engine would receive for it, step by step. The complete folder is [run_01MAH07EBM5T12P83XKXMD44XS](../../spec-agent/outputs/stand-in-2026-12-23/run_01MAH07EBM5T12P83XKXMD44XS/README.md); its `pack/` is the input itself.

> **Read this first: this pack does not get made with the engine's normal settings either.** One build task may read 28,000 tokens. Ten of the 58 screens need more, the biggest 32,727, and the engine stops with `TASK_OVER_BUDGET`. For this example the limit was raised to 33,000 through the engine's own configuration (`--task-budget 33000`); no engine code was changed. So the limit is not only a problem of very big apps.

## Where the content comes from

| Part | Source |
| --- | --- |
| Compass | **invented for this example**, in Compass's own format and with Compass's own functions for the structure and the hash: [`stand-in-medium-home-services-pune.json`](../../compass/outputs/stand-in-medium-home-services-pune.json). There was no real person and no real interview |
| Research | the real Research engine on **real web pages**, with fewer topics, searches and pages than a live run: [`medium-home-services-pune`](../../research-agent/outputs/stand-in-2026-12-23/medium-home-services-pune/). 42 pages were read and 176 quotes taken; code found every quote again on its page. The model answers were written by coding-assistant subagents |
| Spec | the real engine of today; its 39 model answers were written by subagents. 35 of 37 calls were clean at once, 2 were asked again, and **1 of these fell back to the engine's template text** (see "What the checks found") |
| Verify | does not run for this size |

The structure, the ids, the checks and the task list are what the product makes. The wording may be better or worse than your own models would write.

## The idea

GharSeva, a home services company in Pune, wants customers to book a verified professional for cleaning, plumbing, electrical work, appliance repair or painting, follow the visit, and pay after the work. There is one app for customers, one for professionals (also without a network) and one for field supervisors. English, Hindi and Marathi.

## What each agent added

| After | What exists |
| --- | --- |
| Compass | 18 features (2 put off: monthly cleaning plans, refer a friend), 46 screens, 15 data records, 3 roles, 16 journeys, 49 facts |
| Research | 166 items, 15 provider files, 120 points to confirm, 20 platform limits. 9 of 18 topics were covered, 9 honestly say "not found". 37 of the items are named in the finished spec |
| Spec | 58 screens (all 46, plus 12: 4 taken from Research, 1 form that no screen covered, 7 standard ones such as settings, consent and delete account), 17 data records (added: Job handover, Payment event), 102 API operations, 77 rules, 41 stories, 3 design directions, texts in three languages, 36 build tasks |

## The three apps

| App | Name | Runs on | Roles | Modules | Screens |
| --- | --- | --- | --- | --- | --- |
| APP-001 | GharSeva | phone | Customers, Professionals, Field supervisors | 5 | 34 |
| APP-002 | GharSeva Pro | phone | Customers, Professionals, Field supervisors | 4 | 15 |
| APP-003 | GharSeva Supervisor | phone | Customers, Professionals, Field supervisors | 3 | 9 |

Two things to notice:

- **58 screens are built 76 times.** Nine screens (sign-in, settings, language, notifications, consent and so on) belong to all three apps, and the plan gives them to each app again. The table counts a shared screen only once, in the first app.
- **Every role is listed for every app**, also customers in the supervisor app. The real limits are in the access lines of each screen.

| Module | Name | What it is for | Apps | Screens | Data it owns |
| --- | --- | --- | --- | --- | --- |
| MOD-001 | Account and sign-in | Get into each app with a mobile number and a code, in the language of choice. | APP-001, APP-002, APP-003 | 14 | Customer |
| MOD-002 | Services and booking | Find a service, see its price, say where the home is and book a slot. | APP-001 | 7 | Saved address, Service |
| MOD-003 | My bookings and the visit | Follow a booking from the first confirmation to the rating, and change it when plans change. | APP-001 | 9 | Booking, Chat message, Rating |
| MOD-004 | Jobs of the professional | Accept jobs, travel, start with the code, record the work and keep going without network. | APP-002 | 9 | Working slot, Job photo, Live position, Extra work |
| MOD-005 | Bills and payouts | Bill a finished job, take the payment, give a receipt and show what reaches the professional's bank. | APP-001, APP-002 | 5 | Payment, Weekly payout, Payment event |
| MOD-006 | Joining and verification | Take in new professionals, check their ID papers and decide who may work. | APP-002, APP-003 | 6 | Professional, ID paper |
| MOD-007 | Supervision and complaints | Keep today's jobs on time and settle complaints before their deadline. | APP-001, APP-003 | 8 | Complaint, Job handover |

| Role | Name | Goal | First screen (only in graph.json) |
| --- | --- | --- | --- |
| ROL-001 | Customers | Book a verified professional, know when he arrives, and pay a clear bill after the work. | Services home |
| ROL-002 | Professionals | Get enough jobs near by, do them without quarrels, and be paid every Monday. | Job offers |
| ROL-003 | Field supervisors | Let only checked professionals work, keep today's jobs on time, and close complaints within 3 days. | Applications to check |

## Every screen

"Regions" are the groups of information on a screen; the pack does not say how to lay them out.

| Screen | Name | Type | App | Module | Regions | Actions | Inputs | States | Tasks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SCR-001` | Sign in | auth | APP-001 | MOD-001 | 3 | 2 | 2 | 8 | T-0013, T-0024, T-0032 |
| `SCR-002` | Enter the SMS code | auth | APP-001 | MOD-001 | 2 | 6 | 1 | 8 | T-0013, T-0024, T-0032 |
| `SCR-S001` | Customer form | form | APP-001 | MOD-001 | 1 | 3 | 5 | 9 | T-0013 |
| `SCR-S002` | Add photos | detail | APP-001 | MOD-001 | 1 | 0 | 0 | 6 | T-0013 |
| `SCR-S003` | Contact info | detail | APP-001 | MOD-001 | 2 | 1 | 0 | 6 | T-0013 |
| `SCR-S004` | Professional list | detail | APP-001 | MOD-001 | 1 | 0 | 0 | 6 | T-0013 |
| `SCR-S005` | Professional profile | detail | APP-001 | MOD-001 | 2 | 2 | 0 | 6 | T-0013 |
| `SCR-S006` | Settings | settings | APP-001 | MOD-001 | 2 | 2 | 0 | 5 | T-0013, T-0024, T-0032 |
| `SCR-S007` | Language | settings | APP-001 | MOD-001 | 1 | 1 | 0 | 5 | T-0013, T-0024, T-0032 |
| `SCR-S008` | Notification settings | settings | APP-001 | MOD-001 | 2 | 2 | 0 | 5 | T-0013, T-0024, T-0032 |
| `SCR-S009` | Notifications | notifications | APP-001 | MOD-001 | 1 | 2 | 0 | 5 | T-0014, T-0024, T-0032 |
| `SCR-S010` | Delete account | form | APP-001 | MOD-001 | 2 | 2 | 1 | 9 | T-0014, T-0024, T-0032 |
| `SCR-S011` | Consent and age | form | APP-001 | MOD-001 | 2 | 2 | 2 | 9 | T-0014, T-0024, T-0032 |
| `SCR-S012` | Permission explanation | permission | APP-001 | MOD-001 | 1 | 2 | 0 | 4 | T-0014, T-0024, T-0032 |
| `SCR-003` | Services home | dashboard | APP-001 | MOD-002 | 4 | 1 | 0 | 7 | T-0015 |
| `SCR-004` | Service and price | detail | APP-001 | MOD-002 | 5 | 1 | 0 | 6 | T-0015 |
| `SCR-005` | Saved addresses | list | APP-001 | MOD-002 | 1 | 4 | 1 | 7 | T-0015 |
| `SCR-006` | Pin the home on the map | map | APP-001 | MOD-002 | 1 | 2 | 6 | 7 | T-0015 |
| `SCR-007` | Choose a day and slot | calendar | APP-001 | MOD-002 | 2 | 2 | 2 | 7 | T-0004 |
| `SCR-008` | Photos and note | form | APP-001 | MOD-002 | 1 | 5 | 2 | 9 | T-0015 |
| `SCR-009` | Check and book | form | APP-001 | MOD-002 | 3 | 2 | 0 | 9 | T-0016 |
| `SCR-010` | My bookings | list | APP-001 | MOD-003 | 1 | 4 | 0 | 7 | T-0017 |
| `SCR-011` | Booking details | status | APP-001 | MOD-003 | 6 | 6 | 0 | 7 | T-0005 |
| `SCR-012` | Track the arrival | map | APP-001 | MOD-003 | 3 | 2 | 0 | 7 | T-0017 |
| `SCR-013` | Chat with the professional | chat | APP-001 | MOD-003 | 1 | 3 | 2 | 8 | T-0018 |
| `SCR-014` | About the professional | detail | APP-001 | MOD-003 | 4 | 2 | 0 | 6 | T-0018 |
| `SCR-015` | Extra work request | detail | APP-001 | MOD-003 | 4 | 2 | 0 | 6 | T-0019 |
| `SCR-016` | Move the booking | calendar | APP-001 | MOD-003 | 3 | 3 | 1 | 7 | T-0020 |
| `SCR-017` | Cancel the booking | form | APP-001 | MOD-003 | 3 | 2 | 1 | 9 | T-0020 |
| `SCR-018` | Rate the job | form | APP-001 | MOD-003 | 2 | 2 | 2 | 9 | T-0021 |
| `SCR-028` | Pay for the job | checkout | APP-001 | MOD-005 | 4 | 7 | 1 | 8 | T-0006 |
| `SCR-029` | Receipt | detail | APP-001 | MOD-005 | 3 | 3 | 0 | 6 | T-0022 |
| `SCR-039` | Raise a complaint | form | APP-001 | MOD-007 | 3 | 3 | 4 | 9 | T-0023 |
| `SCR-040` | Complaint progress | status | APP-001 | MOD-007 | 6 | 1 | 0 | 7 | T-0023 |
| `SCR-019` | Job offers | list | APP-002 | MOD-004 | 1 | 5 | 0 | 7 | T-0025 |
| `SCR-020` | My day | calendar | APP-002 | MOD-004 | 2 | 3 | 0 | 7 | T-0007 |
| `SCR-021` | Job page | detail | APP-002 | MOD-004 | 6 | 7 | 0 | 6 | T-0008 |
| `SCR-022` | Enter the start code | form | APP-002 | MOD-004 | 2 | 1 | 1 | 9 | T-0025 |
| `SCR-023` | Before and after photos | form | APP-002 | MOD-004 | 1 | 5 | 3 | 9 | T-0026 |
| `SCR-024` | Add extra work | form | APP-002 | MOD-004 | 3 | 3 | 4 | 9 | T-0009 |
| `SCR-025` | Chat with the customer | chat | APP-002 | MOD-004 | 1 | 3 | 2 | 8 | T-0026 |
| `SCR-026` | Waiting to be sent | list | APP-002 | MOD-004 | 2 | 3 | 0 | 7 | T-0026 |
| `SCR-027` | Working days and areas | calendar | APP-002 | MOD-004 | 2 | 5 | 3 | 7 | T-0027 |
| `SCR-030` | Finish and bill | form | APP-002 | MOD-005 | 3 | 3 | 2 | 9 | T-0028 |
| `SCR-031` | Earnings | dashboard | APP-002 | MOD-005 | 5 | 2 | 0 | 7 | T-0029 |
| `SCR-032` | Payout details | detail | APP-002 | MOD-005 | 3 | 1 | 0 | 6 | T-0029 |
| `SCR-033` | Apply to work with us | form | APP-002 | MOD-006 | 2 | 1 | 7 | 9 | T-0030 |
| `SCR-034` | Upload the papers | form | APP-002 | MOD-006 | 4 | 4 | 5 | 9 | T-0030 |
| `SCR-035` | Application progress | status | APP-002 | MOD-006 | 4 | 2 | 0 | 7 | T-0031 |
| `SCR-036` | Applications to check | list | APP-003 | MOD-006 | 2 | 3 | 0 | 7 | T-0033 |
| `SCR-037` | Application review | detail | APP-003 | MOD-006 | 4 | 5 | 2 | 6 | T-0033 |
| `SCR-038` | Check a paper | detail | APP-003 | MOD-006 | 3 | 3 | 1 | 6 | T-0034 |
| `SCR-041` | Today's jobs | dashboard | APP-003 | MOD-007 | 3 | 3 | 0 | 7 | T-0010 |
| `SCR-042` | Job overview | detail | APP-003 | MOD-007 | 5 | 2 | 0 | 6 | T-0035 |
| `SCR-043` | Give the job to someone else | form | APP-003 | MOD-007 | 2 | 3 | 1 | 9 | T-0035 |
| `SCR-044` | Open complaints | list | APP-003 | MOD-007 | 1 | 3 | 0 | 7 | T-0036 |
| `SCR-045` | Complaint and evidence | detail | APP-003 | MOD-007 | 5 | 2 | 1 | 6 | T-0011 |
| `SCR-046` | Decide the complaint | form | APP-003 | MOD-007 | 3 | 3 | 3 | 9 | T-0012 |

## The data and the API

| Data | Name | Fields | States |
| --- | --- | --- | --- |
| ENT-001 | Customer | id, name, mobile_number, language, next_booking_discount, joined_on | - |
| ENT-002 | Saved address | id, customer, label, map_pin, flat_number, building, landmark, area | - |
| ENT-003 | Service | id, name, service_group, price_kind, fixed_price, visit_fee, usual_price_from, usual_price_to, usual_minutes, whats_included, picture, status | offered, paused |
| ENT-004 | Professional | id, name, face_photo, mobile_number, skills, areas, bank_account, average_stars, finished_jobs, dropped_jobs_this_month, met_on, status, refusal_reason, pause_reason, left_on, verified_mark | applied, papers_accepted, active, paused, refused, left |
| ENT-005 | ID paper | id, professional, paper_kind, paper_file, agreed_at, issued_on, valid_until, refusal_reason, delete_after, status, checked_at | waiting, accepted, refused, expired, deleted |
| ENT-006 | Working slot | id, professional, starts_at, ends_at, area, status, booking, offered_at | free, offered, booked, off |
| ENT-007 | Booking | id, booking_number, customer, service, home, professional, slot_start, slot_end, problem_note, start_code, agreed_price, professional_earning, cancellation_fee, started_at, status, problem_photos, before_photos, after_photos, cancel_reason, cancelled_at, late_discount | looking_for_professional, accepted, travelling, arrived, started, finished, paid, cancelled |
| ENT-008 | Job photo | id, booking, picture, shows, taken_at, caption, status | waiting_to_send, sent |
| ENT-009 | Live position | id, booking, position, seen_at, minutes_left, status | live, last_known, stopped |
| ENT-010 | Extra work | id, booking, what_is_needed, extra_price, picture, answered_at, status | waiting, approved, refused |
| ENT-011 | Chat message | id, booking, written_by, message, picture, written_at, status | waiting_to_send, sent, read |
| ENT-012 | Payment | id, booking, total_amount, gst_amount, visit_fee_taken_off, paid_by, cash_confirmed, receipt_number, paid_at, refunded_amount, status, company_share, pending_since, payout | due, pending, paid, failed, part_refunded, refunded |
| ENT-013 | Rating | id, booking, professional, stars, words, given_at, supervisor_alerted_at | - |
| ENT-014 | Complaint | id, booking, about, description, raised_at, answer_by, close_by, first_answer, decision, refund_amount, status, photos, answered_at, closed_at, decision_note, rework_booking | open, answered, with_head_office, closed |
| ENT-015 | Weekly payout | id, professional, week_from, week_to, bills_total, company_share, cash_collected, paid_out, bank_reference, status, payout_on | adding_up, sent, received, bank_refused |
| ENT-S11001 | Job handover | id, booking, from_professional, to_professional, reason, moved_at | - |
| ENT-S9001 | Payment event | id, payment, kind, amount, happened_at, note | - |

| Data | Operations (method path) |
| --- | --- |
| (general) | `POST /auth/code`; `POST /auth/code/verify`; `POST /auth/refresh`; `POST /auth/sign-out`; `DELETE /me`; `GET /me`; `POST /me/devices`; `POST /uploads` |
| Customer | `GET /customers`; `POST /customers`; `GET /customers/{id}`; `PATCH /customers/{id}` |
| Saved address | `GET /addresses`; `POST /addresses`; `DELETE /addresses/{id}`; `GET /addresses/{id}`; `PATCH /addresses/{id}` |
| Service | `GET /services`; `GET /services/{id}`; `POST /services/{id}/offer`; `POST /services/{id}/pause`; `GET /services/{id}/slots` |
| Professional | `GET /professionals`; `POST /professionals`; `GET /professionals/{id}`; `PATCH /professionals/{id}`; `POST /professionals/{id}/activate`; `POST /professionals/{id}/leave`; `POST /professionals/{id}/meeting`; `POST /professionals/{id}/pause`; `POST /professionals/{id}/refuse`; `POST /professionals/{id}/resume` |
| ID paper | `POST /id-papers/{id}/accept`; `POST /id-papers/{id}/refuse`; `GET /id_papers`; `POST /id_papers`; `GET /id_papers/{id}`; `PATCH /id_papers/{id}` |
| Working slot | `POST /working-slots/{id}/accept-job`; `GET /working_slots`; `POST /working_slots`; `DELETE /working_slots/{id}`; `GET /working_slots/{id}`; `PATCH /working_slots/{id}` |
| Booking | `GET /bookings`; `POST /bookings`; `GET /bookings/{id}`; `PATCH /bookings/{id}`; `POST /bookings/{id}/accept`; `POST /bookings/{id}/arrive`; `POST /bookings/{id}/cancel`; `GET /bookings/{id}/change-fee`; `POST /bookings/{id}/finish`; `POST /bookings/{id}/move`; `POST /bookings/{id}/start`; `POST /bookings/{id}/start-travel` |
| Job photo | `POST /bookings/{id}/start`; `POST /job-photos/{id}/send`; `GET /job_photos`; `POST /job_photos`; `GET /job_photos/{id}` |
| Live position | `POST /live-positions/{id}/update`; `GET /live_positions`; `POST /live_positions`; `GET /live_positions/{id}` |
| Extra work | `POST /extra-work/{id}/answer`; `GET /extra_works`; `POST /extra_works`; `GET /extra_works/{id}`; `PATCH /extra_works/{id}` |
| Chat message | `POST /bookings/{id}/messages/mark-read`; `GET /chat_messages`; `POST /chat_messages`; `GET /chat_messages/{id}` |
| Payment | `POST /bookings/{booking_id}/bill`; `GET /payments`; `POST /payments`; `GET /payments/{id}`; `PATCH /payments/{id}`; `POST /payments/{id}/cash`; `POST /payments/{id}/cash/confirm`; `POST /payments/{id}/cash/dispute`; `POST /payments/{id}/check`; `POST /payments/{id}/pay`; `POST /payments/{id}/refunds` |
| Rating | `GET /ratings`; `POST /ratings`; `GET /ratings/{id}` |
| Complaint | `GET /complaints`; `POST /complaints`; `GET /complaints/{id}`; `PATCH /complaints/{id}`; `POST /complaints/{id}/answer`; `POST /complaints/{id}/decision`; `POST /complaints/{id}/head-office-decision` |
| Weekly payout | `GET /earnings/summary`; `GET /payouts`; `GET /payouts/{id}`; `GET /payouts/{id}/breakdown` |
| Job handover | `GET /supervision/jobs/today`; `GET /supervision/jobs/{booking_id}/free-professionals`; `POST /supervision/jobs/{booking_id}/reassign` |

| Service | Mode in this release | Result events |
| --- | --- | --- |
| payments | adapter | succeeded, failed, pending, refunded, refund_failed, payout_succeeded, payout_failed |
| maps | adapter | - |
| messaging | adapter | delivered, failed, pending |

No provider is chosen for any of the three. The pack describes how each one behaves and how to imitate it.

## The journeys

| Journey | Name | Who | Screens in order |
| --- | --- | --- | --- |
| FLW-001 | Sign in and save the home | Customers | Sign in > Enter the SMS code > Saved addresses > Pin the home on the map |
| FLW-002 | Book a service | Customers | Services home > Service and price > Saved addresses > Choose a day and slot > Photos and note > Check and book > Booking details |
| FLW-003 | Follow the visit | Customers | My bookings > Booking details > About the professional > Track the arrival > Chat with the professional |
| FLW-004 | Decide on extra work | Customers | Booking details > Extra work request |
| FLW-005 | Pay and rate | Customers | Pay for the job > Receipt > Rate the job |
| FLW-006 | Move or cancel a booking | Customers | My bookings > Booking details > Move the booking > Move the booking > Cancel the booking |
| FLW-007 | Complain about a job | Customers | My bookings > Booking details > Raise a complaint > Complaint progress |
| FLW-008 | Join as a professional | Professionals | Sign in > Enter the SMS code > Apply to work with us > Upload the papers > Application progress |
| FLW-009 | Set hours and accept a job | Professionals | Working days and areas > Job offers > My day |
| FLW-010 | Travel and start the job | Professionals | My day > Job page > Chat with the customer > Enter the start code |
| FLW-011 | Do the work and bill it | Professionals | Before and after photos > Add extra work > Before and after photos > Finish and bill |
| FLW-012 | Work without signal | Professionals | Job page > Enter the start code > Before and after photos > Waiting to be sent |
| FLW-013 | Check the Monday payout | Professionals | Earnings > Payout details |
| FLW-014 | Verify a new professional | Field supervisors | Sign in > Enter the SMS code > Applications to check > Check a paper > Application review |
| FLW-015 | Keep today's jobs on time | Field supervisors | Today's jobs > Job overview > Give the job to someone else |
| FLW-016 | Settle a complaint | Field supervisors | Open complaints > Complaint and evidence > Decide the complaint |

## The build tasks

| Wave | Tasks | Screens | Biggest task (tokens) |
| --- | --- | --- | --- |
| W0 | 3 | 0 | 27,235 |
| W2 | 9 | 9 | 32,727 |
| W3 | 24 | 67 | 32,303 |

| Task | Wave | App | Title | Screens | Waits for | Tokens |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001 | W0 | APP-001 | Foundation of GharSeva: tokens, route map, types, API client | 0 | - | 27,231 |
| T-0002 | W0 | APP-002 | Foundation of GharSeva Pro: tokens, route map, types, API client | 0 | - | 27,233 |
| T-0003 | W0 | APP-003 | Foundation of GharSeva Supervisor: tokens, route map, types, API client | 0 | - | 27,235 |
| T-0004 | W2 | APP-001 | Screens SCR-007 | 1 | T-0001, T-0002, T-0003 | 18,567 |
| T-0005 | W2 | APP-001 | Screens SCR-011 | 1 | T-0001, T-0002, T-0003 | 31,335 |
| T-0006 | W2 | APP-001 | Screens SCR-028 | 1 | T-0001, T-0002, T-0003 | 31,911 |
| T-0007 | W2 | APP-002 | Screens SCR-020 | 1 | T-0001, T-0002, T-0003 | 25,926 |
| T-0008 | W2 | APP-002 | Screens SCR-021 | 1 | T-0001, T-0002, T-0003 | 29,463 |
| T-0009 | W2 | APP-002 | Screens SCR-024 | 1 | T-0001, T-0002, T-0003 | 21,875 |
| T-0010 | W2 | APP-003 | Screens SCR-041 | 1 | T-0001, T-0002, T-0003 | 28,277 |
| T-0011 | W2 | APP-003 | Screens SCR-045 | 1 | T-0001, T-0002, T-0003 | 24,890 |
| T-0012 | W2 | APP-003 | Screens SCR-046 | 1 | T-0001, T-0002, T-0003 | 32,727 |
| T-0013 | W3 | APP-001 | Screens SCR-001, SCR-002, SCR-S001, SCR-S002, SCR-S003, SCR-S004, SCR-S005, SCR-S006, SCR-S007, SCR-S008 | 10 | 12 tasks | 32,161 |
| T-0014 | W3 | APP-001 | Screens SCR-S009, SCR-S010, SCR-S011, SCR-S012 | 4 | 12 tasks | 17,311 |
| T-0015 | W3 | APP-001 | Screens SCR-003, SCR-004, SCR-005, SCR-006, SCR-008 | 5 | 12 tasks | 30,422 |
| T-0016 | W3 | APP-001 | Screens SCR-009 | 1 | 12 tasks | 25,707 |
| T-0017 | W3 | APP-001 | Screens SCR-010, SCR-012 | 2 | 12 tasks | 32,303 |
| T-0018 | W3 | APP-001 | Screens SCR-013, SCR-014 | 2 | 12 tasks | 25,475 |
| T-0019 | W3 | APP-001 | Screens SCR-015 | 1 | 12 tasks | 21,072 |
| T-0020 | W3 | APP-001 | Screens SCR-016, SCR-017 | 2 | 12 tasks | 29,048 |
| T-0021 | W3 | APP-001 | Screens SCR-018 | 1 | 12 tasks | 17,753 |
| T-0022 | W3 | APP-001 | Screens SCR-029 | 1 | 12 tasks | 26,090 |
| T-0023 | W3 | APP-001 | Screens SCR-039, SCR-040 | 2 | 12 tasks | 24,742 |
| T-0024 | W3 | APP-002 | Screens SCR-001, SCR-002, SCR-S006, SCR-S007, SCR-S008, SCR-S009, SCR-S010, SCR-S011, SCR-S012 | 9 | 12 tasks | 28,022 |
| T-0025 | W3 | APP-002 | Screens SCR-019, SCR-022 | 2 | 12 tasks | 28,741 |
| T-0026 | W3 | APP-002 | Screens SCR-023, SCR-025, SCR-026 | 3 | 12 tasks | 27,007 |
| T-0027 | W3 | APP-002 | Screens SCR-027 | 1 | 12 tasks | 20,827 |
| T-0028 | W3 | APP-002 | Screens SCR-030 | 1 | 12 tasks | 26,740 |
| T-0029 | W3 | APP-002 | Screens SCR-031, SCR-032 | 2 | 12 tasks | 22,120 |
| T-0030 | W3 | APP-002 | Screens SCR-033, SCR-034 | 2 | 12 tasks | 31,156 |
| T-0031 | W3 | APP-002 | Screens SCR-035 | 1 | 12 tasks | 28,088 |
| T-0032 | W3 | APP-003 | Screens SCR-001, SCR-002, SCR-S006, SCR-S007, SCR-S008, SCR-S009, SCR-S010, SCR-S011, SCR-S012 | 9 | 12 tasks | 28,022 |
| T-0033 | W3 | APP-003 | Screens SCR-036, SCR-037 | 2 | 12 tasks | 31,262 |
| T-0034 | W3 | APP-003 | Screens SCR-038 | 1 | 12 tasks | 20,765 |
| T-0035 | W3 | APP-003 | Screens SCR-042, SCR-043 | 2 | 12 tasks | 31,443 |
| T-0036 | W3 | APP-003 | Screens SCR-044 | 1 | 12 tasks | 21,064 |

How to read it:

- **W0:** one foundation per app, almost the same text three times.
- **W2:** nine pilot tasks, three per app, one screen each. They wait for all three foundations.
- **W3:** everything else, in groups of 1 to 10 screens of one module. They wait for all 12 tasks before them, also those of the other apps.
- **Pilots are not measured.** The planner checks the reading size of foundations and W3 tasks, but adds pilots without a check (`packages/spec-core/src/mde_spec_core/pack.py`, line 1163). With a limit of 32,000 it built a pilot of 32,727 tokens, and only the later self-check complained.

**The exact text of three tasks**, as the front-end engine would read it: [T-0001](task-inputs/medium/T-0001.txt) (foundation of the customer app), [T-0008](task-inputs/medium/T-0008.txt) (the professional's job page, a pilot) and [T-0015](task-inputs/medium/T-0015.txt) (five customer screens before booking).

## The look

Three written directions; the engine takes the first, "Trusted at the Door": calm, spacious, soft depth, rounded, led by photos, a humanist typeface, seed colour `#0F766E`. It says what to avoid ("stock photos of smiling models posing with tools", "promotional banners and countdown offers"). All three apps share one theme, although a customer who books once a month and a professional who uses the app all day need different things. There is no picture, no layout and no component list.

## The folder

| Part of the pack | Files | Tokens |
| --- | --- | --- |
| `AGENTS.md` | 1 | 566 |
| `INDEX.md` | 1 | 760 |
| `MANIFEST.json` | 1 | 10,533 |
| `apps/` | 3 | 96 |
| `build/` | 1 | 15,038 |
| `contract/` | 4 | 7,833 |
| `contract/resources/` | 28 | 77,698 |
| `contract/schemas/` | 39 | 28,227 |
| `data-model/` | 7 | 2,800 |
| `global/` | 23 | 50,901 |
| `index.json` | 1 | 3,688 |
| `journeys/` | 7 | 12,686 |
| `modules/` | 7 | 1,039 |
| `prefix.bundle.md` | 1 | 6,373 |
| `screens/` | 88 | 131,018 |

## What waits for later

| Feature | Name | Status | Why it waits |
| --- | --- | --- | --- |
| FTR-001 | Services and clear prices | in | - |
| FTR-002 | Home address on a map | in | - |
| FTR-003 | Two hour slot booking | in | - |
| FTR-004 | Live arrival tracking | in | - |
| FTR-005 | In-app chat | in | - |
| FTR-006 | Payment by UPI, card or cash | in | - |
| FTR-007 | Start code and before and after photos | in | - |
| FTR-008 | Extra work approval | in | - |
| FTR-009 | Star ratings | in | - |
| FTR-010 | Cancel or move a booking | in | - |
| FTR-011 | Complaints with a deadline | in | - |
| FTR-012 | Verification of professionals | in | - |
| FTR-013 | Job offers and working hours | in | - |
| FTR-014 | Works without network | in | - |
| FTR-015 | Earnings and Monday payout | in | - |
| FTR-016 | Today's jobs board | in | - |
| FTR-017 | Monthly cleaning plans | later | user |
| FTR-018 | Refer a friend rewards | later | user |

## What the checks found

| Check | Level | Times | Example |
| --- | --- | --- | --- |
| V-05 | blocker | 9 | stage 6 names action save that its screens do not have |
| V-19 | blocker | 1 | satisfies no in feature and no system-set requirement |
| V-36 | blocker | 4 | research-derived but claims_used is empty |
| V-04 | warning | 13 | dead end: no exit and not a terminal screen type |
| V-07 | warning | 14 | calls OP-S009 on /addresses/{id}, but the screen's route carries no record id |
| V-37 | warning | 11 | view-only screen carries a primary action |
| V-45 | warning | 3 | 7 days does not occur in its cited quote |
| V-45 | info | 4 | number cannot be grounded: no quote text available |

What this means in practice:

- **V-36, and what it destroys.** Research said that similar apps have photos, contact details and a list of professionals, so Spec added four screens. It marked them as "from research" but did not record the research item in the field the check reads. The check then demands ids that the request does not offer and that the answer has no field for, so **no model can satisfy it**. After the second try the engine throws away the text of the whole group, four screens, and uses its template. One of them is `SCR-003`, the start screen of the customer app:

  | | Written, then thrown away | In the pack |
  | --- | --- | --- |
  | What it shows | the next visit; the services in five groups with their prices | "the figures that matter now for bookings", "the latest services" |
  | What one can do | search, open a service, open bookings, pay, settings, 5 more | open a service |

  This is a defect in the engine (`agents/spec/src/mde_spec_agent/derive/inventory.py`, line 952), not in the stand-in answers. A live run would hit it whenever Research adds a screen.
- **V-19.** "Add photos" belongs to no feature. It is one of those four screens; it has no data and no action.
- **V-05, 9 times.** A journey names a button that the screen does not have, mostly `save`.
- **V-10, one operation twice.** `POST /bookings/{id}/start` is defined by two modules (`OP-S7066`, `OP-S8064`). Two model calls wrote it without seeing each other. The check of the finished pack finds it; the engine's own check before Gate 2 does not.
- **V-07, 14 times.** A screen changes one record, but its route does not say which record.
- **V-04, 13 times.** A screen names no way out.

The Gate 2 text is good here: it tells the person that screens they did not ask for were added, and that two actions still need a decision. But it counts "3 added", while 12 screens were added.

## What I noticed when reading it

Good:

- The job page of the professional (`SCR-021`) is concrete. Each button appears only in its status, "Accept" says it needs a network, and there is an acceptance line for a job that somebody else took first.
- The status list of a booking is right, also cancelling at the door.
- The start code is protected: "A professional never sees the customer's start code."

Weak:

- **Five screens have only template text**: `SCR-S001` to `SCR-S005`, for example "The user uses Add photos to get this part of the job done."
- **Two of the four added screens exist twice.** "Add photos" repeats `SCR-008` and `SCR-023`, "Professional profile" repeats `SCR-014`. Research named a pattern the app already had.
- **Some status moves are wrong.** An offered working slot can never become free again when the professional refuses. Extra work can go `approved -> refused`.
- **14 of 58 screens have no button that leads to them**, among them My bookings, Today's jobs, Earnings and Pay for the job. `global/navigation.md` lists a way in for each, but no screen has the button, and nothing says whether it is a tab or a menu.
- **The same record has two addresses in the API**, for five records: `GET /id_papers`, but `POST /id-papers/{id}/accept`. Code writes the first form, the model the second.
- **2 of 311 actions have no operation** (marked `unspecified`): removing a photo and refusing an offered job.

## Could a builder work with it?

A subagent played a developer who gets only the text of a task. Of the 6 screens in `T-0008` and `T-0015` it could build **1 without inventing a business fact**. The questions that matter most, all found again in the files:

1. **What loads the data?** A task gets the API file of a record only when a button of its screens calls it. For records that are only **shown**, the file is missing: 19 of 68 cases in this pack (0 of 12 in the small one, 19 of 202 in the big one). The start screen and the service page cannot load a single service.
2. **Paying hangs on the wrong record.** The route is `/pay_for_the_job/:extra_work_id`, so a job without extra work cannot be paid.
3. **Which booking?** Six screens about one booking (map, both chats, photos, extra work, bill) have a route without a booking id.
4. **The start code offline.** The professional may never see it, but without a signal "the code is checked on the phone".
5. **Operations labelled for the wrong app.** 11 of 74 calls; a client generated per app would miss them, for example everything on the professional's job page.
6. **Photos before the booking exists.** The photo record needs a booking, but the photos are taken one screen earlier.

The full report: [reading-tests/medium-home-services.md](reading-tests/medium-home-services.md).

## Limits of the invented part

- The interview has 15 questions; a real one of this size asks more. Some numbers in the journeys were set by the writer and never said by the "person".
- The Brief leaves the providers for payments, maps and messages open.
- Research is smaller than a live run: 166 items here, 209 for the yoga app and 885 for the freight app. Its checking step was also lenient: it called no fact unsupported, and the engine marks that itself as suspicious.
