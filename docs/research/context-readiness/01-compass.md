# 01 · Compass

## Contents

1. What it does today
2. What is good
3. Gaps and why
4. What to cut
5. Better prompts
6. Optimisations
7. Finding IDs used

Short verdict: Compass writes a complete, numbered package of the app (14 parts). Spec reads most of it. Four things Compass learns are dropped on the way, and the look does not decide motion, icons, type or status colours. Nothing has run on a real model.

Labels: SEEN means the line was opened. INFERRED means worked out from SEEN facts. GUESS means a guess. Proofs come from the Compass collector note (`notes/agent-1.md`). The lead's disprove pass rechecked some of them (`notes/disprove-proof.md`). The prompt and catalog lines quoted in section 5 were opened for this file. Finding blocks live in the notes; this file uses their IDs.

## 1. What it does today

Compass talks with the person, then writes the package after the talk.

| Step | What happens | Proof |
|---|---|---|
| Talk | At most 8 questions in the whole talk; 7 for the one-line budget | `agents/compass/src/mde_compass/config.py:193-194` (SEEN) |
| Question batches | Two batches of 3 or 4 questions, then at most one last question | `config.py:196-199` (SEEN) |
| Package write | After the talk, in order: one outline call, one slice call per group, shared calls, one read call per part, repair calls | `engine/package_write.py:133-196`; `engine/package_plan.py:55-57`; `engine/package_repair.py:114-135` (SEEN) |
| Outline | Names every screen, rule, message, thing and path with a number | `calls/package_outline/system.jinja:17` (screens), `:21` (paths) (SEEN) |
| Slices | 6 features and 9 screens per call; launched together | `engine/package_plan.py:55-56`; `engine/package_write.py:147-154` (SEEN) |
| Repairs | At most 14 calls, 10 records each | `engine/package_repair.py:35-36` (SEEN) |
| Package shape | 14 parts: app, niche, people, features, not included, paths, rules, messages, things, offline, look, screens, guesses and open points, the person's own words | `domain/package.py:437-486` (SEEN) |
| Feature card | 15 named lines, each marked said, usual, guess or open | `domain/package.py:118-137` (SEEN) |
| Look | 8 colour roles, a style (round, density, letters, dark). No motion, icons, type face or status colours | `domain/package.py:258-338` (SEEN) |
| Hand-off to Spec | Spec reads the export's `brief.package` through one reader | `packages/compass-intake/src/mde_compass_intake/book_package.py:244-273` (SEEN) |
| Hand-off to Research | Research reads refusals, look-ups, guesses and size only | `agents/research/src/mde_research_agent/intake/package.py:1-12` (SEEN) |
| Size band | Small up to 20 screens, medium up to 60, large above; the YAML file has gaps | `engine/package_write.py:75-76, 203-206`; `catalog/size_bands.yaml` (SEEN) |
| Spend | Compass cap USD 3.00, per session USD 0.50 | `config.py:282-286` (SEEN) |
| Offline run | 4,059 passed, 3 skipped, 7 expected failures, 363 seconds. Mock calls use the deterministic floor, so this tests code, not model quality | Collector run (DID RUN) |

Output size, measured on the stand-in samples: the medium sample (26 screens, 20 features) is 794,713 characters for the whole export, of which the package is 194,512 (SEEN). The old Brief sections are 280,000 of those characters (INFERRED from the same count).

## 2. What is good

- **The person's words are kept.** Every said line keeps the person's words with a number. Later calls keep edited records (`domain/package.py:1-10`, SEEN).
- **Limits are written down and enforced in code.** Question caps, call sizes, repair counts and file limits are all in `config.py` and the package modules. Nothing relies on a prompt to stop a loop (SEEN).
- **Honest fallbacks.** A failed or refused call is replaced by a floor, and its name goes into `WriteResult.fallbacks` (`engine/package_write.py:88`, SEEN). The gap is that nothing shows this to the person (see B-1002).
- **Good feature cards.** The 15 lines of a card (what if, done when, not part, what the other side sees) are the right questions for a builder. The prompt says a line that does not apply is named, not left blank.
- **The package is the contract.** Spec and Research read the export, and the package is printed as a document for the person (`views/package_doc.py`, SEEN).
- **Nothing is hard-coded to one app type.** The slot catalog, frames and size bands are data files (`catalog/`).

## 3. Gaps and why

Final levels are from the disprove pass (`notes/disprove-team.md`). Where the proof pass changed the claim, the text here follows the proof pass.

### 3.1 MUST

| ID | Gap | Why it is a MUST | Filled by |
|---|---|---|---|
| G-1002 | Four things Compass writes are dropped by the Spec reader: the pretend world (one sample set of names, prices and dates), please-check cards, the assumed list and the second-reading findings. The proof pass found that Spec's pretend-data call already ties sample records together, so the harm is smaller than first written. What remains: Compass's chosen sample people and prices never reach the build, so different screens can invent different people. | One field in the Spec reader fixes it; the sample world must be one set for every screen | Agent 3 reads `pretend_world` (no question, no call) |
| G-2201, with G-3303 | When the brief names a price, no record says how people pay (in the app, at a counter, later). G-3303 asks the same question for the payment model: digital or physical, renewal, cancel, restore. These are one question, merged. | A checkout with no pay rule, or a premium upgrade built as a card form that the store rejects | Agent 1: one extra clause in the existing business-model question (P-3302). Assume and show if not answered |
| G-3501 | Personal, health and money data is not marked anywhere. Compass asks the question (`slots.yaml:1616-1620`); the answer is not carried into the book. | A members list shows every member's email to every other member | Agent 1 has the answer. Agent 3 writes the mark (see 03) |

### 3.2 WORTH IT

| ID | Gap | Why it is worth it |
|---|---|---|
| G-1004 | The look does not choose status colours (success, warning, error, info). Motion, icons and type are decided later by the Spec look lane (its schema has them), so the gap is narrower than first written. | Red for errors on one screen and pink on another |
| P-1003 | Look prompt does not ask for status colours. | Companion of G-1004 |
| G-1001 | No place says the export is the contract, and the four hand-off views do not carry the package. | Documentation and one pointer; no build change |
| G-1003 | A screen does not say which things it shows or which messages it sends. Code can derive this from its features and rules. | Worker for one screen does not know which data it shows |
| G-1005 | No record of which picture a screen needs. | A grey box or an unrelated stock photo |
| B-1001 | Two size scales disagree; the YAML has gaps (16 to 19 and 31 to 39 screens). | Only matters when the structure path returns, but it is one table to fix |
| B-1002 | All slice and shared calls start at once, with no cap; a failed one is replaced by the floor silently. | A 120-screen package can come out thin in some groups with no warning |
| B-1003 | The outline call may be cut at 120 screens (12,000 output tokens, one call). | The floor skeleton would replace a real outline (INFERRED; check in the morning test) |
| P-1001 | Outline prompt has no rule for large plans. | Cheap fix for B-1003 |
| P-1002 | Slice prompt lets a line go to "not applicable" without a question. | A feature with no what-if reaches the build with nothing for error screens |
| G-3001 | Roles do not carry how often and on what device they are used. | Member and coach screens get the same density |
| G-3006 | Accessibility is optional with a thin default; two `everywhere` lines exist only when the person chooses them. | Text cut off at large size; unlabelled fields |
| G-3108 | The look does not say which visual effects are allowed. | Flat list screen next to a glass detail screen |
| G-3206 | No rule for what is erased or kept when an account is deleted. | Deleted customer's phone stays in old orders |
| G-3207 | Tax, refund and rounding are not asked. Only for money apps. | Prices shown without tax; a refund path built where there is none |
| B-3305 | Compass and Spec disagree on the camera and biometrics tier. | The user is told "needs setup", then the book treats it as standard |
| G-3301 | Contacts, device calendar and biometrics have no path through the build. Rare shape, so the proof pass moved it from MUST. | Picker built as a typed list |
| G-3302 | Guest and social sign-in are missing as answer options, though the question text asks for them. | Shop with guest browsing gets "sign-in needed" |
| G-3306 | No data inventory for store privacy labels. | Labels filled by hand from a different list |
| P-3301 | Message record has no refusal line and no channel. | Spec invents the refusal words |
| P-3302 | Business-model question does not ask the store split. Merged with G-2201. | Premium upgrade as a card form |
| G-3401 | Right-to-left is asked and then not carried into the book. Rare shape, so the proof pass moved it from MUST. | Arabic screens with the back arrow the wrong way |
| G-3402 | Language list is closed to English and Hindi. | A Spanish user gets English words |
| G-3404 | Units of measure are not asked or set. | A US app shows kilograms with no unit |
| G-3405 | Platform (iPhone, Android or both) is not chosen. | Android-only app gets the iPhone swipe-back rule |
| G-3408 | Accessibility floor is not a fact the book states. | Older users get no contrast or touch-size check |
| G-3409 | Slow network is asked and then not used. | A send with no sign of progress on a weak connection |
| G-3412 | Form of address (formal or informal) is not chosen. | "आप" on one screen and "तुम" on another |
| B-3404 | Language detection knows only Devanagari and Latin. | Arabic typed text keeps the chat in English (INFERRED; not run) |
| C-3402 | Accessibility question offers two options the floor already gives. | Question asked that the book answers anyway (this is a cut; see 4) |
| G-3502 | Children's data has no answer and no age rule. Rare shape, so the proof pass moved it from MUST. | A reading app for 8 to 12 year olds with no parent step |
| G-3505 | No report or block for user-made content. Shape: apps with posts or messages. | A blocked user still sees the feed |
| G-3507 | Admin, moderation and approval places are not named. Shape: two or more roles. | A staff approval has no list screen |
| P-3504 | Sensitive-data question has no children option. Companion of G-3502. | Same as G-3502 |
| G-2104 | No booking horizon or look-back for a dated list. Shape: booking apps. | Agent 5 builds "this week" only |
| G-2204 | Currency is still open when the book is built. | Every price shown with a guessed sign |
| G-2105 | Dated list has no time zone and an undefined week start. | A member one day behind sees a different week |
| G-2111 | A class that has started has no rule (still bookable or not). | Tap on a class that began ten minutes ago |
| G-3503 | No record of what a user agreed to for reminders and offers. | Notification switch on by default with no record |
| P-3003 | Roles question does not ask how often or on what device. Companion of G-3001. | Same as G-3001 |
| P-3501 | Roles question does not ask who approves, removes or reports. | No approval or report place is built |

### 3.3 IDEA

| ID | Idea |
|---|---|
| I-1001 | Build the per-screen file by code (one file per screen with its features, rules, things, messages and look presets) |
| I-1002 | Motion presets with a short demo each, so the person chooses by looking |
| I-1003 | One picture question in the look batch |
| I-3401 | Preview the look at two text sizes in the approval |

## 4. What to cut

What the next agent never reads, and what to do with it.

| ID | What | Who never reads it | Decision |
|---|---|---|---|
| C-1002 | Old Brief sections (scope, screens, flows, entities, assumptions) written again in the export. About 280,000 of 795,000 characters in the medium sample. | Spec reads `brief.package`; the old sections duplicate it | WORTH IT: keep `brief.package` and drop the copies, after a check of who reads them (Research's hand-off views read some) |
| C-1001 | Structure path (draft outline, draft module, review structure) is off in the product (`config.py:328-329`). | Does not run in the product | WORTH IT: remove the calls from config after the owner's test |
| C-1003 | Legacy interview path (`write_card`). | Not in the product (`config.py:117`) | WORTH IT: remove later |
| C-3402 | Two of three options in the accessibility question. | The book now gives these as the floor (G-3408) | WORTH IT: ask only the extra option |
| — | `areas` answers and reasons, `size_from`, `reading`, `please_check`, `assumed` list | Spec reads only the marks on lines (`book_package.py:244-273`) | Keep for the review page. Not for the builders |

## 5. Better prompts

Old text is quoted from the real file. New text is short. Where a finding is a product change rather than a prompt change, the table says so.

### P-1001 · Outline: large plans

File: `agents/compass/src/mde_compass/calls/package_outline/system.jinja`, line 17, item 7 "screens".

- Old text: item 7 ends "... Think of: the first start, sign-in, the empty beginning, ..."
- New text: add one sentence after the list: "If the plan has more than 60 screens, give each screen its name, group, features and goal only; the slices write the rest."

### P-1002 · Slice: missing lines

File: `agents/compass/src/mde_compass/calls/package_slice/system.jinja`, line 14.

- Old text: "- Every line that does not apply goes by its name into not_applicable. No line is empty without that."
- New text: "- Only a line that cannot apply here goes by its name into not_applicable. If you cannot write a what-if or a done-when from the person's words, write it as an open line with its question. Never leave it as not_applicable."

### P-1003 · Look: motion, icons, type, status colours

File: `agents/compass/src/mde_compass/calls/propose_look/system.jinja`, after line 8 (palettes).

- Old text: none. The prompt has no motion, icon, type or status words (grep: 0 hits).
- New text: "- Status colours: one each for success, warning, error and info, in the same #RRGGBB form, readable on the ground. Motion, icon style and type pair: pick one from the list the package names. Do not invent a name." (The lists come from G-1004 and must exist first.)

### P-3003 · Roles: how often and on what device

File: `agents/compass/src/mde_compass/catalog/slots.yaml`, line 696 (`roles.list`, `aspects`).

- Old text: `aspects: [role_name, top_goal, permissions]`
- New text: `aspects: [role_name, top_goal, permissions, how_often, on_what_device]`, and the sufficient text gets "... and how often and on what device they use the app."

Note: the collector wrote lines 681-684; the real line is 696.

### P-3301 · Messages: refusal and channel

File: `agents/compass/src/mde_compass/calls/package_outline/system.jinja`, line 19 (item 9 "messages").

- Old text: "... and the name of the switch that turns it off ("" when it always comes)."
- New text: add after it: "For each message, say what the app does when the person has turned messages off or refused them: one line, and what the person still gets."

### P-3302 · Business model: the store split (merged with G-2201 and G-3303)

File: `agents/compass/src/mde_compass/catalog/slots.yaml`, line 144 (`idea.business_model`, `sufficient`).

- Old text: "Who pays whom for what, where the revenue comes from, and which parts are free versus paid."
- New text: "Who pays whom for what, where the revenue comes from, which parts are free versus paid, whether what is sold is a feature in the app or a physical good or service, whether it renews, and how a purchase is cancelled or restored. If a price is named, how people pay: in the app, at the counter, or later."

### P-3501 · Roles: approval and reports

File: `agents/compass/src/mde_compass/catalog/frames/06_roles.yaml`, line 13 (`style_guide`).

- Old text: "Propose the roles you can already see in the idea as a checklist and ask what each may approve or change. One extra role the user has not mentioned is welcome, flagged as a suggestion."
- New text: the same, then: "Ask who approves or removes what, and whether people can report or block each other, only when there are two roles or user content."

### P-3504 · Sensitive data: children

File: `agents/compass/src/mde_compass/catalog/slots.yaml`, lines 1616-1620 (`data.sensitive`, `options`).

- Old text: options `personal_ids`, `health`, `financial`, `none`. Its `sufficient` text already says "children's data", but no option matches it.
- New text: add option `children` with the label "children or teens" in English and Hindi. Spec then writes the parent step (G-3502).

### Not a prompt change

- P-1101 belongs to Research and is a test, not a prompt (see 02).

## 6. Optimisations

| Item | What to do | Why | Ref |
|---|---|---|---|
| Parallel package calls | Put a semaphore on slice and shared calls | Unlimited fan-out; a 120-screen app may hit rate limits and get floor text | B-1002 |
| Count of floor groups | Show "n groups written by the floor" on the approval page | Makes silent fallbacks visible | B-1002 |
| Outline size | Split the outline for plans above 60 screens, only if the morning test shows a cut | Avoids one 12,000-token answer carrying 120 screens | B-1003, P-1001 |
| Export size | Drop the duplicated sections | Export is about 35% larger than needed | C-1002 |
| Look call output | Add status colours and presets in the same call | No new call; a few more output tokens | G-1004, P-1003 |

Cost of the Compass side of the fix: no new model calls. Questions to the person: one extra clause (G-2201), one extra option (G-3502), one question for roles (G-3507, G-3505), each only when the answer applies. Money: the existing USD 3.00 Compass cap still covers the package calls (the cap is the owner's; the cost of a 60-screen package is not measured).

## 7. Finding IDs used

| ID | Level | Section |
|---|---|---|
| G-1002 | MUST | 3.1 |
| G-2201 (with G-3303) | MUST | 3.1 |
| G-3501 | MUST | 3.1 |
| G-1001 | WORTH IT | 3.2 |
| G-1003 | WORTH IT | 3.2 |
| G-1004 | WORTH IT (downgraded from MUST) | 3.2 |
| G-1005 | WORTH IT | 3.2 |
| B-1001 | WORTH IT | 3.2 |
| B-1002 | WORTH IT | 3.2, 6 |
| B-1003 | WORTH IT | 3.2, 6 |
| P-1001 | WORTH IT | 5 |
| P-1002 | WORTH IT | 5 |
| P-1003 | WORTH IT (downgraded from MUST) | 5 |
| C-1001 | WORTH IT (cut) | 4 |
| C-1002 | WORTH IT (cut) | 4, 6 |
| C-1003 | WORTH IT (cut) | 4 |
| G-3001 | WORTH IT | 3.2 |
| G-3006 | WORTH IT | 3.2 |
| G-3108 | WORTH IT | 3.2 |
| G-3206 | WORTH IT | 3.2 |
| G-3207 | WORTH IT | 3.2 |
| B-3305 | WORTH IT | 3.2 |
| G-3301 | WORTH IT (downgraded from MUST) | 3.2 |
| G-3302 | WORTH IT | 3.2 |
| G-3303 | MUST (merged into G-2201) | 3.1 |
| G-3306 | WORTH IT | 3.2 |
| P-3301 | WORTH IT | 5 |
| P-3302 | WORTH IT | 5 |
| G-3401 | WORTH IT (downgraded from MUST) | 3.2 |
| G-3402 | WORTH IT | 3.2 |
| G-3404 | WORTH IT | 3.2 |
| G-3405 | WORTH IT | 3.2 |
| G-3408 | WORTH IT | 3.2 |
| G-3409 | WORTH IT | 3.2 |
| G-3412 | WORTH IT | 3.2 |
| B-3404 | WORTH IT | 3.2 |
| C-3402 | WORTH IT (cut) | 3.2, 4 |
| G-3502 | WORTH IT (downgraded from MUST) | 3.2 |
| G-3505 | WORTH IT (downgraded from MUST) | 3.2 |
| G-3507 | WORTH IT (downgraded from MUST) | 3.2 |
| P-3504 | WORTH IT (downgraded from MUST) | 3.2, 5 |
| P-3501 | WORTH IT | 3.2, 5 |
| P-3003 | WORTH IT | 3.2, 5 |
| G-3503 | WORTH IT | 3.2 |
| G-2104 | WORTH IT (downgraded from MUST) | 3.2 |
| G-2204 | WORTH IT (downgraded from MUST) | 3.2 |
| G-2105 | WORTH IT | 3.2 |
| G-2111 | WORTH IT | 3.2 |
| I-1001 | IDEA | 3.3 |
| I-1002 | IDEA | 3.3 |
| I-1003 | IDEA | 3.3 |
| I-3401 | IDEA | 3.3 |

Count for this file: MUST 3 distinct findings (G-1002, G-2201 with G-3303, G-3501). WORTH IT 46 (43 rows in 3.2, which includes C-3402, plus the three cuts in 4). IDEA 4. Downgraded from MUST by the proof or team pass: G-1004, P-1003, G-3301, G-3401, G-3502, G-3505, G-3507, P-3504, G-2104, G-2204.

Not checked for this file: the body of `calls/propose_look/system.jinja` beyond the lines quoted; the approval UI for fallbacks; the gateway concurrency defaults (`packages/llm-gateway/src/mde_llm_gateway/gateway.py:126-127`); any live behaviour of a call (no runs, by rule). The lens blocks for G-3504 and G-3506 are not read for this file and are not claimed here.
