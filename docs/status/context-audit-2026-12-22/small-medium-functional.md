# Small and medium apps: is the functional context enough? (2026-12-24)

Owner's question: leave design aside; for a small and a medium app (up to about 60 screens), what do API, user stories, routes and each screen's data look like, and what is missing?

Measured on the two stand-in packs of 2026-12-23: small = yoga studio (16 screens), medium = home services (58 screens). The structure comes from the engine's own code. The wording was written by coding-assistant subagents, not by live models (D-242), and the medium interview is invented (D-245). Counts were read from each run's `graph.json` and `pack/`. Nothing live, no code changed.

## Counts

| Factor | Small | Medium | How it was counted |
| --- | --- | --- | --- |
| Screens / API operations / records | 16 / 30 / 6 | 58 / 102 / 17 | `graph.json` |
| Stories, all with acceptance lines | 12 (21 lines) | 41 (73 lines) | |
| Screens with no story | 5 | 7 | mostly sign-in, settings, profile |
| Record shown on a screen, and the screen names no operation that loads it (SPC-11) | 11 of 12 | 53 of 68 | bound record, no GET for it among the screen's calls |
| Fields shown that no GET returns | 0 of 47 | 0 of 388 | so the contract has them; only the link is missing |
| Required request fields with no input of the same name on the screen | 3 of 18 | 62 of 117 | by name; some can come from the session, the route or an earlier screen, but nothing says so |
| Actions with no effect written (`unspecified`) | 1 of 38 | 2 of 159 | |
| Actions whose only effect is "stay" | 7 | 33 | some are right (choose a day), others hide missing work (edit details, contact the owner, get directions) |
| Screens no button leads to | 4 | 14 | My bookings, Pay for the job, Earnings and Today's jobs among them |
| Screen acceptance lines that repeat on 3 or more screens (PCK-08) | 44 of 56 | 284 of 366 | same text after removing the screen's name |
| Business rules still marked "confirm" | 5 of 23 | 15 of 77 | |
| Open questions on screens | 14 | 52 | nobody receives them (PCK-10) |
| Access scope (own, branch, all) | none | none | the access record has only `role_id` and `actions` (SPC-04) |
| Valid sample records (SPC-13) | 0 of 15 | 0 of 51 | JSON Schema check |

## One screen in detail: `SCR-009 Check and book` (medium)

The screen where the customer confirms the booking. Good: purpose, what is shown, two specific acceptance lines (service paused, slot gone). Not good:

1. **Nothing carries the choice.** Service, home, slot, note and photos are chosen on four earlier screens. The routes of `SCR-007`, `SCR-008` and `SCR-009` have no parameters and no shared booking draft is described.
2. **No operation loads the service and its price** on this card.
3. **The create operation trusts the app** (`OP-S027`, `POST /bookings`). It requires `booking_number` and `start_code` from the client and accepts `agreed_price` and `professional_earning`. A changed app could set its own price. Finding SPC-21.
4. **The start code is returned to everybody.** `GET /bookings` lists `start_code` and `professional_earning` in its answer for all three roles, although the pack's own rule says a professional never sees the start code. It also has no "only mine" filter.

## What every screen needs

A wiring sheet, made and checked by code. For each screen: who opens it and from where; what it receives; which operation loads each block; for each button, the operation, where every request field comes from (typed, route, signed-in person, earlier screen, server) and where the user goes next; the failure cases of this screen; whose records are visible. An empty cell is a blocker or a question, never a silent gap.
