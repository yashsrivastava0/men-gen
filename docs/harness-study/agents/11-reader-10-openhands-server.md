# Reader 10: OpenHands server

Subagent `a5b6e18fa6559a629`, general-purpose, model sonnet, started 2026-12-26T13:20Z. A record: what it was asked and what it reported. Its claims are its own.

## Task

You are reader "openhands-server" of a code study. First read the common brief and follow it exactly:
/private/tmp/claude-501/s/781780594912/scratchpad/reader-brief.md

Your chapter file (write only this one):
~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/openhands-server.md

Your part of OpenHands (under ~/Desktop/Men-Gen Workspace/harness-references/openhands-sdk):
- openhands-agent-server/openhands/agent_server: conversation_service, event_service, api, sockets and routers for events/bash/files, persistence/, conversation_lease, docker_runtime/ and docker/, telemetry/. Skip canvas, marketplaces and settings screens. The big files: read the structure first, then the parts that matter.
- openhands-workspace/openhands/workspace (docker, cloud, agent_sandbox, apptainer, remote_api).
- openhands-sdk/openhands/sdk/workspace and observability.
- clients/typescript: only what a web product would use to drive the server.

Questions you must answer:
1. What runs where: the agent loop, the tools, the files. One server per sandbox or one for many?
2. Sandboxes: Docker and others, how one is created, used, stopped; images; ports for a preview; what is closed or paid and not in this repository.
3. API: how a run is started, messaged, paused, resumed; live events (WebSocket, replay after reconnect); leases that stop two servers driving one run.
4. Persistence and crash recovery on the server.
5. Many customers: authentication, isolation, limits, queue.
6. Tracing and logs: what exists, its shapes.
7. For our product (one sandbox per build, a web page that follows progress, the loop in our own TypeScript server): what to take as design.

## Report

Chapter written (267 lines): ~/Desktop/Men-Gen Workspace/men-gen/.claude/worktrees/agent-5-harness-requirements-924779/docs/frontend-engine/harness-study/openhands-server.md
Nothing else edited, nothing run or committed. All findings come from reading the code.

Verdict: take designs, not code. Do not run their server as our base (48,875 lines of Python, built around chat conversations, not builds).

Five things to take:
1. A lease with a generation number: every write checks it, so a stale server cannot write over the new owner (agent_server/conversation_lease.py).
2. One numbered record per event. The number is the client's resume cursor (sdk conversation/event_store.py).
3. The session socket: subscribe and buffer first, replay from `after_seq`, then go live. Saved events are never lost; live text deltas may be dropped.
4. Restart repair: every tool call left without a result gets an error result, so the model history stays valid.
5. Sandbox rules: owner label and cleanup at start, health wait, CPU, memory and process limits, idle stop only when unused, shed node_modules when the disk fills.

Three biggest weaknesses:
1. No users or tenants and no build queue: one key opens everything, and a full server just answers 429.
2. No app preview: only port 8000 (and 8001 for VSCode) is published.
3. The server's bash API does not stream small output: nothing is published until 1 MiB or the command ends.

Surprises and contradictions of common assumptions:
- The new resumable socket is not used by their own clients. From the code, the TypeScript client reconnects without asking for replay, and the Python client refetches the whole history.
- The agent loop runs inside the sandbox, so model keys and secrets sit beside agent-written code. We should do the opposite: loop in our TypeScript server, only the "hands" in the sandbox.
- The hosted cloud and runtime services are not in the repository; only their clients are.
- No database use was found in the Python packages (history is JSON files), although sqlalchemy and alembic are listed as dependencies.

Not covered: agent loop, tool and compaction internals (other readers), and most settings, skills, plugin and project routers. Section 8 of the chapter lists the rest.

