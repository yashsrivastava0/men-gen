# 7. Checks, tests, repair and quality

Names and fixed decisions: [00-decisions.md](00-decisions.md). **A proposal; nothing is built and nothing here was run.** Times are guesses. A number nobody has measured is a setting, marked "(to be measured)".

Requirements answered here: [7 quality, 8 nothing hard-coded, 12 repair, 14 only necessary tests, 19 what you provide, 22 done](../requirements/OWNER-REQUIREMENTS.md).

## 7.1 Eight rules that hold everywhere

1. Code decides. A model never decides that something passed.
2. Every answer is **pass, fail or did-not-run**. `did-not-run` is not a pass.
3. A screen worker's copy holds no tests and no starting states: it gets the book's lines and the failure output. The gate takes tests, starting states and tool settings from live (inside a change, from the change copy).
4. **Only necessary tests** (your rule, requirement 14). Every other book line is listed as not run.
5. Nothing reaches the preview before it has been built and run.
6. A model's opinion of a picture is advice. What code can measure blocks.
7. A check never edits a file. It says what to do.
8. A test for something not built yet is **waiting**: it neither passes nor blocks. The gate blocks only on failures that plain live does not have.

## 7.2 The layers

```mermaid
flowchart LR
  E[edit feedback] --> C[check] --> T[try, look] --> D["done: check, then the gate queue"] --> G[gate] --> J[journey tests] --> W[whole app] --> R[reviewer] --> U([you])
  G -- fail --> C
```

| Layer | Who starts it | Where | What it proves | Time (guess) |
| --- | --- | --- | --- | --- |
| edit feedback | `write`, `edit` | copy | the file parses and its imports exist | under 2 s |
| `check` | worker | copy | folders, house rules, types, lint, book rules, unit tests | 10 to 60 s |
| `try`, `look` | worker | trial slot | it builds and runs; what it looks like | 1 to 3 min |
| `done` | worker | the copy, then the gate queue | `check` passes; the screen is then judged in the gate | as `check`, then the wait |
| gate | code, one batch at a time | `staging/`, then `live/` | every screen of the batch passes its checks and necessary tests on the newest app | about 5 min for each batch |
| journey tests | code | trial of live | screens fit together | 1 to 3 min for each journey |
| whole app | code, fixers | trial of live, phone bundles | everything at once | 30 to 90 min for 20 screens |
| reviewer | code | trial of live | it looks right and a task can be finished | 3 to 8 min for each group, then once for all screens |
| you | you | preview, phone | it is what you want, and premium | your time |

**Whole app** (phase 5) runs, in order: full types and lint; web build and Android and iOS bundles; every route in every state; every journey test, one of each group with motion on; the phone conditions of 7.20; a re-run of every stale result; then the reviewer, ending with all screens side by side. Faults go to fixers, several at once under their own leases.

**The gate takes a batch:** finished tasks whose leases do not overlap, up to `gate.batch_max` (proposed 5). A task that changes the app model or a shared part goes alone. The batch is built **once**, and the checks and necessary tests of **every screen in it** run side by side; the screens that pass are published, and each failure goes back to its worker. `done` returns when the gate has judged the screen. A screen that failed is built alone before a try is counted, when another task in the batch could have caused it (a jump, a shared file, the build itself). A batch is split only when it does not build or start as a whole, and then until the faulty task is found. At the guessed 5 minutes for a batch, 20 screens spend about 20 minutes in the gate if every batch is full, and about an hour if each goes alone. Measure it first (experiment 1 in the [pipeline](../analysis/pipeline.md#10-experiments-before-the-harness)).

**Two words that are easy to mix up** (decisions, section 1). A **group** is the 3 to 7 screens one screen worker takes. A **journey** is a story in the book (`FLW-001` to `FLW-014` in the sample) and may cross groups. A journey test runs as soon as every screen on its journey is published.

## 7.3 What `check` does

Cheap steps first. A step that could not run says so. A pass stands until something the checks read has changed (`src/checks/unchanged.ts`), so `done` right after a clean `check` does not run it all again; a failure is always looked at again.

| Step | Asks |
| --- | --- |
| 1 lease | are all changed files inside the task's paths (deletions and renames too)? |
| 2 parse | does each file parse; does each import and imported name exist? |
| 3 house rules | section 7.4 |
| 4 types | TypeScript over the **whole copy**. The copy started green, so any error is new, also in a file the task does not own |
| 5 lint | changed files only, with a cache kept in the copy |
| 6 book rules | is every part, field and button of the sheet in the code, and does each button name its call? A code walk; the browser proves it later |
| 7 unit tests | rules and calls the changed files touch; for kit tasks the component render tests, which code writes. A test whose subject is not built yet is waiting |

A running TypeScript 7.1 for speed, with ESLint staying on 6.0, is to be tried ([research](../analysis/research/expo-and-checks.md)). The answer the model reads:

```
check: FAIL   rules fail, types fail, lint did-not-run
frontend/screens/SCR-007/Screen.tsx
  HR-04 line 41: "#222" is not a theme value. Use colour.text.
  TS2339 line 58: getTask has no "due". It has "due_on".
and 3 more in 1 file
```

## 7.4 House rules

Each rule has an id, so a fault can name it. Each message says how to fix it. **No comment in the code turns a rule off** (ESLint `noInlineConfig`). An exception is a `request` of kind `exception`, answered by the shared fixer of that area (inside a change, by the editor), recorded as an approved exception, and listed in the preview report.

| Id | Catches | How |
| --- | --- | --- |
| HR-01 | a write outside the lease, or to generated, `spec/` or `runtime/` files | path check |
| HR-02 | an import or imported name that does not exist | TypeScript, resolver walk |
| HR-03 | import of another screen's folder, call handlers, demo data, runtime insides, a library not in the template, or a React Native view, text or press part (`View`, `Text`, `Pressable`, `Touchable…`, `Button`) | lint `no-restricted-imports` |
| HR-04 | a raw colour, size, font, radius or shadow | AST walk of styles and class strings |
| HR-05 | an unknown or made-up class name (`w-[13px]`), which fails in silence | walk against the theme's class list |
| HR-06 | a local header, tab bar or navigator | AST walk |
| HR-07 | visible text not from `say` (also placeholder and accessibility labels) | custom lint |
| HR-08 | an unknown words key or a missing value for it | types (generated) |
| HR-09 | a path written by hand, an unknown route, wrong route values | types of `go.*`, lint on `router` and `href` strings |
| HR-10 | `fetch` or any request not through `server.<call>` | lint `no-restricted-globals` |
| HR-11 | using a call's value without checking `ok`; dropping the result | types (tagged union), lint |
| HR-12 | `new Date()`, `Date.now()`, `performance.now()` | lint `no-restricted-syntax` |
| HR-13 | `setTimeout`, `setInterval`, `requestAnimationFrame` outside the runtime | lint (so tests can move time) |
| HR-14 | `Math.random`, random ids outside the runtime | lint |
| HR-15 | `any`, `as any`, `as unknown as`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, `eslint-disable` | lint, comment walk |
| HR-16 | an empty `catch`; a promise nobody waits for | lint |
| HR-17 | a screen that asks whether it is under test (test switches, `__DEV__`, `NODE_ENV`, `window`) | lint |
| HR-18 | demo values, or values of a test or starting state, written into a screen (names, ids, titles, numbers) | walk of strings against the demo data; the harness also compares with the test data, which the worker does not have |
| HR-19 | platform forks in screens (`.web.tsx`, `Platform.OS`): the preview would show other code than the phone | file names, AST |
| HR-20 | things that silently do nothing on the web, such as `Alert.alert` | lint |
| HR-21 | something pressable with no book ID; raw `Pressable` outside the kit | AST walk |
| HR-22 | a `testID` that is not a book ID, or the same one twice | AST walk, and again in the browser |
| HR-23 | animation not made with one of the app's 4 motion styles | lint on Reanimated imports |
| HR-24 | blur, glass, Skia or mesh gradient not through the kit's wrapper with a fallback | lint |
| HR-25 | a remote picture address; a picture not through the kit's picture part | AST walk |
| HR-26 | a writing call that runs without a touch (for example in `useEffect`) | AST walk, and TC-12 |
| HR-27 | money or dates formatted by hand (`toFixed`, `toLocale*`, `Intl`) | lint |
| HR-28 | `console.*` in app code | lint |
| HR-29 | a screen that handles the sign-in itself | lint on `shared.me` writes |
| HR-30 | a call handler that touches storage other than through the store contract | lint on imports |
| HR-31 | a rule that is not pure (storage, own clock, random) | lint, AST walk |
| HR-32 | a screen that restyles a ready part with a look of its own, or uses the bare touch, past the kit | lint |
| HR-33 | a whole number with at most 24 steps that has to be typed: it is set with two buttons | lint, with the sheet's limits |
| HR-34 | a main place that takes the look's coloured top off: the places belong together | lint, with the roles and the look |
| HR-35 | a part of the kit that takes a test ID and puts it on nothing | lint, AST walk |
| HR-36 | the groups of a page less than one step apart (`<Screen gap={0.5}>`) | lint, AST walk |

The rules ship with the template. A changed rule is a new template version, so old results turn stale.

## 7.5 Typed checks, made by code for every screen

Code makes browser checks **only from the structured fields** of the sheet's records. **No model writes them.** A condition written as a sentence (many in the sample) goes to the test writer; agent 3 should structure such conditions later. The checks need starting states, which the test writer provides. A check with no state is `did-not-run`, and the missing state goes back to the test writer.

| Id | Check |
| --- | --- |
| TC-01 | opens in each mode with no console error, error screen or outside request |
| TC-02 | each part shows in its modes and not in the others, visible, in the sheet's reading order |
| TC-03 | each input accepts, enforces its limit, keeps what was typed after a refusal |
| TC-04 | each button stands where the sheet says; a grey one says the right reason; with two reasons, the first in the list |
| TC-05 | a tap sends the named call **once**, with exactly the values in `sends` |
| TC-06 | two fast taps send one call; the sheet's second-press wait holds |
| TC-07 | each named failure code shows its words and leaves what the sheet says; an unnamed code behaves as "failed" |
| TC-08 | a lost answer: the "we do not know" words, no resend by itself; the next try carries the same mark |
| TC-09 | each jump lands with the right values; back goes where the route says; after leave and return the place is kept |
| TC-10 | typical, empty, very full and broken data; slow loading shows loading, never a claim that is not known yet |
| TC-11 | with no internet, buttons are grey with the book's words and nothing is sent later |
| TC-12 | opening the screen sends no writing call |
| TC-13 | signed out, or not allowed, lands where the route says |
| TC-14 | changed demo data and a second id change what is shown |
| TC-15 | every pressable on the screen belongs to the sheet (or stands inside a field of it, as a stepper's two buttons do) and has a visible effect |
| TC-16 | no shown text holds `{`, `undefined`, `null`, `NaN` or `Invalid Date` |
| TC-17 | the layout checks of section 7.13 |

A gap in the book cannot be checked; it is listed and never blocks. The sample book flags that several `not_in_move` failures do not say their words; TC-07 then lists them as **not run: book gap**.

**A screen is done** when these checks and its necessary tests pass in the gate, on a build of the newest live with its changed files applied, nothing is `did-not-run`, and the publication is recorded.

## 7.6 Necessary tests only

The sample has 652 test lines: 392 for screens, 219 for journeys, 41 for rules. **They are not all turned into tests.** Code tags each line from the records; the tagged ones are written.

| Tag | A line gets it when |
| --- | --- |
| main action | it uses a screen's main button |
| money | its rule or call touches an amount or a payment |
| permission | it depends on who the caller is, sign-in or "not allowed" |
| saved data | it writes, or names a lost answer, a second phone, or "kept" |
| main journey | it is a journey line |
| no server call | it uses a button that names no call |
| worked out on screen | it shows a value that a rule works out on the screen |

Every button with no server call, and every value a rule works out on screen, has a necessary test: 46 of the sample's 88 buttons name no call, and "something changed" proves nothing. Where no line covers one, the test names the button's or the rule's record instead.

The test writer may add an untagged line with a reason. It may not invent a test with no line or record. `tests.per_screen_max` (to be measured) stops a screen from getting all 27 of its lines; if a cap cuts a money, permission or saved-data line, the report says so. Code writes the rule tests from worked examples in the book and the component render tests; both are waiting until their subject is built.

Requirement 14 maps like this: each screen gets `check` and TC-10; the frontend gets the journey tests; the backend gets one API test for each rule that matters ([chapter 3](03-runtime-server-backend.md)); the joined app runs the same journeys again, restarts, and the data is still there.

## 7.7 The test writer's protocol

A separate conversation and a strong model. It can run far ahead of the screen workers.

1. **It gets:** the screen's sheet and tagged lines, route, call signatures, demo sets and recipes, the test-switch API, the words keys, the test ID rule. **Never screen code.**
2. It writes `tests/SCR-007/states.json` and `screen.spec.ts`. Journey tests go in `tests/journeys/`.
3. Every test starts with its line or record: `// T-113 (SCR-007.t6, RUL-901, RUL-044)`.
4. `check` for tests: compiles; each line exists; each state fits the generated types; each ID is on the sheet; no `test.only`, `test.skip`, fixed sleeps, style or class assertions, or reaching into the app's insides.
5. **Every state is loaded once** on the gate's build. A state that cannot be built goes back to the test writer and is nobody's try.
6. **Red first:** each test must fail on the empty placeholder **and on a shell** (every part drawn, nothing working), which code generates. One that passes either ("no error shows") is refused. So is a call test that fails before it calls anything or moves the clock: it looks for data nobody wrote, so no handler could pass it (`error starting_data`). Its rows belong in the test: `startCalls({ base, now, rows })`. In the two apps every page that is not built yet is empty, so all writers of a version share the same two web builds, made ahead while they write; a built page stays real.
7. **A second model** compares the money, permission and saved-data tests with their book lines, so a wrong expected value is caught. An empty or unclear answer is asked for once more. Tests whose judging did not run go again once by themselves; only then is a person asked.
8. `done` lists lines covered and lines left out with the reason. The gate passes a test task when its tests compile and fail as in step 6. They are published before the screen is built, are never in the screen worker's copy, and are then frozen (section 7.18 changes them). Inside a change the test writer commits them into the change copy, and they are published with the change.

## 7.8 A starting state

One state is one world: server data, phone, route, user, clock, network, device. Book lines name people the demo data does not have (the sample's tests use Anna; the typical demo parents are Sofia, Jonas and Femke), so a state adds its own rows.

```json
{
  "id": "SCR-007/date-moved-under-you",
  "for": ["T-113", "SCR-007.book.changed_meanwhile", "mode:open"],
  "base": "typical",
  "rows": {
    "Parent": [{"id": "parent-a", "name": "Anna", "move": "move-t"},
               {"id": "parent-s", "name": "Sofia", "move": "move-t"}],
    "Move": [{"id": "move-t", "old_city": "Hamburg", "new_city": "Leipzig",
              "moving_day": "2027-06-14", "parents": ["parent-a", "parent-s"]}],
    "Task": [{"id": "task-van", "move": "move-t", "title": "Order the van",
              "state": "open", "due_on": "2027-05-03", "doer": null, "booked": false}]
  },
  "phones": [{"user": "parent-a", "shared": "from_server", "opened_from": "SCR-006"}],
  "clock": {"server": "2027-04-20T08:00:00Z", "phone_skew_s": 0,
            "time_zone": "Europe/Berlin", "held": true},
  "network": {"online": true, "latency_ms": 0, "fail": []},
  "device": {"size": "small", "look": "light", "text_scale": 1.0, "permissions": {}}
}
```

Fields not named come from the base set and its generated defaults. `base` may be `typical`, `full`, `broken` or an "empty" recipe.

## 7.9 One full test, from the sample

Book line T-113: the page shows 3 May; the other parent has just moved the task to 17 May; Anna touches "Booked". No mark, a sentence, and the next touch marks 17 May.

```ts
// tests/SCR-007/screen.spec.ts  (written by the test writer; not in the builder's copy)
import { test, expect } from '../../runtime/testing';

// T-113 (SCR-007.t6, RUL-901, RUL-044)
test('T-113 Booked does not mark a date that was just moved', async ({ world }) => {
  await world.load('SCR-007/date-moved-under-you');
  const anna = await world.phone('parent-a');
  await anna.open('task_show', { task_id: 'task-van' });
  await expect(anna.id('SCR-007.title')).toHaveText('Order the van');
  await expect(anna.id('SCR-007.date_line')).toContainText('3 May');

  // The app clock is held, so Anna's page cannot refresh before she touches.
  await world.as('parent-s').call('changeTask', { task_id: 'task-van', move_id: 'move-t',
    save_key: 'sk-1', changed_fields: ['due_on'], due_on: '2027-05-17' });
  await anna.id('SCR-007.book').click();

  await expect(anna.id('SCR-007.book.changed_meanwhile')).toHaveText(
    'Sofia has just changed the date to 17 May. Touch “Booked” again if this day is fixed.');
  await expect(anna.id('SCR-007.booked_mark')).toHaveCount(0);
  await expect(anna.id('SCR-007.date_line')).toContainText('17 May');
  expect(await world.data('Task', 'task-van')).toMatchObject({ booked: false });

  await world.clock.advance(1100);   // the sheet: nothing for one second after a press
  await anna.id('SCR-007.book').click();

  await expect(anna.id('SCR-007.booked_mark')).toBeVisible();
  const base = { task_id: 'task-van', move_id: 'move-t', booked: true };
  await expect.poll(() => world.calls('setTaskBooked', 'parent-a')).toMatchObject([
    { values: { ...base, shown_due_on: '2027-05-03' }, result: 'changed_meanwhile' },
    { values: { ...base, shown_due_on: '2027-05-17' }, result: 'ok' },
  ]);
  expect(await world.data('Task', 'task-van')).toMatchObject({ booked: true, due_on: '2027-05-17' });
});
```

It fails on the placeholder at the first `title` line. It asserts the book's own words, not the app's formatting code, so a wrong date format fails. The kit's message line carries the failure's book ID as its `testID`.

## 7.10 Time, the call log, two users

**Two clocks. Do not mix them.**

| | The app's clock | Playwright's `page.clock` |
| --- | --- | --- |
| Owned by | the runtime and the app server | the browser test tool |
| Used for | every date, refresh, wait, toast, timed message | only a timer the runtime does not own |
| Moved by | `world.clock.advance` or `.set` | `page.clock` |
| Trap | a library with its own timer is not moved | it also fakes `requestAnimationFrame`, so animations stop ([docs](https://playwright.dev/docs/clock)) |

- A test never sleeps for a fixed time. It waits for a thing, or for the runtime's **idle** signal (no call in flight, no motion running).
- Server time and phone time can differ (`phone_skew_s`): the sample tests a phone 20 minutes ahead and 2 hours behind.
- Time zone and language are set on the browser too, or dates differ by machine.

**The call log.** The runtime records each call: order, app time, user, screen, name, values, result (`ok`, a code, or no answer), request ID. The server records what really happened. Tests read the log for "what did the button send" and the saved data for "what is true now".

**Two users.** One server, two browser contexts, so two phones with separate storage, each signed in as a demo user. When the other person needs no screen, `world.as(user).call(...)` acts for them. Their change appears after the clock passes the refresh time (5 seconds in the sample).

**Journey tests** seed once and carry data from step to step. They can:

- cross midnight ("Late since 14 May" appears);
- deliver a timed message, then tap it with the app open, closed or signed out;
- close the app and open it again with its storage kept;
- go offline, act, come back.

One journey of each group runs with **motion on**, so a screen stuck invisible is caught; each special moment is recorded for you to see.

When a journey test fails but both screens pass alone, the fault is in the **seam**. One fixer gets both screens under one lease.

## 7.11 What is covered, and what is not

The sample has 64 modes, 219 moments, 88 buttons and 106 failure codes. Code keeps one row for each, and each row has one of: **passed, failed, blocked, waiting, not run, stale, unsteady**.

| Thing | Rule |
| --- | --- |
| mode | needs a starting state; a missing one goes back to the test writer. A screen that reads nothing when it opens shows its modes only after a touch: there the writer is asked for a test, and a state named like the mode is refused. The same for a mode whose own words are what a writing button says once it worked ("Saved."): the code-made checks open no such world, and check the part is absent elsewhere |
| failure code | forced once by TC-07 |
| moment | covered if a typed check or a tagged line reaches it, else not run |
| book line | passed only if a test carrying its number passed |

## 7.12 Test IDs

A `testID` turns off view flattening ([docs](https://reactnative.dev/docs/view)), so it goes only on what a person uses or a test reads.

| Element | ID |
| --- | --- |
| screen root | `SCR-007` |
| button, input | `SCR-007.book` |
| part that shows data | `SCR-007.date_line` |
| message after a press | the failure's ID, or `SCR-007.book.done` |
| a moment with its own view | `SCR-007.m.load_failed` |
| repeated item | `SCR-006.done:task-1` (spec ID, colon, entity ID), never a list position |
| layout and decoration | none |

- Every kit part passes `testID` down. A kit test proves it (react-native-web renders it as `data-testid`). One generated file, `tests/generated/kit/kit.unit.test.tsx`, draws all parts: each file more loads React Native again.
- **On the web the screens behind stay in the page.** Every test lookup is scoped to the focused screen, and a jump is proven by which screen is in front, not by an ID existing somewhere.

## 7.13 Pictures and layout

**Taking the same picture twice:**

1. Two fixed sizes (small and large phone), fixed pixel ratio, safe-area insets set to a notched phone.
2. App clock held; time zone, language and data fixed.
3. Wait for fonts loaded, pictures loaded and the runtime idle.
4. Code checks run with reduced motion, so entry animations are at their end (journeys with motion on are in 7.10). Caret hidden.
5. No outside network: pictures are files served by the app server.
6. A long screen is captured by scrolling its own scroll area in steps; a full-page shot misses it.

**Code measures, in the page:**

| Fault | How it is found |
| --- | --- |
| overlap | boxes of texts and controls cross (sheets and toasts allowed) |
| covered or off screen | the element at the button's centre is not the button, also after scrolling |
| cut text | content wider or taller than its box; the sheet's `longest` value must show in full where it says "never shortened" |
| contrast | text against what is behind it, 4.5 to 1, 3 for large (settings) |
| blank | almost one colour, or no text and no picture |
| small target | under 44 by 44 points (setting) |
| broken picture | zero size, or a grey box where the data has a picture |
| wrong font | the text does not use a theme font |
| sideways scroll | the page is wider than the screen |

**Pictures never decide:** behaviour, calls, data or navigation; beauty; anything by pixel comparison with a stored "right" picture; phone-only things (real keyboard, native tabs, glass, haptics), because a web picture cannot show them ([look and tap](../analysis/research/look-and-tap.md)).

## 7.14 Trial builds

A **trial** is one copy, built as a one-off web export with source maps, served by itself with its own app server and data folder in `trial/<slot>/`. It is not a dev server, which could pass an old bundle. Trials serve `try`, `look`, rechecks, journey tests, and a `done` inside a change (a build of the change copy). Any other `done` uses the gate's build.

1. `try` may reuse the last export of a copy if nothing in it changed.
2. Each test, in a trial or in the gate, gets a fresh browser context and a full reset: store, clock, timed messages, message log and call log.
3. Slots are `trials.max` (to be measured; 1 or 2 on a 16 GB Mac is a guess).
4. Queue order: a build that a waiting worker needs goes first, then `try` and `look`, then rechecks and journeys. A newer request of a task replaces its queued one. A cancelled task's requests are dropped.
5. A long queue stops new screens (back-pressure, [chapter 4](04-conductor-and-parallel-work.md)).
6. A slot is reused only after its processes have really ended.
7. Code adds tests and starting states to a build from live (inside a change, from the change copy). They never enter a screen worker's copy.

**Unknown, to measure first:** export time, peak memory, whether linked `node_modules` work (`watchFolders`), and several bundlers at once. If an export is too slow, this whole layer changes.

The **gate** works on a batch ([chapter 4](04-conductor-and-parallel-work.md)): reset staging; apply each task as its own commit, with `Task-ID` and screen ID, holding only the files its own tools wrote or deleted (a recorded list) and the pictures code saved for it; run the generators if the model changed; types, rule and call tests, web build and start test once for the batch; every screen's checks and necessary tests; move live once; then committed, activated, verified, recorded, or `rolled_back`. Workers are told only of recorded commits. Phone bundles are built when a group is done.

## 7.15 Verification records and stale results

One line for each result in `state/verification.jsonl`:

```json
{"at":"2027-01-05T10:12:09Z","task":"tsk_01J9","screen":"SCR-007","layer":"gate",
 "item":"T-113","result":"pass","run":1,"ms":8400,"shared_revision":12,
 "fingerprint":{"screen_files":"9f2c","shared_imports":"41aa","route_files":"c07e",
   "handlers_rules_demo":"7d10","words_and_theme":"55b9",
   "tests_and_states":"e1d4","runtime_and_template":"1.2.0"}}
```

The handlers and demo data behind a screen's calls count although the app never imports them, because the result depends on them.

| A change to | Makes stale |
| --- | --- |
| the screen's files | that screen |
| a shared file it imports | each screen that imports it |
| the screen's route, layout or guard files | that screen |
| a handler, rule or demo data behind its calls | screens that make that call, and journeys through them |
| words or theme | screens that use them |
| a test or a starting state | that test |
| runtime or template version | everything |

A stale result is never shown as passed. Code re-runs stale ones after a shared change, at the end of a phase and before any preview is offered.

## 7.16 Unsteady tests

A test is **unsteady** when it passes and fails on the same fingerprint. Code then runs it `tests.reruns` times (to be measured). When more than three tests and more than a third of a run fail, the app is broken and not the tests: then only those with a guard below are run again. After three tests that waited in vain the rest of that run waits 2.5 seconds for a thing, not 5 or 10. A run of eight tests or more uses a second server when one is free.

| It guards | Result |
| --- | --- |
| money, permissions, saved data or duplicates | **blocks**, handled as a fault. It is often a real race, such as a double send |
| anything else | listed as unsteady, does not block, is not counted as passed |

No "run it until it is green". An unsteady typed check is a fault of the harness and is logged as one.

In a gate batch, a failing test is first **run again on the same build** and this rule applied, before the batch is split. Otherwise a flaky double-payment test could pass in both halves.

## 7.17 Faults and repair

**A fault** is: screen + check or test + file + symbol + error code. Line numbers are not part of it, so an edit above does not make it "new". The symbol is the enclosing function for a type or lint error, the ID or call an assertion is about for a test, and the top app frame (through the source map) for a crash. A **fault group** is the same code, file and symbol on any screen.

Faults also come from the running preview: **an error in `logs/app.jsonl` from the preview opens one** (requirements 12). A failed build of the Android preview app opens one too ([chapter 8](08-user-experience-and-changes.md)).

### The fault report

Code writes `logs/faults/flt_01J9.md`. The fixer starts here.

```
flt_01J9  group: assert.call_values / Screen.tsx / onBook
screen SCR-007   test T-113   book line SCR-007.t6, RUL-901
tries used 2 of 3     group attempts 2 of 5     shared revision 12
expected: setTaskBooked {booked: true, shown_due_on: "2027-05-17"}
got:      setTaskBooked {booked: true, shown_due_on: "2027-05-03"}
where:    frontend/screens/SCR-007/Screen.tsx, onBook
log:      (last 20 lines)   picture: shots/SCR-007/flt_01J9.png
last change: +12 -3 in Screen.tsx
try 1: reloaded on focus. try 2: kept the date in state. Both failed here.
sorted as: not yet
```

### Sorting, before try 3

Code first marks the easy ones: a state that will not build is **state**; a test naming an ID or call that is not on the sheet is **test**; an error in a shared file seen on two screens is **shared**. Otherwise the strong fixer chooses and must quote the book line.

| Verdict | What happens | Tries |
| --- | --- | --- |
| app | the fixer repairs the screen as try 3 | counted |
| test | the test writer corrects it; it must fail on the placeholder again | given back |
| starting state | the state is corrected | given back |
| book | you get one short question; the line is listed "not run: book unclear" until you answer | given back |

### Limits

1. A **try** is a failed `done`, not an edit. The count is saved before the try starts, and given back after a crash or a harness fault: those never cost a try.
2. 3 tries for one fault (`tries.per_fault`). Tries 1 and 2 are the worker's. Try 3 is the same task, copy and lease, with a new conversation of a strong model.
3. 5 attempts for one fault group across all tasks in a phase (`repairs.per_group`).
4. Cancels, provider outages, `cannot`, `did-not-run`, waiting tests and harness faults are not tries.
5. Turn and money caps are set **per role**. With time, phase and build caps they end a task that keeps making new faults.
6. More than `repair.placeholders_max` placeholders (to be measured) stops the phase and tells you.
7. A worker stopped at a cap without `done`: for a screen, code runs `check` once and, if it passes, puts it in the gate queue. A kit, rules, calls or data task is done only when code finds no stub left and every listed item changed.

**Shared faults stop new screens.** A fault that points into shared or kit files and shows on two screens stops new screens until the shared fixer of that area has fixed it. A kit, rules or call fault that survives its tries cannot be hidden by a placeholder: the phase stops and you are shown.

**Every stop offers a way out you can take:** try again, leave this screen as a placeholder, or stop. A shared part has no placeholder, so there it is try again or stop.

**Oscillation.** A shared part changed back to an earlier content, or a screen failing again after passing twice because of shared changes, **freezes that part**. The strong fixer gets all affected screens at once. If that fails, you are told.

### How a fault can end

| End | Meaning | You see |
| --- | --- | --- |
| fixed | a new pass with a new fingerprint | nothing |
| placeholder | the screen shows its title and one plain sentence; code keeps its way-out buttons, so the rest of the app is still reachable | the screen, the sentence, the report |
| degraded | the screen works with a named substitute, because a shared request was refused or timed out | a line in the report |
| blocked | nothing can be claimed: a check stays `did-not-run` after 2 retries, or versions changed | the reason |

Every final state of a task releases its lease. Journey tests through a placeholder are **blocked**, not failed. Your "try again" opens a new task with new tries, recorded as your order.

**A change you asked for never ends in a placeholder.** If it still fails after its tries, it is not published: the working version stays and you are told in plain words.

### One fault's life

```mermaid
flowchart TD
  F[check or test fails] --> K["fault key and group; write report"]
  K --> Q{shared file, two screens?}
  Q -- yes --> S["stop new screens; shared fixer"]
  Q -- no --> T1[try 1 and 2 by the worker]
  T1 -- pass --> OK[fixed]
  T1 -- fail --> SORT{"sort: app, test, state, book"}
  SORT -- test or state --> FIX["correct it; tries given back"] --> T1
  SORT -- book --> ASK["ask you; line listed not run"]
  SORT -- app --> T3[try 3 by strong fixer]
  T3 -- pass --> OK
  T3 -- fail --> C{can a placeholder stand in?}
  C -- yes --> PH["placeholder; go on"]
  C -- no --> STOP["stop phase; show you"]
  S -- pass --> OK
  S -- fail --> STOP
```

Many faults are repaired at once, each under its own lease, by screen and by group: [chapter 4](04-conductor-and-parallel-work.md).

## 7.18 Disputing a test

1. The builder cannot see or edit a test. From the book's line and the failure output, it calls `request` with "this test looks wrong", the line and why.
2. A strong worker that did not write the screen answers: change the test, keep it (with a reason), or ask you. Inside a change the request goes to the editor, and the test writer changes the test in the change copy. The judge may write the folder the disputed test lies in: the screen's, `tests/calls/<area>/`, `tests/rules/` or `tests/journeys/`. If the test is right and only the demo data lacks its rows, it says `starting data missing: <rows>` in `done.decisions`: the same request then goes to a shared fixer, who may write `shared/demo/`, and the asker waits for that. Not so for `tests/calls/`: these get the rows of the book and their own, never `shared/demo/`, so there the judge writes the rows into the test.
3. A changed test keeps its line number, must fail on the placeholder again, and makes old results stale. A judge that takes the test of a line out is refused (`error test_gone`).
4. Both versions are logged. A removed assertion is marked **weakened** and listed in the report.
5. A dispute is not a try. `task.disputes_max` (to be measured) stops endless ones. It counts the disputes in which the test stood; one that was right is given back, and `request.max` still limits all of them.

A way to complain, plus a ban on cheating, cut test gaming in one study ([lessons L37](../analysis/research/lessons.md)).

## 7.19 The reviewer

A strong model that sees pictures, from **another vendor** if you have one. One fresh conversation for each group. It uses `read` (the sheets and your reference pictures only), `look`, `tap`, `report`. **No code, no worker notes, no test results.** It comes after all code checks, so it spends nothing on faults code can find.

It gets liked and disliked reference pictures with a word on why (requirement 19) and always and never rules (a default set ships with the harness; yours replace it), the approved example screens, and the goal of each journey through its screens. It answers narrow questions, yes or no, with the place:

| # | Question |
| --- | --- |
| 1 | Does what the person came for fill at least half of the first view? (the book's own rule) |
| 2 | Is there one main action, and is it the easiest to see? |
| 3 | Is anything crowded, unbalanced or hard to read? |
| 4 | Does it look like the same app as the example screens? |
| 5 | Does it look like a template (default blue button, purple gradient, rows of equal cards)? |
| 6 | Do loading, empty and error views look designed? |
| 7 | Do the pictures fit one style and the subject? |
| 8 | Is anything there that the book did not ask for, or any text that sounds made up? |
| 9 | Could you finish the task? Where did you hesitate? |

Each finding has: question, screen, ID or area, picture, weight (**blocks the task, hurts, taste**). The fixer takes the first two and may refuse with a reason. At most 2 rounds (`review.rounds`). **The better version is kept:** if a review fix fails any check or adds a layout fault, it is thrown away.

After the groups, one more review looks at **all screens side by side**, because groups drift apart. Findings not fixed are listed in the preview report.

The findings never make a placeholder. Models flag many clean screens as faulty and miss real faults ([lessons L20 to L22](../analysis/research/lessons.md)).

## 7.20 Quality, from start to end

| When | What happens | Checked by |
| --- | --- | --- |
| inputs | each reference picture, font and asset has a licence line: may it go into apps made for others? No line, not used | code |
| art direction | navigation, layouts, shapes, fonts, colours, picture style, told what recent apps used | you, on the examples |
| theme and kit | locked before screens multiply; gallery of every part in every state | kit tests, reviewer |
| motion | exactly 4 named styles, each with its use, speed, curve and a **reduced-motion version**; the kit's screen frame applies them and the transitions | HR-23; a reduced-motion run; journeys with motion on |
| special moment | one for each main journey, written in the app model with screen, trigger and fallback | code: it exists and fires; **you** judge it, from a recording |
| loading, empty, error | kit views, never bare text | TC-10, question 6 |
| effects | each has a fallback for Android, slow phones and the web | HR-24; a run with effects off; a cheap Android by eye |
| demo data and pictures | same person, same name and photo everywhere; no grey boxes | code, reviewer |
| app details | name; a plain icon and splash image drawn by code (not the Expo default); language, currency, date format; country and currency asked once, at phase 0 | code |
| examples | 2 or 3 screens first; kit and examples run on one real phone; then your yes | you |

**Phone conditions.** Code runs, for every screen: small and large size, dark mode, long values, text at a larger scale, contrast, no internet, permission refused, slow loading. Keyboard open is imitated by a shorter screen. Each phone ability (share, copy, notifications, secure storage) has one file with a web stand-in, and tests check what was handed to it. **Real keyboard, gestures, system text size, permission pop-ups and smoothness are not checked until a phone run** (Maestro later; this Mac has no phone tools today). The kit and the example screens run on **one real phone before the other screens are built**, because a native crash passes every browser check; if that is not possible, the preview says "never run on a phone".

**Three apps of one category must differ:**

1. Code compares their app models on: navigation style, font pair, colour distance, corners and depth, motion styles, layout families of like screens, picture style. They must differ on `quality.look_axes_min` of these (to be measured).
2. Code lays home, detail and form of all three side by side.
3. The reviewer says whether they read as one template (advice).
4. **You decide.** A familiar tab bar is fine; different does not mean strange.

A small file of looks already used is kept across builds, so art direction can avoid them.

## 7.21 "Version one is done when" (requirement 22)

| Your words | Concrete check |
| --- | --- |
| a real book of 20 to 25 screens becomes an app | book accepted whole; 0 placeholders and 0 degraded screens on any journey (proposal) |
| every journey works | every journey test passes; the reviewer finishes each task; you tap through each once |
| five change wishes land correctly | five fixed wishes: a text, a colour, a new field, a changed rule, a removed or added screen. Each passes the same checks, stale results are re-run, and going back works |
| the backend keeps data after a restart | journey tests on PGlite, restart, data still there; one store contract test set on both stores |
| three apps of one category look different | section 7.20 |
| you, phone in hand, call it premium | only you; needs a phone build |

## 7.22 The honest preview report

Made by code from the verification records. Every preview comes with it. The numbers below are made up.

```
Box by Box, preview v3
Screens     20: 18 done, 1 placeholder (SCR-017 Invite), 1 degraded (SCR-006: list without swipe)
Tests       passed 171   failed 0   unsteady 2   blocked 9   not run 470 (of 652 book lines)
Typed       passed 1,204   not run 5 (book gap: not_in_move words)
Journeys    12 of 14 pass; FLW-003, FLW-004 blocked by SCR-017
Not checked motion feel, haptics, real keyboard, iPhone and Android behaviour
Phone       kit and example screens never run on a phone
Side by side 1 finding open: SCR-013 header sits higher than on the others
Weakened    1 test (T-098), see log          Exceptions  1 (HR-24, SCR-006)
Your call   2 book lines unclear (T-044, T-131)
Your minimum: not set yet (tests.min_pass_share)
```

"Passed" counts only fresh results. If the number is below your minimum, you are told before you look.

## 7.23 Ways a screen can pass and still be wrong

| It can | What catches it |
| --- | --- |
| show demo values typed into the code | TC-14, HR-18 |
| behave well only under test | HR-17, TC-14, journey tests |
| write the test's own values into the screen | tests not in the copy, HR-18 |
| pass a test while doing nothing | each action test fails on a shell |
| crash in native code on a phone | a run on one real phone |
| send the right call and ignore the answer | TC-07, TC-08 |
| show success before the server said yes | slow and failing calls in TC-07 |
| send twice | TC-06 |
| have a button that is covered, off screen or dead | 7.13, TC-15 |
| have extra buttons nobody asked for | TC-15, question 8 |
| work on first open only | TC-09, journey tests |
| miss another person's change | two-user journey tests |
| claim "nothing here" while loading | TC-10 |
| lose kept data when closed | close and reopen in journey tests |
| copy the example screen's layout | TC-02 reading order, question 4 |
| break with a long name or large text | 7.13 with `full` data |
| use a clock or time zone wrongly | skewed clocks, HR-12 |
| let rows move under the finger | a position check in the tagged test |
| work on the web and fail on a phone | HR-19, HR-20, phone bundles, then a real phone |
| pass a wrong test | the second model, disputing it, the sorter, your tapping. **Not fully caught** |
| miss a book line nobody tested | listed as not run. **Not caught** |
| look dull but break no rule | reviewer, you. **Code cannot catch this** |

## 7.24 Testing the harness itself

| Test | What it does |
| --- | --- |
| fake model | scripted replies: tool calls, errors, hangs, cut answers, `done` with calls after it. Scheduling, limits and counting run free |
| known-bad screens | one hand-written screen for each row of 7.23 that code claims to catch; the check must fail it |
| kill tests | kill during a task, a trial, while live is being moved, and after each of committed, activated, verified; recovery first restores live to its recorded commit; restart gives the same end state |
| waiting tests | a test whose subject is not built neither passes nor blocks |
| break each guard | edit outside the lease, change a test from a shell, add `eslint-disable`, reach outside the machine: each must be stopped |
| fingerprint tests | change each input kind alone; the right results turn stale |
| batch split | a batch with one bad task, and two tasks that fail only together: the faulty one is found, the others publish. A flaky test is run again on the same build first |
| runtime tests | clock, switches, stand-ins, call log, full reset, both stores; no model |
| tool text | each tool's exact answer to the model is compared |

**Experiments** are listed in the [pipeline](../analysis/pipeline.md#10-experiments-before-the-harness). For this chapter add these counts to experiments 0.5, 1 and 6: screens that pass but fail by hand; wrong tests; unsteady tests; false alarms of the reviewer; minutes and memory of `done` and the gate.
