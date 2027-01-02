# 3. The runtime, the app server, the stores and the backend

Names and fixed decisions: [00-decisions.md](00-decisions.md). Chapter map: [01](01-system-overview.md). **A proposal; nothing is built.** "§9" means section 9 of the [requirements](../requirements/OWNER-REQUIREMENTS.md). "The sample" is the 20-screen stand-in book [Box by Box](../../spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book/START.md): 46 calls, 10 shared values, 9 phone abilities, 15 messages.

## 3.1 The shape

```mermaid
flowchart LR
  subgraph APP[app on the phone or in the web preview]
    SC[screens] --> KIT[kit]
    SC --> RT[runtime]
  end
  RT -->|HTTP /api| WR[wrapper: user, input, one transaction, output]
  subgraph SRV[one server program]
    WR --> H[call handlers] --> RU[rules]
    H --> ST[(store: memory or PGlite)]
    H --> FK[fakes: mail, OTP, payment, push, social]
    TK[clock ticker] --> JOB[timed jobs] --> ST
  end
```

| Folder | Written by | When |
| --- | --- | --- |
| `runtime/` (app side, server frame, both stores, fakes, `testing`, demo panel) | by hand, once | before any build |
| `shared/generated/` (types, client, schemas, tables, route and state settings) | code | every change of the app model ([2](02-book-app-model-generators.md)) |
| `shared/rules/` (plain functions, no storage) | rules worker | phase 2a |
| `shared/calls/<area>/` (handlers, timed jobs), `shared/demo/` | calls and data workers | phase 2b |
| `backend/` | code, then backend workers | phase 7 |

1. A fault inside `runtime/` found during a build is a harness fault. It is fixed in the template, never patched in one build.
2. `runtime/capabilities.json` lists what the runtime can do: phone abilities, ways to sign in, message channels, file kinds. Intake compares the book with it and says what is missing **before** building.
3. The runtime has a version, part of every result's fingerprint. A newer template never changes a built app by itself; an upgrade is a change with all its checks.

### The template's pinned stack

Every library of requirement 20 is in the template, at an exact version in its lockfile. Where no version is written here, it is the one `expo install` picks for SDK 58, then pinned (not yet read).

| Part | Pinned |
| --- | --- |
| Base | Expo SDK 58, React Native 0.88, React 19.3, TypeScript strict, Expo Router with native tabs, our own development build (not Expo Go) |
| Build | Metro, Hermes V1, New Architecture, React Compiler, Bun or pnpm (one, to be chosen), EAS Build and EAS Update, or local builds |
| Design and components | Uniwind, our kit, HeroUI Native (base), react-native-reusables (gaps), copied pieces of Reacticx 0.2.0, Expo UI |
| Motion and effects | Reanimated 4, Gesture Handler 3, `@shopify/react-native-skia` 2.14.0, expo-mesh-gradient, expo-blur, expo-glass-effect, expo-haptics, Lottie |
| App parts | FlashList, **Victory Native 42.0.1** (not newer: from 43 it needs another Skia package), Lucide, expo-image, react-native-keyboard-controller, sonner-native, TrueSheet, react-native-maps, expo-camera, expo-image-picker |
| Data and forms | TanStack Query, Zustand, expo-sqlite, React Hook Form, Zod |
| Server | Node 24, TypeScript with tsx, Hono 5 (5.0.5 or later), Zod, PGlite, Drizzle ORM and migrations, sharp, pino |
| Checks | TypeScript, ESLint, Jest, Testing Library, Playwright, Vitest, Maestro |

Rive waits: its files are made by hand in its own editor, and Lottie covers ready-made animation.

## 3.2 The runtime, app side

### What a screen may import

| May | May not (lint error) |
| --- | --- |
| `@kit` (components and patterns by their book names, and the layout pieces) | `expo-router` (use `go`), `runtime/testing`, runtime insides |
| `@runtime` (its public list only) | `expo-*` phone modules; `Alert`, `Linking`, `Share` from React Native |
| theme values | React Native's view, text and press parts (`View`, `Text`, `Pressable`, `Touchable…`, `Button`) |
| `shared/generated` (not its server part), `shared/rules` | `shared/calls`, `shared/demo`, `backend/`, another screen's folder |
| own folder, `react`, `react-hook-form`, `zod` | `fetch`, `Date`, timers, `requestAnimationFrame`, storage APIs, `Math.random`, `console`, TanStack Query, Zustand |

A screen also never asks whether it is under test, never writes `shared.me` and never handles the sign-in itself ([house rules](07-verification-and-repair.md)). A practice screen is told its mode by the address (`useStandInMode`); a live build refuses that (check `BK-mode`).

Screens use only kit components and theme values (requirements 7). So the kit has the layout pieces (screen frame, row, column, text, press area); they come with the template, so even a placeholder is built from them.

The book promises screens fixed names, which exist only as printed text, not in `records.json`. The runtime exports exactly these: `server`, `shared`, `useShared`, `useLook`, `say`, `loadAgain`, `whenLoadAgain`, `openedFrom`, `useInternet`, `awaySince`, `onMessage`, `newMark`, `atNextStart`, `signInEnded`. Ours are added: `go`, `useCall`, `useAction`, `useLeaveGuard`, `ask`, `announce`, `tid`, `clock`, `format`, `phone`, `log`. A test compares the list with the book's text.

### Calls that never throw

```ts
type Result<T, C extends string> =
  | { ok: true;  value: T }
  | { ok: false; code: C;  value: ErrorValue }  // a named error
  | { ok: false; code: ''; value: null }        // no answer

const r = await server.addTask(values)
const { value, loadedAt, state, refreshing } = useCall(server.listTasks, { today })
```

1. A bug inside the client is caught, logged and returned as `failed`. So are an unknown code, a 500 and an answer that does not fit its schema.
2. `''` means: too late (10 seconds in the sample; a value in the app model), the connection broke, or the reply has not our envelope (a tunnel's warning page, a 502, a Wi-Fi login page).
3. An answer that arrives after we gave up is ignored.
4. A write is never sent again by itself (the book says so). A read may be tried once more.
5. TanStack Query runs with `retry: false` for writes and `networkMode: 'always'`. Its default `online` mode [pauses a write made offline](https://tanstack.com/query/latest/docs/framework/react/guides/network-mode) and sends it later. The book forbids that.
6. Each sign-in has a counter. An answer from before a sign-out or user switch is dropped, or the old user's data comes back.
7. `signed_out` ends the sign-in once for all waiting calls, and the book's signed-out behaviour runs. No answer signs nobody out.
8. Sign-in is a demo one (requirements 9, 20): the runtime keeps the demo user's ID on the phone and sends it with every call. A screen never handles it. There are no tokens, no refresh and no expiry.
9. A call gets the phone in when it is open to everybody, writes, is given no token and answers the person's ID, and also: it is named sign in, sign up or register, or it answers a token, or its button goes on to a signed-in screen. So a guest order signs nobody in.
9. Every answer carries the server's time, so the runtime knows how wrong the phone's clock is.
10. The client is generated from the same schemas as the server. This replaces Hono's typed client of §20, because the book's names and "never throws" need our own layer.

### Shared state

```ts
shared.task_draft.get()              // null when empty
shared.task_draft.set({ title })     // only the named fields change; null clears one
shared.task_draft.empty()
const draft = useShared('task_draft')
```

```json
{ "name": "task_draft", "keptIn": "phone", "owner": "user",
  "emptyOn": ["sign_out", "other_user", "account_deleted"], "reloadOn": [] }
```

| Setting | Choices |
| --- | --- |
| `keptIn` | memory (until closed), phone, secure, fixed |
| `owner` | user (dropped when another signs in), phone (survives sign-out, as `this_phone` and `invitation_link` in the sample) |
| `emptyOn` | sign_out, other_user, account_deleted, screen_left, app_closed, call_ok |
| `reloadOn` | app_open, online, foreground, every N minutes, call_ok |

Code fills what the book states simply. Much of it is prose ("until the code is used or has run out"); the rules worker writes those as small tested functions.

1. Stored values are read **before** any guard or screen runs, or a signed-in user sees the welcome screen flash.
2. Each stored value is checked against its schema on reading. A bad one is dropped alone and logged; a draft keeps the fields that still fit.
3. Saved at once, and flushed when the app goes to the background.
4. The storage key holds app ID, data set ID (see 3.7), phone slot and user.
5. In the web preview `?phone=2` is a second pretend phone with its own storage and `phone_id`, so two users sit side by side in one browser.
6. iOS may keep secure values [across uninstall](https://docs.expo.dev/versions/latest/sdk/securestore/). The first run clears them.

### Refresh and load again

1. `useCall` keeps the last good answer for each user, also across restarts, with `loadedAt`. "Could not load" and "No internet" lines need it.
2. A call the book marks `live` is asked again every 5 seconds, only while its screen is in front, the app is open and there is internet.
3. `loadAgain(call)` reloads everything that shows that call. After a successful write the client does it from the call's `reloads` list, and applies `empties`.
4. A read sent before a write must not overwrite what the write brought: it is cancelled or thrown away.
5. New data never overwrites a field the user has changed.
6. The kit's list moves rows up only a second after a touch removed one, and a touch on that spot does nothing until then (the book's rule, timed by the app clock).

### Sending once, and the message that follows

```ts
const done = useAction(server.markTaskDone, { id: 'SCR-006.done', about: task.id })
done.run(values)             // ignored while busy
done.busy; done.outcome
<Outcome of={done} />        // kit: the book's sentence for what happened
```

1. The lock is a plain flag set in the same tick as the press. React state is too slow: two taps in one frame both pass. One lock for each button and item, so task A does not lock task B.
2. `newMark()` stays the same for the same try. A new one is made after a clear answer or when the values change. A draft stores its mark, so it survives a restart.
3. Reloads, empties, shared writes and a jump the book wants happen even if the user has left the screen. Messages show only if it is still there.
4. **Every message carries its book ID as `testID`:** the button ID plus `.done`, `.<failure code>`, `.answer_lost`, `.no_internet` or `.not_1` (why it is grey), for example `SCR-007.book.changed_meanwhile`. A sentence carried to another screen keeps the ID. Where the book gives such a sentence only beside its button, intake makes it a word; for a lost answer and a crash there is a ready one.
5. `atNextStart(job)` stores data (call, values, mark), not a function. It belongs to one user, is dropped at sign-out and removed after a clear answer.
6. What to ask after a lost answer is screen behaviour (42 of 88 buttons in the sample say).

### Moving around

```ts
go.task_show({ task_id })
go.task_list({}, { first: true })          // nothing left behind it
go.task_show({ task_id }, { replace: true })
go.back()                                  // history, else the route's fallback screen
openedFrom()                               // route name | 'message' | 'link' | 'start'
useLeaveGuard(dirty, () => ask('task_write.asks'))
```

| Case | Rule |
| --- | --- |
| Sign-in and "not allowed" | a `gate(me, shared) -> screen or null` function in `shared/rules`; runs on every focus, not only on entry, because the browser's back button can return |
| Missing or wrong value | parsed by schema (the web gives text); then the book's `when_missing` |
| Outside link | a generated table; a `link.ts` in the screen folder may run first (sample: keep `link_key`, then check sign-in) |
| Link or message while a form is open | opens on top; the form stays |
| Back guard | [`usePreventRemove`](https://docs.expo.dev/router/advanced/prevent-screen-removal/) from Expo Router (SDK 58): Android back, swipe, web |
| The same jump twice during a transition | ignored |
| Redirects that go in a circle | stopped after three, error screen, fault |
| A hand-written path; more than 5 tabs | lint error; refused by the generator |

### Phone abilities: one file each, each with a web stand-in

```ts
phone.photos.status()   // 'not_asked' | 'granted' | 'denied' | 'blocked' | 'unavailable'
phone.photos.ask()
phone.photos.pick()
```

| Ability | On the phone | Web stand-in and traps |
| --- | --- | --- |
| Secure storage | expo-secure-store | [no web](https://docs.expo.dev/versions/latest/sdk/securestore/): browser storage, preview only |
| Kept data | expo-sqlite key-value | browser storage (SQLite on web needs special headers) |
| Connection, links | expo-network, expo-linking | browser online flag and a switch; the address bar |
| Messages | expo-notifications | inbox and demo panel |
| Share | React Native Share | may be missing: show the text with "Copy". On Android it cannot tell shared from cancelled (React Native docs, not re-checked) |
| Clipboard, email app | expo-clipboard, a mail link | clipboard needs https or localhost; with no mail app, show the address |
| Camera, photos, location | Expo modules | a demo picture or a file; a fixed demo place |
| Maps | react-native-maps | no web: a drawn placeholder with the places listed. Android needs a Google key |
| Haptics | expo-haptics | nothing |
| "Are you sure?" | `ask()`, a kit sheet | React Native's `Alert.alert` does nothing on web |

Permissions are asked only when the book says, after a touch, never at start. Status is read again on returning to the app. `blocked` offers the system settings.

### Internet, time away, messages

- `useInternet()` is the phone's network. An unreachable computer is different: calls end with `''`, and the preview says "Cannot reach your computer".
- What offline looks like comes from the book (grey buttons, one line). The kit button takes a `blocked` reason. Nothing is queued.
- `awaySince(moment)`: the runtime records the spans out of sight. If the app was closed since, the answer is endless.
- `onMessage(handler)`: the open app asks its inbox every 5 seconds, delivers each message once, and returns a function that stops it. A tapped message opens what holds **now**, with `openedFrom() = 'message'`.
- A closed app gets nothing in the preview. The demo panel plays that case.

### The clock is the only source of time

```ts
clock.now(); clock.serverNow(); clock.today()      // plain date in the phone's zone
clock.after(ms, fn); clock.every(ms, fn); useToday()
```

1. **Every timer the app owns runs on this clock:** refresh, the 10-second limit, toasts, waits, countdowns, delayed answers, server jobs.
2. It runs in two ways. **Running:** real time plus an offset (preview). **Held:** it moves only when told (tests, pictures). `hold`, `release`, `set`, `advance`; app and server move together.
3. `advance` goes from one due timer to the next and waits for idle between them, so a refresh finishes before the next one fires.
4. The phone's clock can be set wrong on purpose (`phone_skew_s`).
5. A moment is UTC text to the second. A plain date (`2027-06-14`) is **never** turned into a date-and-time, or it shows as the 13th in some zones.
6. `useToday()` redraws at midnight.
7. Demo dates are stored relative to a story day and moved to today at seeding, so the demo never looks old. Tests give a fixed day.

### The "app is idle" signal

`await __mde.idle()` in the app; `world.idle()` in tests covers app **and** server. Idle means all of:

| Must be over | How the runtime knows |
| --- | --- |
| calls in flight, storage writes | counted by the client and the storage layer |
| screen changes and kit motion | each kit motion helper reports start and end; endless loops (a shimmer) do not count |
| fonts and pictures on screen | load events |
| server writes, running jobs, deliveries | `/__test/idle` |

A call parked by a test delay on a held clock does not count, in the app and on the server: moving the clock waits for idle first, and only the clock ends the delay. A delay stays below the call's time limit, or the app gives up before the answer (the test check says so). A test waits for the loading view instead. If idle never comes, the error lists what was still busy. So motion written outside the kit helpers is a fault.

### Words, money, dates

1. `say(key, values)` reads `words/<lang>.json`. A value not yet known gives nothing, never "{day}" (book rule), and a fault. 10 of 133 placeholders in the sample have no data behind them.
2. Values are put in once. A user's text with braces stays as typed.
3. "1 task, 3 tasks" needs plural forms. Hermes [has no `Intl.PluralRules`](https://formatjs.github.io/docs/polyfills/intl-pluralrules), so the template carries the polyfill for the app's languages.
4. `format.money({ amount, currency })`: whole number of the smallest unit. The decimals come from the currency (0 for yen, 3 for some dinars).
5. `format.day`, `moment`, `time` use the app's language, not the phone's. The book's style ("year only if not this year") is one file in `shared/rules`.
6. Hermes uses [the phone's own formatting](https://github.com/facebook/hermes/blob/main/doc/IntlAPIs.md), which differs from the browser. Exact strings are compared on web only.
7. Lengths are counted in code points by one function for app, server and database. Typed text is normalised (NFC) before it is compared or stored.

### Look, accessibility, effects, long lists

| Topic | What runtime and kit do |
| --- | --- |
| `useLook()` | `{colour, letters, space, corner, motion}` by the look's names; light or dark as the phone is set |
| Dark mode | every colour from the theme; status bar, splash and pictures follow |
| Motion and transitions | the kit's screen frame applies the app's motion styles and transitions to every screen, so no screen has to |
| Text size | follows the phone up to the largest; no cap, no fixed height on text, side by side becomes stacked. The web has no system text size: a switch scales kit text. Real proof needs a phone |
| Screen reader | heading first; `announce()` after a change (web: live region); focus to the first wrong field; marks are words, not only colour; a button names its item (`about=`); a grey button says why |
| Touch, direction | targets at least 44 pt; only start/end styles, never left/right, so right-to-left languages work |
| Reduced motion | kit motion reads the setting; each of the 4 styles has a still form |
| Effects | `effects.level`: full, light or none (slow phone; a switch). The browser draws gradients and blur (D-499); glass is plain on Android. Every effect has a fallback; a switch forces `none` so fallbacks are seen |
| Skia on web | its engine is loaded before first use; fallback until then |
| Keyboard, safe areas | handled by the kit's screen frame, never by a screen |
| Long lists | kit list on FlashList: key is the entity ID; first load, empty, next page, failed page; next page asked once; scroll place kept on back. Rows off screen do not exist, so the test driver scrolls with `__mde.scrollTo(testID)` |

### Safety nets

- **testID:** `tid('SCR-006.done', task.id)` gives `SCR-006.done:<task ID>`. Only on things a person uses or a test reads; the full ID list is in [7.12](07-verification-and-repair.md#712-test-ids). Kit parts pass it down (web: `data-testid`).
- **Error boundaries:** one for each route, one around the root: "Try again" and back; screen, file and stack are logged. Boundaries do not catch errors in touch handlers or promises, so global handlers do, and any one fails a test.
- **Placeholder screen:** the route's title, one plain sentence, working back and tabs, its way-out buttons made by code, marked so checks and reviewer know. Links to it still land.
- **Log lines reach the server.** The app sends its own lines (presses, errors, calls with no answer) to `POST /_log`, which writes them into `logs/app.jsonl`. Lines that cannot be sent go with the next send (proposal). An error there from the preview opens a [fault](07-verification-and-repair.md#717-faults-and-repair).

## 3.3 Preview and test only: switches, `runtime/testing`, call log

One switch object `__mde` on web, the same through a test link on the phone, and `/__test/*` on the server.

| Switch | Does |
| --- | --- |
| starting state | data set, phone storage, route, values, user, clock |
| clock | set, advance, hold, release |
| a call | fail with a code; delay; save then lose the answer (both as broken and as too late) |
| network and sign-in | no internet, server unreachable, session ended (the server answers `signed_out`: a test switch, not a token system) |
| look and phone | screen size, large text, dark, reduced motion, effects none, permission result, a message arrives, to background |

**Demo panel:** the codes, links and messages that would arrive; open each with the app closed, open or signed out; switch user; move the clock; reset data (asks first). It is hidden in trials and screenshots.

**`runtime/testing`** is what a test file imports. No worker can edit it.

| It gives | Does |
| --- | --- |
| `test`, `expect`, `world` | Playwright's, plus one world for each test |
| `world.load(state)` | full reset (store, clock, jobs, message log, call log, phone storage), then builds the [starting state](07-verification-and-repair.md#78-a-starting-state) |
| `world.phone(user)` | own browser context: `open(route, values)`, `id(testID)` looked up in the front screen only, close and open again with storage kept |
| `world.as(user).call(name, values)` | the other person acts with no screen |
| `world.data(table, id)`, `world.calls(name, user)` | what is saved now; what the app sent and what came back |
| `world.clock`, `world.idle()`, `world.fail(...)`, `world.messages()` | the clock, waiting, forced failures, what was "sent" |

1. State rows go through the same store checks as app writes, so an impossible state fails at load. They may bring their own IDs (`task-van`); nothing may read meaning into an ID.
2. One world at a time for each server. If the gate's test run is too slow, the server could later hold several in memory.

**Call log.** Order, app time, user, screen ID, element ID, request ID, call, values (codes, passwords and link keys blanked), result (`ok`, a code, `no_answer`), time, and `by`: a press, a refresh, or the runtime itself. So tests skip refreshes, and "opening a screen writes nothing" is not broken by device sign-up.

A production build has the flag off. A test proves that panel, switches and `/__test` are absent from the bundle and the server.

## 3.4 Testing the runtime without any model

| Test | What |
| --- | --- |
| Unit (Jest for app, Vitest for server) | one test for each numbered rule here; idle and the held clock first, because all screen tests stand on them |
| Reference app | a tiny hand-made book and app in the harness project: 3 screens, 2 users, every capability; run with Playwright through `runtime/testing` |
| Store contract | section 3.6, on both stores |
| Real Postgres, once for each template release | the same set with many connections, to catch what PGlite hides |
| Fault runs | kill during a save; kill between commit and answer; double tap; clock jumps; summer-time change |
| Production mode; book names | preview parts absent; export list against the book's text |
| Phone | a short Maestro run on a simulator (this Mac cannot yet) |

This is step 0 of the [pipeline](../analysis/pipeline.md): no model, no harness, and probably the largest hand-made piece. The hand test (experiment 0.5) does not wait for it: it uses a thin hand-written stand-in for the few runtime names its three screens need.

## 3.5 The app server

Node 24, Hono 5, Zod (§20). Pin Hono at 5.0.5 or later (security fixes reported in December 2026; check when the template is made). Settings come from the environment: `MDE_STORE=memory|pg`, `MDE_MODE=preview|test|production`, port, data folder. An `.env` file is never needed for the demo (§13).

**Addresses:** `/api/<book path>`, `/files/<id>`, `/_health`, `/_log` (the app's log lines), `/` (the web export), and outside production `/__test`, `/__demo`, `/debug` (this computer only). The `/api` prefix is required: the sample has a screen at `/tasks` and a call `GET /tasks`. One origin means the web preview needs no address setting and no cross-origin rules.

```ts
export default handle('markTaskDone', async ({ input, me, tx, now, fail }) => {
  const parent = await tx.get('Parent', me.userId)
  const task = await tx.get('Task', input.task_id)
  if (!task || task.move !== parent?.move || task.state === 'deleted') return fail('not_found')
  if (task.state === 'done') return { task }          // sent twice: nothing changes
  return { task: await tx.change('Task', task.id, { state: 'done', done_at: now }) }
})
```

The wrapper, the same for every call:

1. Read the request IDs; check the input (`not_valid` names the field).
2. Find `me` from the demo user ID sent with the call, never from the body; check sign-in and role.
3. Open **one** transaction. A `GET` is read-only and a write inside it throws.
4. If the call has a key and a stored answer, return that answer.
5. Run the handler, then check its output against the schema inside the transaction, so a bad answer saves nothing.
6. Store the answer under the key and an activity row; commit and save.
7. Send the outbox; answer with the envelope and the server's time.

```json
{ "ok": false, "code": "tasks_full", "value": null, "requestId": "req_..." }
```

Request headers: demo user ID, tap ID, request ID, phone ID, screen ID, element ID, app version.

| Code | Status |
| --- | --- |
| `signed_out`, `wrong_sign_in` | 401 |
| `not_allowed`; `not_found` | 403; 404 |
| `changed_meanwhile`, `already_exists`, a call's own codes | 409 |
| `not_valid`; `too_many_tries` (says how long to wait) | 422; 429 |
| anything unexpected: `failed`, nothing saved | 500 |

**Handler rules (lint and tests):**

1. No network, timer, random number or other call inside. Only the transaction, the fakes and the rules.
2. A failure undoes all writes, except with `fail(code, value, { keep: true })`: a wrong sign-in code must still count the try.
3. Every read is limited to what `me` may see; another family's box is `not_found`. Each call gets a two-user test.
4. A client that hangs up does not stop the handler. It finishes and commits.

**Demo users and sign-in.** Signing in is picking or creating a demo user, and only its ID is sent with each call. The book's own sign-in screens work against the fake: a code shows in the panel, tests read it from the outbox (so there is no magic code), and success gives back the ID. "Switch user" is `/__demo/sign-in-as`. Sign-out drops the ID on this phone. There is no sessions table, token, refresh or expiry; "session ended" is a test switch. Demo users come from the demo data, with the same name and photo everywhere (§9). Real login comes later.

**Sent twice and lost answers.** Each write declares its kind in the app model:

| Kind | In the sample | Server does |
| --- | --- | --- |
| Key | `save_key`, `send_id` | `_once` table by call, user and key. The same key gives the first answer **even with other words** (the book says so). Two at the same moment: the unique key makes one wait, then answer the same |
| State tells | done, "booked = true" | already so: yes, nothing changes |
| Delete | delete task | already gone: yes |

A generated test sends each write twice and compares the rows. Stored answers do not expire in the preview, because drafts can live for days.

**Live refresh** is polling only (§13). No sockets.

**Timed work.** A `_jobs` table: unique key, due time, payload. A ticker reads the app clock. Each job runs in its own transaction and checks its conditions **at send time** (switch on, task still open). Quiet hours and "9 o'clock" use the phone's time zone by name; a time skipped by summer time moves on, a doubled one counts once. After a restart or a clock jump, overdue jobs run in due order, a limited number per tick.

**Files and pictures.**

1. `POST /api/uploads` with size and type limits. `sharp` turns pictures upright, strips location data and makes the sizes. The picker is asked for JPEG (guess: the ready-built `sharp` cannot read iPhone HEIC).
2. Stored as `data/<version>/files/<id>`, never under the user's file name. The same key makes one file.
3. The address is built when answering, from the request's host, and never stored: the computer's address changes.
4. Demo pictures ship in `shared/demo/` and are served the same way, never from a made-up web address.
5. File addresses are hard to guess but not protected. That is for later (§21).

**Fakes, one file each** (`runtime/server/services/`, §9):

| File | Demo does | Test switches |
| --- | --- | --- |
| `mail`, `sms` | write to the outbox | refuse the hand-over: then the code is not stored (book rule) |
| `otp` | make a code, show it in the panel | limits are the call's rules |
| `social` | pick a pretend account | cancel |
| `payment` | a real order row marked demo, one charge for each key | decline, no answer, slow |
| `push` | inbox and panel; pretend device token | phone refuses messages |

Each has `accept()` inside the transaction (may fail) and `deliver()` after commit. A real service later replaces the file by a setting, never by itself. Production mode refuses demo sign-in.

**Logs (§15).** pino writes `logs/app.jsonl`, one line for each call or error, with tap and request IDs and blanked secrets; the app's own lines, received at `/_log`, go into the same file; trials write their own file. The store writes the activity table (who, what, before, after) in the same transaction. Fields and the `/debug` page: [chapter 8](08-user-experience-and-changes.md).

## 3.6 The store contract

Handlers never see a database. They see this:

```ts
interface Store { read<T>(fn: (tx: Read) => Promise<T>): Promise<T>
                  write<T>(fn: (tx: Tx) => Promise<T>): Promise<T> }
interface Read  { get(t, id); find(t, where); list(t, {where, order, limit, after}); count(t, where); max(t, field, where) }
interface Tx extends Read { lock(t, id); add(t, values); change(t, id, patch); remove(t, id) }
```

| # | Guarantee |
| --- | --- |
| 1 Order | every list has an order, ties broken by ID, missing values last in both directions. Text sorts by code point on a stored folded key made by one function, not by database collation |
| 2 Paging | a cursor holds sort values and ID; no offsets. A row present for the whole walk is seen at least once; if its sort value changes mid-walk it may repeat, and the app drops it by ID. A cursor with another sort or filter is `not_valid`. "All rows" only where the model has a hard limit (sample: 300 tasks) |
| 3 Missing and empty | absent in a patch means keep; `null` means no value; `""` and `[]` are values. A list is never `null`. Same rule in API, store and `shared.set` |
| 4 Unique | checked at each write; may span fields and only some rows ("one open invitation per move"). Rules on case and spaces work through a stored normalised field |
| 5 References | checked at commit in both stores (Postgres: deferrable constraints, custom SQL), because Parent and Move point at each other. Each declares refuse, delete too, or clear. "Deleted" as a state keeps the row |
| 6 Atomic | rows, outbox, jobs and stored answer commit together or not at all. A caught "not unique" leaves the transaction usable (Postgres needs a savepoint around each write) |
| 7 Two writes at once | every read-then-write is inside one `write`. Count-then-add and "next number" lock the parent first; unique keys are the second net. The store may run `fn` again after a clash, so `fn` has no outside effects |
| 8 Lost answer | commit before answering; the stored answer is inside the commit |
| 9 Money and numbers | whole numbers of the smallest unit with a currency code; no floating point; other decimals as scaled whole numbers |
| 10 Times | moment (UTC, `2027-01-05T18:40:00Z`, fractions cut), date, clock time and zone name are separate types; both stores give back the same text |
| 11 Strict | returned rows are copies. A write naming an unknown field, a wrong type or an unknown choice is refused. Fields a newer version stored are kept untouched by older code |
| 12 Durable | when `write` returns, killing the process loses nothing |

**One test set, both stores,** run for the template and again with each app's tables:

| Case | Expected |
| --- | --- |
| two people book the last place at the same moment | one yes, one `full` |
| the same key twice at once | one row, same answer |
| two new boxes at once; delete number 3, add one | different numbers; 3 is never reused |
| two parents choose "Anna" and "anna" | one gets `name_taken` |
| delete then change; delete twice | `not_found`; yes |
| 25 rows in the same second, rows added while paging | none lost, none twice |
| failure after three writes | no row, no mail, no job |
| catch a "not unique", write something else, commit | works |
| patch absent, `null`, `""` | three different results |
| dates and moments in zones -11 and +14 | the same text |
| emoji and accented names: length, order, unique | the same |
| change a returned row without `change` | stored row unchanged |
| kill after commit, before answer; repeat | same answer |

## 3.7 The memory store

- Tables in memory. One writer at a time; a write works on a copy of what it touches; readers see the last commit.
- After every commit and before the answer: write a temporary file, flush, rename over `store.json`, keep the one before as `store.prev.json`. Writes that commit during a save share the next save.
- A lock file allows one process for each data folder.
- The file holds: app ID, shape version, app version, data set ID, clock offset, checksum, tables, stored answers, jobs, outbox.
- On start: if the file is bad, use the previous one and say so. If both are bad, **stop**; never overwrite what could not be read.
- It rewrites the whole file for each write. Fine for demo sizes (guess, to be measured).

**Shape versions and upgrades**

1. The shape version is a whole number in the app model. It rises when stored data changes.
2. Upgrades **add**: a new field is optional or has a default, old fields stay. So older code can still read newer data.
3. Each rise has one upgrade step, kept in `shared/upgrades/` ([chapter 8](08-user-experience-and-changes.md)). Code writes the simple ones; the editor writes the rest, tested on a file saved by the version before.
4. At publish: pause writes, copy the **current** data, upgrade the copy, check every row, start the new version on it. Writes stay paused until the publication is `verified`, so a rollback loses nothing the user typed. Any failure keeps the old version and data.
5. Each app version keeps its own `data/<version>/`.
6. Going back asks: keep what was added (old code ignores new fields), or return to that day's data with the newer data kept aside. Never silent.
7. The start test on the running preview works on a copy, or opening pages could write into the user's data.
8. After a reset or restore the data set ID changes, and phones drop what they cached from the server.
9. Rows of a thing this version does not have (removed, or a newer version's) stay in the file. An upgrade step that works on such rows and leaves them there, or a new thing that takes their fields without them, stops the start; a step says `leaves: ['Thing']` for rows meant to stay behind. A rename that also drops a field and moves nothing is not caught. The file's head lists what was kept unknown (`unknown`).
10. The move to the database leaves such rows, fields and choices in the file and says so. A state gets its start state; any other required value is never guessed, and the move stops and names it.

**Carrying the user's own data forward**

- Each row knows if it is `demo` or `user`. A write by any call makes it `user`. A deleted demo row leaves a marker.
- New demo data replaces only untouched demo rows, never brings back a deleted one, and keeps a demo row that a user row points to. In a clash the user's row wins, and the dropped row is listed.
- Nothing of the user's is reset without asking.

## 3.8 PGlite and Drizzle

| Topic | Design |
| --- | --- |
| One connection | only the server process opens the data folder. Another program needs a real Postgres server |
| One transaction at a time | never query the database outside `tx` while inside it: it waits for itself (expected from a single connection; test it) |
| What this hides | lost updates, missing locks, deadlocks, clash retries, pool limits. So the lock rule stands and the real-Postgres run exists |
| Schema | generated from the app model into `backend/generated/`: text IDs, `timestamptz` turned into the contract's text on reading, choices as text with a check, many-references as link tables |
| Migrations | `drizzle-kit generate`, committed, never edited once applied. It asks a question when a change might be a rename, and unattended it [hangs or exits](https://github.com/drizzle-team/drizzle-orm/issues/5307), by version. Run it with a time limit; write renames as custom migrations from the change log |
| Destructive change | dropping a column or table that holds user data is asked first. Copy the data folder before every migration; on failure restore it and keep the old version |
| Seeding | the same `shared/demo/`, through the same store |
| Test copies | seed once, then clone or load a dump for each test. Start time and memory are unpublished: experiment 1 measures them. Fallback: one database for each test file, emptied between tests |
| Shutdown and place | close cleanly on stop; try a hard kill in the experiments. Keep data out of synced folders (iCloud Desktop, Dropbox) |

## 3.9 Phase 7: the backend and the join

Input: the approved frontend and `shared/`, app model included; the book only where they are silent (§13). The server, sign-in, files, refresh and timed jobs have run since the first preview, so this phase is small.

| Step | Who |
| --- | --- |
| Tables, first migration, indexes on filtered fields | code |
| The database store | already in the runtime |
| Move the preview's data: one transaction, IDs kept, stored answers, jobs and files included; row counts and sums compared; the old file kept (§9) | code |
| What only a database needs: constraints as a second net, indexes found by tests, under `backend/` | backend workers, one for each area |
| One API test for each rule that matters (§14) | test writer |
| **The one switch:** `MDE_STORE=pg`. Nothing in the app changes | code |
| Contract set and call tests on both stores; the same journeys; restart (clean and killed) and read what was saved | code |

1. Backend workers **add**; they never rewrite handlers, rules, screens or generated files.
   As built: code writes the tables at the join, after the workers, so a worker does not have them (a repair of the join does). Only `backend/<area>/indexes.json` is loaded; there is no folder for real services yet.
2. A fault in those found here goes through the normal gate as a fix, is logged, and the screens it touches are checked again (§12).
3. Typical faults: a missing lock, reliance on an order memory happened to give, missing against `null`, a shifted date, polls queueing behind writes.
4. A journey without a test, or over a placeholder, does not stop the join: it is recorded as not run, and the chat says which are not proven on the database. Every other proof must still pass, and a journey that has a test must run.
5. If the join still fails after its tries, the preview stays on the memory store and says so. Switching back does not bring database writes with it, so it asks first.

**"No bigger than needed":** one table for each thing, one route for each book call, an index only where a handler filters or sorts. No new calls, admin panel, queue, cache, sockets, sign-in company, search engine or Docker.

## 3.10 Preview processes and the phone

The process manager starts everything ([4](04-conductor-and-parallel-work.md)); what the user sees is in [8](08-user-experience-and-changes.md).

| Process | Notes |
| --- | --- |
| Preview server | web export plus `/api`. `/_health` reports app and shape version; "activated" is read from it |
| Trial slot | its own server, port and seeded data ([7](07-verification-and-repair.md)) |
| Bundler for a phone development build | Metro; never with `CI=1`, which turns watching off |

1. **Address.** `EXPO_PUBLIC_API_URL` is fixed into the bundle at build time, but the computer's address changes. Preview builds also accept it at run time, from the QR code.
2. **Same Wi-Fi.** The server listens beyond this computer only while phone preview is on. Guest Wi-Fi may separate devices; the Mac's firewall may ask; a sleeping computer answers nothing.
3. **Plain http.** Android release builds reportedly block it, so the preview profile must allow it. iOS needs the [local networking setting](https://developer.apple.com/documentation/bundleresources/information-property-list/nsapptransportsecurity/nsallowslocalnetworking) and a local network permission text. Check both on the first build.
4. **Tunnel.** It gives https but puts the demo on the internet. Every non-local request then needs a preview key from the QR code, and `/__test` is never served there.
5. **Native changes** (a new library, permission text, icon, splash, link scheme) need a new phone build; a reload cannot add them. A native fingerprint tells the harness when (Expo's fingerprint tool, not tried). The template already holds every allowed native library; another is asked of the **operator**, never of the app's user. The build of the Android preview app is a step of [chapter 8](08-user-experience-and-changes.md).
6. A publish while a page is open: the old app version is told "updated" and the web reloads on the same screen, or shows a banner if a form holds unsent text. A phone build says "update the app".

## 3.11 Later: many customers

| Now | Later |
| --- | --- |
| one folder and one server for each app | one container for each app |
| PGlite | a Postgres server, when a second process or the load needs it |
| files in a folder | object storage behind the same calls |
| fakes | real login, OTP, payment and push from templates, one file each (§9) |

Handlers, rules, the store contract and the app stay. **Do not build now:** tables shared by customers, queues, sockets, several server copies, a secrets manager, monitoring services, versioned APIs.

## 3.12 Not checked

- PGlite start time, memory and survival of a hard kill.
- Whether the idle signal can see every motion on web and phone.
- `sharp` with HEIC, Android share results, the fingerprint tool, plain http on real phones.
- The versions of the stack table where none is written, and that all those libraries build together.
- The 5-second refresh and 10-second limit come from the sample; they are app model values, not constants.
