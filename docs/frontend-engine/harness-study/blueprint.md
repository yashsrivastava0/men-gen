# Blueprint: a proposed shape for our harness

**Replaced on 2026-12-26 by [architecture.md](architecture.md) and [pipeline.md](pipeline.md).** Kept as the record of the first study.

**Everything on this page is a proposal. Nothing is decided and nothing is built.** It assumes the four picks in [the choices](README.md#your-choices). If one changes, parts of this change with it.

## 1. The shape

```mermaid
flowchart TD
  B[build book: records.json] --> C[conductor: plain code]
  C --> W1[worker: kit and examples]
  C --> W2[workers: one per journey]
  C --> W3[fixer, reviewer, backend]
  W1 & W2 & W3 --> L[loop] --> M[model port] --> P[pi-ai]
  L --> T[tools with folder guard] --> F[one project folder, git]
  C --> S[state files and build log]
  L --> S
```

Five rules hold it together:

1. **Plain code decides** who works, on what, and when to stop. A model never starts a worker.
2. **One owner for each folder** at any moment. The write tool enforces it.
3. **Every model call goes through one file of ours.**
4. **Every limit is in code,** not in a prompt.
5. **Every step leaves a line** in the build log.

## 2. Modules

"Copy" means take the file and keep its licence notice. "Rewrite" means the same design in our own smaller code. "New" means none of the three has it. "Package" means install and pin. Paths are relative to `harness-references`.

| Module | What it does | How | Source |
| --- | --- | --- | --- |
| `models` | the only importer of the model library; model, reasoning and backup per job; retry, backup, pause; shared rate queue; spend log | package + new | `pi/packages/ai` pinned 1.12.0; backup list idea from `fallback_strategy.py` |
| `loop` | model and tools in turns | **copy** | `pi/packages/agent/src/{agent-loop,agent,types,stream-fn}.ts`, 2,159 lines; needs `pi-ai` and `pi-schema` |
| `limits` | turns, tokens, money, time; repeat check; 3 tries per fault | new | numbers from OpenHands `stuck_detector.py` |
| `recovery` | what to do after a bad or cut-off answer, or a full window | rewrite | Cline `agent-runtime.ts` rules; Pi `agent-session.ts` order |
| `tools/files` | `read`, `write`, `edit` | copy + rewrite | copy Pi `edit-diff.ts`, `truncate.ts`, `file-mutation-queue.ts`; write our own thin wrappers (Pi's carry terminal-screen code) |
| `tools/guard` | allowed folders, "changed since you read it", safe writes | new | copy Cline `atomic-file.ts` |
| `tools/search` | `grep`, `glob` | new | call ripgrep ourselves |
| `tools/check` | types, lint, house rules from the book | new | |
| `tools/app` | `look`, `tap`, `logs` | new | existing phone and browser drivers, **not studied yet** |
| `tools/shell` | `bash` for fixer, editor, backend only | rewrite + copy | copy Pi `output-accumulator.ts`; time limit and process-group kill as in Cline `bash.ts`; no keys in the environment |
| `tools/team` | `request` a shared change; `reply` with a fixed result shape | rewrite | Pi Roam `reply.ts`, `subagents/tasks.ts` |
| `context` | the three levels, same start for all workers, condense | rewrite | Pi prompt sections and `compaction.ts` |
| `conductor` | tasks, queue, worker cap, phases, resume | rewrite + new | Pi durable task design; Cline run queue; OpenHands goal loop (`Complete / Continue / Stop`) |
| `state` | saved tasks, transcripts, events | rewrite | plain files; ideas from OpenHands event log |
| `logs` | build log, fault report, request IDs | new | requirements section 15 |
| `skills` | name first, content on demand, per worker kind | rewrite | Pi `skills.ts` |
| `mcp` | outside tool servers | package | the official MCP SDK (**not studied here**) |
| `testing` | fake model, recorded answers | package | `fauxProvider` from `pi-ai` |

About 3,600 lines would be copied, plus a few small helpers they import. The size of the new code is not estimated: I have no sound basis for a number.

## 3. How we build what none of them has

### 3.1 The conductor and parallel work

- A task has a status (`waiting`, `running`, `done`, `failed`), a try count and its allowed folders.
- Order: shared parts, then kit and frame (then locked), then example screens, then journeys side by side, then whole-app checks.
- A worker cap set in the settings file. One worker starts first; the others start when its first answer begins, so they can use the cache.
- A missing component: the worker calls `request`. The conductor queues it for the one owner of the kit. Screen workers never edit the kit.
- Each finished task is one git commit of its own folders only.

### 3.2 The folder guard

- Inside `write` and `edit`: resolve the real path, follow links, then test "inside an allowed folder". Refuse with the allowed folders in the message.
- Screen builders have no `bash`, so this guard cannot be walked around by a shell.
- A worker that has `bash` **works alone**, with no other writer running. After each command, code compares `git status` with its allowed folders and reverts what is outside. With other writers running, that revert would destroy their work.
- This changes one proposal in section 17 of the requirements: parallel backend builders would get no `bash`, like screen builders.

### 3.3 Edits that keep the app's words

- Replace only on an exact match.
- If there is no exact match, use Pi's loose matching only to **find** the place, then refuse and show the real lines. The model resends.
- Refuse if the file changed since this worker read it.

### 3.4 Never an endless loop

- **Fault key** = screen ID + file + error code. Three tries for one key, counted by code and saved to disk at once.
- After three: a working placeholder screen, one plain sentence, and the others go on.
- Repeat check: same tool and same arguments, whatever the model says around it.
- Caps per worker (turns, time, tokens) and per build (money, time).

### 3.5 Looking, tapping, reviewing

- `look` returns a picture to the model. `tap` uses the app like a person.
- The reviewer gets `read`, `look`, `tap` and no write tool at all.
- Its answer has a fixed shape: each checklist item is `pass`, `fail` or `blocked`, with a screenshot for pass and fail. Code rejects an answer without one.
- Which driver takes the screenshot on a phone and on the web preview is **open**. It needs its own short study and a trial.

### 3.6 Model trouble: retry, backup, pause

- One place retries. A backup stays for that worker until its screen ends.
- Quota or billing errors skip retries and go to the backup.
- No backup left: save, mark the build paused, start again at the same screen.
- Send one shared cache key for all screen workers, and a different session ID for each. How each vendor's cache really behaves must be checked in their documents.

### 3.7 Pause, resume, crash

- Before a tool runs, write "about to run it". After, write the result.
- On restart: run a safe tool again (reads). For the others, tell the model "this may have half run, look first".
- A task restarted 5 times without any progress is stopped, so it cannot crash the build forever.
- **Pause** = hand out no new task. **Build backend** = a task that waits for the user's press.

### 3.8 Changes by chat

- A separate edit worker sees the whole project.
- Order: `/shared` first, then every screen it touches, then checks. One commit for one wish.
- Undo = a new commit that reverts. History is never rewritten.

### 3.9 Backend

- The same conductor with a second set of templates, skills, checks and tool lists. No second harness.

## 4. Risks I see

| Risk | Why | What to do |
| --- | --- | --- |
| **One bad file may break everyone's preview** | all workers share one project, and the bundler reads all of it | refuse to save a file that does not parse or imports a missing file; test this in the first experiment |
| **A check reports other workers' half-finished work** | type check covers the whole project | a worker's `check` shows only errors in its folders; the whole-app check runs at the end |
| The model library changes fast | 1.0.0 to 1.12.0 in under three months | pin, one importing file, our own tests before an upgrade |
| Visual quality | no harness judges beauty | the look test, separate from this |
| Our conductor is the new, untested part | nothing to copy | keep it small and test it with the fake model |

The first two rest on my understanding of the Expo bundler and TypeScript, not on this study.

## 5. The smallest slice that would answer the first experiment

The requirements name it: one 20-screen book, shared parts, one example screen, three workers in parallel. A proposal, not a build order.

| In | Out for now |
| --- | --- |
| `models`, `loop`, `limits` | backend phase |
| `read`, `write`, `edit`, `grep`, `glob`, guard, `check` | `bash`, `tap`, reviewer |
| `look` on the browser preview (needs a driver first) | phone preview, progress page |
| `context` with warm-first | compaction (add it when a run first nears the limit) |
| conductor with 3 workers, state file, git commits | crash resume beyond "skip finished tasks" |
| build log | edit chat, MCP, skills beyond two or three |

It should answer: do three workers produce screens that fit together, does the cache work, and what does one screen cost?
