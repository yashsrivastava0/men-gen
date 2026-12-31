# 05 · What agent 5 needs

## Contents

1. The global sheet (ideal)
2. The per-screen sheet (ideal)
3. What the harness reads today
4. What is missing and what happens
5. Sizes (tokens)
6. Finding IDs used

## How to read this file

Agent 5 is the harness in `harness/`. It gets one **global sheet** that every worker reads, and one **per-screen sheet** that one worker reads to build one screen. Every row below has one kind:

| Kind | Meaning |
|---|---|
| FIXED | Agents 1 to 4 must hand this over exactly. Agent 5 must not guess it. |
| SUGGESTION | Agents 1 to 4 give a default and show it. Agent 5 may change it with a reason. |
| AGENT 5 DECIDES | Agents 1 to 4 say nothing, or only a direction. Agent 5 designs it. |

The rule for the whole sheet: facts, intent and rules are exact. Visual choices stay free. A row marked AGENT 5 DECIDES or SUGGESTION must not become a layout, a ban list or a pixel rule. The look prompt today places layouts and ban lists (P-3103, WORTH IT); this file does not repeat that.

Findings are written once, in `notes/`. Here each row only gives the ID and its final level from `notes/disprove-team.md`.

Items marked "none (exists)" are already in the book and read today. They need no finding.

---

## 1. The global sheet (ideal)

One sheet per app. It goes to every worker, whatever its role.

| Item | What it holds | Kind | Finding (level) | Filled by |
|---|---|---|---|---|
| App identity | name, one-line purpose, what is out of this version | FIXED | none (exists: `meta.name`, `app[]`) | Compass, Spec |
| Currency and country | the two values, in one place, with the place they came from | FIXED | G-1401 (WORTH IT); G-2204 (WORTH IT) | Compass asks, Spec copies; assumed from the place and shown for approval |
| Languages and reading direction | languages, direction, the rule for the back arrow | FIXED | G-3401 (WORTH IT); G-3402 (WORTH IT) | Compass, Spec |
| One name per concept | one display word for each concept, used on every screen | AGENT 5 DECIDES | G-3411 (WORTH IT) | Spec gives the list; agent 5 checks it |
| Form of address | one rule for "you" in each language | FIXED | G-3412 (WORTH IT) | Compass asks, Spec writes the rule |
| Platform | iPhone, Android or both | FIXED | G-3405 (WORTH IT) | Compass asks, Spec copies |
| Units | metric or imperial, for every measure | SUGGESTION | G-3404 (WORTH IT) | Compass asks or assumes |
| Time zone of the place | one zone, stated once; used for every time compared with now | FIXED | G-3201 (WORTH IT) | Spec assumes from the place and shows it |
| Money record | currency, decimals, symbol, rounding, tax rule, refund rule | FIXED | G-3202 (WORTH IT); G-3207 (WORTH IT) | Compass asks, Spec writes |
| How money is paid | in the app, at the counter, or later; renewal, cancel, restore | FIXED | G-2201 (MUST); G-3303 (MUST), one question | Compass asks when money is named |
| Sample world | one set of names, prices, dates and places that every screen uses | FIXED | G-1002 (MUST, wording corrected) | Spec (the pretend-data lane exists) |
| Roles and their lines | per role: wants, may see, may change, never sees, each line with its topic | FIXED | B-3001 (MUST) | Compass, Spec |
| Role usage | how often each role uses the app and on what device | SUGGESTION | G-3001 (WORTH IT) | Compass asks, Spec copies |
| Approving roles | who approves, who removes, who reports | SUGGESTION | P-3501 (WORTH IT); G-3507 (WORTH IT) | Compass asks, Spec names the places |
| Row access | which rows each role reads and changes, checked by the server | FIXED | G-3204 (MUST) | Spec, as a field agent 5 reads |
| Sensitive data | per field and per app: personal, health, money, children | FIXED | G-3501 (MUST); G-3502 (WORTH IT) | Compass asks, Spec marks each field |
| Start route | the first screen for a fresh phone, what a signed-in person gets, back, not allowed | FIXED | B-2001, G-2001, G-2003 (WORTH IT) | Spec |
| Main places | the bar's places, one short tab word and one icon each | SUGGESTION | B-3002 (WORTH IT); G-3002 (WORTH IT) | Spec, from the words it already writes |
| Sign-in | methods per role, code length, waits, wrong tries, how a session ends | FIXED | G-3302 (WORTH IT); G-3304 (WORTH IT) | Compass asks, Spec writes |
| Account operations | delete account, download my data | FIXED | G-3504 (MUST) | Spec, when sign-in exists |
| Consent, legal links, support | what the user agreed to; links to the legal pages; a support contact | SUGGESTION | G-3503 (WORTH IT); G-3506 (WORTH IT) | Compass asks, Spec writes |
| Shared state | the values several screens use: what, who writes, when emptied, kept on the phone or not | FIXED | none (exists: `shared[]`); two-writer rule G-3203 (WORTH IT) | Spec |
| Things and fields | kind, unit, limits, required, who writes, who sees | FIXED | none (exists: `things[]`); limits on call inputs G-3208 (WORTH IT) | Spec |
| State meanings | what each state of a thing means, in words | FIXED | G-1402 (WORTH IT) | Spec writes, harness prints |
| Calls | inputs with limits, outputs, errors, who may call | FIXED | G-3208 (WORTH IT); field meanings printed twice C-1402 (WORTH IT) | Spec writes; agent 5 decides where meanings go |
| Outside services | what each is for, what the user sees when it is down, timeout, whether a retry is safe | SUGGESTION | G-3205 (WORTH IT) | Spec |
| Messages and reminders | event, who gets it, words, what it opens, when, the call that sends it, the words if refused | FIXED | B-3301 (MUST); B-3303 (MUST); B-3304, P-3301 (WORTH IT) | Compass, Spec |
| Phone abilities and store facts | each ability with the sentence that explains it; store facts mapped to the rules they trigger | FIXED | B-3302 (MUST); G-3301 (WORTH IT) | Spec |
| Demo honesty | a line that says money does not move and codes are pretend | FIXED | G-3305 (WORTH IT) | Spec |
| Look: palette and fonts | colours; every font group with its name and its uses | FIXED | B-1401 (MUST); font licence G-3104 (WORTH IT) | Spec (look); harness keeps every group |
| Look: motion | presets, each with times and curves from a short list | SUGGESTION | G-1004 (WORTH IT); demo idea I-1002 (IDEA) | Spec (look) |
| Look: icons | one icon style and a rule for how many | FIXED | G-3101 (WORTH IT) | Spec (look) |
| Look: status colours | success, warning, error, info | FIXED | G-1004 (WORTH IT, status part only) | Spec (look) |
| Look: spacing, radius, depth, effects | a spacing scale, the effects allowed, how many per screen | SUGGESTION | G-3109 (WORTH IT); G-3108 (WORTH IT) | Spec (look) |
| Look: app mark | one shape or motif, with its own sentence | SUGGESTION | G-3102 (WORTH IT) | Spec (look) |
| Look: text growth | how far each font role grows when the phone's text is set large | FIXED | G-3105 (WORTH IT); G-3407 (WORTH IT) | Spec (look) |
| Look: moves and gestures | the transition for each kind of move; the gestures and what each does | SUGGESTION | G-3106, G-3107 (WORTH IT) | Spec (look) |
| Look: dark theme | the dark set, when the look asks for one | AGENT 5 DECIDES | I-3102 (IDEA) | Agent 5 |
| Component kit | a short list of variants and states for each kind of part | AGENT 5 DECIDES | I-3103 (IDEA) | Agent 5 |
| Pictures policy | which screen needs which picture, its subject, and where it comes from | SUGGESTION | G-1005 (WORTH IT); G-3410 (WORTH IT) | Compass asks, Spec writes |
| Reference apps | two or three apps: one line of what to take, one of what to leave | SUGGESTION | G-3103 (WORTH IT) | Research |
| Accessibility floor | contrast, touch size, reader labels, large text | FIXED | G-3006 (WORTH IT); G-3408 (WORTH IT) | Spec states it for every app |
| Layout sizes | phone, large phone, tablet | SUGGESTION | G-3406 (WORTH IT); P-3404 (WORTH IT) | Spec |
| Plural forms | a plural form for each text with a count | FIXED | G-3403 (WORTH IT, was MUST) | Spec writes the plural keys |
| Standard behaviours | empty, loading, failed, no network, slow network, undo or confirm | FIXED | G-2101 (WORTH IT); G-3409 (WORTH IT); G-3005 (WORTH IT) | Spec sets defaults; agent 5 applies them |
| Sample rows | full, empty and broken sets for each thing a screen shows | SUGGESTION | G-3209 (WORTH IT) | Spec writes the recipe; agent 5 writes rows |
| Analytics and error log | events with no personal fields; an operator error log | SUGGESTION | G-3508 (WORTH IT) | Spec |
| Start-time target | a number for how soon the first screen shows | SUGGESTION | G-3413 (IDEA) | Spec assumes a default and shows it |

Freedom: the global sheet says what must hold. It does not say how a screen looks. Agent 5 keeps the look of each screen, the drawings, and the motion details inside a preset. The only fixed visual facts are the palette, the font groups, the icon style, and the status colours.

---

## 2. The per-screen sheet (ideal)

One sheet per screen. It must be enough for one worker to build that screen alone, with the global sheet and nothing else.

| Item | What it holds | Kind | Finding (level) | Filled by |
|---|---|---|---|---|
| Identity | screen id, name, route, group, kind | FIXED | none (exists: `works[].job`, `routes[].path`) | Spec |
| Purpose | one line on what the screen is for | FIXED | none (exists: `works[].job`) | Spec |
| First question | the question the screen answers | AGENT 5 DECIDES | C-3001 (WORTH IT, cut from the handoff copy) | Not read by the harness |
| Who and access | who sees it, sign-in needed, not allowed, when missing, back, after leaving | FIXED | none (exists: `routes[].who` and the rest), start route B-2001 (WORTH IT) | Spec |
| Parts | every part top to bottom, with where its values come from | FIXED | none (exists: `works[].parts`) | Spec |
| Inputs | type, limits, required, starting value, what a wrong value says, what is kept | FIXED | G-3208 (WORTH IT); photo and file limits G-3003 (WORTH IT) | Spec |
| Input keys | what the return key does; the next field; the focus; whether submit is by button | SUGGESTION | G-3004 (WORTH IT) | Spec |
| Buttons | what each does, which call it makes, what it sends | FIXED | none (exists: `works[].actions`) | Spec |
| Button words | success words and wait words for each save or send | FIXED | G-2202, G-2203 (WORTH IT); prompt P-2201 (WORTH IT) | Spec |
| Undo or confirm | whether the action can be undone; which pattern to use | FIXED | G-3005 (WORTH IT) | Spec |
| States | loading, empty (no rows at all) and empty after a filter (different words), failed, no network, slow, too late | FIXED | G-2101, G-2108 (WORTH IT); start-screen states G-2004 (WORTH IT) | Spec |
| List behaviour | first load, pull to refresh, find, period, next page, filter memory | SUGGESTION | G-2102, G-2107, G-2110 (WORTH IT); period G-2104 (WORTH IT); filter memory B-2102 (WORTH IT) | Spec, one list checklist (P-2101) |
| Reload after a change | which lists and values go old after each write | FIXED | B-2101 (WORTH IT); P-3201 (WORTH IT) | Spec |
| One open action | one place for "open"; which row it uses | FIXED | B-2103 (WORTH IT) | Spec |
| Calls used | calls the screen makes, with inputs, outputs and limits | FIXED | none (exists: `operations[]`); limits G-3208 (WORTH IT) | Spec |
| Field meanings | what each field means, in the sheet or in the generated types | AGENT 5 DECIDES | C-1402 (WORTH IT); P-1401 (WORTH IT) | Agent 5, after a measured run |
| Shared values | the values it reads and writes | FIXED | none (exists: `shared[]`); two-writer rule G-3203 (WORTH IT) | Spec |
| Rules | rules that touch this screen, with worked examples | FIXED | none (exists: `rules[]`); worked examples G-3210 (WORTH IT) | Spec |
| Layout | zones, moves, small phone, large text, tablet | AGENT 5 DECIDES | G-3406 (WORTH IT); sheet split I-1403 (IDEA) | Agent 5 designs the layout |
| Words | every text on the screen, one wording for one error | FIXED | B-2201 (WORTH IT); B-2002 (WORTH IT) | Spec |
| Pictures | the pictures the screen needs, with a substitute | SUGGESTION | G-1005 (WORTH IT) | Spec |
| Icons | one icon per button and place, from the one icon style | FIXED | G-3101 (WORTH IT) | Spec |
| Sample rows | which sample set the screen shows, for full, empty and broken | SUGGESTION | G-3209 (WORTH IT) | Spec recipe; agent 5 writes rows |
| Messages it triggers | each message, its call, its words | FIXED | B-3303 (MUST) | Spec |
| Sensitive fields | which fields on the screen are personal, health, money | FIXED | G-3501 (MUST) | Spec |
| Money display | the one money format | FIXED | G-3202 (WORTH IT) | Spec |
| Test lines | given, when, then, for each state | FIXED | none (exists: `works[].tests`); the duplicate file C-1203 (WORTH IT) | Spec |
| Handover and never-do | what the screen must never do | FIXED | none (exists: `works[].handover`, `never`) | Spec |
| Open points | only the open points this screen uses | FIXED | B-4001 (WORTH IT) | Spec |

Freedom: the per-screen sheet sets what must exist and work. It does not set the order of the screen's parts beyond the book's order, nor how the layout is arranged (AGENT 5 DECIDES).

---

## 3. What the harness reads today

Measured on two stand-in books (Morning Bread, 7 screens; Gym Classes, 8 screens). Details: `notes/agent-5-needs.md`, sections 2 to 6.

| Block sent to a worker | Source | Who gets it today |
|---|---|---|
| App text (block 2) | `records.json`: facts, look, routes, components, calls, things | every role |
| Role text (block 3) | harness prompts and skills | by role |
| Group message (block 4) | journeys, calls, shared values, rules, for at most 7 screens | screen, example, test and review roles |
| Task message | the screen sheet | screen worker |

What the harness does **not** read: about 28% of `records.json` by size (`lines`, `decisions`, `names`, `not_needed`, `ideas`, `page`, `name_requests`, `refused`, `research`; C-1403). Also read by no one: `paths[].steps[].worries` (B-1404), `looks[].spoilers` and `looks[].sound` (B-1405, I-1401), `looks[].fonts[1..]` (B-1401), and the meaning of each state (G-1402).

The harness has no agreed reading path. It renders its own context from `records.json` and does not read Spec's plan (G-1203, WORTH IT; the choice is agent 5's, see 07).

---

## 4. What is missing and what happens

| Gap | What happens today | Finding (level) |
|---|---|---|
| Two font groups | the chosen look keeps only group 0; a card can be drawn in the wrong face and nothing reports it | B-1401 (MUST) |
| Book hash | intake reads one hash; no approved book passes without the stand-in override (one sample only; cause not known) | B-1402 (MUST) |
| Screen limit | intake blocks any book over 60 screens; Spec refuses above 60; 120 is not reachable | G-1202, B-1403 (MUST) |
| Test size | the two books have 7 and 8 screens; 20, 60 and 120 are estimates | G-1403 (WORTH IT) |
| Reading path | the harness reads `records.json` and builds its own groups; Spec's plan is not read | G-1203 (WORTH IT) |
| Verify | Verify does not run on the book path; no cut into shared and screen parts | G-1301, G-1302 (WORTH IT) |
| Sample world | the Compass field exists; Spec does not carry it into the next steps | G-1002 (MUST) |
| Role topics | "never sees" reads as a fact; the admin screen can show a field the role must not see | B-3001 (MUST) |
| Row access | prose only; a list can show every customer's rows | G-3204 (MUST) |
| Choice values | a filter with a fixed list of values becomes a typed box | B-3202, P-3203 (MUST) |
| Messages | a channel name mismatch stops the whole build | B-3301 (MUST) |
| Timed messages | reminder time and recipients never reach the sending call | B-3303 (MUST) |
| Store facts | most store rules never fire; a digital-goods screen can lack an in-app purchase path | B-3302 (MUST) |
| Money model | no rule for how money is paid | G-2201, G-3303 (MUST) |
| Personal data | no field marks; one member's email can show to every member | G-3501, P-3502 (MUST) |
| Account operations | no delete or export operation | G-3504 (MUST) |
| Icon style | agent 5 invents one per screen | G-3101 (WORTH IT) |
| State meanings | a status word such as "ended" shows with no meaning | G-1402 (WORTH IT) |
| Journey worries | the "worries" line on a journey step is dropped | B-1404 (WORTH IT) |
| Look spoilers | the art director does not get "what to avoid" | B-1405 (WORTH IT) |
| Sheet size | a 28,000-token portion cannot hold a big screen's sheet with its look and paths | G-1201 (WORTH IT) |

---

## 5. Sizes (tokens)

Counted as characters divided by 3 (the rule in the task). The harness itself estimates at characters divided by 3.5 (`harness/src/context/text.ts:4`). Both are shown where they differ. All figures come from stand-in books and are measured, not real model runs.

| Part | Gym Classes (8 screens) | Morning Bread (7 screens) | 120 screens (estimate) |
|---|---|---|---|
| App text, all roles | 2,472 | 23,442 | about 63,000 (GUESS) |
| Role text, screen role | about 6,400 | about 6,400 | about 6,400 |
| Group message, busiest group | 1,469 (6 screens) | 22,804 (7 screens) | at most 7 screens per group; about 23,000 (GUESS) |
| Screen sheet, one screen | 1,542 to 3,166 | 7,646 to 27,458 | not measured; grows with the screen, not the app |
| First request, one worker | 11,942 to 13,566 | 60,351 to 80,163 | about 60,000 to 80,000 (GUESS) |
| `records.json` on disk (characters) | 173,199 | 2,445,227 | not measured |

Soft cap: 180,000 tokens per job (`harness/config/settings.yaml:17`). Every sample is below it. The app text is the only part that grows with the number of screens, and only slowly (routes about 55 characters each; components about 340 each). The calls and things blocks are capped. Kit, base and runtime text (up to about 63,000 characters together) are not in these numbers, because the scratch run had no frontend folder.

Caveat: the "per screen" sizes are for stand-in books. A real Spec output of 60 screens does not exist yet (G-1403).

---

## 6. Finding IDs used

Final levels, from `notes/disprove-team.md` (which overrides the collectors' levels). Each finding is written once, in its note. Here only the IDs are listed.

| Level | Count | IDs |
|---|---|---|
| MUST | 17 | B-1401, B-1402, B-1403, B-3001, B-3202, B-3301, B-3302, B-3303, G-1002, G-1202, G-2201, G-3204, G-3303, G-3501, G-3504, P-3203, P-3502 |
| WORTH IT | 88 | B-1404, B-1405, B-2001, B-2002, B-2101, B-2102, B-2103, B-2201, B-3002, B-3304, B-4001, C-1203, C-1402, C-1403, C-3001, G-1004, G-1005, G-1201, G-1203, G-1301, G-1302, G-1401, G-1402, G-1403, G-2001, G-2003, G-2004, G-2101, G-2102, G-2104, G-2107, G-2108, G-2110, G-2202, G-2203, G-2204, G-3001, G-3002, G-3003, G-3004, G-3005, G-3006, G-3101, G-3102, G-3103, G-3104, G-3105, G-3106, G-3107, G-3108, G-3109, G-3201, G-3202, G-3203, G-3205, G-3207, G-3208, G-3209, G-3210, G-3301, G-3302, G-3304, G-3305, G-3401, G-3402, G-3403, G-3404, G-3405, G-3406, G-3407, G-3408, G-3409, G-3410, G-3411, G-3412, G-3502, G-3503, G-3506, G-3507, G-3508, P-1401, P-2101, P-2201, P-3103, P-3201, P-3301, P-3404, P-3501 |
| IDEA | 6 | G-3413, I-1002, I-1401, I-1403, I-3102, I-3103 |

Counts are for IDs that appear in this file. The full list of IDEA items is in `10-ideas.md`.
