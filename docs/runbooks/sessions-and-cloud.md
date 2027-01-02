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

Without a working box a real model is refused. macOS uses `sandbox-exec`, Linux bubblewrap (`harness/src/workspace/sandbox-linux.ts`, installed by `cloud-setup.sh`).

**Covered on Linux.** A command gets a machine that holds only what is named:

- Files: the system's programs and the app's libraries (read only), its own copy, a temp folder, and the folders its caller names (the app the tests stand in, a data folder, a bundler's cache). Not there at all: the home folder, the rest of the repository, other builds, the harness's settings and state, and of the same build `live`, `staging`, the inputs and every other copy with its tests. Every `.env` and the git history of what is mounted are covered. An app server cannot write the folder it runs in.
- Links: a folder that is a link, or lies behind one, is not mounted; the command is refused. The harness itself opens what a box left without following a link, and plain files only (`core/box-files.ts`).
- Network: its own loopback, and the ports of this machine the harness names, carried over socket files. An app server is believed only on the port it was given, and may not redirect the harness.
- The test browser has a box too: the browser's files and an empty `/tmp`, nothing of the build, and only the port of its app (in a test run, of each server of that run). It cannot ask the kernel for its networks: it would tell every app that it is offline. Each test run gets a browser of its own, apart from the one the harness takes pictures with.
- Its own process list, no capabilities; everything in it ends with the command or the harness. The memory limit counts the whole tree, also what left the process group.

**Not covered on Linux:**

- The temp and home folder of the boxes is one for each build: a command can leave a file (a cache of Jest, for example) that a later command of the same build reads. The bundler's cache is carried on in the same way.
- Files in `/tmp` and `/dev/shm` inside a box (at most 512 MB each) are memory the limit does not count. There is no limit on the number of processes or on the disk.
- The boxes share the kernel of this machine; no system call is filtered. Test code may use Chromium as it likes inside its box.
- A program of this machine outside the boxes can call the loopback ports of an app server.

**Not covered on macOS:** the test browser runs outside the box (no key, no proxy, no name outside this machine, but it can open local files and ports); a box reaches every loopback port; a worker's shell can read `live`, `staging` and the other copies.

The browser for the checks is found by itself: Playwright's own build, else another one it installed, else the system's Chromium or Chrome. `MDE_CHROMIUM` names a certain one.
