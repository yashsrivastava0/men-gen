# Lane 2: the second night session on the harness

Started 2026-12-30 (UTC), Linux cloud machine, no key, no real model. Branch `claude/trusting-mccarthy-dcebw5`, from `main` at `419ab4b`.

The other session has phases 3, 4 and 5 (screens open, one whole build, changes) and the second sample app. This one has what is not written yet: the D table and the list above it on [START-HERE](START-HERE.md), the missing worker skills, and what a comparison of the [requirements](../requirements/OWNER-REQUIREMENTS.md) with the code finds. This page replaces edits to STATUS, MORNING, PROGRESS and DECISIONS for this session.

## Green at the start

`pnpm check`: types clean, 0 layer problems, 772 unit tests passed, 33 skipped.

## Written and proven

"Proven" means: a test that fails on the code before and passes after, on this machine, with no real model and no phone.

| Item | What | Proof | Commit |
| --- | --- | --- | --- |
| D1 | A fix task gets the text of its faults and findings | `context/fault-text`, `conductor/handed-to-worker` | `9b2a418` |
| D2 | Errors of the running preview open faults; preview1, 6 and preview2 repair | `gate/preview-errors`, `conductor/preview-repair` | `9b2a418` |
| D3 | The third-try page is set on the third try | `conductor/handed-to-worker` | `9b2a418` |
| D4 | `brief.strong` and `brief.stop_first` are obeyed; one task for one oscillating file | `conductor/strong-and-frozen` | `9b2a418` |
| D11 | The art director is given the looks of recent builds | `context/recent-looks` | `9b2a418` |
| D13 | A restarted fixer or editor goes on in its saved conversation | `conductor/replay-after-restart` | `9b2a418` |
| Item 1 | A generated app type-checks once rules are written; plural words by their plain key (the other session fixed both too: theirs are kept); the runner calls `prepareArguments` | `generators-app/generated-types`, `runner/prepare` | `d9cdb4d` |
| D9 | One journey of each screen group runs with motion on and is recorded | `trial/motion` (small fixture app) | `d9cdb4d` |
| Item 4 | `try`, `tap`, `logs` have tests on a real server and browser; three faults in `tap` and `logs` fixed. The Pexels key in `.env` was already read | `tools/trial-real` | `d9cdb4d` |
| D5 | A test writer may not skip a money, permission, no-server-call or worked-out line | `checks/needed-tests` | `77aae23` |
| D7 | A second model compares money, permission and saved-data tests with the book | `gate/compare` | `77aae23` |
| D14 | The shared fixer makes one commit for each request and drops only the failing one | `gate/requests` | `77aae23` |
| D15 | A child process group is stopped above half the machine's memory (2 to 8 GB) | `workspace/memory` | `77aae23` |
| Item 2 | Already written before this session: a dead preview server is restarted (`trial/serve.ts`) | its own test | |
| Item 3 | The kit's gallery is reviewed; a changed builder or book pauses the build (`resume --move-over`); a Mac is kept awake; cancel and restore fixed | `conductor/gallery-review`, `builder-changed`, `sleep-held`, `cancel-restore-look`, `cli/move-over` | `dd7b451` |
| D16 (part) | `cache.anchor_picture` is read | `context/anchor-picture` | `dd7b451` |
| Items 6, 8 | TrueSheet and sonner on a phone; calendar, biometrics, keep-awake; a QR code; a tapped element names its file; the phone app gets the server's address | `base/phone-parts` (9 Jest cases), `runtime-app/phone-web`, `phone/qr`, `phone/server-address`, `web/element-file` | `5af35c8` |
| Skills (D17 part, R11) | layout, depth, pictures, journeys, joining, each loaded by the roles that need it | `skills/needed-skills` | `b2a37a5` |
| Item 7, D16 | Font files from 21 pinned open-licence packages; a very full "full" demo set; `machine.builds_max` held (a second build is refused); `quality.look_axes_min` readable (left off); plural words in checks | `intake/font-library`, `generators-data/demo-full`, `state/machine-lock`, `checks/look-variety`, `checks/plural-words` | `7f80aee` |
| R1, R3, R4 | On a phone a stored picture is asked of the app's server; a picked photo travels as its bytes; gradient, glass and bar-chart parts with a plain form. No map part | `base/phone-media`, `runtime-app/picked-files`, `checks/effect-parts` | `ea2bf6d` |
| R5, R8, R14 | A failed database join is repaired (3 tries, then asks); fault reports hold log lines, a picture, the last change and earlier tries; Verify's report is kept in `/spec`; the gallery review can look at the gallery | `conductor/join-repair`, `compose/join-problems`, `gate/fault-report`, `conductor/verify-report`, `tools/gallery`, `trial/gallery-look` | `168b58f` |
| R10 | `add <app> <folder>` takes a new piece of the book into a built app (design 2.13, the harness side), as one change; earlier user changes stay or are asked about. Also: a new screen's tests are not asked to fail on a version without it | `changes/addition`, `intake/addition`, `changes/judge` | `9db03ab` |
| R2, R12, R15 | The main places always have a working bar; screen tests for dark mode (TC-18) and a refused permission (TC-19); `phone.sound.play`; written starting states are found again, so skipped typed checks now run | `base/main-bar`, `checks/typed-phone`, `generators-app/bar`, integration `typed-phone` | `7e49ec0` |
| R7, R9, R13 | A log line for each tool call, and screen and try on the other lines; `web_fetch` and `web_search` for the fixer, off by default; a phone picture of each screen beside the browser one. Also: screen tiles showed no browser picture on a real build | `gate/log`, `tools/log`, `tools/web`, `models/search`, `phone/shots`, `web/phone-pictures`, `compose` | `cf4edbb` |
| Faults noticed on the way | A publication while the preview ran was rolled back (`store.lock` copied); a preview error with no screen was never repaired, and a joined fault never told; a dead preview address was handed out; `resume --move-over` never worked from the command line and never took the new template; the backend worker was told to use tables that do not exist yet | `gate/move-template`, `gate/preview-errors`, `conductor/preview-repair`, `cli/move-over`, `context` | `d648424` |

Merged into `main` and `feat/combined-work`: `1cba50d` (pnpm check 930 passed; reference-app and backend-join 11 passed), then `8f687c3` (pnpm check 982 passed; the same 11 passed), then `fae2d12` (pnpm check 1015 passed; reference-app, backend-join, typed-phone and skeleton 36 passed), then `d4cc162` (pnpm check 1049 passed; those four and studio 42 passed), then `9c6ed23` (pnpm check 1066 passed; the same 42 passed on the same code).

**A whole practice build, run on the merged code (`9c6ed23`): it does not reach the first preview.** 5 of 8 tests passed; the build paused in phase 2a. The reason was not captured in that run. An earlier run of the same kind shows "Choosing the look" failing again and again until the pretend money is used up (the practice art director keeps the look and `done` refuses that). The phase session says its branch (`2958e6e`) now reaches the first preview; that is not in `main` and was not seen here.

## Written, not proven

- D1, D3: that a real model repairs better from the fault text. D11: that looks come out different. D13: that a real provider accepts a replayed transcript. D7: what a real second model answers.
- D9: recordings seen only on the small fixture app. D15: the limit on macOS, and against a real build's peak.
- Items 6 and 8: nothing was seen on a phone or simulator (sheet, toasts, calendar, Face ID, keep-awake, the release build, a camera reading the QR code). The `.ics` download and the wake lock were not seen in a browser.
- Item 3: the sleep hold on a Mac. The anchor picture's effect on caching.
- R1, R3, R4: nothing seen on a phone (pictures, upload, HEIC photos, effects, the 3.5 GB "slow phone" limit, which is a guess). Blur, glass and gradient never seen drawn.
- R5, R8: a real database failure; a report picture from a real browser; a real model on the gallery.
- R10: never run through the real gate. Agent 3 cannot write an added piece yet. A new role, a change to a shared part, and a field added in the middle of a thing are held with a message.
- R2, R12, R15: no phone, no real system dialog, no sound heard; an iPhone cannot play `ogg` (intake still takes it). With navigation `none`, nothing checks that buttons reach the main places.
- R9: no real website, model or search. Check the search tool's request format and price (`web.search_price`) before turning it on. `web_fetch` does not use `HTTPS_PROXY`; turned on, it reads real pages also in a practice build.
- R13: Maestro, a simulator and a device were all stand-ins. A real iPhone is not supported.
- `--move-over`: proven on real git and on a skeleton app, not through the command itself, not on an app with screens written by workers, not with a crash in the middle. The preview fixes: fake servers, and not the database store.

## What the requirements comparison found (step 1)

One agent read the requirements against the code (nothing run). Beyond what START-HERE section D already lists:

| # | Requirement | Missing | Size |
| --- | --- | --- | --- |
| R1 | 7 real pictures | Stored pictures cannot be shown by a generated screen: data holds bare picture IDs, and nothing turns them into an address | S |
| R2 | 8 navigation per app | The book's `PlaceBar` replaces the shell's tab bar, but the stub and the practice kit draw no tabs; `TabBar`/`BottomBar` are not picked by the shell | S |
| R3 | 13 keeps a user's photo | A picked photo never reaches the server: its `blob:`/`file:` address is sent as text | S/M |
| R4 | 7, 20 effects, maps, charts | No effect parts (screens may not use blur, glass, gradients or Skia themselves, and there is no kit part to use); no map or chart parts | M |
| R5 | 4, 12 repair the join | A failed join proof only asks "Try again / Stop"; no fix task | M |
| R6 | 10 phone preview | The phone app gets no server address | M |
| R7 | 15 build log | No screen ID, files changed or try number; tool calls not logged | S/M |
| R8 | 15 fault report | No log lines, screenshot or earlier tries; whole-app faults get no report | S |
| R9 | 17 web search when needed | No search or fetch tool | M |
| R10 | 11 big feature gets its own spec | The wish is held and nothing can take the new book piece into the app | L |
| R11 | 18 skills | No `joining` skill | S |
| R12 | 7 real phone conditions | Screen tests cover small phone and large text, not dark mode or a refused permission | S |
| R13 | 10 phone screenshots beside the browser | Nothing captures or shows them | M |
| R14 | 5 Verify's report in `/spec` | Only `book/` is copied | S |
| R15 | 19.7 sounds | Sound files are accepted, nothing can play them | S |

## Still missing

- A whole build. The practice build does not reach the first preview, so nothing written here has run in a build past phase 2a, and no real model has seen any of it.
- A real phone: every phone item above is tested with the phone's libraries faked.
- R2 to R15, what is left over: no map part; a tool call the runner refuses before the tool is not logged (`runner/tools.ts`); agent 3 cannot write an added piece.
- From the requirements comparison, not decided by anyone: ready-made skill packs are not copied (licences); native tabs, TanStack Query and `expo-dev-client` are in the template and unused; the owner's logo is not used as the app icon.
- Noticed and left: the sheet's test-line tags and `neededTests` differ; tests written inside a user's change are not compared by the second model; the web page does not list journey recordings.
- A fault that joins a repair while it is being published, or in the turn that calls `done`, is closed unheard and reopens only if it happens again. An error naming only an element goes to the shared fixer, which cannot write screens.
- For the phase 3 to 5 session: the practice rules export `stillCounts` with other arguments than the runtime reads (`compose/practice/rules.ts`); the practice art director's "no change" is refused by `done`.

## Decisions taken in this session

- D3: any role but the reviewer gets the third-try page on its third try.
- D5: only money, permission, no-server-call and worked-out lines are forced. The practice test writer names them in its first test, because a stand-in cannot test them.
- D7: with no second model, or an answer nobody can read, the step is "did not run", never a pass.
- D15: the limit is not a setting.
- Item 6: the web preview keeps React Native's Modal (TrueSheet's web side drops test IDs). Dialogs stay Modal everywhere. HeroUI Native is not used.
- Item 8: the app takes `?server=` only in preview or test builds, and only a local-network address. The phone build is now a release build. The one old test that said "no QR library" now requires the QR code.
- A build that another worker or session cut in two: `77aae23` holds half of the version block; `dd7b451` completes it.
- D16: a second build on one machine is now refused with "locked" (`machine.builds_max` is 1), also for two practice builds side by side.
- D16: `look_axes_min` stays `null`: how many of 7 things a new look must differ in is the owner's choice.
- R4: the gradient draws on Android at full effects; blur and glass only on an iPhone.
- A preview error that names no screen goes to the shared fixer. Cost: noise in the log can pay for a run, held by `repairs.per_group`.
- Backend: the worker's words now hold whether or not its copy has the tables (the phase session changes the order on its branch: tables first). No worker is told of `backend/<area>/services/`, which nothing loads. The changed template README means a build begun earlier asks for `--move-over`.
- R5: a repair of the join may write the backend, the shared calls and rules, and screens; never a test, a generated file or a migration.
