# Reading test: the small app

A coding-assistant subagent played a developer. It got only the text of three build tasks ([T-0001](../task-inputs/small/T-0001.txt), [T-0003](../task-inputs/small/T-0003.txt), [T-0004](../task-inputs/small/T-0004.txt)), nothing else, and wrote no code. It said what it would build and what stops it. One reader, one time: treat it as a list of leads, not as a measurement. Points marked **checked** were found again in the pack's files afterwards.

**Result: 2 of the 6 screens could be built without inventing a business fact** (`SCR-003` for the current week only, and `SCR-007`).
**The one addition it asked for most:** an answer from the server per class for the signed-in member: places left, my booking, can I book or join the waiting list and why not, and what it does to my credit.

## T-0001, the foundation

Would build: an Expo project with the 16 routes, light and dark theme from the token file, an HTTP client with sign-in token, idempotency key, paging and error mapping, secure session storage, offline cache, language files, route guards.

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | The title promises "types, API client", but no operation, schema or data file is on the reading list. Which types and operations? | yes: the card lists `contract/components.yaml` only |
| 2 | How does sign-in work? There is a text about "a code sent to their phone", but no operation | yes: `/auth/code`, `/auth/refresh` and `/me` are in `contract/resources/standard.yaml`, which is on **no** task card |
| 3 | Where does each role land after sign-in? | yes: no pack file says it (the engine keeps it in `graph.json`). `navigation.md` leads from `SCR-002` to `SCR-007` and `SCR-010`; `SCR-003` says it is reached from `SCR-002` |
| 4 | Which role may open which route, and how does the app learn the role? | yes: `routes.json` has no roles; `roles-and-access.md` gives goals only |
| 5 | What is the main navigation: tabs, menu? | yes: a flat list of links |
| 6 | Which are "both languages" in rule `RUL-S003`? | partly: the names are in the copy file names, not on this card |
| 7 | What is the app called? "One app for everybody" or "Sunrise Yoga"? | yes: both appear |
| 8 | How does the class editor know which class to edit? | yes: `SCR-011` has no route parameter |

Free choices that another worker would make differently: folder layout and shape of the API client; whether shared components belong here; how theme values are read; date, time and money formats.

Useful: behaviours, routes, theme, error format. Noise: licence and source fields in the asset list, chart colours, glossary lines that repeat a key.

## T-0003, timetable, class details, my bookings

Would build: a week timetable with day choice, class details with book, waiting list and cancel, a list of own bookings, all states with the given texts.

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | Is the class full? `ENT-001 Class` has `capacity`, but no number of booked places. One operation both books and puts on the waiting list, so a member could be put on the list without knowing | yes |
| 2 | Does the member have a credit or the unlimited pass? | yes: `Purchased Pack` has `credits_remaining`, but **no operation returns a purchased pack** |
| 3 | May a booking be cancelled? The status moves list neither `booked -> cancelled` nor `waitlisted -> booked`; the stories need both | yes |
| 4 | What happens to the credit on the waiting list, and when the studio cancels a class? | yes: under `confirm` |
| 5 | Does the list of bookings return only mine? | yes: access has no "own" |
| 6 | How do I ask for one week? The filter takes one date and time, not a range | not checked |
| 7 | Are actions queued offline? The acceptance line says "queued actions are sent"; the rule that forbids it is in `behaviors.md` | yes: `behaviors.md` is only on the foundation's card |
| 8 | How does a member reach My Bookings? Only from a class | yes |

Free choices: week strip or time grid; header and back; look of status labels (no text exists for "full" or a waiting-list place); whether cancelling asks first.

Useful: the closure block of each screen, the acceptance lines, "when it goes wrong" in the journey, the rules. Noise: repeated error blocks in the API files, unused operations, the reminder record. Misleading: two screens ask to confirm how long before class a member may cancel, although rule `RUL-S004` says 4 hours.

## T-0004, class packs, payment, confirmation

Would build: a list of packs, a payment screen with UPI or card and a block while a payment is pending, and a result screen for paid, pending, failed and unknown.

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | How does the member really pay? The pay operation returns an amount, an id and a status: no web address, no token for a payment SDK. The provider is not chosen | yes |
| 2 | After how long does "pending" become "unknown"? | yes: under `confirm` |
| 3 | What if the price changed in between? | not checked |
| 4 | May a member buy a second pack while one is active? | yes: nothing says it |
| 5 | How do members reach Class Packs? The screen names nothing that leads to it | yes: `SCR-007` has no `reached_from` |
| 6 | Are payments returned only for the member? `Payment` has no member field | yes |
| 7 | Offline: a queued payment would be dangerous | yes, same as above |
| 8 | Is there a receipt? | yes: under `confirm` |

Free choices: cards or rows, price format, how the payment method is chosen, the style of the result screen.
