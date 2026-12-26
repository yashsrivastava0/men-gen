# openhands-sdk: the server side (agent server, sandboxes, TypeScript client)

Read: `openhands-agent-server`, `openhands-workspace`, the SDK's `workspace/`, `observability/`, parts of its event store and state, and `clients/typescript` (commit a0ff958). Paths start at `openhands-sdk/`. `agent_server/` means `openhands-agent-server/openhands/agent_server/`; `workspace-pkg/` means `openhands-workspace/openhands/workspace/`. Short SDK paths (`conversation/...`, `event/...`, `llm/...`, `state.py`, `event_store.py`, `utils/files.py`) are under `openhands-sdk/openhands/sdk/` (`state.py` and `event_store.py` in its `conversation/`).

## 1. In short

- It is a FastAPI server that runs the agent loop, the tools and the files in one Python process, usually inside a container. Clients drive it with REST and WebSockets.
- Strong parts: an append-only event file log, one resumable WebSocket protocol with a sequence cursor, a lease that stops two servers from writing one run, restart repair, and careful sandbox lifecycle code.
- Missing for us: users and tenants, a build queue, app preview ports, a database for runs and history, and many workers **started by plain code** with folder ownership. (It does have an experimental "Projects" feature where a coordinator model steers several worker conversations, 6.8.)
- It is large (about 49,000 lines in the agent server alone) and changes fast. It is built around chat "conversations", not builds.
- **Verdict: take designs, not code.** Rewrite six small pieces in TypeScript. Do not run this server as our base.

## 2. What it is for

A coding agent needs a safe machine to run shell commands on, and a way for a UI elsewhere to watch and steer it. OpenHands splits this into two halves.

- **Workspace** = "where the work happens" (local folder, Docker container, Kubernetes pod, hosted cloud machine). It offers `execute_command`, file upload and download, git diff, pause and resume (`openhands-sdk/openhands/sdk/workspace/base.py`).
- **Agent server** = the program inside that machine. It owns "conversations". A conversation is one agent run with its history, settings and state.

The design idea: **the agent loop lives next to the files**. So tools are plain local calls (no network per file read), and the outside world only sees events. The cost: the sandbox also holds the model keys and the secrets, and it needs Python and the whole server inside it.

## 3. How one request goes through it

### 3.1 What runs where

| Setup | Loop, tools, files | Servers per sandbox |
| --- | --- | --- |
| Local server | in the server process on the host | one server, many conversations, no isolation |
| `DockerWorkspace` (client starts a container) | in the server inside the container (`workspace-pkg/docker/workspace.py:206`, `:349`) | one server per container; it can hold many conversations |
| Server with `conversation_runtime="docker"` | an outer server on the host starts **one container per conversation**, each with its own inner server (`agent_server/docker_runtime/registry.py:646-803`) | one per conversation; the outer one proxies (`docker_runtime/routers.py:637-712`) |
| Cloud / runtime API | same server image in a hosted machine | the hosting service is not in this repository |

The third setup is the one closest to our "one sandbox per build". The outer server keeps the conversation folder on the host, mounted into the container (`registry.py:720-737`). So it can serve the history even when the container is stopped (`registry.py:213`, `:224-235`).

### 3.2 Start, run, message

```mermaid
sequenceDiagram
  participant C as Client
  participant S as ConversationService
  participant E as EventService (one per conversation)
  participant L as LocalConversation (SDK loop)
  participant D as Disk
  C->>S: POST /api/conversations (agent, workspace, first message)
  S->>S: take a run slot, or 429
  S->>E: start(): claim lease, load or create state
  E->>L: build the loop with callbacks
  E->>E: run() = background task, returns at once
  L->>D: append each event (file), save base_state.json
  L->>E: callback
  E->>C: WebSocket push
```

1. `POST /api/conversations` (`agent_server/conversation_router.py:377`). The client may choose the id. A repeat with the same id returns 200 and reuses it (`conversation_service.py:1771-1782`, `conversation_router.py:426`).
2. A run slot is taken before anything is made on disk (`conversation_service.py:1784`). Slots are a semaphore of `max_concurrent_runs`, default 10 (`config.py:392`). Full means HTTP 429 at once; there is no queue (`event_service.py:201-216`).
3. `EventService.start()` claims the lease (`event_service.py:1502-1509`), then builds `LocalConversation` in a thread, because replaying a long history is slow (`event_service.py:1489-1700`).
4. `run()` starts a background task and returns (`event_service.py:1808`). A second `run` while one is active gets 409 (`conversation_router.py:497-527`).
5. More messages: `POST /api/conversations/{id}/events` with `run: true`, or a frame on the WebSocket. A message sent during a run is appended and the loop picks it up. If the run is just closing, the server notes "run again" and does it (`event_service.py:1105-1155`, `:2081-2120`).
6. Control: `POST .../pause` lets the current step finish; `POST .../interrupt` cancels the model call now (`conversation_router.py:449-481`). Resume is just `POST .../run` again. A run may restart from IDLE, PAUSED, ERROR or STUCK (`openhands-sdk/openhands/sdk/conversation/impl/local_conversation.py:1046-1053`).

Status values: idle, running, paused, waiting_for_confirmation, finished, error, stuck, deleting (`openhands-sdk/openhands/sdk/conversation/state.py:51-63`).

Run limits on the request: `max_iterations` default 500, `stuck_detection` default on (`conversation/request.py:318-328`), optional `max_budget_per_run` in USD, checked after each step (`request.py:506-515`). Despite the name the cost does **not** reset between runs: it is a cap for the conversation's whole life.

## 4. Against our needs

| Need | Has? | Proof | How good |
| --- | --- | --- | --- |
| N1 loop control: stream, cancel, message while running | has | `event_service.py:1026`, `:2600-2640`; `conversation_router.py:449-481` | Good; many race cases are handled, and the code is complex because of it. |
| N2 error repair | partly (engine part) | restart error note `event_service.py:1701-1760`; limits `request.py:318-328` | Server side only repairs interrupted tool calls. No "3 tries per fault" here. |
| N6 parallel workers, queue, limits | partly | semaphore + 429 `event_service.py:201-216`; coordinator and workers `project_service.py:667`, `conversation_service.py:2558`; grep `queue` in `conversation_service.py` found only webhook buffers and a title-job flag | No queue, no folder ownership, no rate sharing. Who works is decided by a model (6.8), not by code. |
| N7 pause, resume, crash | has | `state.py:606-627`; `conversation_service.py:2714-2735`; `event_service.py:1701` | Good for one run. A crashed run is marked ERROR, not restarted by itself. |
| N8 cost and tokens | partly | `llm/utils/metrics.py:35-61`, stats pushed as events `event_service.py:1422-1455`; budget `request.py:506` | Cost per conversation and per response. Nothing per screen or per build. |
| N9 see what happened | partly | event files; `observability/laminar.py:168`; `logging_config.py:11`; `api.py:928-940`; opt-in journal of raw model and tool traffic `openhands-sdk/openhands/sdk/trajectory/README.md` (SQLite, on only with `OPENHANDS_TRAJECTORY_SPOOL`, uploaded to their cloud) | Very full history, but no flat one-line-per-step log and no request ID. |
| N11 running the app | partly | containers `docker_runtime/registry.py:646`; shell `bash_service.py:304`; ports: only 8000 and VSCode 8001 are published (`registry.py:773-774`, `workspace-pkg/docker/workspace.py:415-418`) | Sandbox is good; app preview is not handled. |
| N13 inside a web product | partly | API yes; auth is shared keys or JWT `auth.py:56-100`; grep `tenant\|multi-user\|org_id` in `agent_server/` found nothing. A `user_id` field exists only to label analytics and traces; the JWT subject limits nothing | One trusted owner per server. Our product must own users. |
| N14 changes by chat, undo | partly | fork and navigate routes `conversation_router.py:1064`, `:1153`; git diff routes `git_router.py:215-283` | Undo is of the chat tree, not of the files. |
| N16 testing | has | `openhands-sdk/openhands/sdk/testing/test_llm.py:62` (`TestLLM`); `tests/agent_server/` | A scripted fake model, and tests for leases and sockets. |
| N17 one person can keep it | no | 48,875 lines under `agent_server/`; Python | Too big for us. |

Not in this part: N3, N4, N5 (engine and tools), N10 (skills and MCP routers skipped), N12 (browser tool), N15.

## 5. What to take

| What | Files | Lines | Verdict | What it drags in | Why |
| --- | --- | --- | --- | --- | --- |
| Lease with a generation number and a guarded write | `agent_server/conversation_lease.py` | 336 | **rewrite** (about 80 lines) | a file lock; in our case a Postgres row | Stops an old worker from writing after a new one took over. |
| Event log: one numbered file per event | `openhands-sdk/.../conversation/event_store.py`, `utils/files.py` | 526 + 57 | **rewrite** | nothing needed | Simple, crash safe, gives the resume cursor for free. |
| Session socket protocol (`after_seq`, durable vs delta frames) | `session_protocol.py`, `session_socket.py` | 167 + 638 | **rewrite** | FastAPI in theirs | The best part for our web page. |
| Restart repair of half-done tool calls | `event_service.py:1701-1760` | 60 | **rewrite** | their event tree | Without it a resumed model history is invalid. |
| Run slot that is shared across chained runs | `event_service.py:172-248` | 80 | **idea** | asyncio | Our queue must hold a slot across screen after screen. |
| Container start, health wait, owner label, cleanup, idle stop | `docker_runtime/registry.py:313-336`, `:577-830` | about 300 | **rewrite** | Docker CLI | Good recipe, little code in TS. |
| Disk reclaim by tier (caches, git-ignored folders, whole run) | `agent_server/storage/` | 398 | **idea** | git | `node_modules` per build will fill our disk. |
| Reconnecting socket client | `clients/typescript/src/client/conversation-event-stream.ts` | 246 | **copy or rewrite** | browser WebSocket only | Backoff, handshake timeout, stale-socket guard. Add the `after_seq` cursor. |
| Batched webhooks with size limits | `conversation_service.py:3340-3590` | 250 | **leave** | httpx | Our loop is in our own server. |
| Warm pool + Kubernetes sandbox | `workspace-pkg/agent_sandbox/workspace.py` | 437 | **idea** | kubernetes-sigs agent-sandbox | Later, if cold start hurts. |
| Projects: briefs, reports, wake-up, restart catch-up, shared memory with revisions | `agent_server/project_*.py`, `openhands-sdk/.../context/prompts/sections/project.py` | about 4,900 with the HTTP routes, plus prompts | **idea** | their server, a coordinator model | The closest thing here to many workers on one project (6.8). |
| Agent server, routers, settings, canvas | rest of `agent_server/` | about 35,000 | **leave** | Python, FastAPI | Not our product. |

## 6. How the best pieces work

### 6.1 The lease (two servers never drive one run)

File `owner_lease.json` in the conversation folder (`conversation_lease.py`):

```
{ owner_instance_id, generation, expires_at, owner_host, owner_pid, owner_started_at }
```

- **Claim** (`:167-209`), inside a file lock: if another owner holds it, it is not expired, and its process is not proven dead, fail. Otherwise write. The same owner keeps the generation; a new owner gets `generation + 1`.
- **Dead owner** (`:211-234`): only trusted when the host name matches. The PID is gone, or the PID now belongs to a process with a different start time (a restarted container often gets the same PID). This lets a restarted server take over at once without waiting 45 s.
- **Renew** every 15 s; lifetime 45 s (`:21`, `event_service.py:136`). One loop renews all conversations (`conversation_service.py:2750`).
- **Fencing** (the important part): every write of an event or of state runs inside `guarded_write(generation)` (`:246-250`, wired at `event_service.py:583-586`, `:1669`). It holds the lock, checks owner and generation, then writes. A slow old server gets `ConversationOwnershipLostError` instead of writing over the new one.
- Release on close only if still the owner (`:252-262`). Payload written to a temp file, then renamed (`:323-336`).
- TTL 0 turns leasing off (`config.py:544`).

The claim rule, shortened from `conversation_lease.py:167-209`:

```python
with file_lock:
    old = read()
    if old:
        same = old.owner == me
        if not same and old.expires_at > now and not owner_is_dead(old):
            raise LeaseHeld
        generation = old.generation if same else old.generation + 1
    else:
        generation = 1
    write(owner=me, generation=generation, expires_at=now + ttl)
```

For us: the same in one Postgres row, `UPDATE ... WHERE generation = $g`. File locks are not reliable on network disks, and their own docstring says so (`event_store.py:53-57`).

### 6.2 The event log and state on disk

```
conversations/<id>/meta.json                       request settings
conversations/<id>/base_state.json                 agent, status, stats (rewritten)
conversations/<id>/events/event-00042-<uuid>.json  one per event (never rewritten)
```

- Every event has `id`, `timestamp`, `source` (agent, user, environment), `parent_id` (`event/base.py:21-41`). `parent_id` makes a tree, so "go back and try again" keeps both branches.
- Tool calls are two events: `ActionEvent` (`tool_name`, `tool_call_id`, `llm_response_id`, the arguments; `event/llm_convertible/action.py:40`) and an observation pointing back by `action_id`.
- **Append** (`event_store.py:322-386`): take the folder lock; check for another writer using a tiny marker file that carries the count in its name; refuse a duplicate id or an unknown parent; write the file under the lease guard.
- **Sequence number** = the number in the file name. It stays the same after a restart, even if an earlier file was lost (`event_store.py:104-124`). This is the client's resume cursor.
- **Atomic write**: temp file, `fsync`, rename, `fsync` the folder, mode 0600 (`utils/files.py:21-57`).
- State autosaves when a public field changes, and groups several changes into one save (`state.py:783-810`).

### 6.3 The session socket (reconnect without gaps or doubles)

`GET /sockets/session/{id}?after_seq=N`. `-1` means all history; no value means live only.

Frame types (`session_protocol.py:51-146`):

| Frame | Carries | Client rule |
| --- | --- | --- |
| `sync` | `from_seq`, `through_seq` | says which range will be replayed |
| `durable` | `seq`, `event` | on disk; move the cursor to `seq` |
| `transient` | `event` | show it; do not move the cursor |
| `item_started` | `item_id`, `attempt`, `anchor_seq` | open a text slot; a higher attempt replaces the old one |
| `delta` | `item_id`, `attempt`, `order`, `kind`, `content` | append; a gap in `order` only marks it lossy |
| `item_aborted` | `item_id`, `reason` | close the slot |
| `error` | `code`, `detail` | about this socket only |

`item_id` equals the final event's id, so the client closes the slot when the durable message arrives. Deltas are never saved and never replayed.

Server order, which is the trick (`session_socket.py:402-533`):

1. Start reading the client's frames at once, so a message is not lost while we wait for the state lock. A message already read is saved even if the socket dies (`:553-563`).
2. **Subscribe first, in buffering mode.**
3. Then read the log length = `through_seq`.
4. Send `sync`, replay `(after_seq, through_seq]` from disk in pages of 100, yielding between events.
5. `go_live`: flush the buffer, drop anything with `seq <= through_seq` (`:315-322`).

The client needs only this (our TypeScript, built from their rules):

```ts
let cursor = -1;                       // -1 = give me everything
function onFrame(f) {
  if (f.type === 'durable') { if (f.seq > cursor) { apply(f.event); cursor = f.seq; } }
  else if (f.type === 'transient') apply(f.event);          // never moves cursor
  else if (f.type === 'item_started') openSlot(f.item_id, f.attempt);
  else if (f.type === 'delta') appendToSlot(f);             // lossy is fine
  else if (f.type === 'item_aborted') dropSlot(f.item_id);
}
// reconnect with `?after_seq=${cursor}`
```

Back-pressure: each connection has its own writer queue with a 16 MiB budget; a single frame is at most 4 MiB (`session_protocol.py:34-37`). A slow reader is closed with code 1013 `slow_consumer` and reconnects with its cursor, so it never blocks the agent. Other close codes: 4001 auth, 4004 not found. Auth is the first frame `{"type":"auth", ...}` with a 10 s limit (`sockets.py:101-160`), so keys stay out of URLs.

Note: their own clients do **not** use this socket yet. See section 7.

### 6.4 Restart repair

On server start, only conversations saved as `running` are loaded (`conversation_service.py:2714-2735`). Then (`event_service.py:1701-1760`):

1. Walk the branch back from the last real event.
2. Take the last model response's tool calls that have no result.
3. For each, append an error result: "A restart occurred before the tool result was recorded..." with `recovery_reason: "server_restart"`, not retryable.
4. Set status `error`.

The next `run` then gives the model a valid history (every tool call has an answer). The tool is not run again by itself. A half-done `goal` loop is marked interrupted the same way.

### 6.5 Sandbox lifecycle

Per-conversation container (`docker_runtime/registry.py:646-826`):

- `docker run -d --rm --user <host uid> --cap-drop ALL --security-opt no-new-privileges --ulimit core=0 --memory 4g --cpus 2 --pids-limit 512 -p 127.0.0.1::8000 --label <owner hash>` (`:738-785`, defaults `config.py:477-479`). Core dumps are off because they filled the workspace with 1 to 2 GB files (their comment).
- Secrets go in by environment variable name (`-e NAME`), not on the command line. Each container gets its own random API key and encryption key (`docker_runtime/provisioning.py`).
- Mounts: conversation folder, a home folder, the workspace.
- Wait for `/health`, checking the container is still running; default limit 120 s (`:805-826`).
- `get_or_create` shares one start task, so two requests never start two containers (`:380-435`).
- **On server start, remove every container with our owner label** (`:313-336`).
- Idle stop (default 20 minutes, `config.py:40`): only if no open socket, no request in flight and the run is finished, error or stuck (`:577-633`). A token counter makes sure nothing used it between the check and the stop.
- After stop: shed caches, and under disk pressure the git-ignored folders of the workspace, by renaming into a `.trash` folder (`agent_server/storage/reclaimer.py`, `selectors.py`, `trash.py`).

The client-side `DockerWorkspace` also checks that the server really refuses a request with no key (`workspace-pkg/docker/workspace.py:121-145`), and offers `docker pause` / `unpause` (`:585-620`).

### 6.6 Shell commands and long programs

Server bash API (`bash_service.py`): `start_bash_command` returns an id at once (`:304`); the process gets its own process group (`:337`); output is saved and pushed in chunks up to 1 MiB with an `order` number; on timeout or stop, SIGTERM to the group, 1 s, then SIGKILL (`:480-510`). The client polls `order__gt` every 0.1 s until an exit code appears (`workspace/remote/remote_workspace_mixin.py:229-305`). One trap: output is only published when a chunk passes 1 MiB or the command ends (`bash_service.py:373-465`), so a bundler's small log lines do not appear while it runs. Do not copy that part.

### 6.7 Safe resend of messages, and the browser connection

- A message may carry a client-made `message_id`. The server saves it once. A second send with the same id starts a run only if nobody has read the message yet (`event_service.py:1026-1070`, `:1156-1166`; rules written out at `event_router.py:264-305`). A double click or a retry after a lost answer is then harmless. Copy this for the chat box and for the "Build backend" button.
- If the run could not start (429), the message is still saved, and the caller retries only `/run` (`event_service.py:1143-1148`).
- The TypeScript `ConversationEventStream` (`clients/typescript/src/client/conversation-event-stream.ts`): wait 1 s, doubling to 30 s, plus up to 30% random; 10 s handshake timeout; late events from a replaced socket are ignored; auth sent as the first frame; `stop()` for page unmount. It keeps no history.
- For a server that polls instead: `ConversationEventTail` remembers the last event id and timestamp and returns each new event once (`clients/typescript/src/events/event-tail.ts`).

### 6.8 Projects: a coordinator and workers (experimental, off by default)

This was added by the checker; it was read in parts, not fully (`experimental_features.py:101-109`, `projects_router.py` head, `project_*.py`).

- One conversation is the **coordinator**. It starts workers with `start_child_conversation` and follows up with `message_worker`, `read_worker`, `list_workers` (`openhands-tools/openhands/tools/project/`).
- Each worker is a full conversation with only a written brief and the project memory. By default it gets **its own git worktree and branch**; `shared` puts it in the same folder, with no write guard (`project_service.py:667-842`, `openhands-tools/openhands/tools/child_conversation/definition.py:36-37`).
- When a worker's turn ends, the server sends its final message to the coordinator as a new message, and catches up after a restart (`project_wake.py:246`, `:705`). The coordinator is told not to poll.
- Shared project memory is Markdown files with a revision hash. A write names the revision it was based on; a stale write is refused and returns the current text (`project_memory.py:79-80`, `:115-137`). Good pattern for our shared files.
- Project cost is the sum of its conversations (`project_usage.py`). Workers get the coordinator's budget figure, each (`project_service.py:807-808`).
- Limits: local to one server; project scoping is a guard rail, not security (`projects_router.py`, head). No worker cap of its own was seen; the server's run slots apply.
- For us: the decider is a model and work merges through git branches. We want plain code, one folder, folder ownership. Take the brief, report and revision ideas.

## 7. Weak spots and traps

| Weak spot | Proof | What we do differently |
| --- | --- | --- |
| Two event sockets. The old one replays by timestamp in server local time; the new one by `seq`. | `sockets.py:209-345`; `session_protocol.py` note; `session_socket.py:403-423` | Build only the `seq` one. |
| The TypeScript client keeps no cursor. It asks for no replay on its own, so events in the gap are missed unless the app refetches or passes fixed `queryParams` (old socket, by timestamp). | `client/conversation-event-stream.ts:8`, `:127`; grep `resend_mode\|after_seq` in `clients/typescript/src`: only the bash socket sends one itself | Cursor in the client, always. |
| The Python client, on reconnect, refetches the **whole** history, 100 at a time. | `conversation/impl/remote_conversation.py:442-495`, `:1334` | Use `after_seq`. |
| No build queue: a full server answers 429 and the caller must retry. | `event_service.py:201-216` | Our own queue in Postgres. |
| One key opens everything: all conversations, any shell command, all files. No users. With no key configured, anyone is accepted (loopback by default). | `auth.py:56-75`; `__main__.py:321-325` | Users and ownership in our server. The sandbox API is never public. |
| The loop runs inside the sandbox, so the model key and user secrets are inside it, next to code the agent wrote. | `docker_runtime/mediation.py`; `registry.py:666-700` | Our loop stays in our TypeScript server; the sandbox gets no model key. |
| Only port 8000 (and 8001) is published (the SDK's `DockerWorkspace` can also join a named or host network). No preview proxy for the built app's ports: the VSCode proxy is started with `--disable-proxy`, and the one HTTP and WebSocket proxy serves only installed "Canvas App" backends. The cloud service gives `WORKER_` URLs, told to the agent as a "work_hosts" skill; that service is not in this repository. | `registry.py:773-774`; `openhands-workspace/openhands/workspace/docker/workspace.py:409-418`; `code_server_proxy.cjs:216`; `canvas_extensions/bridge.py:345-362`; `skills_service.py:65-74` | Publish bundler and API ports ourselves and proxy them. |
| A static file route serves the workspace folder. Fine for a built web page, not for Metro. | `workspace_router.py:60-108` | A real preview proxy. |
| History is JSON files, one per event. Search and count scan them. The only database found is SQLite for the opt-in trajectory journal; `sqlalchemy` and `alembic` are listed as dependencies but not imported. | grep `sqlalchemy\|aiosqlite\|alembic\|sqlite3` in the four packages' `.py` files | Postgres table `(run_id, seq, type, json)`. |
| The container keeps outbound network and can reach the host (`host.docker.internal`). | `docker_runtime/registry.py:767-768` | Limit egress; keep host services out of reach. |
| Command output does not stream: it is published when a chunk passes 1 MiB or the command ends. A command is also killed at its timeout, default 300 s. | `bash_service.py:28`, `:373-465`; `models.py:787-790` | Flush by time (for example every 200 ms). The fixer must see logs while the program runs. Long programs need their own start and stop. |
| File locks guard the lease and the log; they are not safe on network disks. | `event_store.py:53-57` | Postgres. |
| Sizes: `conversation_service.py` 3,646 lines, `event_service.py` 3,146 lines, full of race handling for stop, rerun and takeover. | file sizes | One writer per run (a queue job) removes most of these races. |
| Three kinds of "telemetry" that are easy to mix: product analytics (off by default, no prompts), OpenTelemetry/Laminar traces (needs env vars, sends message content), and raw model-call logs sent as events. | `telemetry/__init__.py:1-20`; `observability/laminar.py:1-12`, `:168`; `event_service.py:1346-1370` | One plain `build.jsonl`, written by plain code. |
| No request ID that follows one action through. Only an `error_id` for an unhandled 500. | grep `request_id\|X-Request-ID\|trace_id\|correlation` in `agent_server/`: other meanings only; `api.py:928-940` | Request ID from the start (our N9). |
| Paid or closed: OpenHands Cloud (`app.all-hands.dev`) and the runtime API (`runtime.all-hands.dev`). Only their clients are here. | `workspace-pkg/cloud/workspace.py:85`, `:347-450`; `remote_api/workspace.py:19-30`, `:227` | Do not depend on them. |

### For our product: the design to take

1. **Our TypeScript server owns the loop.** The sandbox runs only a small "hands" service: run command (with live output), read and write files, start and stop long programs, preview ports. This is the opposite of their placement, and it keeps keys out of the sandbox.
2. **One sandbox per build**, one project folder, many workers as parallel jobs in our server (their one-conversation-one-container model would give many copies of the project).
3. **One event table per build** with a growing `seq`. Every worker event has `screen_id`, `worker`, `request_id`. The web page connects with `after_seq`.
4. **Two frame classes:** saved events (never lost) and live deltas (may be dropped).
5. **Lease with generation** on the build row; every write checks it.
6. **On restart:** close every open tool call with an error result, then let the queue resume the build.
7. **Sandbox rules:** owner label, clean at start, health wait, limits, idle stop only when no run and no viewer, shed `node_modules` when disk is full.

## 8. Not read, not checked

- Nothing was run. All behaviour is from reading code.
- Not read by choice: canvas extensions, marketplaces, settings, profiles, skills, plugins and MCP routers and services (except the lines cited), the OpenAI-compatible gateway, `docker/build.py`, `acp_*`. Projects was read only in parts (6.8).
- Only skimmed or searched: `agent_sandbox/`, `apptainer/`, `cloud/workspace.py` (lifecycle part only), `docker_runtime/proxy.py` and `routers.py`, `file_router.py`, the Dockerfile (stages and installed parts only), `telemetry/` beyond its package note, `trajectory_upload.py`, `workspace/repo.py`.
- The TypeScript client's generated schema (31,905 lines) and its REST clients were not read.
- Not checked: how the agent loop, tools, context compaction and stuck detection work inside (engine reader's part).
- Not checked: whether their tests pass, and how the server behaves under load.
- Not checked: how the terminal tool inside the sandbox keeps long programs alive (it has tmux and subprocess backends in `openhands-tools`; tools reader's part).

## 9. Checked

A second reader tried to disprove this chapter by reading the code. Nothing was run.

**Held up:** 10 run slots and 429 with no queue; lease TTL 45 s, renew 15 s, generation fencing; restart repair; the `after_seq` socket and that their Python and TypeScript clients use the old `/sockets/events` socket; bash output published only at 1 MiB or at the end; container flags and 20-minute idle stop; no tenants; the loop, tools and model key sit inside the sandbox in their design; 48,875 lines. More than 20 file:line references opened.

**Fixed:** "no plan for many parallel workers" was wrong (Projects, 6.8); "no database use" was too wide (SQLite journal); there is a proxy, but only for Canvas App backends; the TypeScript client can be given replay parameters; the budget is lifetime, not per run; added the bash timeout, the open container network and the trajectory journal.

**Not verified:** Projects beyond the files and lines named in 6.8 (the board, resolution judge and card answers); how the cloud service exposes `WORKER_` ports; behaviour under load.
