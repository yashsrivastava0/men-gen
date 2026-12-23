# Reading test: the medium app

A coding-assistant subagent played a developer. It got only the text of three build tasks ([T-0001](../task-inputs/medium/T-0001.txt), [T-0008](../task-inputs/medium/T-0008.txt), [T-0015](../task-inputs/medium/T-0015.txt)), nothing else, and wrote no code. One reader, one time: treat it as a list of leads, not as a measurement. Points marked **checked** were found again in the pack's files afterwards.

**Result: 1 of the 6 screens (`SCR-005 Saved addresses`) could be built without inventing a business fact.** `SCR-004` needs only one operation more.
**The one addition it asked for most:** a wiring sheet in every task. For each screen, every read and write operation with its request and answer, and where each needed value comes from: the signed-in person, the route, an upload, an earlier screen. The reader of the freight app asked for the same thing without knowing this one.

## T-0001, the foundation of the customer app

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | The title promises "types, API client", but there is not one operation in the text | yes: 0 operations, same in all three apps |
| 2 | How does sign-in work? | yes: `contract/resources/standard-1.yaml` and `standard-2.yaml` are on no task card |
| 3 | Which of the 58 routes belong to this app? | yes: `routes.json` has no app field; `app.md` gives only the number 34 |
| 4 | Which roles may use this app? | yes: `app.md` lists all three, the rule `RUL-S001` says one app per audience |
| 5 | How is a job **without** extra work paid? The route is `/pay_for_the_job/:extra_work_id` | yes. A real mistake: the bill belongs to the booking |
| 6 | Which booking do `SCR-012`, `013`, `023`, `024`, `025` and `030` show? | yes: their routes carry nothing |
| 7 | Where do the texts come from? | yes: `global/copy/*.json` is on no task card |

## T-0008, the professional's job page (SCR-021)

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | Which operation returns the address and the name of the service? | yes: only the booking files are on the card |
| 2 | "Finish job" needs `after_photos`, but the screen has no photo input | yes; the card itself asks "from which screen" the job is finished |
| 3 | The chat opens without saying for which booking | yes |
| 4 | Which professional id goes into "Accept"? Nothing says how the app knows its own user | yes |
| 5 | May "Start travel" and "Arrived" wait offline? The buttons say `offline`, the same card lists it as an open question | yes |
| 6 | The start code: the professional must never see it, but the journey `FLW-010` says "the code is checked on the phone" when there is no signal | yes. Both cannot be true in a simple way |
| 7 | The operations of this screen are labelled for the **customer** app | yes: 11 of the 74 calls in the pack point to an operation labelled for another app |

## T-0015, five customer screens (SCR-003, 004, 005, 006, 008)

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | Services home and Service and price cannot load anything: no service operation is on the card | yes: `ent-003.yaml` exists, but not on this card |
| 2 | Which "figures that matter now" does the start screen show? | yes: template text, see the guide |
| 3 | A photo needs a booking, but the booking does not exist yet | yes; the card says so under `confirm` |
| 4 | Is the note kept with each photo or with the booking? | yes; also under `confirm` |
| 5 | Removing a photo has no operation | yes: `unspecified` |
| 6 | The landmark: required on the screen, optional in the data model and in the rule `RUL-S6037` | yes |

## Useful and useless text

| Useful | Read for nothing |
| --- | --- |
| the screen files; `SCR-021` was called "excellent" | the list of pictures in the foundation task: 6,800 tokens, a quarter of the text, for all three apps |
| the theme and the behaviour rules | most of the 77 rules in the prefix, in every task |
| the few operations a screen calls | the rest of the booking API: of 10 paths on the card of T-0008, 5 are used |

## Where two builders would differ

Router and folders; the shape of the API client and the cache; the offline queue; how money, dates and stages are shown; map and photo libraries; how the half-finished booking is carried from `SCR-008` to `SCR-009`, which belong to different tasks. The two chat screens, the photo screens and the booking status appear in two or three apps and will drift apart.
