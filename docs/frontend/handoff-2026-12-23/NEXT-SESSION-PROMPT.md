# Prompt for the next session (MacBook)

> Used on 2026-12-23 (evening). The branch `feat/web-studio` it names is now part of `feat/combined-work` (D-256); do not paste it again as it is.

Paste the block into a new Claude Code session that is open in the repository's folder.

```text
Continue the Mobigen website, version 5, and finish it. Another Claude session on my Windows laptop did about 65 % and wrote a
complete handoff. The plan is already approved by me, so do not plan again and do not repeat the research.

1. Get the code. All of it is on the branch feat/web-studio (pushed):
     git fetch --all --tags
     git worktree add ../wt-web-studio feat/web-studio
   Work only in ../wt-web-studio. Leave this folder's branch and the other sessions' branches alone.

2. Read, in this order, completely:
     docs/frontend/handoff-2026-12-23/HANDOFF.md      what is done, where it stopped, what comes next, traps, rules
     docs/frontend/WEBSITE-V5.md                      the design you build against
     docs/frontend/handoff-2026-12-23/APPROVED-PLAN.md
     docs/frontend/handoff-2026-12-23/TASKS-PHASE-3.md and HELPER-RULES.md
   CLAUDE.md and docs/implementation/GLOBAL_RULES.md stay in force.

3. Set it up as HANDOFF.md section 3 says, run the unit tests, lint, types, the build and the browser tests, and compare with the
   results in section 5. Look at the site yourself at every step before you change anything.

4. Then go on in the order of section 6:
     a. close phase 2 (the lost message, the finder on a phone, a real look at Questions and Plan)
     b. phase 3 with three Opus helpers in parallel, each in its own folder and branch: the homepage below the first screen,
        projects, settings and every situation, and the connection to our real agents in practice mode
     c. three independent reviews (design; keyboard, screen reader and phone; speed), then the fixes
     d. finish: all tests, pictures of every screen, documents, report

What I want: premium, smooth and advanced, never generic. The first screen of the homepage and the sign-in dialog are approved and do not
change. It has to work for a normal user, a medium business and a big company, on phones and on large screens, by day and by night.
You decide everything about the design; I am not a designer. You may use several Opus helpers.

Limits: no live model calls and no spending; never read .env; nothing into main without my yes; commit and push after every finished part,
so that nothing is lost. Do not ask me questions during the work. Tell me now and then in plain, short words what is done and what comes
next, and show me pictures.
```
