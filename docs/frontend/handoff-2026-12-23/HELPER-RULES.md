# Rules for every helper on the website

For the lead: give a helper this page, its part of [TASKS-PHASE-3.md](TASKS-PHASE-3.md) and the few facts it cannot find by itself. These rules
worked on the Windows laptop; here they are for the Mac.

**Where you work**

- Only in your own folder and branch, named in your task (`git worktree add ../wt-ws-<name> -b feat/web-studio-<name> feat/web-studio`,
  then `pnpm install --frozen-lockfile` in `apps/web/app`). Never write in the main folder or another `wt-*` folder.
- `docs/frontend/WEBSITE-V5.md` is the brief. Read it completely before you write anything.
- You own the files your task lists. Everything else is shared: make the smallest change that only adds, in its own commit whose summary starts
  with `shared:`, and name it in your report. Never rename or remove something shared. What you need from another owner goes under "Requests".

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

- `pnpm dev --port <yours>` in the background, pictures with `pnpm shoot --base http://127.0.0.1:<yours> ...` into a folder outside the repository, and then look
  at every picture. Moves with `docs/frontend/handoff-2026-12-23/tools/film.mjs` (`BASE=http://127.0.0.1:<yours>`).
- Sizes: 1528x732, 1440x900, 1920x1080, 1366x650, 820x1180, 390x844; both lights.
- Work in rounds: build, look as a design lead who is hard to please, write down what is wrong, fix it, look again. At least three rounds per screen.

**Checks**

- `pnpm format`, `pnpm lint`, `pnpm test`, `pnpm typecheck`; `pnpm build` before browser tests.
- Browser tests for your part in your own file (`tests/e2e/help.ts` opens a project at any step), with `E2E_PORT=<yours>`. At the end your file and
  `tests/e2e/studio.spec.ts` pass.
- Heavy jobs (build, types, browser tests) one at a time when several helpers share a computer with little memory.

**Git**

- Small commits on your branch, at least one an hour and after every piece that works: `type(web): summary` (72 characters at most), then what, why and tests,
  then `Task: web-studio` and `Phase: <n>`. No merge into other branches, no push, no `uv.lock`.

**Limits**

- No live model calls, no spending, no sign-ups, no downloads. Never open or print `.env` or a key. Only task G may start agents of ours, in mock mode.
- Never use the owner's own browser. Stop only what you started.
- `.md` files only in `docs/`. Pictures never go into the repository.
- Nobody can answer questions. Decide, and write the decision in your report.

**Report** (your last message, plain and short): what the person sees now; commits; checks with exact results, and what you did not check; `shared:`
changes and why; requests to other owners; what you would still improve; the paths of your ten best pictures.
