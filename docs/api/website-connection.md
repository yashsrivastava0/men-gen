# The website's connection to our agents

How `apps/web/app` talks to Compass, Research and Spec on this computer, what is still missing, and what a real server has to
do in place of the dev server's proxy. Read from the agents' code and checked against saved and practice runs on 2026-12-23.
The agents' own pages stay the reference: [compass.md](compass.md), [research-agent.md](research-agent.md),
[spec-agent.md](spec-agent.md).

## In plain words

1. A person types an idea. If Compass answers at that moment, the project is **live**: from then on every word on the page comes
   from our agents. If it does not, the closest recorded example plays, and the page says so.
2. **Compass** asks at most 8 questions, then a few picture questions about the look, and writes the complete package (kept in the Brief). The person reads one page, changes what they like and approves one version.
3. **Research** reads the web about that Brief. The person watches, may stop it, and reads what it found. If Research is not
   there, this step is left out and the plan is written from the Brief alone.
4. **Spec** asks what can wait for a later version, writes the plan and asks for approval. The person approves one version of it.
5. The build after that does not exist yet.

The browser never talks to an agent. It asks its own address, `/agents/...`; a small go-between, the **proxy**, passes on what is
on its list and nothing else. No port, token or key of an agent ever reaches the browser. An approval is sent once, names exactly
what it approves, and counts only when the agent says so.

## Run it: the whole flow, or one agent at a time

One command from the repository's folder. Ctrl+C stops what it started, and nothing else.

```bash
just flow                 # Compass, Research, Spec and the website, together
just flow compass         # one agent alone, with its own page (also: research, spec, web)
just flow spec web        # any mix
```

Verify and the harness start alone too, in a terminal of their own (`just flow verify <book>`, `just flow harness <book or app>`).
They are not part of the whole flow and the website does not talk to them: [run-one-part](../runbooks/run-one-part.md).

Without `just`: `uv run python scripts/flow.py [compass research spec web]`. The website needs `pnpm install` once, in
`apps/web/app`.

| Part | Its page | Practice | Live |
| --- | --- | --- | --- |
| compass | `http://127.0.0.1:8110/ui/` | stand-in answers, projects in memory | `python -m mde_compass`, projects in Postgres (`just db-up`, `just compass-migrate`; `--memory` to do without) |
| research | `http://127.0.0.1:8120/` | its offline test app: **what it finds is made up** (about a tool library), whatever the idea | `python -m mde_research_agent` |
| spec | `http://127.0.0.1:8130/` | stand-in answers | `python -m mde_spec_agent serve` |
| web | `http://127.0.0.1:5180/` | the flow through all the agents that answer | the same |

The mode is the agents' own `LLM_MODE` (environment or `.env`), and the command never sets it. Not `live` is practice: no
model, no network, no money. Practice runs of Research and Spec are kept in `data/practice/`; live runs where the agents
keep them anyway, and Spec is told where Research saves. Logs: `.cache/flow/<part>.log`, with errors also shown in the
terminal. `just trace` lists the model calls and `just eval` grades the results ([trace-and-eval](../runbooks/trace-and-eval.md)). A page that shows Research in
practice mode says "LIVE" in a red bar under "TEST FAKE": the bar belongs to the app the test double stands in for.

- `curl http://127.0.0.1:5180/agents/status` says which agents answer.
- **Name the city and the country in the idea.** In practice mode
  this one has gone all the way to an approved plan (checked before the complete package, not since): "An app for my yoga studio in Bengaluru, India: members book classes, pay for a
  monthly pass and get reminders". A bakery does not: its practice features all stay "nice to have", and Spec then stops with
  `missing_need`.
- `node scripts/live-walk.mjs --out <folder>` (from `apps/web/app`) walks the same way by itself, in a browser of its own, with a
  picture of every step, a refresh in the middle and the refusal of an old version. `PW_EXECUTABLE` names another browser.
- The ports are fixed in `scripts/agents-proxy.ts`: Compass 8110, Research 8120, Spec 8130.
- The proxy exists only in the dev server. The built site (`pnpm preview`) is plain files and always plays the examples.
- Nothing about live models is set in the website. `LLM_MODE` belongs to the agents: it is their one switch.

## The way a request goes

```
browser  ->  /agents/... (same address as the site)  ->  scripts/agents-proxy.ts  ->  Compass 8110, Research 8120, Spec 8130
```

- The proxy holds a closed list of methods, paths, query values and sizes. Whatever is not on it is a 404, also when the agent
  has it. Some bodies are looked at too: an approval without a version and a fingerprint does not leave this computer.
- It answers only pages of its own address on this computer (Host, Origin and `Sec-Fetch-Site`).
- It sends its own headers. Nothing the browser sent goes along by itself, and of an agent's headers only the kind of content
  comes back.
- The approved Brief goes from Compass to Research and Spec inside the proxy, byte for byte. The browser names the project, the
  version and the fingerprint; it never carries the document, so it cannot change it on the way.
- HTML pages of the dev server carry the header `Server-Timing: agents`. A page can read that about itself, so the site
  can know that there is somebody to ask, and need not try on a plain file server.

| Where it is in the code (`apps/web/app/`) | What it does |
| --- | --- |
| `scripts/agents-proxy.ts` | the proxy |
| `app/session/live/http.ts`, `stream.ts` | one request; one stream that goes on where it was cut |
| `compass.ts`, `research.ts`, `spec.ts` (in `app/session/live/`) | one agent each: what is asked, and when |
| `compass-story.ts`, `research-story.ts`, `spec-story.ts` | pure: the agent's events in, the page's events out |
| `research-book.ts` | pure: a research book as the topics, findings and result of the Research page |
| `compass-brief.ts`, `spec-plan.ts`, `spec-words.ts` | pure: the agent's documents in the page's shape and in plain words |
| `spec-book.ts` | pure: the second yes of a build book (`views/looks`) in the page's shape |
| `run-feed.ts` | follows a run of Research or Spec |
| `index.ts` | joins the three into one project: see [From one agent to the next](#from-one-agent-to-the-next) |

## Every address

`{s}` is a Compass session (`ses_...`), `{q}` a run of Research (`rrn_...`), `{r}` a run of Spec (`run_...`). Bodies and answers are
JSON unless noted.

### The proxy's own

| Browser asks | Body | Answer | Notes |
| --- | --- | --- | --- |
| `GET /agents/status` | none | `{compass, spec, research}`, each true or false | From the agents' health pages, 1.5 s at most. Nothing else of those pages is passed on. |
| `POST /agents/research/runs` | `{session, version, hash}` | `{run_id}` | Fetches the export from Compass, refuses it unless version and hash are the approved ones (409 `not_approved`), starts the run. |
| `POST /agents/spec/runs` | `{session, version, hash, research?}` | `{run_id, research}` | The same towards Spec. `research` is the finished run about this very Brief; another one is a 409 `research_mismatch`. In the answer, `research: false` means that the plan is written without it: none was named, or Spec could not find it. |
| `POST /agents/spec/cost` | `{session, version, hash, research?}` | `{live, calls, low_micros, high_micros, minutes_low, minutes_high}` | What writing the plan would cost, counted without calling a model; the same checks as the start, which it does not make. `{live: false}` in practice mode. Before a plan that costs money the page says this and waits for a yes (the button, or a typed yes) |

### Compass (`/v1/compass`, needs identity headers)

| Browser asks | Body | Answer |
| --- | --- | --- |
| `POST /agents/compass/sessions` | `{mode: "guided", locale, user_label: ""}` | 201, the session (`id`, `state`, `brief_version`, `approved_version`, ...). The proxy takes no other mode. |
| `GET /agents/compass/sessions/{s}` | none | the session |
| `POST .../{s}/events` | one inbound event with an `event_id` | `{accepted, duplicate, events}` when the turn has ended, which can take minutes |
| `GET .../{s}/stream?after=` | none | SSE, see below |
| `GET .../{s}/history?after=&limit=` | none | `{items, next_after_idx}`, both directions, at most 200 |
| `GET .../{s}/brief?version=` | none | the raw Brief of that version |
| `GET .../{s}/brief/view?version=` | none | the Brief as a page: `header`, `sections`, `footer`, `brief_hash` |
| `GET .../{s}/package` | none | the approval page of the complete package; `ready: false` (or 404) for an older conversation, which keeps the Brief page |
| `GET .../{s}/package/document` | none | the long document, as markdown |
| `POST .../{s}/uploads` | multipart `file`, 15 MB | the stored file |
| `POST .../{s}/gate` | with a package `{type: "gate_decision", decision: "approve", event_id, version, brief_hash, section_hashes}`; for an older Brief `{type: "approve_all", event_id, version, brief_hash}` | `{accepted, state, version, brief_hash, baseline, blockers}`; 409 `conflict` for an old version |

The site sends only some of the events Compass knows: the list is `EVENTS` and `COMMANDS` in the proxy. It includes `card_others` ("show me others") and `package_action` (one touch on the approval page); the only command is `undo`.

### Research (`/v1/research`, needs identity headers)

| Browser asks | Body | Answer |
| --- | --- | --- |
| `GET /agents/research/runs/{q}` | none | the snapshot: `status`, `counters`, `targets`, `last_seq` |
| `GET .../{q}/events?after=` | none | SSE, see below |
| `GET .../{q}/result` | none | the findings with their sources, once the run has ended; a few megabytes for a large app |
| `POST .../{q}/skip` | none | 202: it stops and keeps what it has |

`GET /api/session` of Research returns its token. It is not on the list and must never be.

### Spec (`/api`, no identity, checks that Origin is its own address)

| Browser asks | Body | Answer |
| --- | --- | --- |
| `GET /agents/spec/runs/{r}` | none | the snapshot: `status`, `step`, `gates`, `partial_reason`, `content_hash`, `approved_hash`, `last_seq` |
| `GET .../{r}/events?after=` | none | SSE, see below |
| `GET .../{r}/views/{g15,g2,graph,data}` | none | the plan in parts, for a person to read |
| `GET .../{r}/views/journey/{id}` | none | one journey with its exceptions |
| `GET .../{r}/pack/tree`, `.../pack/file?path=` | none | the files of the plan; a file is text and is fetched when someone opens it |
| `POST .../{r}/g15` | `{decision: "approve", moves: [{item, to}], everything_in_one_release}` | `{recorded}`: what waits for a later version |
| `GET .../{r}/views/looks` | none | only for a run with a build book: the page of the second yes ([spec-agent.md](spec-agent.md)) |
| `GET .../{r}/drawings/{SCR}.{A}.svg?look=&dark=` | none | one layout drawn in one look, a picture. `look` is 1 to 3, `dark` true or false |
| `POST .../{r}/changes` | `{content_hash, offers: {OFF-001: bool}, answers: {CHK-001: text}, look?}`, 64 KB, at most 20 of each | 202 `{rerun: true}` when something has to be written again: the run goes on and waits again with a new hash. A look alone: `{rerun: false}`, same hash |
| `POST .../{r}/g2` | `{decision: "approve", content_hash, acknowledge_blockers, look?}` | `{status: "approved", content_hash}`. `look` (1 to 3) belongs to a build book; without it the recommended one is taken |
| `POST .../{r}/changes/preview` | the same as `changes` | what the change would cost and what is left; nothing is changed. A refusal for money is told in the page's own words (`spec-book.ts`) |
| `POST .../{r}/take-back` | none | the snapshot: a change that ended half way is gone, and the plan from before it waits for the yes with its old hash |
| `POST .../{r}/stop`, `.../resume` | none | 202 |

## From an agent's events to the page

| Agent | Shape | Goes on after | Ends |
| --- | --- | --- | --- |
| Compass | `{idx, direction, type, event_id, turn_id, seq, payload, at}`; the stream has only what Compass says | `after=<seq>`; the history has its own `after=<idx>` | after 15 minutes, by design; at most 8 streams for one caller |
| Research | `{id, seq, ts, type, target_id, label, detail, counters}` | `after=<seq>` | at `run.finished`, `run.skipped`, `run.failed`, or after an hour |
| Spec | `{seq, type, at, run_id, step, data}` | `after=<seq>` | when the run waits or ends |

Each sends a sign of life every 15 seconds. A connection that is silent for 45 seconds is replaced; after a failure the site waits
1, 2, 4, 8, 15, then 30 seconds, and says "offline" from the fourth failure on. A page that opens late reads everything until now
and draws it once.

**Compass's history is the project's log.** The stream only says that something happened; the site then reads the history after
the last `idx` it has. It holds the person's side too, so a refresh and a second window draw the same page.

| Compass says | The page |
| --- | --- |
| in `user_message` | the first is the idea; later ones are lines of the conversation |
| `playback` | "Here is what I understood" |
| `question_batch`, a `card` that is new | questions; the same open ones again change nothing. A `features` card is a list with first, later, no; a `look` card draws the person's main screen in each answer |
| in `batch_answer` | the answers, then "Reading your answers" or "Writing your Brief" |
| `brief_ready`, `brief_patch` | the Brief of that version is fetched and shown; with a package, the approval page from `/package` |
| in `approve_all` with an old version or hash | "This Brief changed after you opened it" |
| `brief_approved` | approved, with the version and hash of the event |
| `notice`, `assistant_message` | only what a person can use; repeats and "see the list on the right" are dropped |
| `error` | the work failed, with "Try again" |

| Research says | The page |
| --- | --- |
| `run.started`, `plan.ready` | the handover, then the topics on the board |
| `target.started`, `.covered`, `.not_found`, `.cancelled` | a topic is checked, answered, partly answered, not found, dropped |
| `query.issued`, `page.reading`, `page.read` | the one line that says what is happening now |
| `fact.found`, `.verified`, `.rejected` | a finding is being checked, holds, or is set aside |
| `run.finished`, `run.skipped` | the saved result takes the place of the live findings: sentences, sources, gaps, where the web and the Brief disagree, and what similar apps have that the Brief does not name. The last is there to read, without a yes or no: no agent takes the answer |
| `run.failed` | the work failed. "Try again" only for `interrupted`, `stalled` and `internal_error`, and it starts a **new** run |

A Brief with a complete package gets a **research book** (`research.book.v1`) as its result. While it runs, the topics are
the steps of the run. When it is done they are replaced by the book's sheets (features, journeys, screens), with every find
under the first sheet it serves, its page and its date; `offers` become the list of what similar apps have, `against_user`
lines the places where the web and the Brief disagree (`app/session/live/research-book.ts`).

| Spec says | The page |
| --- | --- |
| `step.started` intake, plan / product, design, join, freeze / gloss, screens, hero / behav, copyl, assemble / verify, g2summary | the five phases of the plan |
| `gate.opened` g15 | "What can wait for a later version?" (`views/g15`) |
| `gate.opened` g2 | the plan (`views/g2`, `graph`, `data`, the journeys, `pack/tree`), offered only when all of it could be loaded. With a build book (`book: true` in the snapshot) also `views/looks`: three looks drawn on the main screen, small and in full size, light and dark, up to 8 offers and 5 open questions, and then the yes. An offer or an answer makes the run go on and the gate opens again with a new hash |
| `gate.opened` g2 with `taken_back` | the same plan and version as before the change, and a line that says so |
| `run.partial` | stopped, or why the plan could not be finished. During a change of a build book also "Take the change back" |
| `run.failed` | the work failed. During a change the earlier plan is still there and can be taken back |
| `gate.closed` g2 | approved, with the hash of the run |

Spec writes its checks, differences and risks for builders. `spec-words.ts` says those its code can make in plain words, by the
number of the check or the shape of the sentence. One it does not know is only counted, and stands word for word behind "Details
for builders". Open checks are gaps in our own work, so the person is told and not asked to decide.

## Errors

| Agent | Shape | Codes that matter here |
| --- | --- | --- |
| Compass, Research | `{code, message}` | 401, 404, 409 `conflict`, 413, 422, 429, 503 |
| Spec | `{error: {code, message, fix?}}` | 400, 404, 409 `conflict` / `gate_required` / `run_active` / `budget_blocked`, 413, 422 `refused_estimate`, 503 `not_ready` |
| the proxy | `{code, message}` | 400 `bad_request`, 403 `other_origin`, 404 `not_found`, 409 `not_approved` / `research_mismatch`, 413 `too_large`, 415 `wrong_type`, 502 `agent_down`, 504 `too_slow` |

The agents' own messages are for programmers. The page has its own words for a code (`session/trouble.ts`, `http.ts`).

## From one agent to the next

What `session/live/index.ts` decides, and what the person sees of it:

- **Staying live.** A project begins with our agents only when Compass answers at that moment. After that it stays with them: an
  agent that is away is waited for, and the page says "Mobigen is not answering".
- **No Research here.** After the approval of the Brief the site asks which agents answer. Without Research the project notes that,
  the Research step stays closed and says why, and the plan begins at once with a note that nothing was checked on the web.
- **Research has ended, or was stopped.** The plan begins when the person presses "Write my plan", not by itself.
- **Research failed.** "Write the plan without it" is always there; "Try again" only where it can help. It starts a new run.
- **Spec cannot use the research** (it is about another Brief, or gone). The plan is written without it, and the page says so.
- **After the approval of the Brief** no agent takes a message, so a line says that where the text box was.
- **What is saved** in the browser are the names at the agents, and answers whose arrival nobody has confirmed. After a refresh the
  whole story is told again from the agents' own logs.
- **Two windows** start one run between them: they take turns through a browser lock.

## How it is tested

`tests/stand-in/` plays Compass, Research and Spec from saved practice runs. The real proxy stands in front of it, so only the
agents are played. No agent, model or key is needed.

- `tests/unit/live-walk.test.ts`: the connection without a browser.
- `tests/e2e/live.spec.ts`: seven ways through the built site. The whole way to an approved plan, a refused old plan, an agent away
  and back, no Research, Research stopped, Research failed and started again, and the page opened again in the middle of the work.

## Rules that must hold

- **A repeat has the same `event_id`.** Compass answers a known id with `duplicate: true` and does nothing. After an unclear
  failure the site first looks in the history whether the event arrived.
- **An approval is sent once.** It is never repeated by the program. After an unclear failure the site reads the state from the
  agent and shows that.
- **An approval names its version and hash.** The agent refuses an old one; the page shows the refusal and the new version.
- **Only the agent says** that something is approved or finished.
- **Reading may be repeated, sending may not:** a failed read is tried twice more.
- **A blank answer is a skip.** "Decide the rest" is `decide_rest: true` and leaves the blank ones out.
- **No size is asked.** The idea goes first; Compass takes the size from the features.
- **Pictures are put off kindly** (`lib/pictures.ts`): Compass cannot read them yet.
- `hard_cap` in a batch's progress is Compass's own limit. It is not read and not shown.
- Text from the agents, the web and the person is shown as text. A link is a link only when it begins with `http`.
- What an agent does not say, the page does not show.

**Approving the Brief.** `approve_all` accepts every open assumption and the structure in a **new version**: approving version 9
gives an approved version 10. Compass can also answer `accepted: false` with a new version, when accepting one assumption changed
another. The page then shows the new version and asks again. Blockers about undecided assumptions and the structure are settled by
`approve_all` itself, so the page does not list them; missing answers and failed probes are listed.

**Approving the plan.** Spec approves by hash. With open checks it also wants `acknowledge_blockers: true` and answers 409
`gate_required` without it: that is the tick at "Approve it anyway".

## What a real server has to do

The proxy is part of the dev server and stops with it. Before anyone else uses the site, a server of ours takes its place and
does the same, and in addition:

1. **Identity from the signed-in account.** The proxy sends one fixed tenant and user, so everybody at this computer is the same
   person. The server sets `X-Tenant-Id`, `X-User-Id` and a token per account, and checks that a session or run belongs to the
   account before it passes a request on. Spec has no identity at all: the server has to keep which run belongs to whom.
2. **The same closed list,** the same limits on size and time, and a limit on requests and on started runs for each account.
3. **Protection against other sites:** same origin only, or a CSRF token together with a cookie that is `HttpOnly`, `Secure` and
   `SameSite=Lax`. Cookies end at the server and are never sent to an agent.
4. **Streams without buffering,** closed when the browser goes away, with room for turns of several minutes.
5. **The approved Brief from agent to agent,** with version and hash compared and passed on byte for byte, as the proxy does; and
   the check that a Research run is about this Brief.
6. **Projects on the server.** Today the list of projects is in the browser; on another computer it is empty.
7. **HTTPS outside, a private network inside.** The agents stay unreachable from the internet.

## Missing in the agents

What a real product needs and our agents do not have yet. Until then the page leaves it out or says so; it never pretends.

### Compass

| Missing | What happens today |
| --- | --- |
| A check that the first version has something in it | A Brief whose features are all "nice to have" can be approved. Every feature then waits for later, and Spec stops with `missing_need`. |

### Research

| Missing | What happens today |
| --- | --- |
| Someone who takes a yes or no to a suggestion | Suggestions are there to read. Spec's API has a place for choices about its own suggestions, nothing connects the two. |
| Going on after a failure | A failed run cannot be resumed. A new one starts from the beginning and is paid again. |
| The same names for a finding while it runs and when it is saved | The result numbers its findings anew. The site matches them by topic and title. |
| `fact_id` when a finding is rejected as `unsupported_field` | The site cannot say which one it was; the saved result settles it. |
| Clean titles | Suggested details end in "(None)" when the kind of value is unknown; names are in small letters ("pdf invoicing"). The site mends both. |

### Spec

| Missing | What happens today |
| --- | --- |
| Changing the plan | Spec takes no remark, no answer to "to confirm" and no edit. A plan can only be approved, stopped or started again. |
| A version number | It has only `content_hash`. The page counts version 1 and approves by hash. |
| Which kind of screen it is, and which feature it serves, in a view | The site reads the kind from the files of the pack. It groups what can wait by the names of the screens. |
| Words for people | See above: the site translates sentence by sentence and has to follow every new one. |
| A code in `run.failed`, and a way to go on after it | The page can only say that the plan failed. |
| An honest number of open problems | "Problems the independent check found are still open" counts every serious finding, also those that were corrected. The page says how many were found and how many corrections were made. |
| Fetching the Brief and the research by itself | The proxy carries the Brief. Research is found only when both agents share one folder on one computer. |

## Still open

- **Which practice Brief leads all the way to an approved plan with the real agents.** None was found on 2026-12-23. A small bakery
  Brief is approved and then ends in `missing_need`, because its first version is empty. A small yoga studio, a school (medium) and
  a hospital group (large) came as far as the Brief: Compass approves it only once "Country and city" is filled in, and the trial
  did not do that. What Spec makes of those three is not known.
- The four commands above have not been run together in one go; Compass, Spec and the website have.
