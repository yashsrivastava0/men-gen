# Agent 5 needs: what the harness reads, and what it does not

Lens note for agent 5 (`harness/`). Written by reading the code first. Where a doc and the code disagree, the code wins.

**Scope.** Harness code read: `harness/src/context/**`, `harness/src/intake/**` (book schema, reader, convert, checks), `harness/src/cli/commands/check.ts`, `harness/src/compose/**`, `harness/src/roles/screen.ts`, `harness/src/generators/data/{calls,things}.ts`, `harness/skills/**` (all 21 skill files), `harness/src/context/prompts/**`, `harness/config/settings.yaml`. Design chapters 02, 05, 06 were read for their headings and for sections 2.10, 2.12, 6.3, 6.4, 6.9. Chapter 05 was read only by heading (see section 8).

**Samples used.** Two book folders from `docs/spec-agent/outputs/`, both copied to the scratchpad, never into the repo:

| Sample | Screens | Calls | Things | Rules | records.json |
|---|---|---|---|---|---|
| `stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y` ("Morning Bread", medium) | 7 | 52 | 9 | 105 | 2,445,227 chars |
| `stand-in-2026-12-31/gym-classes/book` ("Gym Classes", small) | 8 | 10 | 3 | 7 | 173,199 chars |

Both are stand-ins written by hand or by a stand-in generator. Neither is a real Spec output at scale.

---

## Contents

1. Verdict for agent 5 reads
2. Global: what every worker reads
3. One worker, one screen: what it reads
4. What the harness reads that the book does not give
5. What the book gives that the harness does not read
6. Sizes of each context
7. Check and unit tests (run, with exact output)
8. Findings (block 14)
9. Method limits

---

## 1. Verdict for agent 5 reads

| Question | Answer |
|---|---|
| Does the harness read the book in a way that makes one product across screens? | **Yes, partly.** One app text and one group message are sent to every worker of a group. Routes, calls, things, shared values and rules are shared text. |
| Is one screen enough for one worker? | **Yes for shape, not for every fact.** The screen sheet holds parts, inputs, buttons, moments, words, calls, shared values, rules, layout and test lines. Four pieces of the book never reach the worker (section 5). |
| Is any book field read wrongly? | **Yes, one.** The chosen look keeps only its first font group (B-1401). |
| Does the book's hash match what the harness checks? | **No, for every sample.** The approval check (B3) fails on both samples, and no hash in the run folder matches what the harness computes (B-1402). |
| Does the harness accept 120 screens? | **No.** `intake.screens_max` is 60, so phase 0 blocks a 120-screen book (B-1403). |
| Is the size of a worker's input under control? | **Per screen, yes, by group size, not by app size.** Groups are capped at 7 screens (`groups.ts:4`). But a large screen's sheet is not capped at all (7.6k to 27.5k tokens in the big sample). |

---

## 2. Global: what every worker reads

Every worker gets the same **app text** (block 2, `context/index.ts:51`, `app-block.ts:55-73`), whatever its role. It also gets the **role text** (block 3) and, for screen and example roles, the **group message** (block 4). The app text is built from the app model, which intake makes from `records.json` (`intake/convert/index.ts:16-39`).

| Item | Read at | Missing or empty in the book: what happens |
|---|---|---|
| `records.json` present and shaped (strict schema) | `intake/read-book.ts:27,35-39` | Refused with a plain message. No crash. |
| `meta.name`, `meta.language`, `meta.languages` | `intake/convert/app-facts.ts:15-21`, `app-block.ts:30` | Name and languages are required by schema. |
| `meta.chosen_look` | `intake/convert/look.ts:7-8` | Falls back to the recommended look, then the first. Silent. |
| `meta.label` | `intake/convert/index.ts:29`, `checks/source.ts:23` | Only used to flag a stand-in (B2). |
| `app[]` (the app's "about" lines) | `app-facts.ts:21`, `app-block.ts:31` | Empty list, silent. |
| Currency and country | Not in the book. Taken from the command line answers (`app-facts.ts:21`), asked in the intake report when money exists (`intake/report.ts:5-10`). | Without answers the app text says `Currency: not decided.` (`app-block.ts:30`). Silent to the worker. |
| `people[]`: name, `who`, `first_screen`, `main_places` | `app-facts.ts:25-35`, `app-block.ts:32` | Silent "none". |
| `everywhere[]` (app-wide rules as text) | `app-block.ts:33` | Silent. |
| `looks[chosen]`: name, idea, `character` (in short, must hold, must not), colours, corner, spacing, shapes, depth, icons, pictures, motion, patterns | `app-block.ts:13-25` | Silent blanks. Motion takes the first 3 styles (`look.ts:54`), and press is added by code (`look.ts:58-61`). |
| `looks[chosen].fonts` | **Only group 0**: `intake/convert/look.ts:23` | The other font groups are dropped (B-1401). |
| `routes` (via screens): name, title, path, main, needs | `app-block.ts:37-41` | A route with no screen is not in the list. |
| `components[]`: job, states | `app-block.ts:58` | Silent. |
| `operations[]` (calls): signature, errors, area | `app-block.ts:63-64`, `records.ts:20-40` | Signatures only, cut at 6,000 tokens (`app-block.ts:11,63`). |
| `things[]`: names, field names and types, states (names only) | `app-block.ts:65`, `records.ts:89-98` | Cut at 4,000 tokens (`app-block.ts:11,65`). |
| Kit signatures from disk (`frontend/kit/*.tsx`) | `app-block.ts:44-53,57` | No folder: no list, silent (`core/files.ts:50` catches). |
| Base and runtime API text from disk (`frontend/base/api.txt`, `runtime/api-sheet.txt`) | `app-block.ts:57` | `.catch(() => '')`: a missing file is a silent blank. |
| House rules text | `context/prompts/house-rules.txt`, read in `app-block.ts`'s caller at `context/index.ts:51` | Shipped with the harness. |
| Group message, screen and example roles: the group's journeys, the calls, shared values and rules that two or more of its screens use | `group-block.ts:29-40`, `used.ts:44-47` | An unknown group gives an empty message, silent. |
| Group message, test-writer and reviewer | `group-block.ts:73-76` | Screens and journeys only. |
| Whole-app text for kit and art director | `group-block.ts:53-59` | Components with holds, states, used-on, reader and the look's part notes. |
| Whole-app text for data | `group-block.ts:52` | Demo rows and recipes. |
| Whole-app text for rules and shared-fixer | `group-block.ts:51`, `group-block.ts:61` | Rules and shared values. |

**What is read from `records.json` at all.** Intake reads these top-level keys: `schema`, `meta` (name, language, languages, label, chosen_look, and `only` for checks), `app`, `people`, `things`, `routes`, `shared`, `operations`, `rules`, `everywhere`, `phone`, `messages`, `paths`, `briefs`, `works`, `pretend`, `recipes`, `character`, `looks`, `patterns`, `components`, `screen_looks`, `words`, `flags`, `open_points`, `offers` (only for "not built"). Checks read most of these too (`intake/checks/*.ts`). Section 5 lists the keys nobody reads.

---

## 3. One worker, one screen: what it reads

The screen sheet is `renderSheet(model, id, 'screen', inGroup)` (`context/sheet/index.ts:36-68`). It is the task message for a screen worker (`context/task-block.ts:49-62`). The names already in the group message are not repeated; the sheet only points to them.

| Part of the sheet | Book fields | Read at | Missing: what happens |
|---|---|---|---|
| Facts (SCREEN id, group, kind, purpose, first question, route) | `works[].job`, `first_question`, `kind`, `routes[].path`, `briefs[].name`, `family` | `sheet/index.ts:13-29` | Blank line. Silent. |
| Value in (needs) | `routes[].needs` | `sheet/index.ts:22` | Silent. |
| Who, sign-in, not allowed, when missing, back, after leaving | `routes[].who`, `sign_in`, `not_allowed`, `when_missing`, `back`, `after_leaving` | `sheet/index.ts:23-24` | Blank line. |
| Opened from, from outside, works on, journeys it is in | `routes[].opened_from`, `from_outside`, `works_on`, `paths[].steps` | `sheet/index.ts:25-27` | Blank line. |
| Modes | `works[].modes` | `sheet/index.ts:45` | Silent. |
| Parts (top to bottom) | `works[].parts` (what, says, sources, format, missing, longest, modes, in place of, rules), order | `behaviour.ts:20-30` | Silent. |
| Inputs | `works[].inputs` (label, what, type, required, limits, starts as, when wrong, kept, writes) | `behaviour.ts:32-41` | Silent. |
| Buttons and touches | `works[].actions` (does, stands, works when, call and sends, second press, locked, danger, changes, says, goes to, failures, no internet, answer lost, others see) | `behaviour.ts:43-64` | Silent. |
| Moments | `works[].moments` (moment, happens, says, can do, leads to). `question` is not shown. | `behaviour.ts:66-72` | The `question` field is a test key such as `loading` or `too_late`. Leaving it out looks intended (GUESS). |
| For everybody, reader order | `works[].for_everybody`, `reader_order` | `sheet/index.ts:50` | Silent. |
| More words of this screen | `words[]` for the main language, whose key starts with the screen's name or whose place is this screen | `behaviour.ts:75-81` | Silent. |
| Calls this screen uses (and reloads) | `operations[]` linked by parts' sources, actions, screens, and the calls' own `screens` | `used.ts:16-21`, `records.ts:53-67` | Silent. A call not in the model is dropped (`used.ts:20`). |
| Shared values | `shared[]` (fields, kept, empties, reloads) | `used.ts:35-41`, `records.ts:80-87` | Silent. |
| Rules | `rules[]` (text, exceptions, figures, formula, example) | `used.ts:29-33`, `records.ts:69-78` | Silent. |
| Layout | `screen_looks[].layouts` for the chosen layout: zones, moves, moments, small phone, large text, same in all, remembered for | `sheet/layout.ts:5-21` | None in the book: the sheet says "design it from the purpose and the first question" (`layout.ts:7`). Explicit. |
| Handed over | `works[].handover` | `sheet/index.ts:61` | Screen reader only. |
| The book's test lines | `works[].tests` (given, when, then, rules) | `sheet/test-lines.ts:9-16` | Silent. |
| Open holes, never here | `works[].still_open`, action `never` | `sheet/index.ts:64-65` | Silent. |
| Screen not in the model | | `sheet/index.ts:38` throws `not_found` | A task error, not a silent blank. |

Other inputs to the screen worker:

| Input | Read at | Missing: what happens |
|---|---|---|
| Starting-state names on disk (`tests/<screen>/states/*.json`) | `task-block.ts:16-19` | Only the built-in names (typical, full, broken, empty). |
| Brief from the caller (`task.brief`, keys other than `paths`) | `task-block.ts:21-27` | Cut at 8,000 tokens (`task-block.ts:13`). |
| Notes of shared changes since the blocks were made | `context/notes.ts:8-14`, `blocks.ts:21-36` | Only new notes. |
| Handover after a fresh conversation | `context/notes.ts:16-33` | Only after a handover. |
| Example screens from disk (first two examples) | `role-block.ts:15-25` (cut at 7,000 tokens, `role-block.ts:13`) | No examples: the section is left out. Silent. |
| Role text, how to work, screen prompt, eight screen skills | `role-block.ts:27-37`, `roles/screen.ts:5,14` | Loaded in full. |

**Missing or unclear, and what the worker is told.** The prompt tells the worker that the sheet is "the whole truth" (`context/prompts/screen.txt`). Section 8 (P-1401) says where that is not true.

---

## 4. What the harness reads that the book does not give

These are facts the harness needs. The book does not give them, so code guesses, asks, or takes them from outside. The check output lists its guesses under "Guessed" (see section 7).

| Need | Where the harness supplies it | Source |
|---|---|---|
| Currency and country | Command-line answers, asked in the intake report | `app-facts.ts:15-23`, `report.ts:5-12` |
| "Today" for the demo data (story day) | Latest moment in the typical demo rows, else a fixed day | `app-facts.ts:6-13` |
| Whether a bar shows, and on which screens | Derived from the people's main places | `look.ts:40-49` |
| Motion times and curves | Parsed from the book's prose; defaults 220, 100 ms | `look.ts:52-75` |
| Unique rules and what deleting does | Parsed from prose (`limits`), else "unknown" or the first gone state | `things.ts:25-42` |
| Shared value keep, empty and reload rules | Parsed from prose | `shared-values.ts:8-56` |
| Call area (area of a call) | First piece of the path, or the area sharing most things | `calls.ts:68-85` |
| Call repeat and key field, time limit, refresh | Derived from method, field names and prose; default 10 s | `calls.ts:15-17,53-65` |
| Groups of screens | Code: at most 7 screens, from links and main places | `groups.ts:4` |
| Example screens | Picked by code | `groups.ts` (`examples`) |
| Kit, base and runtime text | From the harness template, not the book | `app-block.ts:44-57` |
| Skills and role prompts | From the harness | `harness/skills`, `context/prompts` |
| Pictures and font files | From the owner's inputs folder | `intake/inputs.ts`, `checks/fonts.ts:10-17` |
| Hash of the book | Computed by `hashOf` and compared with `run.json` | `read-book.ts:55-69` |

---

## 5. What the book gives that the harness does not read

**Top-level keys with no reader** (SEEN, sample sizes measured as JSON characters; the harness has no reader for these keys, found by grep over `harness/src`):

| Key | Run 25 entries | Run 25 chars | Share of JSON | Reader |
|---|---|---|---|---|
| `lines` | 1,304 | 312,091 | 15.9% | none |
| `decisions` | 135 | 93,785 | 4.8% | none |
| `names` | 421 | 77,570 | 4.0% | none |
| `not_needed` | 371 | 42,981 | 2.2% | none |
| `ideas` | 6 | 17,076 | 0.9% | none |
| `page` | object | 5,659 | 0.3% | none |
| `name_requests` | 11 | 5,255 | 0.3% | none |
| `refused` | 10 | 2,029 | 0.1% | none |
| `research` | 0 | 2 | 0.0% | none |
| **Total** | | **556,448** | **28.4%** | |

Also not read in the harness: `meta.size`, `meta.research`, `meta.research_sheets`, `meta.look_chosen_by`. `meta.only` is read only by the source checks. `routes[].main_for` has no reader (schema only). Gym sample: these keys are empty.

**Fields that reach the book but not a worker:**

| Field | Read at | Where it stops | Finding |
|---|---|---|---|
| `paths[].steps[].worries` (16 of 103 steps are non-empty in run 25) | kept at `intake/convert/app-wide.ts:71` | not printed by `group-block.ts:14-19` | B-1404 |
| `looks[].spoilers` (3 per look) | `look.ts:29` | no reader in `context/` or `generators/` | B-1405 |
| `looks[].sound` | `look.ts:27` | no reader | B-1405 / I-1401 |
| `looks[].fonts[1..]` (the second font group, 2 per look in run 25) | not kept: `look.ts:23` | dropped | B-1401 |
| `things[].states[].means` (23 of 23 non-empty in run 25) | `things.ts:17` keeps it | state names only in the sheet (`records.ts:96`) and in generated types (`generators/data/things.ts:73`) | G-1402 |
| `works[].moments[].question` (99 of 125 non-empty) | `screens.ts:46` | not shown; practice uses it as a test key (`compose/practice/screen.ts:151`) | Intended (GUESS). |
| `meta.look_chosen_by` | none | none | C-1403 |

Things the book gives that do reach the worker only through generated files: field meanings, units and limits (`generators/data/things.ts:40`), and call field meanings (`generators/data/calls.ts:44`). The worker is told to read `shared/generated/` (`context/prompts/house-rules.txt`, "read them freely"). Whether it does is not measured (C-1402).

---

## 6. Sizes of each context

Measured by a scratch script that runs the harness's own functions (`convertBook`, `appBlock`, `groupBlock`, `renderSheet`, `taskBlock`) on each sample. Numbers are characters. Tokens are characters divided by 3, as asked. The harness itself estimates at characters divided by 3.5 (`context/text.ts:4`). Both are shown where it matters.

**Global app text (block 2), all roles**

| Sample | Chars | Tokens (/3) | Parts (chars) |
|---|---|---|---|
| Morning Bread (7 screens) | 70,326 | 23,442 | the app 13,147; the look 28,970; routes 384; components 10,926; calls 10,141; everywhere 1,008; things 3,466 |
| Gym Classes (8 screens) | 7,415 | 2,472 | the app 346; the look 1,628; routes 449; components 926; calls 1,114; everywhere 38; things 630 |

Kit, base and runtime text are **not included**: the scratch run had no frontend folder. With those files present, they add up to their caps: kit 17.5k chars, base 21k, runtime 24.5k (the caps are 5k, 6k and 7k tokens at /3.5, `app-block.ts:11`).

**Role text, screen role** (how to work 2,460 + screen prompt 2,274 + eight screen skills 14,429 = 19,163 chars = 6,388 tokens). Examples are not included (up to 7,000 tokens, cut).

**Group message** (screen and example roles)

| Sample | Group | Screens | Chars | Tokens (/3) |
|---|---|---|---|---|
| Morning Bread | G1 | 7 | 68,410 | 22,804 |
| Gym Classes | G1 | 6 | 4,406 | 1,469 |
| Gym Classes | G2 | 2 | 1,099 | 366 |

**Screen sheet, per screen (task message, with group names removed)**

| Sample | Min chars | Max chars | Min tokens | Max tokens | Largest screen |
|---|---|---|---|---|---|
| Morning Bread | 22,938 | 82,374 | 7,646 | 27,458 | SCR-003 `check_my_order` (10 calls, calls section 31,381 chars) |
| Gym Classes | 4,626 | 9,498 | 1,542 | 3,166 | SCR-003 `class_details` |

**First request for one screen worker** (app text + role text + group message + task message)

| Sample | Min chars | Max chars | Min tokens (/3) | Max tokens (/3) | Min tokens (/3.5) | Max tokens (/3.5) |
|---|---|---|---|---|---|---|
| Morning Bread | 181,052 | 240,488 | 60,351 | 80,163 | 51,729 | 68,711 |
| Gym Classes | 35,825 | 40,697 | 11,942 | 13,566 | 10,236 | 11,628 |

All samples are below the screen job's soft cap of 180,000 tokens (`config/settings.yaml:17`, measured at /3.5 by `runner/limits.ts`).

**Records.json**: Morning Bread 2,445,227 chars on disk; Gym Classes 173,199 chars.

**What the numbers say about 20, 60 and 120 screens** (INFERRED from the parts above; GUESS where marked):

| Part | Grows with the app? | How |
|---|---|---|
| Facts, look | No | About 42k chars in the big sample, fixed. |
| Routes | Linearly | About 55 chars per route (384 for 7). 120 routes is about 6.6k chars. |
| Components | Linearly | About 340 chars per component (10,926 for 32). 120 components would be about 40k chars (GUESS on the count). |
| Calls, things | Capped | Calls to about 21k chars, things to about 14k (caps). |
| Kit, base, runtime | Capped | Up to about 63k chars together, only with a real frontend. |
| Group message | No (capped by design) | At most 7 screens per group. About 68k chars for 7 busy screens. |
| Screen sheet | No | Per screen. Up to 82k chars for the busiest screen in the big sample. |

So a worker's first request is set by the group and the screen, not by the number of screens in the app. The app text is the only part that grows, and it grows slowly. **Estimate for 120 screens, all parts at their caps: about 190k chars for the app text (about 63k tokens at /3; GUESS).** The per-screen request stays near the big sample's 60k to 80k tokens (/3), under the 180k soft cap, but that is an extrapolation from stand-in books.

---

## 7. Check and unit tests (run, with exact output)

Run from the scratchpad copies, with `LLM_MODE` unset, no model calls, no keys. The `.env` file was not opened. Node on this machine is **v22.24.0**; the package asks for Node 24.3 or later (`harness/package.json`, `engines`).

### 7.1 `check` on the Gym Classes book (the README's own check)

Command, from `harness/`:

```
env -u LLM_MODE node src/cli/main.ts check <copy>/gym --country DE --currency EUR --allow-unverified-hash
```

Exit code 2 (blocked). Output, exact:

<details>
<summary>Exact output, gym-classes (exit 2)</summary>

Checking Gym Classes
Practice model: no real AI, no cost. Set LLM_MODE=live for real models.
Blocked: this book cannot be built yet.

Must be solved first
  M1  This Mac lacks a tool the harness needs.
      What to do: Install Node 24.3 or later and git.
      at Node 22.24.0
  M2  The libraries of the app template are not installed.
      What to do: Run pnpm install in harness/template.
      at /home/user/men-gen/harness/template/node_modules
  M5  The browser for the checks is not installed.
      What to do: Run: pnpm exec playwright install chromium.
      at Chromium
  M6 (did not run)  The bare template was not built: its libraries are not installed.
      What to do: Run pnpm install in harness/template.

Good to know
  B2  The texts of this book are stand-ins, not written by the product.
      What to do: Use it for trying only.
      at STAND-IN
  B3  The book on disk is not the one that was approved. (2)
      What to do: Print the book again in agent 3. For a stand-in book: set intake.allow_unverified_hash.
      at expected nothing: run.json is missing
      at found fcff609d93352b3a9d7322b1573677c882e1e7e6f38d06cc8029293808e28d38
  B21 (did not run)  No report of the checking step (verify.json) lies beside this book, so nobody else has verified it.
  B24  Some fonts of the look are not in the app. The phone’s own letters are shown in their place. (2)
      What to do: Put each font file in your --inputs folder and list it in manifest.json (kind font, title = the family name, may_ship yes, licence named).
      at Georgia: no file of yours that may ship
      at system-ui: no file of yours that may ship
  M7  The box around the commands of a worker does not work on this Mac.
      What to do: Do not run a real model here before it works.
      at sandbox-exec: spawn /usr/bin/sandbox-exec ENOENT
  M8 (did not run)  No phone build was looked for. The preview says that the app never ran on a phone.

Guessed
  story_day 2026-12-30: the latest moment in the typical demo rows
  GymClass: on delete unknown, the rules worker decides
  Booking: on delete unknown, the rules worker decides
  Member: on delete unknown, the rules worker decides
  requestCode: area sign_in, writes, a second send: state, waits 10 s
  signIn: area sign_in, writes, a second send: state, waits 10 s
  listClasses: area classes, only reads, a second send: none, waits 10 s
  getClass: area classes, only reads, a second send: none, waits 10 s
  bookClass: area classes, writes, a second send: state, waits 10 s
  getBooking: area bookings, only reads, a second send: none, waits 10 s
  cancelBooking: area bookings, writes, a second send: delete, waits 10 s
  listMyBookings: area me, only reads, a second send: none, waits 10 s
  getProfile: area me, only reads, a second send: none, waits 10 s
  updateSettings: area me, writes, a second send: state, waits 10 s
  shared me: kept in memory, belongs to the user, emptied on sign_out, other_user, loaded again on call_ok
  motion: confirm 150 ms ease-out, press 100 ms ease-out; press comes from the touch feedback
  navigation: a bar at the bottom; it stands on SCR-002, SCR-005, SCR-007, SCR-008 (where PlaceBar is used)

Estimate (a guess): USD 30.33, 93 minutes. A guess, not measured: a third of the cost limit of each task for 8 screens and 4 call areas, never above the build budget.

</details>

What this means: the book itself passes the book-level checks. Every block is about this machine (M1, M2, M5, M7) or the stand-in (B2, B3 with the override). Note that the estimate in the output is USD 30.33 and 93 minutes for 8 screens, a formula on caps (I-1402).

### 7.2 `check` on the Morning Bread book (with a run folder)

Command: the same, with `<copy>/run25` and no `--allow-unverified-hash`. Exit code 2 (blocked). Output, exact:

<details>
<summary>Exact output, run25 (exit 2)</summary>

Checking Morning Bread
Practice model: no real AI, no cost. Set LLM_MODE=live for real models.
Blocked: this book cannot be built yet.

Must be solved first
  B3  The book on disk is not the one that was approved. (2)
      What to do: Print the book again in agent 3. For a stand-in book: set intake.allow_unverified_hash.
      at expected 808abd99ae213b9b2d434790e554837608fb78cfc88643be39d4156511223de6
      at found 649f898b46f96fd4cc7fcf3d5a45286ec61846fff76b95b40d5bb2d095a3caa5
  M1  This Mac lacks a tool the harness needs.
      What to do: Install Node 24.3 or later and git.
      at Node 22.24.0
  M2  The libraries of the app template are not installed.
      What to do: Run pnpm install in harness/template.
      at /home/user/men-gen/harness/template/node_modules
  M5  The browser for the checks is not installed.
      What to do: Run: pnpm exec playwright install chromium.
      at Chromium
  M6 (did not run)  The bare template was not built: its libraries are not installed.
      What to do: Run pnpm install in harness/template.

Good to know
  B2  The texts of this book are stand-ins, not written by the product.
      What to do: Use it for trying only.
      at STAND-IN
  B4  This is a part of a book. These screens are not built. A part may be built for now; the owner decides later whether it should stop the build. (23)
      What to do: Let agent 3 write the rest for the whole app.
      at SCR-008
      at SCR-009
      at SCR-010
      at SCR-011
      at SCR-012
  B9  Some failures or messages open a screen without a value it needs. (6)
      What to do: Nothing: the screen worker passes the value the page holds.
      at SCR-001.try_again.ordering_closed_change_order -> SCR-007: order_id
      at SCR-001.try_again.order_not_open_change_order -> SCR-007: order_id
      at SCR-001.cancel_yes.ordering_closed -> SCR-007: order_id
      at SCR-001.cancel_yes.changed_meanwhile -> SCR-007: order_id
      at SCR-003.send_change.ordering_closed -> SCR-007: order_id
  B14  Some texts have no owner, or a value in them has no source of that name. (75)
      What to do: Nothing: the screen worker chooses the value and says so.
      at SCR-001.morning: {day} has no source of that name
      at SCR-001.closed_until: {day} has no source of that name
      at SCR-001.ordering_closed: {closed_day} has no source of that name
      at SCR-001.ordering_closed: {day} has no source of that name
      at SCR-001.order_until: {day} has no source of that name
  B16  The layouts leave these parts out. (99)
      What to do: Nothing: the screen worker places them.
      at SCR-001.closed_until
      at SCR-001.closed_reason
      at SCR-001.ordering_closed
      at SCR-001.arrival_sentence
      at SCR-001.already_ordered
  B26  The book leaves these points open. Its stand-ins are built. (21)
      What to do: Answer them in agent 3 when they matter.
      at build/plan.json: SCR-001 is too big for one portion: left out other layouts.
      at build/plan.json: SCR-001 is too big for one portion: left out paths.
      at build/plan.json: SCR-003 is too big for one portion: left out other layouts.
      at build/plan.json: SCR-003 is too big for one portion: left out paths.
      at build/plan.json: SCR-007 is too big for one portion: left out other layouts.
  B21 (did not run)  No report of the checking step (verify.json) lies beside this book, so nobody else has verified it.
  B24  Some fonts of the look are not in the app. The phone’s own letters are shown in their place. (2)
      What to do: Put each font file in your --inputs folder and list it in manifest.json (kind font, title = the family name, may_ship yes, licence named).
      at Young Serif: no file of yours that may ship
      at Commissioner: no file of yours that may ship
  M7  The box around the commands of a worker does not work on this Mac.
      What to do: Do not run a real model here before it works.
      at sandbox-exec: spawn /usr/bin/sandbox-exec ENOENT
  M8 (did not run)  No phone build was looked for. The preview says that the app never ran on a phone.

Will not be built
  SCR-008 my_orders: the book has no text for this screen
  SCR-009 me: the book has no text for this screen
  SCR-010 my_name_and_phone_number: the book has no text for this screen
  SCR-011 messages_to_my_phone: the book has no text for this screen
  SCR-012 delete_my_account: the book has no text for this screen
  SCR-013 the_bakery: the book has no text for this screen
  SCR-014 baking_list: the book has no text for this screen
  SCR-015 morning_list: the book has no text for this screen
  SCR-016 order_of_a_customer: the book has no text for this screen
  SCR-017 bread_failed: the book has no text for this screen
  SCR-018 who_will_be_told: the book has no text for this screen
  SCR-019 who_was_told: the book has no text for this screen
  SCR-020 my_breads: the book has no text for this screen
  SCR-021 bread_in_my_bakery: the book has no text for this screen
  SCR-022 change_bread: the book has no text for this screen
  SCR-023 my_bakery: the book has no text for this screen
  SCR-024 closed_days: the book has no text for this screen
  SCR-025 add_closed_days: the book has no text for this screen
  SCR-026 bakery_details: the book has no text for this screen
  SCR-027 helpers: the book has no text for this screen
  SCR-028 add_helper: the book has no text for this screen
  SCR-029 not_collected: the book has no text for this screen
  SCR-030 access_ended: the book has no text for this screen
  helper: the first screen SCR-014 is not written; none is used
  Owner: the first screen SCR-014 is not written; none is used
  SCR-003.send_order.not_allowed: the jump to SCR-014 (baking_list) stays on the screen
  SCR-003.send_in_place.not_allowed: the jump to SCR-014 (baking_list) stays on the screen
  SCR-003.send_change.not_found: the jump to SCR-008 (my_orders) stays on the screen
  SCR-003.send_change.not_allowed: the jump to SCR-014 (baking_list) stays on the screen
  SCR-003.m.wrong_side: the jump to SCR-014 (baking_list) stays on the screen
  SCR-005.confirm_sign_in: the jump to SCR-030 (access_ended) stays on the screen
  SCR-005.confirm_sign_in: the jump to SCR-014 (baking_list) stays on the screen
  SCR-005.confirm_sign_in: the jump to SCR-008 (my_orders) stays on the screen
  SCR-005.confirm_new_number: the jump to SCR-010 (my_name_and_phone_number) stays on the screen
  SCR-006.save_name: the jump to SCR-014 (baking_list) stays on the screen
  SCR-007.cancel_order.not_found: the jump to SCR-008 (my_orders) stays on the screen
  SCR-007.cancel_order.not_allowed: the jump to SCR-008 (my_orders) stays on the screen
  SCR-007.where_to_collect: the jump to SCR-013 (the_bakery) stays on the screen
  SCR-007.m.cannot_be_shown: the jump to SCR-008 (my_orders) stays on the screen
  the journey FLW-001 “The owner sets up the bakery”: SCR-014, SCR-023, SCR-026, SCR-020, SCR-022 not written
  the journey FLW-003 “Change tomorrow's order in time”: SCR-008 not written
  the journey FLW-004 “Cancel tomorrow's order in time”: SCR-008 not written
  the journey FLW-005 “From the closed list to the dough”: SCR-014 not written
  the journey FLW-006 “Collect the bread”: SCR-008, SCR-013 not written
  the journey FLW-007 “Hand out the bread”: SCR-015, SCR-016 not written
  the journey FLW-008 “A bread fails in the night”: SCR-014, SCR-017, SCR-018, SCR-019 not written
  the journey FLW-010 “Bread nobody collected”: SCR-015, SCR-029 not written
  the journey FLW-011 “A bread is taken off for tomorrow”: SCR-020, SCR-021, SCR-018, SCR-019 not written
  the journey FLW-012 “Closed on a day with orders”: SCR-023, SCR-024, SCR-025, SCR-019 not written
  the journey FLW-013 “The helper gets access and loses it”: SCR-023, SCR-027, SCR-028 not written
  the journey FLW-014 “The helper comes in for the first time”: SCR-014 not written
  the journey FLW-015 “The helper's access has ended”: SCR-030 not written
  the journey FLW-016 “The customer has a new phone”: SCR-008 not written
  the journey FLW-017 “Fewer messages, then a break”: SCR-009, SCR-011 not written
  the journey FLW-018 “Leave for good”: SCR-009, SCR-012 not written
  FLW-002.b25: the jump to SCR-014 (baking_list) stays on the screen
  FLW-002.b52: the jump to SCR-008 (my_orders) stays on the screen
  FLW-009.b10: the jump to SCR-008 (my_orders) stays on the screen
  MSG-006: opens SCR-001 because SCR-014 is not written
  MSG-007: opens SCR-001 because SCR-014 is not written
  the offer OFF-01 “Show at the counter”: not taken
  the offer OFF-02 “Call the bakery when signing in”: not taken
  the offer OFF-03 “Somebody else collects”: not taken
  the offer OFF-04 “Half a loaf”: not taken
  the offer OFF-05 “A line from the bakery”: not taken
  the offer OFF-06 “Pictures when checking”: not taken
  the offer OFF-07 “Sliced stays sliced”: not taken
  the offer OFF-08 “Allergies in the list”: not taken

Guessed
  story_day 2027-01-05: the latest moment in the typical demo rows
  Order: on delete unknown, the rules worker decides
  OrderLine: on delete unknown, the rules worker decides
  Bread: on delete it goes into the state removed
  MorningBread: on delete unknown, the rules worker decides
  Person: on delete it goes into the state deleted
  HelperAccess: on delete it goes into the state ended
  Notice: on delete unknown, the rules worker decides
  ClosedPeriod: on delete unknown, the rules worker decides
  BakeryDetails: on delete unknown, the rules worker decides
  checkOrder: area my_breads, only reads, a second send: none, waits 10 s
  sendOrder: area orders, writes, a repeat send: key (send_key), waits 10 s
  changeOrder: area orders, writes, a repeat send: key (send_key), waits 10 s
  getSending: area orders, only reads, a second send: none, waits 10 s
  cancelOrder: area orders, writes, a second send: state, waits 10 s
  getMyOrder: area orders, only reads, a second send: none, waits 10 s, asks again every 8 s
  listMyOrders: area orders, only reads, a second send: none, waits 10 s
  getMessageSettings: area me, only reads, a second send: none, waits 10 s
  saveMessageSettings: area me, writes, a second send: state, waits 10 s
  getBakingList: area my_breads, only reads, a second send: none, waits 10 s, asks again every 8 s
  listMorningOrders: area my_breads, only reads, a second send: none, waits 10 s, asks again every 8 s
  getCustomerOrder: area customer_orders, only reads, a second send: none, waits 10 s, asks again every 8 s
  collectOrder: area customer_orders, writes, a repeat send: key (send_key), waits 10 s
  takeBackOrder: area customer_orders, writes, a repeat send: key (send_key), waits 10 s
  listWaitingBreads: area my_breads, only reads, a second send: none, waits 10 s, asks again every 8 s
  listMissedCustomers: area me, only reads, a second send: none, waits 10 s
  listBreads: area breads, only reads, a second send: none, waits 10 s, asks again every 10 s
  getBread: area breads, only reads, a second send: none, waits 10 s, asks again every 10 s
  previewMissingBread: area missing_breads, only reads, a second send: none, waits 10 s, asks again every 10 s
  tellCustomers: area missing_breads, writes, a repeat send: key (send_key), waits 10 s
  listMyBreads: area my_breads, only reads, a second send: none, waits 10 s, asks again every 10 s
  getMyBread: area my_breads, only reads, a second send: none, waits 10 s, asks again every 10 s
  takeBreadOff: area my_breads, writes, a second send: state, waits 10 s
  offerBreadAgain: area my_breads, writes, a second send: state, waits 10 s
  removeBread: area my_breads, writes, a second send: delete, waits 10 s
  saveBread: area my_breads, writes, a repeat send: key (send_id), waits 10 s
  uploadFile: area my_breads, writes, a second send: state, waits 10 s
  requestCode: area auth, writes, a second send: state, waits 10 s
  verifyCode: area auth, writes, a second send: state, waits 10 s
  refreshSession: area auth, writes, a second send: state, waits 10 s
  signOut: area auth, writes, a second send: state, waits 10 s
  getMe: area me, only reads, a second send: none, waits 10 s
  saveMyName: area me, writes, a second send: state, waits 10 s
  changeMyNumber: area me, writes, a second send: state, waits 10 s
  registerDevice: area me, writes, a second send: state, waits 10 s
  deleteAccount: area me, writes, a second send: delete, waits 10 s
  getMyBakery: area my_breads, only reads, a second send: none, waits 10 s
  listHelpers: area helpers, only reads, a second send: none, waits 10 s, asks again every 10 s
  checkNewHelper: area helpers, only reads, a second send: none, waits 10 s
  addHelper: area helpers, writes, a repeat send: key (send_id), waits 10 s
  endHelperAccess: area helpers, writes, a second send: state, waits 10 s
  markAccessEndShown: area me, writes, a second send: state, waits 10 s
  listNotices: area notices, only reads, a second send: none, waits 10 s, asks again every 10 s
  markAsCalled: area notices, writes, a second send: state, waits 10 s
  reportMessageArrived: area notices, writes, a second send: state, waits 10 s
  listClosedPeriods: area closed_periods, only reads, a second send: none, waits 10 s, asks again every 10 s
  checkClosing: area closed_periods, only reads, a second send: none, waits 10 s
  closeDays: area closed_periods, writes, a repeat send: key (send_id), waits 10 s
  openAgain: area closed_periods, writes, a second send: state, waits 10 s
  getBakeryDetails: area bakery_details, only reads, a second send: none, waits 10 s, asks again every 60 s
  getMyPickup: area me, only reads, a second send: none, waits 10 s, asks again every 60 s
  saveBakeryDetails: area bakery_details, writes, a second send: state, waits 10 s
  shared me: kept in phone, belongs to the user, emptied on sign_out, other_user, loaded again on foreground
  shared chosen_breads: kept in phone, belongs to the user, emptied on sign_out, other_user, account_deleted, loaded again on foreground
  shared order_change: kept in memory, belongs to the user, emptied on sign_out, other_user, loaded again on nothing
  shared code_request: kept in phone, belongs to the user, emptied on sign_out, other_user, loaded again on nothing
  shared missing_report: kept in memory, belongs to the user, emptied on sign_out, other_user, loaded again on nothing
  shared waiting_ticks: kept in phone, belongs to the user, emptied on sign_out, other_user, loaded again on online
  shared breads_copy: kept in phone, belongs to the phone, emptied on nothing, loaded again on foreground
  shared orders_copy: kept in phone, belongs to the user, emptied on sign_out, other_user, account_deleted, loaded again on nothing
  shared lists_copy: kept in phone, belongs to the user, emptied on sign_out, other_user, loaded again on nothing
  shared bakery_clock: kept in phone, belongs to the phone, emptied on nothing, loaded again on nothing
  shared arrival_note: kept in memory, belongs to the user, emptied on sign_out, other_user, loaded again on nothing
  shared asked_for_messages: kept in phone, belongs to the phone, emptied on nothing, loaded again on app_open
  shared this_phone: kept in phone, belongs to the phone, emptied on nothing, loaded again on nothing
  shared session: kept in secure, belongs to the user, emptied on sign_out, other_user, loaded again on nothing
  motion: confirm 160 ms ease-out, enter 120 ms linear, special 200 ms ease-in-out, press 100 ms ease-out; press comes from the touch feedback
  navigation: a bar at the bottom; it stands on SCR-001 (where PlaceBar is used)

Estimate (a guess): USD 35.33, 87 minutes. A guess, not measured: a third of the cost limit of each task for 7 screens and 11 call areas, never above the build budget.

</details>

What this means: B3 fails, which is a real finding (B-1402). The others are the machine (M1, M2, M5, M7) and the notes (B2, B4, B9, B14, B16, B26, B24). The "Will not be built" list (SCR-008 to SCR-030) is the book's own gap: only 7 screens are written, and the book's routes name 30. That is one more reason to test with a complete book.

### 7.3 Unit tests (`pnpm test`, which is `vitest run --project unit`)

Exit 1. Summary, exact from the run:

```
 Test Files  9 failed | 66 passed (75)
      Tests  20 failed | 723 passed | 8 skipped (751)
     Errors  2 errors
```

Failing files (all with the same cause, not the code under test):

- `tests/unit/store-pg/store.test.ts`, `server.test.ts`, `conformance.test.ts`: cannot load `template/runtime/server/store/pg/open.ts`, because `drizzle-orm` is not installed in `harness/template`.
- `tests/unit/runtime-server/wrapper.test.ts` (13 tests), `store-file.test.ts` (1 test): `Cannot find package 'pino'`; and `spawn .../template/node_modules/.bin/tsx ENOENT`.
- `tests/unit/store-pg/kill.test.ts` (2 tests): `spawn .../template/node_modules/.bin/tsx ENOENT`, then timeout at 120 s.
- `tests/unit/store-pg/changes.test.ts` (6 skipped, 1 failed): `Cannot find module '@electric-sql/pglite/dist/index.js'`.
- `tests/unit/trial/browser.test.ts` (3 tests): `The test browser is not installed. Run in harness/: node_modules/.bin/playwright install chromium`.
- `tests/unit/reference-app/reference-app.test.ts` (1 of 4): an assertion, after the same missing install.

Cause: `harness/template/node_modules` does not exist. The fix is `pnpm install` in `harness/template` and `pnpm exec playwright install chromium`, plus Node 24.3 or later. **I did not run those installs** (they download packages; the brief asked for offline work). So these 20 failures are DID NOT RUN for their own code: they could not start, not failed on their logic. Full output is kept in the scratchpad.

### 7.4 `pnpm check` and `pnpm layers`

DID NOT RUN. `check` needs typecheck and layers as well as the unit tests; typecheck needs the template installed. Not attempted.

---

## 8. Findings (block 14)

Levels: MUST 4, WORTH IT 10, IDEA 5 (19 in total). Fixes that need a model call: none.

### B-1401 · The chosen look loses its second font group

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 5 (harness team) | every app whose chosen look has two font groups (all three looks of the Morning Bread sample do) | FIXED | S | SEEN |

- Missing: the model keeps only the first font group of the look, with no note.
- Proof: `harness/src/intake/convert/look.ts:23` (`l.fonts[0]?.uses`); `harness/src/intake/checks/fonts.ts:12` checks only group 0, so B24 never names the other families. Record: `docs/spec-agent/outputs/stand-in-2026-12-25/.../records.json`, `looks[0].fonts`: group "Shop window" (Young Serif, Commissioner) and group "Card in the counter" (Suez One, Andika). The model's `look.fonts` holds 7 entries, all from group 0 (measured).
- Harm: a card on a screen that should use Suez One (role `title`) is drawn in the phone's font, and no check reports it. Neither the look text nor B24 mentions Suez One or Andika.
- Filled by: harness team. Keep every font group in the model with its name, print each group in the look text, and check every group in B24. Whether the book means two faces for two places or one set with a second option is a question for agent 3 only if the groups disagree (GUESS about intent).
- Simplest fix: make `look.fonts` a list of groups; print them all; check them all.
- Cost: no model call. One run on the sample.
- My decision: MUST. Fix before testing.

### B-1402 · The book hash check cannot match what the Spec run writes

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 3 and 5 | every book that goes through intake | FIXED | S to M | SEEN |

- Missing: one hash, named and computed the same way on both sides.
- Proof: `intake/read-book.ts:55-63` reads only `package_hash` from `run.json`. In run 25, `run.json` holds four hashes: `package_hash` `808abd99…`, `approved_hash` and `content_hash` `6554bdda…`, and `input_hash` `f9fa811b…`. The check (B3) says `found 649f898b…` (`read-book.ts:65-69`, `hashOf`). I also hashed the folder: all 103 files, `records.json` only, `records.json` plus `START.md`, no `build/`, and no `build/` or `words/`. None gives `808abd…` or `6554bdda…`.
- Harm: no approved book from agent 3 passes B3 without the stand-in override. A real book could never reach a build. A wrong hash rule could also let an edited book pass.
- Filled by: agent 3 names which hash is the approved one and the exact file set and encoding. The harness team ports that rule and adds a test that reproduces it on a real run folder.
- Simplest fix: one agreed rule, one test that uses a real run folder.
- Cost: one run folder with a known-good hash. No model call.
- My decision: MUST. The cause is not known (GUESS: the Python canonical JSON differs from `hashOf`, or the sample was edited after its run). Do not guess; test it.

### B-1403 · A book over 60 screens is blocked at phase 0

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 5 (owner sets the limit) | any app over 60 screens, the 120 case | FIXED | S | SEEN |

- Missing: nothing is missing from the book. The limit is a setting.
- Proof: `harness/config/settings.yaml:56` (`screens_max: 60`); `harness/src/intake/checks/source.ts:41` (B5, block when the count is above the limit).
- Harm: a 120-screen book stops at intake with "The app has more than 60 screens", before any worker starts.
- Filled by: the owner decides the number. No agent.
- Simplest fix: raise `screens_max` to the owner's number, and test that a book of that size passes intake (needs G-1403).
- Cost: none now. Build cost grows with screen count (about 18 groups for 120 screens at 7 per group, INFERRED).
- My decision: MUST for the 120 question. The owner sets the number.

### G-1403 · No book bigger than 8 screens exists to test the 20, 60 and 120 claims

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| MUST | 5 (harness team) | apps of 20, 60 and 120 screens | FIXED | M | SEEN |

- Missing: a test book of 20, 60 and 120 screens, with consistent IDs, all groups and calls.
- Proof: the two books read have 7 and 8 screens (`works` length, SEEN). In `docs/spec-agent/outputs/` the brief named two folders; I opened only those two (NOT CHECKED: whether the other folders hold a bigger book).
- Harm: every size at 60 and 120 screens in this note is an extrapolation (section 6). Nothing shows that the harness copes with groups of 7 and 18 or more of them.
- Filled by: harness team. A script (not an agent) that copies the gym pattern to N screens, renames IDs, and runs `check` and the context sizes on the result.
- Simplest fix: one script in `harness/scripts/`, no model call.
- Cost: about a day of work; no money, no model call.
- My decision: MUST. It is the only way to answer the owner's question with measurements.

### G-1401 · Currency and country are not in the book

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec copies the answers); 1 (Compass asks) | every app with money or a phone number | FIXED | S | SEEN |

- Missing: `meta.currency` and `meta.country`. The book schema has neither (`intake/book-schema.ts`, `meta`).
- Proof: `intake/report.ts:5-12` asks at phase 0; `intake/convert/app-facts.ts:15-21` takes the command-line answers; `context/app-block.ts:30` prints `Currency: not decided.` when none are given. Run 25 has 4 money fields in `things` and 31 money fields in calls (SEEN).
- Harm: a shop screen shows an amount without its symbol, or the user is asked for a currency they already gave to Compass. A run without answers gives the worker "not decided" and it guesses.
- Filled by: Compass asks (already, in principle; NOT CHECKED in agent 1 output). Spec copies the answers into `meta`. The harness reads `meta` first and asks only when it is missing.
- Simplest fix: two nullable fields in `meta`; one line in the harness to read them.
- Cost: no new question, no model call.
- My decision: WORTH IT, before testing.

### G-1402 · The meaning of each thing's state reaches no worker

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness team) | apps whose things have states (all samples) | FIXED | S | SEEN |

- Missing: what a state means ("ended": access over, screens locked). Agent 3 writes it (23 of 23 in run 25).
- Proof: `context/records.ts:96-97` prints state names only; `generators/data/things.ts:73` writes state names only into the generated types; `context/task-block.ts:15` says the test writer keeps the detail.
- Harm: a status line "ended" is shown with no meaning. A worker may show it as an error, or hide it, and a second worker may pick another wording.
- Filled by: harness team: print each state's meaning in the thing line and in the generated type doc.
- Simplest fix: one line per state in `thingLine`, and in `generators/data/things.ts`.
- Cost: the things section grows by about one line per state (small).
- My decision: WORTH IT.

### B-1404 · Journey steps lose "worries"

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness team) | apps whose journeys name worries | FIXED | S | SEEN |

- Missing: nothing in the book. The harness drops the field.
- Proof: `paths[].steps[].worries`: 16 of 103 steps non-empty in run 25 (SEEN). Kept at `intake/convert/app-wide.ts:71`. Not printed at `context/group-block.ts:14-19`, which prints screen, action, does and hands over.
- Harm: a screen with "Pay now" lacks the book's line on what the user fears at that step (for example, "the money is taken twice"). The worker builds the step without the reassurance.
- Filled by: harness team: print `worries` under the step in the journey text.
- Simplest fix: one line in `journeys()` in `group-block.ts`.
- Cost: a little more text in the group message, only for steps that have worries.
- My decision: WORTH IT.

### B-1405 · Look spoilers and sound reach no worker

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness team) | every app (the art director) | FIXED | S | SEEN |

- Missing: nothing in the book. The harness drops the spoilers.
- Proof: `looks[].spoilers` (3 per look in run 25, SEEN) are copied at `intake/convert/look.ts:29`. No reader in `harness/src/context/` or `harness/src/generators/` (grep, SEEN). Sound: `look.ts:27`, no reader.
- Harm: the art director does not get "what would spoil this look, and what is better". It can build the thing the owner has ruled out.
- Filled by: harness team: print spoilers in the art director's whole-app text (`group-block.ts:53-59`).
- Simplest fix: two lines in the art director's text.
- Cost: about 1k chars for the art director only.
- My decision: WORTH IT for spoilers. Sound is in I-1401.

### B-1406 · The context size estimate leaves out the tool list

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness team) | every app (the estimate only) | FIXED | S | SEEN |

- Missing: the tool definitions in the request estimate.
- Proof: `context/index.ts:25` and `:61` count `toolText` if it is given. `compose/parts.ts:83` never gives it (SEEN).
- Harm: the budget (design 6.9) thinks the request is smaller than it is. A long screen can pass the cap by the size of its tools. The size of the tool list is unknown (GUESS: a few thousand tokens).
- Filled by: harness team: pass `toolText` from `parts.ts`.
- Simplest fix: one argument.
- Cost: none.
- My decision: WORTH IT.

### B-1407 · The design promises a cut for very large apps that the code does not make

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness team) | apps above about 40 screens | AGENT 5 DECIDES | M | SEEN |

- Missing: a cap for routes, components and the look. The design says: "above a set size, code cuts the shared block by group" (design 6.3, 6.9).
- Proof: the caps in `context/app-block.ts:11` cover calls, types, kit, base and runtime only. Look (`app-block.ts:13-25`), facts (`:27-35`), routes (`:37-41`) and components (`:58`) have no cap. The design says the cut is by group; the code does none.
- Harm: as routes and components grow, the app text grows in every worker's request with no limit. The cache plan (design 6.4) assumes a stable block, which is not what the code sends.
- Filled by: harness team. Either cap routes and components by group, as the design says, or change the design text.
- Simplest fix: change the design text now; decide on the cap after G-1403.
- Cost: none now.
- My decision: WORTH IT. Agent 5 decides after the 60 and 120 test book exists.

### C-1401 · The look and the components go to every role

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness team) | every app; roles calls, data, rules, backend do not use them | FIXED | S | SEEN |

- Missing: nothing. This is a cut.
- Proof: `context/index.ts:51` builds the app text once for all roles. Measured: THE LOOK 28,970 chars and COMPONENTS 10,926 chars in run 25 (about 13.3k tokens at /3). Gym: 1,628 and 926.
- Harm: none on quality. The calls worker reads 13k tokens of look it does not use, which takes room from its code (GUESS on the size of that effect). Caching limits the money cost.
- Filled by: harness team: send the look and components to the roles that write screens, art, the kit, rules' reviewers and fixers. Others get facts, routes and calls.
- Simplest fix: a role list in `app-block.ts`.
- Cost: one more cache front per role group (design 6.4 says "same bytes for everybody"; that is the trade-off).
- My decision: WORTH IT.

### C-1402 · Call field meanings are printed twice

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (agent 5 decides) | every app with calls | AGENT 5 DECIDES | S | SEEN for the duplicate; GUESS for how workers read it |

- Missing: nothing. This is a cut.
- Proof: the sheet prints `in <field>` and `out <field>` meanings (`context/records.ts:60-61`). The generated types carry the same meanings as doc comments (`generators/data/calls.ts:44`). `app-block.ts:62` tells the worker where the exact types are. In SCR-003 of run 25, the calls section is 31,381 chars, and the in and out lines are 13,762 of them (44%).
- Harm: none if the worker reads the generated file. If it does not, the meanings appear only in the sheet, so a cut could hurt. This is the question agent 5 must answer by measurement.
- Filled by: agent 5 decides. Measure whether the worker opens `shared/generated/calls/` in a real run.
- Simplest fix: keep the meaning in the sheet only for fields with a note the generated file lacks.
- Cost: none.
- My decision: AGENT 5 DECIDES after a measured run.

### C-1403 · 28% of records.json is never read

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 3 (Spec writes it) | every app | FIXED | M | SEEN |

- Missing: nothing. This is a cut from the file agent 5 reads.
- Proof: run 25 has 556,448 chars under keys with no reader (section 5): `lines` 15.9%, `decisions` 4.8%, `names` 4.0%, and others. Also `meta.size`, `meta.research`, `meta.research_sheets`, `meta.look_chosen_by` and `routes[].main_for` have no reader in `harness/src`.
- Harm: no harm to the build. It costs Spec's output tokens and money, and the file grows with the app (a 120-screen book grows this part too). Agents 1 to 4, the owner or the verify agent may read these keys: NOT CHECKED.
- Filled by: Spec moves the audit keys to a sidecar file (for example `book/audit.json`) that the harness never reads.
- Simplest fix: move these entries to a separate audit file in the book folder. The harness check does not need them.
- Cost: saves Spec output tokens. No model call.
- My decision: WORTH IT, after checking who reads these keys (NOT CHECKED).

### P-1401 · "The sheet is the whole truth" is not true for meanings and states

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| WORTH IT | 5 (harness team) | every app with typed things or states | FIXED | S | SEEN |

- Missing: the prompt does not say where meanings are. Field meanings and units are in `shared/generated/types/` (`generators/data/things.ts:40`). State meanings are nowhere (G-1402).
- Proof: `context/prompts/screen.txt` says "The sheet in your task is the whole truth about this screen."
- Old text: "The sheet in your task is the whole truth about this screen. Every part, input, button, moment and failure on it must exist and work. Nothing that is not on it belongs there."
- New text: "The sheet lists what must exist and work on this screen. Each thing and field it shows has its meaning, unit and limits in shared/generated/types: read them before you show a value. Each state of a thing has its meaning in the same file once G-1402 is done."
- Harm: a worker takes the sheet as complete, shows a field with a wrong unit, or shows a state it does not understand.
- Filled by: harness team (text change; G-1402 for the state meaning).
- Simplest fix: the new text above.
- Cost: about 40 tokens more per screen request.
- My decision: WORTH IT. Ship with G-1402.

### P-1402 · The motion skill's numbers differ from the code's defaults

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 (harness team) | apps where the art director writes times | SUGGESTION | S | SEEN |

- Missing: nothing; the times come from the book.
- Proof: `skills/motion/skill.md.txt` (last line): "press about 120 ms, enter 220 to 320, confirm 300 to 500". Code defaults: press 100 ms (`intake/convert/look.ts:60`), confirm 220 (`look.ts:53`), which the book's prose overrides when it has a number.
- Harm: the art director may write 120 ms for a press the book set at 100 ms. Small.
- Filled by: harness team: remove the numbers from the skill and say "the look gives the times".
- Simplest fix: delete the figures from one line.
- Cost: none.
- My decision: IDEA. Cheap to do; low value.

### I-1401 · A sound plan for the look

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 3 (adds the field) | apps where sound is part of the look | SUGGESTION | M | SEEN (the field exists) |

- Missing: the harness reads `looks[].sound` nowhere (B-1405).
- Harm: GUESS. Sound may be ignored by the build, which is fine until the owner wants sound.
- Filled by: the owner decides whether sound is in scope. Agent 3 already writes a field.
- Simplest fix: print it with motion, if it is wanted.
- Cost: one line of text.
- My decision: IDEA. Ask the owner, not the builders.

### I-1402 · The check's cost estimate is a formula, not a measured count

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 (harness team) | every app (the estimate on the check) | SUGGESTION | S | SEEN |

- Missing: a link between the estimate and the real token counts of section 6.
- Proof: `intake/report.ts:14-20` ("a third of each task's cap"). The gym check says USD 30.33 and 93 minutes for 8 screens. That is a formula over the caps (SEEN in the output).
- Harm: the owner may read a guess as a budget. GUESS on how far off it is.
- Filled by: harness team: after G-1403, compare the estimate with a measured run.
- Simplest fix: say "guess" once more in the output, or drop the number until it is measured.
- Cost: none.
- My decision: IDEA.

### I-1403 · Split the screen sheet into always-on and read-on-demand parts

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 (harness team) | large screens (the layout and more-words sections of SCR-003 are 9.4k and 10.7k chars) | AGENT 5 DECIDES | M | SEEN (sizes); GUESS (benefit) |

- Missing: the sheet is one block; a screen worker reads everything.
- Proof: `renderSheet` (`context/sheet/index.ts:36-68`). SCR-003 sizes from section 6 and the scratch run.
- Harm: none measured; the largest sheet is 27.5k tokens (/3).
- Filled by: agent 5 decides, with a read tool the worker already has.
- Simplest fix: put the layout and more-words sections behind a file path the worker reads when it needs them.
- Cost: one read per screen, more turns.
- My decision: IDEA. Measure first.

### I-1404 · A token count per screen at phase 0, with the real tokenizer

| Level | Agent | Needed by | Kind | Size | Proof |
|---|---|---|---|---|---|
| IDEA | 5 (harness team) | apps above 60 screens | SUGGESTION | S | SEEN (the caps are /3.5, `context/text.ts:4`) |

- Missing: a per-screen size report at intake, so a too-big screen is seen before a build.
- Proof: the context budget (design 6.9) is checked at run time only; intake has no screen size.
- Harm: a big screen is found when the build reaches it.
- Filled by: harness team: write the per-screen size into the intake report (the same measure as section 6).
- Simplest fix: one more column in the intake report.
- Cost: no model call; a few seconds of work at intake.
- My decision: IDEA.

---

## 9. Method limits

- **Not checked:** agents 1 to 4 outputs other than the two samples (what Compass gives on currency; who reads the audit keys); the other folders in `docs/spec-agent/outputs/`; the kit and runtime files (no frontend in the scratch copy); the conductor's use of the token estimate beyond `context/index.ts`; the per-worker tool list size; the real cache behaviour.
- **Design chapter 05** was read by heading only; the design's worker and tools claims were not checked against code in this note.
- **Samples are stand-ins.** Sizes at 60 and 120 screens are extrapolations (section 6).
- **No model was called.** Nothing was paid for. No key was read.
- The check and tests were run on copies in the scratchpad, not in the repo. The repo was not changed.
