# The website's connection to our agents

How `apps/web/app` talks to Compass, Spec and Research on this computer, and what a real server has to do in place of the
dev server's proxy. Read from the agents' code and checked against Compass and Spec running in mock mode on 2026-12-23.
The agents' own pages stay the reference: [compass.md](compass.md), [spec-agent.md](spec-agent.md),
[research-agent.md](research-agent.md).

## The way a request goes

```
browser  ->  /agents/... (same address as the site)  ->  scripts/agents-proxy.ts  ->  Compass 8110, Spec 8130, Research 8120
```

- The browser knows only `/agents/...`. No agent's port, token or name of a header is in the site's code.
- The proxy holds a list of methods and paths. Whatever is not on it is a 404, also when the agent has it.
- The approved Brief goes from Compass to Spec and Research inside the proxy. The browser names the project, the version
  and the hash; it never carries the document, so it cannot change it on the way.
- `LLM_MODE` belongs to the agents. The site has no setting for live models and does not ask for one.

## When a project is live

An idea typed by the person starts a live project when Compass answers at that moment (`GET /agents/status`). Otherwise the
closest recorded example plays, and the page says so. An example's own idea always plays the example.

## Every address

`{s}` is a Compass session (`ses_...`), `{r}` a run of Spec or Research (`run_...`). Bodies and answers are JSON unless noted.

### The proxy's own

| Browser asks | Body | Answer | Notes |
| --- | --- | --- | --- |
| `GET /agents/status` | none | `{compass, spec, research}`, each true or false | From the agents' health pages, 1.5 s at most. Nothing else of those pages is passed on. |
| `POST /agents/spec/runs` | `{session, version, hash}` | `{run_id}` | Fetches the export from Compass, refuses it unless version and hash are the approved baseline (409 `not_approved`), uploads it to Spec, starts the run. |
| `POST /agents/research/runs` | `{session, version, hash}` | `{run_id}` | The same towards Research. |

### Compass (`/v1/compass`, needs identity headers)

| Browser asks | Agent's address | Body | Answer |
| --- | --- | --- | --- |
| `POST /agents/compass/sessions` | `POST /sessions` | `{mode: "guided", locale, user_label: ""}` | 201, the session (`id`, `state`, `brief_version`, `approved_version`, ...). `mode: "standard"` is a 422. |
| `GET /agents/compass/sessions/{s}` | same | none | the session |
| `POST .../{s}/events` | same | one inbound event with an `event_id` | `{accepted, duplicate, events}` when the turn has ended, which can take minutes |
| `GET .../{s}/stream?after=` | same | none | SSE, see below |
| `GET .../{s}/history?after=&limit=` | same | none | `{items, next_after_idx}`, both directions, at most 200 |
| `GET .../{s}/brief?version=` | same | none | the raw Brief of that version |
| `GET .../{s}/brief/view?version=` | same | none | the Brief as a page: `header`, `sections`, `footer`, `brief_hash` |
| `POST .../{s}/uploads` | same | multipart `file`, 15 MB | the stored file |
| `POST .../{s}/gate` | same | `{type: "approve_all", event_id, version, brief_hash}` | `{accepted, state, version, brief_hash, baseline, blockers}`; 409 `conflict` for an old version |

Inbound events the site sends: `command` (`budget_quick`, `budget_standard`, `budget_thorough`, `undo`), `user_message`,
`batch_answer`, `card_answer`, `answer_edit`, `brief_edit`, `assumption_decision`, `link_added`.

### Spec (`/api`, no identity, checks that Origin is its own address)

| Browser asks | Body | Answer |
| --- | --- | --- |
| `GET /agents/spec/runs/{r}` | none | the snapshot: `status`, `step`, `gates`, `partial_reason`, `content_hash`, `last_seq`, `estimate` |
| `GET .../{r}/events?after=` | none | SSE, see below |
| `GET .../{r}/views/{g15,g2,graph,data}` | none | the plan in parts, for a person to read |
| `GET .../{r}/views/journey/{id}` | none | one journey with its exceptions |
| `GET .../{r}/pack/tree`, `.../pack/file?path=` | none | the files of the plan; a file is text |
| `POST .../{r}/g15` | `{decision: "approve", moves: [{item, to}], everything_in_one_release}` | `{recorded}` |
| `POST .../{r}/g2` | `{decision: "approve", content_hash, acknowledge_blockers}` | `{status: "approved", content_hash}` |
| `POST .../{r}/stop`, `.../resume` | none | 202 |

### Research (`/v1/research`, needs identity headers)

| Browser asks | Body | Answer |
| --- | --- | --- |
| `GET /agents/research/runs/{r}` | none | the snapshot: `status`, `counters`, `targets`, `last_seq` |
| `GET .../{r}/events?after=` | none | SSE, see below |
| `GET .../{r}/result` | none | the facts with their sources, once the run has ended |
| `POST .../{r}/skip` | none | 202 |

`GET /api/session` of Research returns its token. It is not on the list and must never be.

## Events

| Agent | Shape | Resume | Keep-alive | Ends |
| --- | --- | --- | --- | --- |
| Compass | `{idx, direction, type, event_id, turn_id, seq, payload, at}`, only outbound ones on the stream | `after=<idx>` | 15 s | after 15 minutes, by design; at most 8 streams for one caller |
| Spec | `{seq, type, at, run_id, step, data}` | `after=<seq>` | 15 s | when the run waits or ends |
| Research | `{id, seq, ts, type, target_id, label, detail, counters}` | `after=<seq>` | 15 s | at `run.finished`, `run.skipped`, `run.failed`, or after an hour |

**Compass's history is the project's log.** The stream only says that something happened; the site then reads the history
after the last `idx` it has. It holds the person's side too, so a refresh and a second tab draw the same page.

| Compass says | The page |
| --- | --- |
| in `command budget_*` | the size is chosen |
| in `user_message` | the first is the idea; later ones are lines of the conversation |
| `playback` | "Here is what I understood" |
| `question_batch` | questions; the same open batch again changes nothing |
| `card` of the welcome, or repeating the batch's first card | nothing |
| other `card` | one more question, answered with `card_answer` |
| in `batch_answer` | the answers, then "Reading your answers" or "Writing your Brief" |
| `brief_ready`, `brief_patch` | the Brief of that version is fetched and shown |
| `brief_approved` | approved, with the version and hash of the event |
| in `approve_all` with an old version or hash | "This Brief changed after you opened it" |
| `probe_result` with `passed: false` | its gaps are the words for what is missing |
| `notice` | only those a person can use; "See the list on the right" and repeats are dropped |
| `error` | the work failed, with "Try again" |

| Spec says | The page |
| --- | --- |
| `step.started` intake, plan / product, design, join, freeze / gloss, screens, hero / behav, copyl, assemble / verify, g2summary | the five phases of the plan |
| `gate.opened` g15 | "What can wait for a later version?" (`views/g15`) |
| `gate.opened` g2 | the plan (`views/g2`, `graph`, `data`, `pack/tree`) |
| `run.partial` | stopped, or why the plan could not be finished |
| `run.failed` | the work failed |
| `gate.closed` g2 | approved, with the hash of the run |

## Errors

| Agent | Shape | Codes that matter here |
| --- | --- | --- |
| Compass, Research | `{code, message}` | 401, 404, 409 `conflict`, 413, 422, 429, 503 |
| Spec | `{error: {code, message, fix?}}` | 400, 404, 409 `conflict` / `gate_required` / `run_active` / `budget_blocked`, 413, 422 `refused_estimate`, 503 `not_ready` |
| the proxy | `{code, message}` | 403 `other_origin`, 404 `not_found`, 409 `not_approved`, 413 `too_large`, 502 `agent_down`, 504 `too_slow` |

## Rules that must hold

- **A repeat has the same `event_id`.** Compass answers a known id with `duplicate: true` and does nothing. After an unclear
  failure the site first looks in the history whether the event arrived.
- **An approval is sent once.** It is never repeated by the program. After an unclear failure the site reads the state from the
  agent and shows that.
- **An approval names its version and hash.** The agent refuses an old one; the page shows the refusal and the new version.
- **A blank answer is a skip.** "Decide the rest" is `decide_rest: true` and leaves the blank ones out.
- **The size goes first,** then the idea.
- `hard_cap` in a batch's progress is Compass's own limit. It is not read and not shown.
- Only the agent says that something is approved or finished.
- Text from the agents, the web and the person is shown as text.

## Approving Compass's Brief

`approve_all` accepts every open assumption and the structure in a **new version**: approving version 9 gives an approved
version 10. Compass can also answer `accepted: false` with a new version, when accepting one assumption changed another. The page
then shows the new version and asks again. Blockers about undecided assumptions and the structure are settled by `approve_all`
itself, so the page does not list them; missing answers and failed probes are listed.

## What a real server has to do

The proxy is part of the dev server and stops with it. Before anyone else uses the site, a server of ours takes its place and
does the same, and in addition:

1. **Identity from the signed-in account.** The proxy sends one fixed tenant and user. The server sets `X-Tenant-Id`,
   `X-User-Id` and a token per account, and checks that a session or run belongs to the account before it passes a request on.
   Spec has no identity at all: the server has to keep which run belongs to whom.
2. **The same closed list,** the same limits on size and time, and a limit on requests for each account.
3. **Protection against other sites:** same origin only, or a CSRF token together with a cookie that is `HttpOnly`, `Secure` and
   `SameSite=Lax`. Cookies end at the server and are never sent to an agent.
4. **Streams without buffering,** closed when the browser goes away, with room for turns of several minutes.
5. **The approved Brief from agent to agent,** with the version and hash compared, as the proxy does.
6. **HTTPS outside, a private network inside.** The agents stay unreachable from the internet.

## Known gaps between the agents

| Gap | What happens today |
| --- | --- |
| Spec does not fetch from Compass | The proxy carries the export. |
| Research to Spec | Spec takes a `research_id` from the folder it shares with Research. Without Research it runs on the Brief alone and marks what it assumed. |
| A Brief whose features are all "nice to have" | Every feature moves to a later version, the first one has no kind of user, and Spec stops with `missing_need`. Compass has approved that Brief already. |
| No change to the plan after it is written | Spec has no chat and no edit. The page says so instead of pretending. |
| Spec's plan has no version number | It has only `content_hash`. The page counts version 1 and approves by hash. |
