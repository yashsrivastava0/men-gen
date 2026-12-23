# Small example: a yoga studio app

One phone app with 16 screens. This page shows what the front-end engine would receive for it, step by step. The complete folder is [run_01MAGWXW3EPPG7BBG06Y9BDR4R](../../spec-agent/outputs/stand-in-2026-12-23/run_01MAGWXW3EPPG7BBG06Y9BDR4R/README.md); its `pack/` is the input itself.

## Where the content comes from

| Part | Source |
| --- | --- |
| Compass | a real live interview of 2026-11-10: [`quick-yoga-studio-bengaluru.json`](../../compass/research-inputs/quick-yoga-studio-bengaluru.json), unchanged |
| Research | a real live run of 2026-11-13: [`small-yoga-bengaluru-2-with-effort-floor`](../../research-agent/outputs/claude-2026-11-13/small-yoga-bengaluru-2-with-effort-floor/), unchanged |
| Spec | the real engine of today. Its 16 model answers were written by coding-assistant subagents, because there are no API credits. None fell back to placeholder text and none needed a repair |
| Verify | does not run for this size |

So the structure, the ids, the checks and the task list are exactly what the product makes. The wording may be better or worse than your own models would write.

## The idea

A yoga studio in Bengaluru wants an app where members see the weekly timetable, book a class, join a waiting list and buy class packs by UPI or card. The studio manages classes, and instructors see who has booked. English and Kannada.

## What each agent added

| After | What exists |
| --- | --- |
| Compass | 6 features (2 of them put off by the owner: Reminders, Attendance list), 13 screens, 5 data records, 4 roles, 4 journeys, 33 facts |
| Research | 209 items, 22 provider files, 95 points to confirm |
| Spec | 16 screens (11 of the 13 are in this release, 5 standard ones were added: profile, settings, notification settings, help, delete account), 6 data records, 30 API operations, 23 rules, 12 stories, one design direction, all text in two languages, 5 build tasks |

## The app

| App | Name | Runs on | Roles | Modules | Screens |
| --- | --- | --- | --- | --- | --- |
| APP-001 | One app for everybody | phone | Members, Studio owner, Studio staff, Instructors | 4 | 16 |

| Module | Name | What it is for | Apps | Screens | Data it owns |
| --- | --- | --- | --- | --- | --- |
| MOD-001 | Account | Members and studio users sign in with phone OTP. | APP-001 | 8 | - |
| MOD-002 | Classes | Members view the timetable, manage bookings, and receive class reminders. | APP-001 | 3 | Booking, Reminder |
| MOD-003 | Class Packs | Members buy packs of classes. | APP-001 | 3 | Class Pack, Payment, Purchased Pack |
| MOD-004 | Studio Schedule | Studio users manage classes and review attendance for their classes. | APP-001 | 2 | Class |

| Role | Name | Goal | First screen (only in graph.json) |
| --- | --- | --- | --- |
| ROL-002 | Members | Book a spot in a class and buy class packs | Class Packs |
| ROL-003 | Studio owner | Manage classes and see who is coming | Studio Schedule |
| ROL-004 | Studio staff | Use the app for studio work | Studio Schedule |
| ROL-005 | Instructors | See who has booked for their class | Studio Schedule |

## Every screen

"Regions" are the groups of information on a screen; the pack does not say how to lay them out.

| Screen | Name | Type | App | Module | Regions | Actions | Inputs | States | Tasks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SCR-001` | Phone Sign-In | auth | APP-001 | MOD-001 | 3 | 2 | 2 | 8 | T-0002 |
| `SCR-002` | Verify Phone | auth | APP-001 | MOD-001 | 2 | 3 | 1 | 8 | T-0002 |
| `SCR-013` | Language Settings | settings | APP-001 | MOD-001 | 1 | 1 | 0 | 5 | T-0002 |
| `SCR-S001` | Profile | profile | APP-001 | MOD-001 | 2 | 2 | 0 | 6 | T-0002 |
| `SCR-S002` | Settings | settings | APP-001 | MOD-001 | 2 | 2 | 0 | 5 | T-0002 |
| `SCR-S003` | Notification settings | settings | APP-001 | MOD-001 | 2 | 2 | 0 | 5 | T-0002 |
| `SCR-S004` | Help and support | detail | APP-001 | MOD-001 | 2 | 1 | 0 | 6 | T-0002 |
| `SCR-S005` | Delete account | form | APP-001 | MOD-001 | 2 | 2 | 1 | 9 | T-0002 |
| `SCR-003` | Weekly Timetable | calendar | APP-001 | MOD-002 | 2 | 2 | 0 | 7 | T-0003 |
| `SCR-004` | Class Details | detail | APP-001 | MOD-002 | 3 | 4 | 0 | 6 | T-0003 |
| `SCR-005` | My Bookings | list | APP-001 | MOD-002 | 1 | 2 | 0 | 7 | T-0003 |
| `SCR-007` | Class Packs | list | APP-001 | MOD-003 | 1 | 1 | 0 | 7 | T-0004 |
| `SCR-008` | Pay for Pack | checkout | APP-001 | MOD-003 | 3 | 2 | 1 | 8 | T-0004 |
| `SCR-009` | Purchase Confirmation | confirmation | APP-001 | MOD-003 | 2 | 4 | 0 | 5 | T-0004 |
| `SCR-010` | Studio Schedule | list | APP-001 | MOD-004 | 1 | 3 | 0 | 7 | T-0005 |
| `SCR-011` | Class Editor | form | APP-001 | MOD-004 | 2 | 5 | 5 | 9 | T-0005 |

## The data and the API

| Data | Name | Fields | States |
| --- | --- | --- | --- |
| ENT-001 | Class | id, title, starts_at, ends_at, instructor_name, status, capacity | scheduled, cancelled, completed |
| ENT-002 | Booking | id, class_id, member_id, status, waitlist_position, booked_at, cancelled_at, credit_returned | booked, waitlisted, cancelled, attended, no_show |
| ENT-003 | Class Pack | id, name, credits, unlimited, price, valid_for_months | - |
| ENT-004 | Payment | id, class_pack_id, amount, method, status | pending, paid, failed |
| ENT-005 | Reminder | id, booking_id, scheduled_at, status | scheduled, sent |
| ENT-S4001 | Purchased Pack | id, class_pack_id, payment_id, credits_remaining, valid_until | - |

| Data | Operations (method path) |
| --- | --- |
| (general) | `POST /auth/code`; `POST /auth/code/verify`; `POST /auth/refresh`; `POST /auth/sign-out`; `DELETE /me`; `GET /me`; `POST /me/devices` |
| Class | `GET /classes`; `POST /classes`; `DELETE /classes/{id}`; `GET /classes/{id}`; `PATCH /classes/{id}`; `POST /classes/{id}/cancel`; `POST /classes/{id}/complete` |
| Booking | `GET /bookings`; `POST /bookings`; `DELETE /bookings/{id}`; `GET /bookings/{id}`; `PATCH /bookings/{id}`; `POST /bookings/{id}/cancel`; `POST /classes/{class_id}/book` |
| Class Pack | `GET /class_packs`; `GET /class_packs/{id}` |
| Payment | `POST /class-packs/{class_pack_id}/pay`; `GET /payments`; `POST /payments`; `GET /payments/{id}`; `POST /payments/{id}/check` |
| Reminder | `GET /reminders`; `GET /reminders/{id}` |

| Service | Mode in this release | Result events |
| --- | --- | --- |
| payments | mock | succeeded, failed, pending |

## The journeys

| Journey | Name | Who | Screens in order |
| --- | --- | --- | --- |
| FLW-001 | Book a Class | Members | Weekly Timetable > Class Details > My Bookings |
| FLW-002 | Buy a Class Pack | Members | Class Packs > Pay for Pack > Purchase Confirmation |
| FLW-003 | Run Studio Classes | Studio owner | Studio Schedule > Class Editor |
| FLW-004 | Check Class Bookings | Instructors | Studio Schedule |

## The build tasks

| Wave | Tasks | Screens | Biggest task (tokens) |
| --- | --- | --- | --- |
| W0 | 1 | 0 | 15,071 |
| W3 | 4 | 16 | 24,856 |

| Task | Wave | App | Title | Screens | Waits for | Tokens |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001 | W0 | APP-001 | Foundation of One app for everybody: tokens, route map, types, API client | 0 | - | 15,071 |
| T-0002 | W3 | APP-001 | Screens SCR-001, SCR-002, SCR-013, SCR-S001, SCR-S002, SCR-S003, SCR-S004, SCR-S005 | 8 | T-0001 | 16,987 |
| T-0003 | W3 | APP-001 | Screens SCR-003, SCR-004, SCR-005 | 3 | T-0001 | 24,856 |
| T-0004 | W3 | APP-001 | Screens SCR-007, SCR-008, SCR-009 | 3 | T-0001 | 19,531 |
| T-0005 | W3 | APP-001 | Screens SCR-010, SCR-011 | 2 | T-0001 | 18,158 |

`T-0001` builds the foundation; the four screen tasks can then run at the same time. There are no pilot screens at this size.

**The exact text of three tasks**, as the front-end engine would read it: [T-0001](task-inputs/small/T-0001.txt) (foundation), [T-0003](task-inputs/small/T-0003.txt) (timetable, class, bookings) and [T-0004](task-inputs/small/T-0004.txt) (packs and payment).

## The look

The pack gives one written direction, "Morning Breath": calm, soft depth, rounded shapes, illustrations, a humanist typeface, dark mode, seed colour `#D9773F`. It says who it is for, how each moment should feel, and what to avoid ("a generic gym look built on hard effort, competition or streak pressure"). `global/tokens.dtcg.json` turns the seed colour into a full light and dark theme. There is no picture, no layout and no component list.

## The folder

| Part of the pack | Files | Tokens |
| --- | --- | --- |
| `AGENTS.md` | 1 | 566 |
| `INDEX.md` | 1 | 552 |
| `MANIFEST.json` | 1 | 4,088 |
| `apps/` | 1 | 38 |
| `build/` | 1 | 2,134 |
| `contract/` | 4 | 3,927 |
| `contract/resources/` | 10 | 20,968 |
| `contract/schemas/` | 11 | 4,291 |
| `data-model/` | 3 | 621 |
| `global/` | 17 | 14,247 |
| `index.json` | 1 | 935 |
| `journeys/` | 4 | 3,319 |
| `modules/` | 4 | 318 |
| `prefix.bundle.md` | 1 | 2,853 |
| `screens/` | 21 | 26,757 |

## What waits for later

| Feature | Name | Status | Why it waits |
| --- | --- | --- | --- |
| FTR-001 | Weekly class timetable | in | - |
| FTR-002 | Class booking | in | - |
| FTR-003 | Class packs | in | - |
| FTR-004 | Reminders | later | user |
| FTR-005 | Class management | in | - |
| FTR-006 | Attendance list | later | user |

## What the checks found

The engine's own check does **not** pass this pack cleanly. Nothing was corrected by hand, so you see what a builder would really get.

| Check | Level | Times | Example |
| --- | --- | --- | --- |
| V-05 | blocker | 2 | stage 2 names action cancel that its screens do not have |
| V-04 | warning | 3 | dead end: no exit and not a terminal screen type |
| V-07 | warning | 4 | calls OP-S3026 on /bookings/{id}/cancel, but the screen's route carries no record id |
| V-37 | warning | 5 | 2 primary actions (one per decision) |
| V-45 | info | 1 | number cannot be grounded: no quote text available |

What this means in practice:

- **V-05, a real mistake.** The journey "Run Studio Classes" uses the actions `cancel` and `save` on the class editor. The step that writes screens later renamed them to `cancel_class`, `discard_changes`, `save_changes`. Two model calls do not see each other's names, and no code brings them together.
- **V-07, a missing link.** `SCR-011 Class Editor` changes a class with `PATCH /classes/{id}`, but its route has no class id. The builder has to invent how the chosen class reaches the editor. The screen file says so itself, under `confirm`.
- **V-04, dead ends.** Three settings screens name no way back. A builder will add a back button without being told.

## What I noticed when reading it

Good:

- The owner's rule "up to 4 hours before" survives through all files, with both cases written as acceptance lines.
- Screen texts are specific: "A booking uses one class from your pack. The unlimited pass needs none."
- The payment behaviour covers closing the app in the middle, a pending result and paying twice.

Weak:

- **Wrong status moves.** `data-model/MOD-002-1.md` allows `attended -> no_show` and leaves out `booked -> cancelled`, although members can cancel. A backend built from this would refuse a cancellation.
- **Research noise reaches the person.** The first "please confirm" point at Gate 2 is about cancelling a railway ticket; others are fees of Payoneer and Skrill from an article.
- **Rule names are cut-off sentences**, for example "If the class was full, the".
- **The app is called "One app for everybody".** The owner said the studio is "Sunrise Yoga", and Compass saved it as a locked brand name, but in the pack the name appears only inside the design text and the picture list. A builder has no field that says "this is the app's name".
- **One record has two addresses in the API:** `/class_packs` and `/class-packs/{id}/...`.
- **Who has booked** is shown on the studio schedule, but no operation delivers that list. The pack says so in its Gate 2 text.

## Could a builder work with it?

A subagent played a developer who gets only the text of a task. Of the 6 screens in `T-0003` and `T-0004` it could build **2 without inventing a business fact**. The questions that matter most, all found again in the files:

1. **Is the class full?** A class has a capacity, but nothing gives the number of booked places. Booking and joining the waiting list are one operation, so a member could land on the list without noticing.
2. **Does the member have a credit left?** The record `Purchased Pack` holds it, but no operation returns that record.
3. **How is a payment really made?** The pay operation returns no web address and no token for a payment service, and no provider is chosen.
4. **Where does each role start, and how do members reach Class Packs?** There is no navigation tree. The engine did choose a first screen per role, but only `graph.json` holds it, and agent 5 does not get that file. For members it chose the shop for class packs, not the timetable.
5. **How does sign-in work?** The operations exist in `contract/resources/standard.yaml`, but that file is on no task card.
6. **May actions wait offline?** `behaviors.md` says never for booking and paying, but the screen tasks do not read that file, and their acceptance lines say "queued actions are sent".

The full report: [reading-tests/small-yoga.md](reading-tests/small-yoga.md).
