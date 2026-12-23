# Rules for every helper on the website

For the lead: give a helper this page, its part of [TASKS-PHASE-3.md](TASKS-PHASE-3.md) and the few facts it cannot find by itself. These rules
worked on the Windows laptop; since 2026-12-23 (evening) they are for one shared folder and branch on the Mac.

**Where you work**

- In the main folder, on the branch that is checked out (`feat/combined-work`), together with the other helpers. No branch, no folder of your own
  (D-257). Everything you write has to be on your list of owned files.
- `docs/frontend/WEBSITE-V5.md` is the brief. Read it completely before you write anything.
- Everything that nobody owns is shared (`session/{types,reducer,wording,projects,session}.ts*`, `app.css`, `styles/`, `components/ui`,
  `components/studio/{phone,parts,steps,desk}*`, `lib/`): make the smallest change that only adds, in its own commit whose summary starts with
  `shared:`, and name it in your report. Never rename or remove something shared. What you need from another owner goes under "Requests", or, when
  you cannot go on without it, in a message to that helper.
- The others' unfinished files are around you. A type error or a broken page in a file that is not yours is not yours to repair: wait a minute, look
  again. Save files whole, so that the page is not broken for everybody between two edits.

**Quality**

- You are the designer and the engineer of your part. The brief says what and why; the form is yours and has to be better than the brief
  describes. If a screen could belong to any product after changing the logo, it is not done.
- Use the kit: `components/ui`, `components/studio`, `styles/paper.css`, `lib/motion.ts`, the `t-*` text styles. New controls start from Base UI. Look up a
  library before you use something you are not sure of. No new packages.
- Real content comes from the state. Never hardcode an example's words, never fake progress with a timer, never invent a state.
- Text from people, models and the web is shown as text.
- Everything works by keyboard and with a screen reader, in both lights, with reduced motion, from 390 px to 1920 px.
- One idea per file, a short comment that says why where it is not obvious, no dead code, no `any`, no copies. Pure logic goes in a `.ts` file with a
  unit test.

**How you look at your work** (the most important part)

- One dev server runs for everybody: `http://127.0.0.1:5180`. Do not start another one and do not stop it. Pictures with `pnpm shoot ...` into your own folder
  outside the repository, and then look at every picture. Moves with `docs/frontend/handoff-2026-12-23/tools/film.mjs`. When a picture shows a half-loaded page, somebody
  saved a file at that moment: take it again.
- Sizes: 1528x732, 1440x900, 1920x1080, 1366x650, 820x1180, 390x844; both lights.
- Work in rounds: build, look as a design lead who is hard to please, write down what is wrong, fix it, look again. At least three rounds per screen.

**Checks**

- `pnpm exec biome check --write <your files>` (never `pnpm format`: it rewrites everybody's files), `pnpm exec vitest run <your tests>`, `pnpm typecheck`.
- Never `pnpm build` or `pnpm e2e` in the main folder. Builds and browser tests go through the lead's check script, on what is committed, one after the other for
  everybody: commit first, then `webcheck <your name> <spec file>` (the lead gives the path). It waits for its turn, so ask for your own spec files only.
- Browser tests for your part are in your own file (`tests/e2e/help.ts` opens a project at any step). At the end your file and `tests/e2e/studio.spec.ts` pass.

**Git**

- Small commits, after every piece that works, always by name: `git add <new files>` and then `git commit -F - -- <your files>`. Never `git add -A`, `commit -a`, `stash`, `restore`,
  `checkout`, `reset`, `clean`, `rebase` or `push`: the others' unfinished work is in the same folder. If git says that `index.lock` exists, wait a second and try again.
- Message: `type(web): summary` (72 characters at most), then what, why and tests,
  then `Task: web-studio` and `Phase: <n>`. No `uv.lock`.

**Limits**

- No live model calls, no spending, no sign-ups, no downloads. Never open or print `.env` or a key. Only task G may start agents of ours, in mock mode.
- Never use the owner's own browser. Stop only what you started.
- `.md` files only in `docs/`. Pictures never go into the repository.
- Nobody can answer questions. Decide, and write the decision in your report.

**Report** (your last message, plain and short): what the person sees now; commits; checks with exact results, and what you did not check; `shared:`
changes and why; requests to other owners; what you would still improve; the paths of your ten best pictures.
