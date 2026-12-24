# Reading test: the enterprise app

A coding-assistant subagent played a developer. It got only the text of three build tasks ([T-0001](../task-inputs/enterprise/T-0001.txt), [T-0037](../task-inputs/enterprise/T-0037.txt), [T-0043](../task-inputs/enterprise/T-0043.txt)), nothing else, and wrote no code. One reader, one time: treat it as a list of leads, not as a measurement. Points marked **checked** were found again in the pack's files afterwards.

**Result: none of the 7 screens could be built completely without inventing a business fact.** Layout and states can be built; the data wiring cannot. `SCR-027` and `SCR-019` come closest.
**The one addition it asked for most:** a wiring table per screen. For every shown field, the operation that returns it to that role; for every input, the request field it goes to; for every route parameter, who supplies it. An empty cell is settled before the task is handed out.

## T-0001, the foundation of the driver app

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | The title promises "types, API client", but no operation or data file is on the card. Which ones? | yes, same as in the small app |
| 2 | How does a driver sign in? No operation and no server address | yes: `contract/resources/standard.yaml` is on no task card |
| 3 | Which 36 screens belong to this app? | yes: `app.md` gives only the number, `routes.json` has no app field and lists all apps |
| 4 | Which roles may enter? | yes: `app.md` lists all 16 roles, also finance and customers |
| 5 | Which languages? | yes: the rule `RUL-S015` is titled "English, Hindi" and its text says "English, Hindi and Marathi" |
| 6 | Where does a driver land after sign-in? | yes: `SCR-001` leads to many screens, with no rule per role |
| 7 | Two screens have the same route name | yes: `SCR-003` and `SCR-074` are both `staff_access` |

## T-0037, a driver's trips (SCR-026, SCR-027, SCR-028)

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | The driver's own availability is shown, but the screen has no operation for it | yes |
| 2 | Does the list of trips return only the driver's own? How does the app know the driver's id? | yes: nothing on the screen says it |
| 3 | The truck is only an id. How does a driver see its number? | yes |
| 4 | The status form asks for a new expected arrival, but `OP-S10111` has no such field | yes |
| 5 | Which trip is being updated? The route of `SCR-028` has no trip id | yes |
| 6 | Saving always goes to "navigate to drop", also after "delivered" or "accident" | yes |
| 7 | "Navigate to stop" does nothing, and a trip has no pickup or drop | yes: `effect: []`, marked `unspecified` |
| 8 | The screen for unsent updates needs the id of an update the server has not seen yet | yes: `/waiting_to_send/:trip_update_id` |
| 9 | Is a note required for a breakdown or an accident? | yes: under `confirm` |

## T-0043, dispatch (SCR-018, SCR-019, SCR-021, SCR-022)

| # | Question that stops it | Checked |
| --- | --- | --- |
| 1 | Where do the lists of free trucks and drivers come from? | partly: `/trucks` and `/drivers` exist in the contract, but in files that are **not on this card**; nothing says which truck is free |
| 2 | What is an open booking? A trip does not name its booking, and the record that links them (`Trip Booking`) has no operation | yes |
| 3 | How does a dispatcher see the customer's name? The booking gives only a company id, and dispatchers have no access to the company record | yes |
| 4 | Staff see only their own branch, but neither a trip nor a booking has a branch | not checked |
| 5 | The form asks for the expected arrival, but `OP-S9110` does not take it | yes |
| 6 | Opening the dispatch details needs a booking id, which a trip does not have | yes |
| 7 | Opening a delivery proof needs a document id that no operation on this card returns | yes: `/trip_documents` exists, on other cards |
| 8 | How does the chosen booking reach the assignment form? Its route has no parameter | yes |
| 9 | Where do the totals on the board come from? | yes: the list operations return items only |

## What two builders would do differently

Folder layout (the card says `app/APP-001/screens/...`, but Expo Router turns everything under `app/` into routes), shape of the API client, how the offline queue stores and orders things, tabs or drawer, Expo web or plain React for the four web apps, tables or cards, formats of dates and weights.

## Useful and useless reading

- **Useful:** `AGENTS.md`, the screen files, theme, behaviours, the few operations a screen really calls, the `confirm` lines.
- **Read for nothing:** about 7,000 to 8,000 of the 11,000 tokens of API files in each screen task (operations the screens do not use); most of the picture list, routes and links in the foundation, because they belong to other apps; most of the 5,700 tokens of rules that every task reads.

## What the size adds

- Six foundation tasks would each invent a client, a theme and an offline queue, unless one shared package comes first.
- Sign-in, profile, settings and language are built again for every app.
- `T-0037` and `T-0043` wait for tasks `T-0001` to `T-0035`, but nothing says what those tasks deliver.
- The two sides of one hand-over (a driver updates, a dispatcher sees it) are built by two tasks with different assumptions.
