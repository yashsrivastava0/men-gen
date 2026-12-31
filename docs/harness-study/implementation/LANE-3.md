# Lane 3: Studio (third night session, 2026-12-30)

Studio is a view-only window on a running build of agent 5: files, code (Monaco), live preview, screens, versions, activity, log, problems, chat and the build's questions. It is joined to the real harness and shows only what the harness holds. It is separate from the website (`apps/web`) and not attached to it.

## Start it on the Mac

```bash
git pull
```

```bash
cd harness && pnpm install && (cd template && pnpm install) && pnpm exec playwright install chromium
```

```bash
node src/cli/main.ts studio ../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book --country DE --currency EUR --allow-unverified-hash
```

Run the last command from `harness/`. Node 24.3 or newer. It prints one `http://127.0.0.1` address and opens it. The first start builds the page (under a minute). Ctrl+C closes it. Open the same build again with `node src/cli/main.ts studio gym-classes`.

## Verdict: does a preview appear?

| Book (practice model) | Preview | What stops it |
| --- | --- | --- |
| Box by Box | **Yes**, the empty screens run (seen in Studio with the committed code) | "Choosing the look" fails: the practice model says it is done without having set a look ("done: the look is unchanged. Set it with model_op first.") |
| `gym-classes` | **No.** Files, code, the question and the fault show | Phase 1: "The plan points to things it does not have: ref.mode at SCR-001.title, …" |

To see a running app in Studio, use Box by Box:

```bash
node src/cli/main.ts studio ../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book --country DE --currency EUR --allow-unverified-hash
```

Neither stop is in Studio; both are in the build engine.

**Fixed after the first report** (the owner's request): the unit check in `harness/src/checks/steps/unit.ts` read Vitest's answer from the output, while Vitest 5.1.2 writes it to a file, so every practice build of Box by Box stopped at phase 1. It now names the file and reads it (`tests/unit/checks/unit-step.test.ts`). The night-run branch (lane 1) holds its own version of this fix in the same lines; keep one of the two when it merges.

**Fixed with it:** after lane 2 was merged, phase 1 stopped again, because the new phone-sheet library could not load in the component tests. `harness/template/jest.config.js` now points Jest to the library's own test stand-in. After that a practice build of Box by Box passed phase 1 again on the merged code; `gym-classes` still stops where it did.

## What was seen working

- `pnpm check`: green (types for the harness and the page, layers 0 problems; after the merge of lane 2, 933 unit tests passed, 33 skipped).
- `tests/integration/studio.test.ts`: 6 passed in Chromium. It uses the real page server, Studio's routes and the reference app really exported and served; only the conductor is the pretend build of `scripts/demo-build.ts`. Covered: the tree (no `.env`, no `node_modules`), a file in Monaco, a change on disk appearing and marked, the preview frame, "Point at something", answering a question, dark and light with no console error and no policy refusal.
- Real `studio` runs on both books: files, code, activity, problems, question banner, phases; no console or policy errors. Box by Box showed its preview. Reopening by app name showed the preview and the failed steps (tried on a build made with a trial patch).
- File routes refuse `..`, absolute paths, links that lead out, `.env` and keys, files over 1 MB and binary files (unit tests).

Screenshots, dark and light, in [shots/studio](shots/studio/): `real-gym-classes-*` (today's code), `real-box-by-box-*` (the committed code), `test-build-*` (the browser test).

## Not tried

- macOS. Everything ran on a Linux cloud machine.
- Real models.
- Safari and Firefox; windows narrower than 1280 px.
- Against the real harness: comparing two versions, keep/undo of a change of looks, approving a first version, "Build the backend", raising the limit. No practice build got far enough. The pieces have unit tests or were checked against a stand-in.

In practice mode the money in the top bar is the practice model's counted figure. Nothing is paid.

## Decisions

| Decision | Why |
| --- | --- |
| The page is its own small app in `harness/studio/`, with the website's stack and versions (React, Vite, Tailwind, TanStack Query, Zustand, Base UI, lucide, Inter) | The owner's wish: matching now, easy to join later |
| Theme tokens copied from `apps/web/app/app/app.css`: paper, ink navy code view, coral for the one next action, pill buttons, `data-phase="day\|night"` | Same. Studio follows the system's light or dark; the website follows the clock |
| Inter, with system fonts behind it, not system fonts alone | The website uses Inter |
| Monaco, although the website uses CodeMirror and its ADR 0020 rejected Monaco for size | The job asks for Monaco. Decide again before joining the two |
| Studio's route alone allows inline styles and workers; the older page's policy is unchanged | Monaco needs them |
| The page is built on the first start into `harness/studio/dist` (not in git) and rebuilt when its sources change | No build step to remember |
| A third read-only route, `/api/studio/faults`, beside the file list and file text | The Problems panel needs the fault records |
| No router and no animation library | One screen |

## Where the code is

New: `harness/studio/` (the page), `harness/src/studio/` (routes, safe file reading, faults, building the page), `harness/src/cli/commands/studio.ts`, tests in `tests/unit/studio*` and `tests/integration/studio.test.ts`.

Small edits to shared files, so merges with the other lanes stay easy: `src/web/index.ts` (one `mount` hook), `src/cli/{run,drive,context,running}.ts`, `src/cli/commands/{build,open,help}.ts`, `src/compose/index.ts`, `package.json`, `pnpm-lock.yaml`, `README.md`.

## Next, in order

1. The practice model's look step (Box by Box) and the `gym-classes` references.
2. Try Studio on the Mac.
3. Walk one build to the first version and check compare, keep/undo and approval for real.
