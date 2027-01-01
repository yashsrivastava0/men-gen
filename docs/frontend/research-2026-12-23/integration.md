# Joining the website to the agents

What the browser may call, what a proxy has to do, and what does not exist yet. Written on 2026-12-23 by a research agent for the website rebuild (`feat/web-studio`); kept as it was delivered, so that nobody has to look it up again. The short version and the decisions are in [README.md](README.md).

---

Paths start at the repository root. I read code and docs only and ran no server, test or live call.

**Bottom line:** no server today can make the website live.
- One API runs the whole journey, but with the older engines and Postgres.
- The newer agents are three separate local apps joined by export files.
- Customer sign-in, a shared project record, token streaming, WebSocket, code generation and deployment do not exist.
- The website has no network code. Its proxy is empty (`apps/web/app/vite.config.ts:11`) and projects live in localStorage.

## 1. Services map

| Service | Start command | Storage | Windows, no key, no database |
| --- | --- | --- | --- |
| Context API (older engines) | `uv run python -m mde_context_api --port 8100` | Postgres | No in-memory flag (`apps/context-api/src/mde_context_api/__main__.py:63-78`). The CLI `mde chat --local --memory` can |
| Compass (interview, Brief) | `uv run python -m mde_compass --memory --port 8110` | Memory or Postgres | Yes, but a restart loses everything. Database mode is "unverified on Windows" (`docs/runbooks/compass.md:222`) |
| Research | `uv run python -m mde_research_agent --port 8120` | Files | Starts but cannot run: live only, 409 `not_ready` without keys |
| Spec | `uv run python -m mde_spec_agent serve --port 8130` | Files | Yes, offline is the default. This laptop holds 7 offline runs, 6 approved |
| LLM gateway API | `uv run uvicorn mde_llm_gateway_api.main:app --port 8101` | Ledger file | Yes, with `GATEWAY_SERVICE_TOKEN`. Not for browsers |

Verify is a library inside Spec. Each console is a static page served by its own agent.

- **Who calls whom:** no agent calls another over HTTP. The Context API runs the older engines in-process. Compass's hand-off only logs (`agents/compass/src/mde_compass/engine/handoff.py:28-51`).
- **Current path:** the agents are the active work; the older engine is finished in mock mode (`docs/implementation/archive/CURRENT_STATE-to-2027-01.md`, section 1). Which one the website uses is undecided (`docs/frontend/CLAUDE-FRONTEND-HANDOFF.md:113`).
- **Brief to Research to Spec:** by file.
  - Compass's `GET /v1/compass/sessions/{id}/export` JSON goes to Research as a request body, an upload or a file.
  - Spec reads that JSON plus Research's run folder (`agents/spec/src/mde_spec_agent/bench/inputs.py:99-106`).
  - An adapter is "designed here, not built" (`docs/api/spec-agent.md:7`).
- **Gate 1 is not enforced between agents.**
  - The export works before approval.
  - Research flags an unapproved Brief but still runs it (`agents/research/src/mde_research_agent/intake/formats.py:10-12`), although its API page promises a 422.
  - Spec only warns.

## 2. Streaming transport

All four streams are server-sent events (SSE), stored first and numbered from 1, so clients can replay.

| Stream | Event body | Resume and limits |
| --- | --- | --- |
| `/v1/sessions/{id}/stream` (Context API) | event JSON, SSE `id` is the sequence | `Last-Event-ID` beats `?after=`; keepalive 15 s; closes at 900 s; 5 per caller |
| `/v1/compass/sessions/{id}/stream` | `{idx, direction, type, event_id, turn_id, seq, payload, at}` | same, 8 per caller |
| `/v1/research/runs/{id}/events` | `research.event.v1`: `{id, seq, ts, run_id, type, phase, label, detail, counters…}` | `?after=` beats the header |
| `/api/runs/{id}/events` (Spec) | `spec.event.v1`: `{seq, type, at, run_id, step?, data}` | `?after=` beats the header |

- **Auth:** the first three need a bearer token plus tenant and user headers, which `EventSource` cannot send. Spec has no auth.
- **Client traps:** events are named, so `onmessage` never fires. With Research and Spec, `?after=` in an `EventSource` URL replays on every reconnect.
- **Progress:** Compass commits a turn's events together at the end, so a long turn shows nothing until it finishes.
- **Token streaming:** none. The gateway has no streaming code, and `assistant_delta` is never emitted (`agents/compass/src/mde_compass/domain/events.py:225-229`).
- **WebSocket:** no document mentions it and no service uses it. SSE covers one-way text, file and progress streaming, so WebSocket would need a new decision.
- **Code streaming:** nothing here generates app code. The front-end engine is a future roadmap step (`docs/architecture-v3/09-roadmap-and-repo-delta.md:26`). An editor pane could show Spec's real pack files today, through `/api/runs/{id}/pack/tree` and `/pack/file`.

## 3. Identity

| Topic | In code | Only planned |
| --- | --- | --- |
| Sign-in | Developer token plus identity headers, or a fixed token table | Provider "not decided" |
| Organisations | A tenant id, except in Spec; no users or membership table | SSO and SCIM, deferred (`docs/architecture-v3/02-system-architecture.md:137`) |
| Roles | Context API: real gate roles. Compass: approver ids come from the request body, a simulation | Viewer, admin |
| Ownership | Context API: owner or gate role, else 404. Compass: anyone in the tenant can open a session by id (`engine/service.py:459-465`) | |
| Sharing | None | Share links, reviewer invites |
| Audit | Append-only events and approval records; no export route | Exportable audit |
| Credits | Developer spend caps only | A credits label in a layout sketch |

## 4. Projects and sessions

| | Create | List | States | Approval binds to |
| --- | --- | --- | --- | --- |
| Context API | `POST /v1/sessions` | No route; the store has `list_for_owner` | DISCOVERING, BRIEF_REVIEW, PLANNING, PLAN_REVIEW, HANDED_OFF, PAUSED, STOPPED, ARCHIVED | `version` + `hash`, both gates |
| Compass | `POST /v1/compass/sessions` | `GET`, newest 50 | WELCOME, INTAKE, UNDERSTANDING, INTERVIEWING, PLAYBACK, SEEDING, PROBING, BRIEF_REVIEW, APPROVED, CHANGING, PAUSED, ARCHIVED | Gate 1: `version` + `brief_hash` |
| Research | `POST /v1/research/runs` | `GET /api/runs` | queued, running, committing, complete, partial, failed, skipped, interrupted, cancelled | No gate |
| Spec | `POST /api/runs` | `GET /api/runs` | queued, running, paused_g15, awaiting_g2, approved, partial, failed | Gate 2: `content_hash` |

No service can rename or delete; the first two only archive. Resuming means reading the snapshot and reopening the stream. Nothing links the agents' ids into one project.

The demo differs from the servers:
- It draws 2 question types; Compass has 8 (`agents/compass/src/mde_compass/domain/cards.py:12-21`).
- It computes approval hashes in the browser.
- It has no stage for Spec's extra scope gate, G1.5.
- Its phone preview has no server source. Spec's screen view is content "with no position" (`docs/api/spec-agent.md:67`).

## 5. CORS, proxy, cookies, limits

There is no CORS and there are no cookies in any service.

| | Context API | Compass | Research | Spec |
| --- | --- | --- | --- | --- |
| Origin check on POST | No | No | Yes | Yes |
| CSP | No | Yes | Yes | Yes |
| Body limit | 1 MB | 256 KB | 8 MB per run | 256 KB |
| File upload | None | 15 MB each; 10 files, 60 MB, 300 pages per session | Export, 25 MB | Export, 8 MB |
| Rate limit | 10 sessions/min, 100/h | Streams only | 1 run at a time (default) | 1 run at a time (default) |

- Research and Spec accept a browser POST only when `Origin` is `http://` plus `Host` (`agents/spec/src/mde_spec_agent/api/security.py:29-44`). Behind HTTPS, every POST gets 403.
- Never proxy Research's `GET /api/session`: it returns the developer token (`agents/research/src/mde_research_agent/api/app_routes.py:93-102`).
- Research and Spec both use `/api/*`, so each needs its own prefix.

## 6. ADR 0019 (`docs/adr/0019-customer-website-frontend-stack.md`)

**Rules (38-42):**
1. The browser talks to one address; no agent port, token or key reaches it.
2. Sign-in is a server-set HttpOnly cookie.
3. Approval and completion come only from server events, never a timer.
4. The phone is real HTML, later a sandboxed frame.
5. Uploads go to Python; no web image library opens customer files.

It also requires static output, a pinned lockfile, reduced motion, an API client generated from OpenAPI, and UI tests against Python in mock mode.

**Rejected:** Next.js 16, TanStack Start, Astro plus a separate app, GSAP, React Three Fiber, CSS/SVG glass refraction, TypeScript 7.1.

**Your topics:**
- **3D:** Three.js was for the background only, and D-238 removed it.
- **Code editor:** not mentioned.
- **Transport:** `EventSource`.
- **Hosting:** open, "any static host or the existing FastAPI servers" (56).

## 7. Repository rules

- The front end uses only HTTP APIs and JSON Schemas, never agent code. An overhaul or a merge to `main` needs the owner's yes (`docs/implementation/GLOBAL_RULES.md:7-41`).
- `CLAUDE.md`: never read `.env`; live calls only by the lead; docs change with behaviour.
- `.claude/rules/` has nothing on the website.

| Decision | In `docs/implementation/DECISIONS.md` |
| --- | --- |
| D-204 | Stack chosen; "Not decided: the sign-in provider" |
| D-205 | Build in a data folder; replaced by D-235 |
| D-235 | "conversation left and the phone preview right" |
| D-236 | Sign-in dialog; "coral once per screen, no sparkles icon" |
| D-237 | Design references shared through `main` |
| D-238 | V3 meadow exactly; "Canvas 2D, not Three.js" |
| D-239 | "Merging into `main` needs the owner's yes" |
| D-240 | ChatGPT's frontend kept as one version |

**Checks:** `scripts/docs_check.py` rejects stray `.md` files, and the secret scan covers every tracked file. `apps/web/tests` covers the old console. CI has no Node step, so the website's lint, types, unit and e2e tests never run there.

## 8. PROGRESS.md of that day (354-372; now archive/PROGRESS-to-2027-01.md)

- **Done:** homepage, demo sign-in, the workspace through both gates, V3 look, 111 unit and 47 e2e tests.
- **Open:** a physical phone check, and the owner's review and merge. Website tests were not run on the combined branch (385).
- **Missing:** connecting to a server is not listed at all.

## 9. Gap list

Sizes are my judgement.

| # | Build | Size | Owner |
| --- | --- | --- | --- |
| 1 | ADR: agents or Context API, sign-in provider, hosting | Small | Lead, owner |
| 2 | One site API: project record, both gates enforced, merged events | Large | New `apps/` service, `packages/persistence` |
| 3 | Users, organisations, cookie sessions, CSRF, per-user ownership | Large | Site API, Compass |
| 4 | Automatic Compass to Research to Spec hand-over | Medium | Site API |
| 5 | Compass on Postgres under Windows | Small | `agents/compass` |
| 6 | Project list, rename, delete, share | Medium | Site API |
| 7 | Screen data for the phone preview | Medium to large | Spec views |
| 8 | Progress inside a turn, then token streaming | Large | `packages/llm-gateway`, Compass |
| 9 | Many runs at once, shared storage | Large | Research, Spec |
| 10 | Credits, rate limits, real approvers, audit export | Large | Site API |
| 11 | HTTPS origins, containers (`infra/` is empty), web CI | Medium | `infra/`, `.github/` |
| 12 | OpenAPI for typed clients (Spec turns its own off) | Small | Each agent |
| 13 | The code generator | Very large | Outside this repo |

For item 1: the documented plan to mount agents in the Context API (`docs/architecture-v3/02-system-architecture.md:153`) breaks today's layer rule (`.importlinter:28-36`). Calling them over HTTP does not.

**Smallest honest path this week**
1. Set `COMPASS_STRUCTURE=on`, then start Compass and Spec with the commands above. Avoid the `scripts/*_app.py` launchers: their `os.kill(pid, 0)` check looks unsafe on Windows.
2. In Vite, proxy `/v1/compass` with the developer headers added through its `headers` option, and Spec under its own prefix. Leave `changeOrigin` off. `EventSource` then works and no token reaches the browser.
3. Replace `app/demo/` for the interview, Brief and Gate 1, using the server's version and hash.
4. Fetch the export and refuse it if `approved_baseline` is null. Upload it to Spec, start an offline run, then show G1.5 and Gate 2.
5. Skip Research, or show a saved real run labelled as recorded. Five are in `docs/research-agent/outputs/claude-2026-11-13/`, results only. `apps/web/tests/fake_research_server.py` can drive the live feed.
6. Show a "mock" badge: Compass's mock questions literally say `[mock]`.

**Test first:** I found no test that a mock interview's export passes Spec's intake, which needs an idea and one in-scope feature.
