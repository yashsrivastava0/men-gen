# Runbook: sessions, branches and the cloud

For the owner and for any Claude session. The rules in short are in the root `CLAUDE.md`.

## How work gets home

There are two places where work can get stuck: a worktree on the Mac and a `claude/...` branch of a cloud session. The rule against it: **a step is finished when it is in `main` on GitHub.**

| Where | Starts from | Gets home by |
| --- | --- | --- |
| Mac, in the checkout | `main` | commit, `git push` |
| Mac, in a worktree (two sessions at once) | `main` | `git push origin HEAD:main`, then `just tidy` |
| Cloud | its own `claude/...` branch, made by the cloud | `git push origin HEAD:main` after each checked step |

A push that is refused means somebody else was faster: `git fetch origin`, `git merge origin/main`, check, push again. Never by force.

**Worktree or not?** One session at a time works in the checkout itself. A worktree is only for two sessions that change code at the same time; each one needs about 3 GB of disk for its packages. In the desktop app the switch stands beside "Runs on".

## Tidy up

```bash
just tidy
```

It lists worktrees and branches whose every commit is in `main`. What holds unsaved changes, commits that `main` lacks, or a running process is never offered.

```bash
just tidy --yes --remote
```

It removes them, here and on GitHub. Only the Mac can delete a branch on GitHub: the cloud's connection refuses it.

## Memory

```bash
just ram
```

It shows what this project is running in every worktree, and what Claude itself holds. `just ram --stop` ends leftovers, `just ram --stop-apps` also the agents and the website.

Under 24 GB of memory whole test runs, type checks and web bundles take turns on the computer, whichever session starts them. A job that waits says for whom.

| What | Memory |
| --- | --- |
| the three agents and the website in practice mode | 0.7 GB |
| the harness's tests, three workers | about 2.6 GB |
| type check of all Python, or of the harness | 2.6 GB, 1 GB |
| one app build of the harness | up to 7 GB |
| each open Claude session | look at `just ram` |

Two builds, or a build beside a whole test run and many open sessions, fill 16 GB. Close sessions that are done.

## The cloud, without keys

A cloud machine has no `.env` and the work there uses no key, even if the environment should have one set. That is enough for code, tests, practice runs, the website and the app builder with its practice model.

1. Set it up once: `bash scripts/cloud-setup.sh`.
2. A step that needs a real model goes as one row with its exact command into [NEEDS-A-REAL-MODEL.md](../implementation/NEEDS-A-REAL-MODEL.md). The session goes on with the rest and never stops for it.
3. On the Mac: `git pull`, run what the page lists.

To carry a cloud session on to the Mac, `claude --teleport` in a clean checkout.

Good for the cloud: code changes, tests, reviews, docs, long practice builds. Keep on the Mac: live runs and the phone.

**The exception, on the owner's word:** the environment `mem-gen2` adds a Meta key to requests for `api.meta.ai` (D-511). A session there runs live with `META_API_KEY=dummy`.

## The box around model-written code

macOS uses `sandbox-exec`. Linux uses bubblewrap (`harness/src/workspace/sandbox-linux.ts`, installed by `cloud-setup.sh`): inside there are only the system's programs (read only), the app's libraries, the app's copies and its own folders; the home folder, the rest of the repository, other builds, the harness's settings, its state and every `.env` are not there at all. It has its own process list and no capabilities, and ends with the harness. It is stricter on the network than macOS: the box has only its own loopback, and reaches this machine only on ports the harness names (the test browser, the app's server), carried over socket files. Without bubblewrap a real model is still refused.

Not covered, on both systems: the test runner drives a browser that runs outside the box. That browser gets no key and no proxy, and looks up no name outside this machine.

The browser for the checks is found by itself: Playwright's own build, else another one it installed, else the system's Chromium or Chrome. `MDE_CHROMIUM` names a certain one.
