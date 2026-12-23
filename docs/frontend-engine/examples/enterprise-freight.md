# Enterprise example: a freight fleet program

Six apps with 134 screens: two phone apps and four web portals. This page shows what the front-end engine would receive for it, step by step. The complete folder is [run_01MAGYZRT0MW2MSN0MFMDSYR3C](../../spec-agent/outputs/stand-in-2026-12-23/run_01MAGYZRT0MW2MSN0MFMDSYR3C/README.md); its `pack/` is the input itself.

> **Read this first: with the engine's normal settings, this pack does not get made.** The engine allows one build task to read 28,000 tokens. With realistic text, 49 of the 134 screens need more, the biggest 41,895, and the engine then stops with `TASK_OVER_BUDGET`. For this example the limit was raised to 42,000 through the engine's own configuration (`--task-budget 42000`); no engine code was changed. So for a big app agent 5 has to read at least 42,000 tokens per task, or Spec has to hand out smaller API files.

## Where the content comes from

| Part | Source |
| --- | --- |
| Compass | a real live interview (30 questions with the user's answers). In that run the model that drafts screens failed, so 68 screens, 13 data records and 12 journeys were empty templates. These were written again by hand from the user's own facts; every id was kept. New file: [`stand-in-enterprise-freight-india.json`](../../compass/outputs/stand-in-enterprise-freight-india.json). The user never approved the new text |
| Research | a real live run of 2026-11-13: [`big-freight-fleet-india`](../../research-agent/outputs/claude-2026-11-13/big-freight-fleet-india/), unchanged. It was made for the Brief before the rewrite, so the engine shows the banner "research is for another version" |
| Spec | the real engine of today, with "everything in one release" chosen. 70 of its model answers were written by coding-assistant subagents; none fell back to placeholder text, 6 were repaired |
| Verify | runs for this size only. The final critic and 5 of the 80 task readers were answered by subagents; the other **75 readers are the mock reader**, which finds nothing wrong. Do not read "80 readers passed" into it |

The structure, the ids, the checks and the task list are what the product makes. The wording may be better or worse than your own models would write.

## The idea

TruckSetu, a transport company in India with several branches, wants to run its whole business in one place: customers book loads and follow trips, dispatchers assign trucks and drivers, drivers work offline on the road, the workshop keeps trucks running, finance sends e-invoices and compliance watches licences and permits.

## What each agent added

| After | What exists |
| --- | --- |
| Compass | 30 features (3 put off by the user), 132 screens, 22 data records, 18 roles, 20 journeys, 151 facts |
| Research | 885 items, 49 provider files, 475 points to confirm, 134 platform limits. Its status is `partial`. 68 of the items are named in the finished spec |
| Spec | 134 screens (125 of the 132, plus 9 standard ones such as settings, help, consent and delete account; 7 are not in this release), 30 data records, 153 API operations, 69 journeys, 129 rules, 62 stories, 3 design directions, texts in English and Hindi, 86 build tasks |

## The six apps

| App | Name | Runs on | Roles | Modules | Screens |
| --- | --- | --- | --- | --- | --- |
| APP-001 | Driver mobile app | phone | customers, dispatchers, drivers, fleet team, finance team, compliance team, customer (shipper) user, customer admin, branch manager, fleet maintenance manager, workshop mechanic, finance executive, compliance officer, operations head, group administrator, Fleet maintenance | 3 | 36 |
| APP-002 | Dispatcher app or portal | web | customers, dispatchers, drivers, fleet team, finance team, compliance team, customer (shipper) user, customer admin, branch manager, fleet maintenance manager, workshop mechanic, finance executive, compliance officer, operations head, group administrator, Fleet maintenance | 3 | 25 |
| APP-003 | Manager portal | web | customers, dispatchers, drivers, fleet team, finance team, compliance team, customer (shipper) user, customer admin, branch manager, fleet maintenance manager, workshop mechanic, finance executive, compliance officer, operations head, group administrator, Fleet maintenance | 5 | 28 |
| APP-004 | Finance and compliance portal | web | customers, dispatchers, drivers, fleet team, finance team, compliance team, customer (shipper) user, customer admin, branch manager, fleet maintenance manager, workshop mechanic, finance executive, compliance officer, operations head, group administrator, Fleet maintenance | 4 | 24 |
| APP-005 | Customer portal | web | customers, dispatchers, drivers, fleet team, finance team, compliance team, customer (shipper) user, customer admin, branch manager, fleet maintenance manager, workshop mechanic, finance executive, compliance officer, operations head, group administrator, Fleet maintenance | 4 | 17 |
| APP-006 | Fleet maintenance screens | phone | customers, dispatchers, drivers, fleet team, finance team, compliance team, customer (shipper) user, customer admin, branch manager, fleet maintenance manager, workshop mechanic, finance executive, compliance officer, operations head, group administrator, Fleet maintenance | 2 | 4 |

Two things to notice:

- **The screen counts add up to 134, but the builders build 226.** 42 screens are used by several apps (11 of them by all six), and the build plan gives a shared screen to **every** app that uses it. 92 screens are built again. The app file of the dispatcher portal, for example, says 36 screens, of which it owns 25.
- **Every role is listed for every app.** Drivers are listed for the finance portal. The real limits are in the access lines of each screen.

| Module | Name | What it is for | Apps | Screens | Data it owns |
| --- | --- | --- | --- | --- | --- |
| MOD-001 | Account and Sign-In | Let customers and staff sign in and access the right account. | APP-001, APP-002, APP-003, APP-004, APP-005, APP-006 | 13 | - |
| MOD-002 | Customer Bookings | Manage customer company registration, quote requests, bookings, claims, and booking history. | APP-005 | 10 | Customer Company, Customer User, Quote Request, Booking, Claim, Booking Status Event |
| MOD-003 | Trip Tracking | Show customers trip progress, live location, and delivery proof for their bookings. | APP-005 | 4 | - |
| MOD-004 | Dispatch | Assign bookings to available trucks and drivers and coordinate trips across branches. | APP-002 | 19 | Trip, Trip Booking, Trip Assignment Log |
| MOD-005 | Driver Trips | Let drivers accept and navigate trips, update status, and submit delivery documents. | APP-001, APP-003 | 21 | Trip Update, Trip Document, Driver |
| MOD-006 | Driver Expenses | Capture driver expenses, advance requests, settlements, earnings, and incident reports. | APP-001 | 4 | Expense, Advance, Incident Report, Settlement Entry |
| MOD-007 | Fleet Maintenance | Maintain vehicle records, plan service, and track fuel, parts, tyres, and downtime. | APP-003, APP-006 | 24 | Truck, Maintenance Job, Vehicle Document, Part Use, Tyre Event |
| MOD-008 | Finance | Create invoices, collect and reconcile payments, and manage rates and driver settlements. | APP-004, APP-005 | 16 | Invoice, Payment, Rate Card |
| MOD-009 | Compliance | Track vehicle and driver compliance records and relevant permit and e-way bill validity. | APP-004 | 11 | Compliance Record, Compliance Record Version |
| MOD-010 | Operations Dashboard | Review cross-branch trip, utilisation, delivery, and revenue performance. | APP-003 | 0 | - |
| MOD-011 | Organisation Admin | Manage branches, users, roles, approval limits, audit records, integrations, and app language. | APP-002, APP-003, APP-004 | 12 | Branch, Staff User, Audit Entry, Integration |

| Role | Name | Goal | First screen (only in graph.json) |
| --- | --- | --- | --- |
| ROL-001 | customers | book loads and track them | Bookings |
| ROL-002 | dispatchers | assign trucks and drivers | Open Bookings |
| ROL-003 | drivers | update trips and upload delivery proof | Current trip |
| ROL-004 | fleet team | manage maintenance, fuel and permits | Expiry reminders |
| ROL-005 | finance team | manage invoices and payments | Staff and roles |
| ROL-006 | compliance team | manage permits and follow transport and GST rules | Compliance alerts |
| ROL-007 | customer (shipper) user | Book loads for the shipper company, track them, pay invoices and raise claims | Bookings |
| ROL-008 | customer admin | Keep the customer company registered and its users set up, alongside booking and paying for loads | Bookings |
| ROL-010 | branch manager | Keep the branch's trips moving: assign trucks and drivers and handle delays and breakdowns | People |
| ROL-012 | fleet maintenance manager | Keep trucks roadworthy by planning services, assigning mechanics and renewing vehicle documents | Services due |
| ROL-013 | workshop mechanic | Work through assigned job cards and record the parts and tyres used | My job cards |
| ROL-014 | finance executive | Raise invoices, reconcile payments and settle driver advances | Finance overview |
| ROL-015 | compliance officer | Keep licences, medical checks, permits, insurance and e-way bills valid | Compliance overview |
| ROL-016 | operations head | Oversee branches, users, roles and approval limits across the operation | Organisation overview |
| ROL-017 | group administrator | Administer branches, users and roles, approval limits and integrations for the group | Organisation overview |
| ROL-018 | Fleet maintenance | For fleet maintenance | Trucks off road |

## Every screen

"Regions" are the groups of information on a screen; the pack does not say how to lay them out.

| Screen | Name | Type | App | Module | Regions | Actions | Inputs | States | Tasks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `SCR-001` | Sign in | auth | APP-001 | MOD-001 | 3 | 4 | 2 | 8 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-002` | Verify phone code | form | APP-001 | MOD-001 | 2 | 3 | 1 | 9 | T-0036, T-0073 |
| `SCR-079` | Verify | auth | APP-001 | MOD-001 | 2 | 3 | 1 | 8 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-080` | Profile | profile | APP-001 | MOD-001 | 2 | 4 | 0 | 6 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S002` | Forgot password | auth | APP-001 | MOD-001 | 2 | 2 | 1 | 8 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S003` | Reset password | auth | APP-001 | MOD-001 | 2 | 1 | 2 | 8 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S004` | Settings | settings | APP-001 | MOD-001 | 2 | 2 | 0 | 5 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S005` | Notification settings | settings | APP-001 | MOD-001 | 2 | 2 | 0 | 5 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S006` | Help and support | detail | APP-001 | MOD-001 | 2 | 1 | 0 | 6 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S007` | Delete account | form | APP-001 | MOD-001 | 2 | 2 | 1 | 9 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S008` | Consent and age | form | APP-001 | MOD-001 | 2 | 2 | 2 | 9 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-S009` | Permission explanation | permission | APP-001 | MOD-001 | 1 | 2 | 0 | 4 | T-0036, T-0042, T-0050, T-0060, T-0073, T-0079 |
| `SCR-026` | My Trips | list | APP-001 | MOD-005 | 2 | 7 | 0 | 7 | T-0037 |
| `SCR-027` | Trip Details | detail | APP-001 | MOD-005 | 3 | 5 | 0 | 6 | T-0037 |
| `SCR-028` | Trip Status | form | APP-001 | MOD-005 | 2 | 3 | 6 | 9 | T-0037 |
| `SCR-029` | Trip documents | list | APP-001 | MOD-005 | 4 | 4 | 0 | 7 | T-0038 |
| `SCR-030` | Upload Document | form | APP-001 | MOD-005 | 3 | 4 | 5 | 9 | T-0038 |
| `SCR-092` | Current trip | dashboard | APP-001 | MOD-005 | 5 | 11 | 3 | 7 | T-0007 |
| `SCR-093` | Accept trip | detail | APP-001 | MOD-005 | 2 | 2 | 0 | 6 | T-0038 |
| `SCR-094` | Trip accepted | confirmation | APP-001 | MOD-005 | 1 | 1 | 0 | 5 | T-0038 |
| `SCR-095` | Navigate to pickup | map | APP-001 | MOD-005 | 2 | 4 | 0 | 7 | T-0008 |
| `SCR-096` | Navigate to drop | map | APP-001 | MOD-005 | 1 | 2 | 0 | 7 | T-0038 |
| `SCR-097` | Trip alerts | notifications | APP-001 | MOD-005 | 1 | 2 | 0 | 5 | T-0038 |
| `SCR-098` | Delivery proof photo | form | APP-001 | MOD-005 | 3 | 3 | 2 | 9 | T-0038 |
| `SCR-099` | Proof confirmation | status | APP-001 | MOD-005 | 4 | 2 | 0 | 7 | T-0039 |
| `SCR-100` | E-way bill | detail | APP-001 | MOD-005 | 4 | 2 | 0 | 6 | T-0009 |
| `SCR-101` | Document preview | detail | APP-001 | MOD-005 | 3 | 1 | 0 | 6 | T-0039 |
| `SCR-102` | Waiting to send | status | APP-001 | MOD-005 | 3 | 1 | 0 | 7 | T-0039 |
| `SCR-103` | Trip timeline | status | APP-001 | MOD-005 | 2 | 1 | 0 | 7 | T-0040 |
| `SCR-104` | Trip history | list | APP-001 | MOD-005 | 1 | 4 | 2 | 7 | T-0040 |
| `SCR-105` | Completed trip | detail | APP-001 | MOD-005 | 3 | 2 | 0 | 6 | T-0040 |
| `SCR-106` | Dispatcher chat | chat | APP-001 | MOD-005 | 2 | 2 | 1 | 8 | T-0010 |
| `SCR-031` | Trip Costs | dashboard | APP-001 | MOD-006 | 3 | 3 | 0 | 7 | T-0041 |
| `SCR-032` | Record Expense | form | APP-001 | MOD-006 | 1 | 3 | 6 | 9 | T-0011 |
| `SCR-033` | Request Advance | form | APP-001 | MOD-006 | 2 | 3 | 3 | 9 | T-0041 |
| `SCR-034` | Report Incident | form | APP-001 | MOD-006 | 1 | 2 | 3 | 9 | T-0041 |
| `SCR-003` | Staff access | auth | APP-002 | MOD-001 | 2 | 1 | 1 | 8 | T-0012, T-0050, T-0060, T-0079 |
| `SCR-018` | Dispatch Board | dashboard | APP-002 | MOD-004 | 4 | 8 | 0 | 7 | T-0043 |
| `SCR-019` | Open Bookings | list | APP-002 | MOD-004 | 1 | 4 | 2 | 7 | T-0043 |
| `SCR-020` | Booking Dispatch | detail | APP-002 | MOD-004 | 4 | 4 | 2 | 6 | T-0013 |
| `SCR-021` | Assign Truck Driver | form | APP-002 | MOD-004 | 2 | 2 | 4 | 9 | T-0043 |
| `SCR-022` | Branch Availability | list | APP-002 | MOD-004 | 1 | 4 | 0 | 7 | T-0043 |
| `SCR-023` | Delays and breakdowns | list | APP-002 | MOD-004 | 2 | 3 | 0 | 7 | T-0044 |
| `SCR-024` | Reassign Trip | form | APP-002 | MOD-004 | 2 | 3 | 3 | 9 | T-0044 |
| `SCR-025` | Trip Assignment Details | detail | APP-002 | MOD-004 | 4 | 4 | 3 | 6 | T-0044 |
| `SCR-081` | Branch trips | list | APP-002 | MOD-004 | 1 | 3 | 2 | 7 | T-0014 |
| `SCR-082` | Awaiting driver acceptance | status | APP-002 | MOD-004 | 3 | 4 | 2 | 7 | T-0045 |
| `SCR-083` | Split a load | form | APP-002 | MOD-004 | 3 | 3 | 4 | 9 | T-0015 |
| `SCR-084` | Merge loads | form | APP-002 | MOD-004 | 2 | 3 | 1 | 9 | T-0045 |
| `SCR-085` | Find a hired truck | search | APP-002 | MOD-004 | 1 | 2 | 1 | 6 | T-0046 |
| `SCR-086` | Find a driver | search | APP-002 | MOD-004 | 1 | 3 | 3 | 6 | T-0046 |
| `SCR-087` | Confirm delivery proof | detail | APP-002 | MOD-004 | 4 | 3 | 1 | 6 | T-0047 |
| `SCR-088` | Proofs to confirm | list | APP-002 | MOD-004 | 2 | 3 | 0 | 7 | T-0047 |
| `SCR-089` | Handle a trip problem | form | APP-002 | MOD-004 | 3 | 4 | 6 | 9 | T-0048 |
| `SCR-090` | Driver messages | chat | APP-002 | MOD-004 | 3 | 3 | 1 | 8 | T-0016 |
| `SCR-091` | Live fleet map | map | APP-002 | MOD-004 | 1 | 2 | 0 | 7 | T-0048 |
| `SCR-073` | Staff and roles | list | APP-002 | MOD-011 | 2 | 5 | 0 | 7 | T-0049, T-0057 |
| `SCR-078` | Language settings | settings | APP-002 | MOD-011 | 1 | 1 | 0 | 5 | T-0049, T-0058, T-0071 |
| `SCR-130` | People | list | APP-002 | MOD-011 | 1 | 2 | 0 | 7 | T-0049, T-0059, T-0072 |
| `SCR-131` | Person details | detail | APP-002 | MOD-011 | 2 | 2 | 0 | 6 | T-0049, T-0059, T-0072 |
| `SCR-132` | Invite or edit a person | form | APP-002 | MOD-011 | 2 | 3 | 7 | 9 | T-0049, T-0059, T-0072 |
| `SCR-S001` | Driver form | form | APP-003 | MOD-005 | 1 | 3 | 6 | 9 | T-0051 |
| `SCR-035` | Fleet Overview | dashboard | APP-003 | MOD-007 | 5 | 7 | 0 | 7 | T-0052, T-0080 |
| `SCR-036` | Truck register | list | APP-003 | MOD-007 | 1 | 5 | 3 | 7 | T-0017, T-0080 |
| `SCR-037` | Truck Details | detail | APP-003 | MOD-007 | 6 | 5 | 0 | 6 | T-0018, T-0080 |
| `SCR-038` | Edit Truck | form | APP-003 | MOD-007 | 1 | 2 | 5 | 9 | T-0052, T-0080 |
| `SCR-039` | Vehicle Documents | list | APP-003 | MOD-007 | 1 | 5 | 2 | 7 | T-0052, T-0081 |
| `SCR-040` | Document Record | form | APP-003 | MOD-007 | 2 | 3 | 7 | 9 | T-0019, T-0081 |
| `SCR-041` | Maintenance Schedule | calendar | APP-003 | MOD-007 | 2 | 4 | 2 | 7 | T-0020, T-0081 |
| `SCR-042` | Workshop Job | detail | APP-003 | MOD-007 | 5 | 6 | 6 | 6 | T-0053, T-0082 |
| `SCR-043` | Plan Maintenance | form | APP-003 | MOD-007 | 2 | 2 | 8 | 9 | T-0053, T-0082 |
| `SCR-044` | Fleet Usage Report | report | APP-003 | MOD-007 | 4 | 3 | 3 | 8 | T-0021, T-0082 |
| `SCR-107` | Trucks off road | list | APP-003 | MOD-007 | 2 | 9 | 2 | 7 | T-0053, T-0083 |
| `SCR-109` | Expiry reminders | notifications | APP-003 | MOD-007 | 2 | 6 | 0 | 5 | T-0054, T-0083 |
| `SCR-110` | Permit renewals | status | APP-003 | MOD-007 | 2 | 4 | 4 | 7 | T-0054, T-0084 |
| `SCR-111` | Hired trucks | list | APP-003 | MOD-007 | 2 | 3 | 2 | 7 | T-0054, T-0084 |
| `SCR-112` | Breakdown job card | form | APP-003 | MOD-007 | 1 | 2 | 7 | 9 | T-0055, T-0085 |
| `SCR-115` | Spare parts history | search | APP-003 | MOD-007 | 2 | 2 | 2 | 6 | T-0055, T-0085 |
| `SCR-116` | Tyre life | list | APP-003 | MOD-007 | 1 | 3 | 1 | 7 | T-0055, T-0085 |
| `SCR-118` | Services due | list | APP-003 | MOD-007 | 1 | 4 | 2 | 7 | T-0055, T-0085 |
| `SCR-120` | Workshop board | status | APP-003 | MOD-007 | 3 | 6 | 1 | 7 | T-0055, T-0085 |
| `SCR-121` | Assign mechanic | form | APP-003 | MOD-007 | 2 | 2 | 2 | 9 | T-0056, T-0086 |
| `SCR-070` | Organisation overview | dashboard | APP-003 | MOD-011 | 2 | 4 | 0 | 7 | T-0057 |
| `SCR-071` | Branches | list | APP-003 | MOD-011 | 1 | 3 | 0 | 7 | T-0057 |
| `SCR-072` | Branch details | detail | APP-003 | MOD-011 | 3 | 2 | 6 | 6 | T-0057 |
| `SCR-074` | Staff access | form | APP-003 | MOD-011 | 2 | 4 | 7 | 9 | T-0057 |
| `SCR-075` | Audit history | list | APP-003 | MOD-011 | 1 | 3 | 1 | 7 | T-0058, T-0071 |
| `SCR-076` | Integrations | list | APP-003 | MOD-011 | 1 | 3 | 0 | 7 | T-0058, T-0071 |
| `SCR-077` | Integration settings | form | APP-003 | MOD-011 | 2 | 3 | 2 | 9 | T-0058, T-0071 |
| `SCR-045` | Finance overview | dashboard | APP-004 | MOD-008 | 6 | 7 | 0 | 7 | T-0061 |
| `SCR-046` | Invoice register | list | APP-004 | MOD-008 | 1 | 4 | 0 | 7 | T-0062 |
| `SCR-047` | Create invoice | form | APP-004 | MOD-008 | 4 | 5 | 8 | 9 | T-0022 |
| `SCR-048` | Monthly contract billing | form | APP-004 | MOD-008 | 4 | 3 | 5 | 9 | T-0062 |
| `SCR-050` | Invoice | detail | APP-004 | MOD-008 | 6 | 5 | 0 | 6 | T-0023, T-0077 |
| `SCR-053` | Rate cards | list | APP-004 | MOD-008 | 2 | 3 | 0 | 7 | T-0062 |
| `SCR-054` | Export to Tally | form | APP-004 | MOD-008 | 3 | 3 | 2 | 9 | T-0063 |
| `SCR-055` | Edit rate card | form | APP-004 | MOD-008 | 1 | 2 | 8 | 9 | T-0064 |
| `SCR-056` | Hired truck payments | list | APP-004 | MOD-008 | 2 | 4 | 5 | 7 | T-0065 |
| `SCR-057` | Reconcile payments | list | APP-004 | MOD-008 | 3 | 3 | 1 | 7 | T-0066 |
| `SCR-058` | Driver advance requests | list | APP-004 | MOD-008 | 2 | 5 | 3 | 7 | T-0067 |
| `SCR-059` | Driver settlement | form | APP-004 | MOD-008 | 3 | 2 | 5 | 9 | T-0067 |
| `SCR-060` | Receivables ageing | report | APP-004 | MOD-008 | 3 | 4 | 1 | 8 | T-0024 |
| `SCR-061` | Compliance records | list | APP-004 | MOD-009 | 2 | 5 | 2 | 7 | T-0068 |
| `SCR-062` | Compliance record details | detail | APP-004 | MOD-009 | 3 | 3 | 0 | 6 | T-0025 |
| `SCR-063` | Compliance Record form | form | APP-004 | MOD-009 | 1 | 4 | 8 | 9 | T-0068 |
| `SCR-065` | Expiring records | report | APP-004 | MOD-009 | 2 | 3 | 0 | 8 | T-0068 |
| `SCR-122` | Compliance overview | dashboard | APP-004 | MOD-009 | 3 | 2 | 0 | 7 | T-0026 |
| `SCR-123` | Licences and medical checks | search | APP-004 | MOD-009 | 3 | 2 | 3 | 6 | T-0068 |
| `SCR-124` | Driver compliance file | profile | APP-004 | MOD-009 | 2 | 3 | 0 | 6 | T-0068 |
| `SCR-125` | Truck compliance status | status | APP-004 | MOD-009 | 3 | 3 | 0 | 7 | T-0069 |
| `SCR-126` | E-way bill validity | list | APP-004 | MOD-009 | 2 | 4 | 4 | 7 | T-0069 |
| `SCR-127` | Compliance alerts | notifications | APP-004 | MOD-009 | 1 | 3 | 0 | 5 | T-0069 |
| `SCR-129` | Document archive | search | APP-004 | MOD-009 | 2 | 3 | 4 | 6 | T-0070 |
| `SCR-004` | Bookings | list | APP-005 | MOD-002 | 1 | 6 | 0 | 7 | T-0027 |
| `SCR-005` | Booking details | detail | APP-005 | MOD-002 | 3 | 3 | 0 | 6 | T-0028 |
| `SCR-006` | New booking | form | APP-005 | MOD-002 | 1 | 2 | 5 | 9 | T-0029 |
| `SCR-007` | Booking submitted | confirmation | APP-005 | MOD-002 | 2 | 2 | 0 | 5 | T-0074 |
| `SCR-008` | Register company | form | APP-005 | MOD-002 | 1 | 2 | 3 | 9 | T-0074 |
| `SCR-009` | Company users | list | APP-005 | MOD-002 | 1 | 3 | 0 | 7 | T-0074 |
| `SCR-010` | Add company user | form | APP-005 | MOD-002 | 1 | 2 | 4 | 9 | T-0074 |
| `SCR-011` | Request a quote | form | APP-005 | MOD-002 | 1 | 2 | 5 | 9 | T-0075 |
| `SCR-012` | Claims | list | APP-005 | MOD-002 | 1 | 3 | 1 | 7 | T-0075 |
| `SCR-013` | Raise a claim | form | APP-005 | MOD-002 | 1 | 2 | 4 | 9 | T-0075 |
| `SCR-014` | Tracked Bookings | list | APP-005 | MOD-003 | 2 | 3 | 0 | 7 | T-0076 |
| `SCR-015` | Trip Map | map | APP-005 | MOD-003 | 2 | 2 | 0 | 7 | T-0030 |
| `SCR-016` | Trip Progress | status | APP-005 | MOD-003 | 3 | 2 | 0 | 7 | T-0076 |
| `SCR-017` | Delivery Proof | detail | APP-005 | MOD-003 | 4 | 2 | 0 | 6 | T-0076 |
| `SCR-049` | My invoices | list | APP-005 | MOD-008 | 1 | 4 | 1 | 7 | T-0077 |
| `SCR-051` | Pay invoice | checkout | APP-005 | MOD-008 | 3 | 3 | 1 | 8 | T-0031 |
| `SCR-052` | Payment result | confirmation | APP-005 | MOD-008 | 3 | 3 | 0 | 5 | T-0078 |
| `SCR-113` | My job cards | list | APP-006 | MOD-007 | 1 | 3 | 0 | 7 | T-0032 |
| `SCR-114` | Parts used | form | APP-006 | MOD-007 | 3 | 3 | 5 | 9 | T-0033 |
| `SCR-117` | Record tyre change | form | APP-006 | MOD-007 | 3 | 3 | 4 | 9 | T-0034 |
| `SCR-119` | Close job card | confirmation | APP-006 | MOD-007 | 3 | 2 | 4 | 5 | T-0035 |

## The data and the API

| Data | Name | Fields | States |
| --- | --- | --- | --- |
| ENT-001 | Customer Company | id, company_name, gst_number, business_address | - |
| ENT-002 | Customer User | id, customer_company_id, name, phone, email, is_admin, status | active, removed |
| ENT-003 | Quote Request | id, customer_company_id, pickup_address, drop_address, material, weight, requested_date, status, quoted_amount, response_note | submitted, reviewing, responded, closed |
| ENT-004 | Booking | id, customer_company_id, pickup_address, drop_address, material, weight, requested_date, status, cancellation_reason | submitted, confirmed, in_transit, delivered, cancelled |
| ENT-005 | Claim | id, booking_id, customer_company_id, claim_type, description, evidence, status, resolution_note | submitted, reviewing, resolved, rejected |
| ENT-006 | Trip | id, name, details, status, truck_id, driver_id, expected_arrival | awaiting_acceptance, accepted, reached, loaded, in_transit, delivered, closed |
| ENT-007 | Trip Update | id, trip_id, driver_id, update_type, recorded_at, location, note, expected_arrival, received_at | - |
| ENT-008 | Trip Document | id, trip_id, document_type, file, document_number, valid_until, uploaded_at, status, sent_back_reason, reviewed_at, retain_until | uploaded, confirmed, sent_back |
| ENT-009 | Truck | id, name, details, registration_number, ownership, off_road | - |
| ENT-010 | Driver | id, full_name, phone, driver_type, branch_id, language, status | available, on_trip, unavailable, inactive |
| ENT-011 | Expense | id, trip_id, category, amount, occurred_at, receipt, note, status | submitted, reviewed, settled |
| ENT-012 | Advance | id, trip_id, amount, requested_at, reason, status, settled_amount | requested, approved, rejected, settled |
| ENT-013 | Maintenance Job | id, truck_id, job_type, work_description, planned_date, mechanic_id, parts_used, tyre_changes, odometer, downtime_start, downtime_end, cost, status, expected_return, progress_note | planned, in_progress, waiting_for_parts, completed |
| ENT-014 | Vehicle Document | id, truck_id, document_type, document_number, valid_from, expiry_date, reminder_date, file, status | valid, expiring, renewal_applied, expired |
| ENT-015 | Invoice | id, invoice_number, customer_company_id, trips, invoice_date, due_date, freight_charge, surcharges, gst_amount, total, e_invoice_reference, tally_exported_at, status, rate_card_id, billing_type, billing_period, amount_paid, invoice_file, e_invoice_rejection_reason | draft, e_invoice_pending, issued, part_paid, paid, e_invoice_rejected |
| ENT-016 | Payment | id, payment_type, amount, method, paid_at, reference, invoice_id, trip_id, driver_id, advance_id, tally_exported_at, status, failure_reason, reconciled_at | pending, successful, failed, reconciled |
| ENT-017 | Rate Card | id, customer_company_id, truck_type, distance_rate, weight_rate, waiting_surcharge, extra_stop_surcharge, monthly_contract, effective_from | - |
| ENT-018 | Compliance Record | id, record_type, driver_id, truck_id, trip_id, reference_number, valid_from, valid_until, document, status | valid, expiring, expired |
| ENT-019 | Branch | id, branch_name, city, address, location, manager_id, status | planned, active, inactive |
| ENT-020 | Staff User | id, full_name, email, roles, branch_id, discount_approval_limit, refund_approval_limit, language, status | active, deactivated |
| ENT-021 | Audit Entry | id, changed_by, changed_at, record_type, record_reference, action, old_value, new_value | - |
| ENT-022 | Integration | id, service_type, display_name, enabled, connection_status, last_sync_at, last_error, status | not_configured, connected, error |
| ENT-S11001 | Incident Report | id, trip_id, kind, occurred_at, note, photo | - |
| ENT-S11002 | Settlement Entry | id, trip_id, kind, amount, recorded_at, advance_id | - |
| ENT-S12001 | Part Use | id, job_id, part_name, quantity, used_on | - |
| ENT-S12002 | Tyre Event | id, job_id, tyre_number, position, kind, changed_on | - |
| ENT-S14001 | Compliance Record Version | id, compliance_record_id, reference_number, valid_until, document, replaced_on | - |
| ENT-S7001 | Booking Status Event | id, booking_id, status, changed_on | - |
| ENT-S9001 | Trip Booking | id, trip_id, booking_id, load_quantity | - |
| ENT-S9002 | Trip Assignment Log | id, trip_id, truck_id, driver_id, changed_by, changed_at | - |

| Data | Operations (method path) |
| --- | --- |
| (general) | `POST /auth/code`; `POST /auth/code/verify`; `POST /auth/password/reset`; `POST /auth/password/reset-request`; `POST /auth/refresh`; `POST /auth/sign-in`; `POST /auth/sign-out`; `POST /auth/sign-up`; `DELETE /me`; `GET /me`; `POST /me/devices`; `POST /uploads` |
| Customer Company | `POST /customer-companies/register`; `GET /customer_companies`; `POST /customer_companies`; `DELETE /customer_companies/{id}`; `GET /customer_companies/{id}`; `PATCH /customer_companies/{id}` |
| Customer User | `POST /customer-users/{user_id}/remove`; `GET /customer_users`; `POST /customer_users`; `DELETE /customer_users/{id}`; `GET /customer_users/{id}`; `PATCH /customer_users/{id}` |
| Quote Request | `POST /quote-requests/{quote_request_id}/close`; `GET /quote_requests`; `POST /quote_requests`; `DELETE /quote_requests/{id}`; `GET /quote_requests/{id}`; `PATCH /quote_requests/{id}` |
| Booking | `GET /bookings`; `POST /bookings`; `POST /bookings/{booking_id}/cancel`; `DELETE /bookings/{id}`; `GET /bookings/{id}`; `PATCH /bookings/{id}` |
| Claim | `GET /claims`; `POST /claims`; `DELETE /claims/{id}`; `GET /claims/{id}`; `PATCH /claims/{id}` |
| Trip | `GET /trips`; `POST /trips`; `POST /trips/assignments`; `POST /trips/merge-loads`; `POST /trips/split-load`; `GET /trips/{id}`; `PATCH /trips/{id}`; `POST /trips/{id}/confirm-proof`; `POST /trips/{id}/expected-arrival`; `POST /trips/{id}/reassign` |
| Trip Update | `GET /trip_updates`; `POST /trip_updates`; `GET /trip_updates/{id}`; `POST /trips/{trip_id}/accept`; `POST /trips/{trip_id}/status` |
| Trip Document | `POST /trip-documents/{id}/confirm`; `POST /trip-documents/{id}/send-back`; `GET /trip_documents`; `POST /trip_documents`; `GET /trip_documents/{id}`; `PATCH /trip_documents/{id}` |
| Truck | `GET /trucks`; `POST /trucks`; `GET /trucks/{id}`; `PATCH /trucks/{id}` |
| Driver | `GET /drivers`; `POST /drivers`; `DELETE /drivers/{id}`; `GET /drivers/{id}`; `PATCH /drivers/{id}` |
| Expense | `GET /expenses`; `POST /expenses`; `GET /expenses/{id}`; `POST /expenses/{id}/review`; `POST /expenses/{id}/settle` |
| Advance | `GET /advances`; `POST /advances`; `GET /advances/{id}`; `POST /advances/{id}/approve`; `POST /advances/{id}/reject`; `POST /advances/{id}/settle` |
| Maintenance Job | `POST /maintenance-jobs/{id}/assign-mechanic`; `POST /maintenance-jobs/{id}/close`; `POST /maintenance-jobs/{id}/start`; `POST /maintenance-jobs/{id}/wait-for-parts`; `GET /maintenance_jobs`; `POST /maintenance_jobs`; `DELETE /maintenance_jobs/{id}`; `GET /maintenance_jobs/{id}`; `PATCH /maintenance_jobs/{id}` |
| Vehicle Document | `POST /vehicle-documents/{id}/apply-renewal`; `GET /vehicle_documents`; `POST /vehicle_documents`; `GET /vehicle_documents/{id}`; `PATCH /vehicle_documents/{id}` |
| Invoice | `GET /finance/receivables-ageing`; `GET /invoices`; `POST /invoices`; `POST /invoices/monthly-contract`; `DELETE /invoices/{id}`; `GET /invoices/{id}`; `PATCH /invoices/{id}`; `POST /invoices/{id}/apply-rate-card`; `GET /invoices/{id}/file`; `POST /invoices/{id}/refresh-e-invoice`; `POST /invoices/{id}/submit-e-invoice` |
| Payment | `POST /finance/tally-export`; `POST /invoices/{id}/pay`; `GET /payments`; `POST /payments`; `POST /payments/driver-advance`; `POST /payments/driver-settlement`; `POST /payments/hired-truck`; `DELETE /payments/{id}`; `GET /payments/{id}`; `PATCH /payments/{id}`; `POST /payments/{id}/check`; `POST /payments/{id}/reconcile` |
| Rate Card | `GET /rate_cards`; `POST /rate_cards`; `DELETE /rate_cards/{id}`; `GET /rate_cards/{id}`; `PATCH /rate_cards/{id}` |
| Compliance Record | `GET /compliance-records/overview`; `GET /compliance-records/truck-status`; `POST /compliance-records/{id}/renew`; `GET /compliance_records`; `POST /compliance_records`; `DELETE /compliance_records/{id}`; `GET /compliance_records/{id}`; `PATCH /compliance_records/{id}` |
| Branch | `GET /branches`; `POST /branches`; `DELETE /branches/{id}`; `GET /branches/{id}`; `PATCH /branches/{id}` |
| Staff User | `PATCH /staff-users/me/language`; `PUT /staff-users/{id}/access`; `POST /staff-users/{id}/deactivate`; `GET /staff_users`; `POST /staff_users`; `DELETE /staff_users/{id}`; `GET /staff_users/{id}`; `PATCH /staff_users/{id}` |
| Audit Entry | `GET /audit_entries`; `GET /audit_entries/{id}` |
| Integration | `GET /integrations`; `POST /integrations`; `DELETE /integrations/{id}`; `GET /integrations/{id}`; `PATCH /integrations/{id}`; `POST /integrations/{id}/check` |

| Service | Mode in this release | Result events |
| --- | --- | --- |
| payments | mock | succeeded, failed, pending |
| messaging | mock | accepted, delivered, failed, pending |

Maps, WhatsApp, Tally, FASTag, GPS trackers, e-invoice and e-way bill portals are in the user's words and in single screens, but the pack has only the two integrations above, both as mocks.

## The journeys

| Journey | Name | Who | Screens in order |
| --- | --- | --- | --- |
| FLW-001 | Register and Book | customer (shipper) user | Sign in > Verify > Profile > Register company > New booking > Booking submitted |
| FLW-002 | Request a Quote | customer admin | Sign in > Verify > Profile > Request a quote |
| FLW-003 | Track a Booking | customers | Bookings > Booking details > Tracked Bookings > Trip Map > Trip Progress > Delivery Proof |
| FLW-004 | Pay Freight Invoice | customer admin | Bookings > My invoices > Invoice > Pay invoice > Payment result |
| FLW-005 | Raise a Claim | customer (shipper) user | Bookings > Raise a claim > Claims |
| FLW-006 | Assign a Load | dispatchers | Open Bookings > Booking Dispatch > Find a driver > Assign Truck Driver > Awaiting driver acceptance |
| FLW-007 | Coordinate a Trip | dispatchers | Delays and breakdowns > Handle a trip problem > Driver messages > Branch Availability > Reassign Trip |
| FLW-008 | Complete a Delivery | drivers | Accept trip > Navigate to pickup > Trip Status > Navigate to drop > Trip Status > Delivery proof photo > Proof confirmation |
| FLW-009 | Record Trip Costs | drivers | Current trip > Accept trip > Trip accepted > Navigate to pickup > Trip Costs > Record Expense > Request Advance > Report Incident |
| FLW-010 | Maintain a Truck | fleet maintenance manager | Services due > Truck Details > Plan Maintenance > Assign mechanic > Maintenance Schedule |
| FLW-011 | Complete Workshop Work | workshop mechanic | My job cards > Workshop Job > Parts used > Record tyre change > Close job card |
| FLW-012 | Reconcile and Settle | finance executive | Finance overview > Invoice register > Create invoice > Monthly contract billing |
| FLW-013 | Review Compliance | compliance officer | Compliance overview > Licences and medical checks > Driver compliance file > Compliance Record form > Truck compliance status |
| FLW-015 | Manage Organisation | group administrator | Organisation overview > Branches > Branch details > Staff and roles > Staff access > Audit history |
| FLW-016 | Manage Branch Operations | branch manager | People > Person details > Invite or edit a person > Branch trips > Awaiting driver acceptance > Split a load > Merge loads |
| FLW-017 | Use Fleet Screens | Fleet maintenance | Trucks off road > Truck register > Truck Details > Breakdown job card > Workshop board |
| FLW-018 | Manage Fleet Records | fleet team | Expiry reminders > Permit renewals > Document Record > Services due |
| FLW-019 | Manage Compliance Records | compliance team | Compliance alerts > Compliance record details > Compliance Record form > Truck compliance status > Document archive |
| FLW-020 | Configure Access and Integrations | finance team | Staff and roles > Integrations > Export to Tally > Audit history |
| FLW-S1001 | First sign-up and first booking | customer (shipper) user | Sign in > Verify > Profile > Register company > New booking > Booking submitted |
| FLW-S1002 | Book another load | customer (shipper) user | Bookings > New booking > Booking submitted |
| FLW-S1003 | Finish a booking that failed to submit | customer (shipper) user | Bookings > New booking > Booking submitted |
| FLW-S1004 | Sign in and carry on to the customer app | customer (shipper) user | Profile > Register company > New booking > Booking submitted |
| FLW-S1005 | First look at tracking | customers | Bookings > Booking details > Tracked Bookings > Trip Map |
| FLW-S1006 | Quick check on a moving load | customers | Tracked Bookings > Trip Map > Trip Progress |
| FLW-S1007 | Check again when location is unavailable | customers | Tracked Bookings > Trip Map > Trip Progress |
| FLW-S1008 | First invoice payment | customer admin | My invoices > Invoice > Pay invoice > Payment result |
| FLW-S1009 | Pay the next invoice | customer admin | My invoices > Invoice > Pay invoice > Payment result |
| FLW-S1010 | Recover a failed or pending payment | customer admin | My invoices > Invoice > Pay invoice > Payment result |
| FLW-S1011 | Invoice review and payment across apps | customer admin | My invoices > Invoice > Pay invoice > Payment result |
| FLW-S2001 | Assign a first load | dispatchers | Open Bookings > Booking Dispatch > Find a driver > Assign Truck Driver > Awaiting driver acceptance |
| FLW-S2002 | Work through open bookings | dispatchers | Open Bookings > Booking Dispatch > Find a driver > Assign Truck Driver > Awaiting driver acceptance |
| FLW-S2003 | Reassign after no acceptance | dispatchers | Awaiting driver acceptance > Reassign Trip > Awaiting driver acceptance |
| FLW-S3001 | First trip and first expense | drivers | Current trip > Accept trip > Navigate to pickup > Trip Costs > Record Expense |
| FLW-S3002 | Add a cost on the running trip | drivers | Navigate to pickup > Trip Costs > Record Expense |
| FLW-S3003 | Retry an expense that did not save | drivers | Trip Costs > Record Expense > Trip Costs |
| FLW-S3004 | Plan a first service | fleet maintenance manager | Services due > Truck Details > Plan Maintenance > Assign mechanic > Maintenance Schedule |
| FLW-S3005 | Work through services due | fleet maintenance manager | Services due > Truck Details > Plan Maintenance > Assign mechanic > Maintenance Schedule |
| FLW-S3006 | Fix a job card left without a mechanic | fleet maintenance manager | Maintenance Schedule > Assign mechanic > Maintenance Schedule |
| FLW-S3007 | First job card for a new mechanic | workshop mechanic | My job cards > Workshop Job > Parts used > Close job card |
| FLW-S3008 | Log parts and close quickly | workshop mechanic | My job cards > Workshop Job > Parts used > Close job card |
| FLW-S3009 | Resume a job after parts arrive | workshop mechanic | My job cards > Workshop Job > Parts used > Close job card |
| FLW-S3010 | Hand a job from fleet to workshop and back | fleet maintenance manager, workshop mechanic | Plan Maintenance > Assign mechanic > My job cards > Workshop Job > Parts used > Close job card |
| FLW-S3011 | First invoice for a new finance user | finance executive | Finance overview > Invoice register > Create invoice |
| FLW-S3012 | Run the monthly contract billing | finance executive | Finance overview > Invoice register > Monthly contract billing |
| FLW-S3013 | Recover an interrupted invoice | finance executive | Invoice register > Create invoice > Invoice register |
| FLW-S4001 | First compliance review | compliance officer | Compliance overview > Licences and medical checks > Driver compliance file > Compliance Record form |
| FLW-S4002 | Routine compliance check | compliance officer | Licences and medical checks > Driver compliance file > Compliance Record form |
| FLW-S4003 | Replace a document that could not be read | compliance officer | Driver compliance file > Compliance Record form > Licences and medical checks |
| FLW-S4004 | First organisation setup review | group administrator | Organisation overview > Branches > Branch details > Staff and roles > Staff access |
| FLW-S4005 | Quick staff access change | group administrator | Staff and roles > Staff access > Audit history |
| FLW-S4006 | Recover a failed access save | group administrator | Staff access > Audit history > Staff and roles |
| FLW-S4007 | Branch to staff access across apps | group administrator | Branch details > Staff and roles > Staff access > Audit history |
| FLW-S4008 | First day running a branch | branch manager | People > Person details > Invite or edit a person > Branch trips |
| FLW-S4009 | Daily trip follow-up | branch manager | Branch trips > Awaiting driver acceptance > Split a load |
| FLW-S4010 | Resume after a dropped connection | branch manager | Split a load > Merge loads > Branch trips |
| FLW-S4011 | First look at the fleet | Fleet maintenance | Trucks off road > Truck register > Truck Details |
| FLW-S4012 | Morning off-road check | Fleet maintenance | Trucks off road > Workshop board |
| FLW-S4013 | Raise a job card again after a failed save | Fleet maintenance | Workshop board > Breakdown job card > Workshop board |
| FLW-S5001 | First look at fleet renewals | fleet team | Expiry reminders > Permit renewals > Document Record > Services due |
| FLW-S5002 | Routine renewal and service check | fleet team | Permit renewals > Document Record > Services due |
| FLW-S5003 | Retry a failed document upload | fleet team | Permit renewals > Document Record > Expiry reminders |
| FLW-S5004 | First compliance alert | compliance team | Compliance alerts > Compliance record details > Compliance Record form > Truck compliance status |
| FLW-S5005 | Quick renewal from an alert | compliance team | Compliance alerts > Compliance record details > Compliance Record form > Truck compliance status |
| FLW-S5006 | Correct a record still shown as expired | compliance team | Compliance record details > Compliance Record form > Truck compliance status > Document archive |
| FLW-S5007 | First check of access and connections | finance team | Staff and roles > Integrations > Export to Tally |
| FLW-S5008 | Regular Tally export | finance team | Integrations > Export to Tally |
| FLW-S5009 | Recover a failed Tally export | finance team | Integrations > Export to Tally > Audit history |
| FLW-S5010 | Access check to export across apps | finance team | Staff and roles > Integrations > Export to Tally > Audit history |

## The build tasks

| Wave | Tasks | Screens | Biggest task (tokens) |
| --- | --- | --- | --- |
| W0 | 6 | 0 | 33,850 |
| W2 | 29 | 29 | 41,760 |
| W3 | 51 | 197 | 41,895 |

| Task | Wave | App | Title | Screens | Waits for | Tokens |
| --- | --- | --- | --- | --- | --- | --- |
| T-0001 | W0 | APP-001 | Foundation of Driver mobile app: tokens, route map, types, API client | 0 | - | 33,846 |
| T-0002 | W0 | APP-002 | Foundation of Dispatcher app or portal: tokens, route map, types, API client | 0 | - | 33,848 |
| T-0003 | W0 | APP-003 | Foundation of Manager portal: tokens, route map, types, API client | 0 | - | 33,845 |
| T-0004 | W0 | APP-004 | Foundation of Finance and compliance portal: tokens, route map, types, API client | 0 | - | 33,850 |
| T-0005 | W0 | APP-005 | Foundation of Customer portal: tokens, route map, types, API client | 0 | - | 33,845 |
| T-0006 | W0 | APP-006 | Foundation of Fleet maintenance screens: tokens, route map, types, API client | 0 | - | 33,849 |
| T-0007 | W2 | APP-001 | Screens SCR-092 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 25,026 |
| T-0008 | W2 | APP-001 | Screens SCR-095 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 23,100 |
| T-0009 | W2 | APP-001 | Screens SCR-100 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 23,347 |
| T-0010 | W2 | APP-001 | Screens SCR-106 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 25,929 |
| T-0011 | W2 | APP-001 | Screens SCR-032 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 21,010 |
| T-0012 | W2 | APP-002 | Screens SCR-003 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 17,589 |
| T-0013 | W2 | APP-002 | Screens SCR-020 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 29,048 |
| T-0014 | W2 | APP-002 | Screens SCR-081 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 27,329 |
| T-0015 | W2 | APP-002 | Screens SCR-083 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 28,418 |
| T-0016 | W2 | APP-002 | Screens SCR-090 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 20,577 |
| T-0017 | W2 | APP-003 | Screens SCR-036 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 25,708 |
| T-0018 | W2 | APP-003 | Screens SCR-037 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 30,198 |
| T-0019 | W2 | APP-003 | Screens SCR-040 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 27,360 |
| T-0020 | W2 | APP-003 | Screens SCR-041 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 28,233 |
| T-0021 | W2 | APP-003 | Screens SCR-044 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 30,984 |
| T-0022 | W2 | APP-004 | Screens SCR-047 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 35,042 |
| T-0023 | W2 | APP-004 | Screens SCR-050 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 30,662 |
| T-0024 | W2 | APP-004 | Screens SCR-060 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 30,258 |
| T-0025 | W2 | APP-004 | Screens SCR-062 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 25,454 |
| T-0026 | W2 | APP-004 | Screens SCR-122 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 25,544 |
| T-0027 | W2 | APP-005 | Screens SCR-004 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 23,384 |
| T-0028 | W2 | APP-005 | Screens SCR-005 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 23,274 |
| T-0029 | W2 | APP-005 | Screens SCR-006 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 23,323 |
| T-0030 | W2 | APP-005 | Screens SCR-015 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 16,827 |
| T-0031 | W2 | APP-005 | Screens SCR-051 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 41,760 |
| T-0032 | W2 | APP-006 | Screens SCR-113 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 29,293 |
| T-0033 | W2 | APP-006 | Screens SCR-114 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 30,149 |
| T-0034 | W2 | APP-006 | Screens SCR-117 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 28,174 |
| T-0035 | W2 | APP-006 | Screens SCR-119 | 1 | T-0001, T-0002, T-0003, T-0004, T-0005, T-0006 | 32,799 |
| T-0036 | W3 | APP-001 | Screens SCR-001, SCR-002, SCR-079, SCR-080, SCR-S002, SCR-S003, SCR-S004, SCR-S005, SCR-S006, SCR-S007, SCR-S008, SCR-S009 | 12 | 35 tasks | 39,226 |
| T-0037 | W3 | APP-001 | Screens SCR-026, SCR-027, SCR-028 | 3 | 35 tasks | 36,942 |
| T-0038 | W3 | APP-001 | Screens SCR-029, SCR-030, SCR-093, SCR-094, SCR-096, SCR-097, SCR-098 | 7 | 35 tasks | 41,060 |
| T-0039 | W3 | APP-001 | Screens SCR-099, SCR-101, SCR-102 | 3 | 35 tasks | 40,652 |
| T-0040 | W3 | APP-001 | Screens SCR-103, SCR-104, SCR-105 | 3 | 35 tasks | 35,457 |
| T-0041 | W3 | APP-001 | Screens SCR-031, SCR-033, SCR-034 | 3 | 35 tasks | 30,070 |
| T-0042 | W3 | APP-002 | Screens SCR-001, SCR-079, SCR-080, SCR-S002, SCR-S003, SCR-S004, SCR-S005, SCR-S006, SCR-S007, SCR-S008, SCR-S009 | 11 | 35 tasks | 36,895 |
| T-0043 | W3 | APP-002 | Screens SCR-018, SCR-019, SCR-021, SCR-022 | 4 | 35 tasks | 41,233 |
| T-0044 | W3 | APP-002 | Screens SCR-023, SCR-024, SCR-025 | 3 | 35 tasks | 39,116 |
| T-0045 | W3 | APP-002 | Screens SCR-082, SCR-084 | 2 | 35 tasks | 36,448 |
| T-0046 | W3 | APP-002 | Screens SCR-085, SCR-086 | 2 | 35 tasks | 29,269 |
| T-0047 | W3 | APP-002 | Screens SCR-087, SCR-088 | 2 | 35 tasks | 35,196 |
| T-0048 | W3 | APP-002 | Screens SCR-089, SCR-091 | 2 | 35 tasks | 34,867 |
| T-0049 | W3 | APP-002 | Screens SCR-073, SCR-078, SCR-130, SCR-131, SCR-132 | 5 | 35 tasks | 39,700 |
| T-0050 | W3 | APP-003 | Screens SCR-001, SCR-003, SCR-079, SCR-080, SCR-S002, SCR-S003, SCR-S004, SCR-S005, SCR-S006, SCR-S007, SCR-S008, SCR-S009 | 12 | 35 tasks | 38,800 |
| T-0051 | W3 | APP-003 | Screens SCR-S001 | 1 | 35 tasks | 22,836 |
| T-0052 | W3 | APP-003 | Screens SCR-035, SCR-038, SCR-039 | 3 | 35 tasks | 40,317 |
| T-0053 | W3 | APP-003 | Screens SCR-042, SCR-043, SCR-107 | 3 | 35 tasks | 40,243 |
| T-0054 | W3 | APP-003 | Screens SCR-109, SCR-110, SCR-111 | 3 | 35 tasks | 35,225 |
| T-0055 | W3 | APP-003 | Screens SCR-112, SCR-115, SCR-116, SCR-118, SCR-120 | 5 | 35 tasks | 41,308 |
| T-0056 | W3 | APP-003 | Screens SCR-121 | 1 | 35 tasks | 30,108 |
| T-0057 | W3 | APP-003 | Screens SCR-070, SCR-071, SCR-072, SCR-073, SCR-074 | 5 | 35 tasks | 41,001 |
| T-0058 | W3 | APP-003 | Screens SCR-075, SCR-076, SCR-077, SCR-078 | 4 | 35 tasks | 33,093 |
| T-0059 | W3 | APP-003 | Screens SCR-130, SCR-131, SCR-132 | 3 | 35 tasks | 35,208 |
| T-0060 | W3 | APP-004 | Screens SCR-001, SCR-003, SCR-079, SCR-080, SCR-S002, SCR-S003, SCR-S004, SCR-S005, SCR-S006, SCR-S007, SCR-S008, SCR-S009 | 12 | 35 tasks | 38,800 |
| T-0061 | W3 | APP-004 | Screens SCR-045 | 1 | 35 tasks | 41,895 |
| T-0062 | W3 | APP-004 | Screens SCR-046, SCR-048, SCR-053 | 3 | 35 tasks | 39,070 |
| T-0063 | W3 | APP-004 | Screens SCR-054 | 1 | 35 tasks | 41,397 |
| T-0064 | W3 | APP-004 | Screens SCR-055 | 1 | 35 tasks | 24,494 |
| T-0065 | W3 | APP-004 | Screens SCR-056 | 1 | 35 tasks | 39,809 |
| T-0066 | W3 | APP-004 | Screens SCR-057 | 1 | 35 tasks | 41,485 |
| T-0067 | W3 | APP-004 | Screens SCR-058, SCR-059 | 2 | 35 tasks | 38,982 |
| T-0068 | W3 | APP-004 | Screens SCR-061, SCR-063, SCR-065, SCR-123, SCR-124 | 5 | 35 tasks | 37,525 |
| T-0069 | W3 | APP-004 | Screens SCR-125, SCR-126, SCR-127 | 3 | 35 tasks | 41,443 |
| T-0070 | W3 | APP-004 | Screens SCR-129 | 1 | 35 tasks | 29,642 |
| T-0071 | W3 | APP-004 | Screens SCR-075, SCR-076, SCR-077, SCR-078 | 4 | 35 tasks | 33,093 |
| T-0072 | W3 | APP-004 | Screens SCR-130, SCR-131, SCR-132 | 3 | 35 tasks | 35,208 |
| T-0073 | W3 | APP-005 | Screens SCR-001, SCR-002, SCR-079, SCR-080, SCR-S002, SCR-S003, SCR-S004, SCR-S005, SCR-S006, SCR-S007, SCR-S008, SCR-S009 | 12 | 35 tasks | 39,226 |
| T-0074 | W3 | APP-005 | Screens SCR-007, SCR-008, SCR-009, SCR-010 | 4 | 35 tasks | 39,707 |
| T-0075 | W3 | APP-005 | Screens SCR-011, SCR-012, SCR-013 | 3 | 35 tasks | 33,176 |
| T-0076 | W3 | APP-005 | Screens SCR-014, SCR-016, SCR-017 | 3 | 35 tasks | 40,198 |
| T-0077 | W3 | APP-005 | Screens SCR-049, SCR-050 | 2 | 35 tasks | 33,174 |
| T-0078 | W3 | APP-005 | Screens SCR-052 | 1 | 35 tasks | 40,466 |
| T-0079 | W3 | APP-006 | Screens SCR-001, SCR-003, SCR-079, SCR-080, SCR-S002, SCR-S003, SCR-S004, SCR-S005, SCR-S006, SCR-S007, SCR-S008, SCR-S009 | 12 | 35 tasks | 38,800 |
| T-0080 | W3 | APP-006 | Screens SCR-035, SCR-036, SCR-037, SCR-038 | 4 | 35 tasks | 41,529 |
| T-0081 | W3 | APP-006 | Screens SCR-039, SCR-040, SCR-041 | 3 | 35 tasks | 39,923 |
| T-0082 | W3 | APP-006 | Screens SCR-042, SCR-043, SCR-044 | 3 | 35 tasks | 39,832 |
| T-0083 | W3 | APP-006 | Screens SCR-107, SCR-109 | 2 | 35 tasks | 39,783 |
| T-0084 | W3 | APP-006 | Screens SCR-110, SCR-111 | 2 | 35 tasks | 32,485 |
| T-0085 | W3 | APP-006 | Screens SCR-112, SCR-115, SCR-116, SCR-118, SCR-120 | 5 | 35 tasks | 41,308 |
| T-0086 | W3 | APP-006 | Screens SCR-121 | 1 | 35 tasks | 30,108 |

How to read it:

- **W0:** one foundation per app, six in all, almost the same text each time.
- **W2:** 29 pilot tasks with one screen each, to settle how things look. They wait for all six foundations.
- **W3:** everything else, in groups of 1 to 12 screens of one module. These wait for all 35 tasks before them, also those of the other apps.
- 68 of the 86 tasks read more than 28,000 tokens.

**The exact text of three tasks**, as the front-end engine would read it: [T-0001](task-inputs/enterprise/T-0001.txt) (foundation of the driver app), [T-0037](task-inputs/enterprise/T-0037.txt) (a driver's trips, offline) and [T-0043](task-inputs/enterprise/T-0043.txt) (the dispatch board, web).

## The look

Three written directions, "Steady Crossing", "Open Highway" and "Control Tower"; the engine marks one as chosen in `global/design-direction.md`. All six apps share one theme. There is no picture, no layout, no component list, and nothing about how a web portal should differ from a phone screen.

## The folder

| Part of the pack | Files | Tokens |
| --- | --- | --- |
| `AGENTS.md` | 1 | 566 |
| `INDEX.md` | 1 | 961 |
| `MANIFEST.json` | 1 | 20,454 |
| `apps/` | 6 | 439 |
| `build/` | 1 | 43,547 |
| `contract/` | 4 | 10,917 |
| `contract/resources/` | 41 | 112,825 |
| `contract/schemas/` | 69 | 38,765 |
| `data-model/` | 8 | 4,575 |
| `global/` | 24 | 74,199 |
| `index.json` | 1 | 8,537 |
| `journeys/` | 13 | 29,376 |
| `modules/` | 11 | 2,080 |
| `prefix.bundle.md` | 1 | 8,578 |
| `screens/` | 241 | 367,240 |

420 files are listed in the pack's own index, about 650,000 tokens. No model reads that at once; the task cards are the only practical way in.

## What waits for later

| Feature | Name | Status | Why it waits |
| --- | --- | --- | --- |
| FTR-001 | load booking and tracking | in | - |
| FTR-002 | dispatch assignment | in | - |
| FTR-003 | trip updates and delivery proof | in | - |
| FTR-004 | fleet management | later | user |
| FTR-005 | finance management | in | - |
| FTR-006 | compliance management | later | user |
| FTR-007 | Company registration | in | - |
| FTR-008 | Quote requests | in | - |
| FTR-010 | Trip tracking | in | - |
| FTR-011 | Invoices and payments | in | - |
| FTR-012 | Claims and bookings | in | - |
| FTR-013 | Dispatch management | in | - |
| FTR-014 | Trip coordination | in | - |
| FTR-015 | Driver trips | in | - |
| FTR-016 | Trip status updates | in | - |
| FTR-017 | Trip documents | in | - |
| FTR-018 | Driver expenses and reporting | in | - |
| FTR-019 | Truck register | in | - |
| FTR-020 | Maintenance planning | in | - |
| FTR-021 | Fleet maintenance tracking | in | - |
| FTR-022 | Invoicing and rates | in | - |
| FTR-023 | Finance operations | in | - |
| FTR-024 | Compliance tracking | in | - |
| FTR-025 | Audit trail | in | - |
| FTR-026 | Branch dashboards | later | user |
| FTR-027 | Branch and role management | in | - |
| FTR-028 | Integrations | in | - |
| FTR-029 | Rate and assignment logs | in | - |
| FTR-030 | App languages | in | - |

## What the checks found

| Check | Level | Times | Example |
| --- | --- | --- | --- |
| V-05 | blocker | 19 | stage 3 names action open_pay_invoice that its screens do not have |
| V-28 | blocker | 7 | in feature depends on later feature FTR-004 |
| V-04 | warning | 33 | dead end: no exit and not a terminal screen type |
| V-07 | warning | 39 | calls OP-S009 on /customer_users/{id}, but the screen's route carries no record id |
| V-10 | warning | 2 | deep contract: a custom mutation without idempotency |
| V-37 | warning | 33 | view-only screen carries a primary action |
| V-45 | warning | 1 | 25 minutes does not occur in its cited quote |
| V-45 | info | 2 | number cannot be grounded: no quote text available |

What this means in practice:

- **V-05, 19 times.** A journey names a button that the screen does not have (`open_pay_invoice` in the journey, `pay_invoice` on the screen `SCR-050`). Journeys and screens are written by different model calls that do not see each other's names, and no code brings them together. The bigger the app, the more of these: 2 in the small app, 19 here.
- **V-28, 7 times.** Seven features of this release depend on `FTR-004 fleet management`, which the user put off. The user chose "everything in one release", but the three put-off features stayed put off.
- **V-07, 39 times.** A screen changes one record, but its route does not say which record.
- **V-04, 33 times.** A screen names no way out.

**What the critic said** (the independent check, answered by a subagent that saw a digest of the pack): 11 problems it calls blockers. The ones I found again in the files or that anyone can see from the lists above:

1. Customers can ask for a quote and raise a claim, but no staff screen can answer either.
2. Drivers ask for an advance and send expenses, but finance has no access to those records, so nobody can approve them.
3. The two message screens (`SCR-090`, `SCR-106`) have no message record and no operation to send one.
4. The two live maps (`SCR-015`, `SCR-091`) have no operation that returns a position.
5. The pack's own rule `RUL-S015` says "English, Hindi and Marathi", but there are texts only for English and Hindi (`global/copy/en.json`, `hi.json`).
6. An incident report (`SCR-034`) is saved nowhere.

Verify proposed 162 corrections and applied none of them. The critic's points are saved in `evidence/verify.json`, but **the Gate 2 summary does not show them**: a person approving this app would not read that nobody can answer a quote or that Marathi is missing. The pack has no copy of them either, so agent 5 does not learn of them.

## What I noticed when reading it

Good:

- The driver's trip screen offers only the next allowed step, says so in its acceptance lines, and covers a status recorded without a network and a trip that dispatch changed meanwhile.
- The status list of a trip is complete, also the way back when a truck breaks down.
- No two screens have the same purpose, and none has a template text.

Weak:

- **14 of 732 actions have no operation behind them** (marked `unspecified`), among them checking the sign-in code, sending a message and both map refreshes.
- **19 of 134 screens have no button that leads to them**, among them Finance overview and Dispatch Board. `global/navigation.md` lists a way in for all but three (Staff access, My Trips, Fleet Overview), but nothing says whether that is a tab, a menu or a link.
- **The same record has two addresses in the API**, for eight records, for example `/quote_requests` and `/quote-requests/{id}/...`.
- **A trip has no pickup and no drop.** They belong to the booking, and no operation links the two.
- **Foreign research noise reaches the person.** The first "please confirm" points at Gate 2 are about another product's "26,000+ payment rules" and US tax forms.
- **The sample data check stumbles over the app's own words:** it refused `whatsapp` as a "real brand", although it is one of the allowed values the engine itself had written.

## Could a builder work with it?

A subagent played a developer who gets only the text of a task. **It could build none of the 7 screens** in `T-0037` and `T-0043` completely without inventing a business fact. What is missing is almost never the screen; it is the wiring between screen, data and operation:

1. The assignment form has no booking: nothing says how the chosen booking gets there.
2. The lists of trucks and drivers exist in the API, but in files that are not on this task's card.
3. The status form asks for a new arrival time that its operation does not accept.
4. A dispatcher sees the customer only as an id and may not open the company.
5. About two thirds of the API text on a card is about operations its screens never call.

The full report: [reading-tests/enterprise-freight.md](reading-tests/enterprise-freight.md).

## Decisions in the rewrite you may want to look at

- Fuel, spare parts and tyres have screens, but Compass has no record for them. Spec added Part Use and Tyre Event by itself.
- In Compass, finance has no access to Expense and Advance, so the finance screens work with Payment. That is where problem 2 above comes from.
- Fleet roles can open some compliance records with driver papers, which may go against the user's rule about who sees them.
