# Research, Spec and Verify, read for the website

The events, routes, approvals and waiting times of the other three agents, from their code. Written on 2026-12-23 by a research agent for the website rebuild (`feat/web-studio`); kept as it was delivered, so that nobody has to look it up again. The short version and the decisions are in [README.md](README.md).

---

Read-only check at commit `72cc36b`; I started no app, test or model. Where docs and code disagree, this follows the code.

Path roots:
- `RE\` = `agents\research\src\mde_research_agent\`
- `SP\` = `agents\spec\src\mde_spec_agent\`
- `D\` = `docs\`

Both agents refuse other origins (`bad_origin`, no CORS), so the website needs a same-address proxy (`D\adr\0019-customer-website-frontend-stack.md`).

## A. Research (port 8120)

| Call | Body and reply |
|---|---|
| `POST /api/runs` | `{input_id}` returns `{run_id, program_id, status, created, queue_position, events_url}` |
| `POST /v1/research/runs` | `{program_id?, brief_export}` returns 201 `{run_id, program_id, status, events_url}` |
| `GET /v1/research/runs/{id}` | snapshot, for reload |
| `GET …/{id}/events?after=` | live events |
| `POST …/{id}/skip` | 202; ends early, keeps checked facts |
| `POST …/{id}/targets/{target_id}/cancel` | 202; drops one topic |
| `GET …/{id}/result`, `/overview`, `/review`, `/sources`, `/report`, `/metrics` | 404 until the result is saved |
| `POST …/{id}/items/{item_id}/reject` | `{reason}` returns `{item_id, rejected}` |
| `POST /api/runs/{id}/cancel-queued` | leaves the queue |

Code: `RE\api\app.py:105-279`, `app_routes.py:83-303`, `results_routes.py:39-158`. Headers: bearer token, `X-Tenant-Id`, `X-User-Id`. Errors: `{code, message}`.

**Live events are SSE** (`RE\api\sse.py:15-56`, `RE\domain\events.py:17-141`).
- Resume with `after` or `Last-Event-ID`. Keepalive is every 15 s. The stream closes on a terminal event or after one hour.
- Every event has `seq, ts, type, target_id, round, phase, label, detail, counters`.
- `label` is finished English text (`RE\data\labels\en.yaml`).
- `counters`: searches_used, searches_planned, searches_ceiling, pages_read, facts_verified, targets_done, targets_total, elapsed_s, eta_s.

| Event, in order | `detail` fields |
|---|---|
| run.started | load_class, load_score, minutes, plan_source, degraded, depth_word |
| plan.ready | targets (id, label, job, lane, priority, status, slots_required), declined, planned_searches, plan_source, country, slots_required |
| target.started | topic, job, lane, round |
| query.issued | query, variant, lang, country, provider, domain |
| search.results | count, domains, query |
| page.reading, page.read, page.skipped | domain, title; read adds chars, skipped adds reason |
| fact.found | fact_id, label (short title), kind, topic |
| fact.verified | adds domain, level (supported, partial, unchecked) |
| fact.rejected | reason, topic, label, fact_id |
| entity.discovered | name, kind |
| target.covered, target.not_found, target.cancelled | topic, job; the first two add slots_filled, slots_required; not_found adds queries |
| round.completed | round, slots_filled, slots_required, new_slots |
| gap.detected | targets, count |
| warning | code, message |
| run.finished, run.skipped | status, facts, pages, searches, usd, elapsed_s, stages, cost_by_step, fallbacks |
| run.failed | status, reason, code |

**Phases:** intake, plan, then search, read and verify for all topics in parallel (up to 4 rounds), audit, and commit (no event).

**True while it runs:** topics and their state, real search text, site names, page titles, fact titles moving from "checking" to "checked" or "set aside", products found, needed details filled ("19 of 19"), time left. Real topic labels: "Comparable freight booking dispatch apps", "What a Branch record holds".

**Not available live:** quotes, full claims, confidence. Quotes come from `/review` (`best_quote`) after saving.

| Live run | Minutes | USD | Searches / pages | Topics found | Facts: official / single source / unverified |
|---|---|---|---|---|---|
| Small, yoga | 5.6 | 0.61 | 45 / 73 | 15 of 15 | 209: 101 / 84 / 24 |
| Small, Porto | 5.8 | 0.27 | 47 / 78 | 12 of 17 | 235: 96 / 100 / 39 |
| Medium, Nashik | 5.3 | 0.50 | 111 / 163 | 27 of 34 | 361: 194 / 119 / 48 |
| Big, freight | 9.5 | 1.03 | 191 / 283 | 48 of 54 | 885: 438 / 309 / 138 |

Source: `D\research-agent\claude-provider-test-report-2026-11-13.md:70-80`. The app's own estimates are 3-6, 8-16 and 14-28 minutes (`RE\data\estimates.yaml:26-58`).

**Result `research.v5`** (`RE\domain\research.py`):
- **Facts, `items[]`:** label, claim, use_note, evidence (official, corroborated, single_source, unverified), confidence, impact, sources (domain, url, published_on), prevalence (seen_in, of, level).
- **Recommendations:** `suggestions` (features, screens, fields, states, validations; always "undecided") and `defaults_proposed`.
- **`confirm[]`:** why, rank, class (money, legal, identity, other), top. Three saved runs hold 95, 209 and 475 entries, with 20 marked top in each.
- **`conflicts[]` with the Brief:** topic, item_ids, note.
- **`gaps[]`:** label, reason, queries tried.
- **Also:** `dossiers`, `platform_constraints`, `compliance_register` (information, not advice), `lane_quality`.
- **Risks field:** not found.

**Questions back to the user: none.** The demo's confirm questions during research are invented (`apps\web\app\app\demo\types.ts:52-65`).

| State | Meaning |
|---|---|
| queued | one run at a time by default; position known |
| skipped | the person ended it; checked facts kept |
| partial | budget_stop, provider_down, unfinished, failures or a failed self-check; still usable (the Big run was partial) |
| failed | provider_down, no_results |
| interrupted | server restarted; must run again |
| refused (409) | budget_tripwire at USD 4.50, budget_exhausted at 5.00 |

## B. Spec (port 8130)

| Call | Body and reply |
|---|---|
| `POST /api/preview` | same body as a run; returns profile, inventory_count, phases, estimate, `live{allowed, blocked}`; creates nothing |
| `POST /api/runs` | `{compass_id, research_id?, consumer_profile?, offline}` returns 202 `{run_id}`, or 200 with `joined: true` |
| `GET /api/runs/{id}`, `/events?after=` | snapshot; SSE |
| `POST …/stop`, `/resume` | resume works only from `partial` |
| `POST …/g15` | `{decision: approve or change, moves[{item, to}], everything_in_one_release}` |
| `POST …/g2` | `{decision: "approve", content_hash, suggestion_choices, acknowledge_blockers}` |
| `GET …/views/`: g15, g2, screen/{sid}, journey/{flow_id}, graph, data, needs | JSON made for people |
| `GET …/pack/`: tree, file?path=, manifest, tasks, budget, checks, selfcheck, verify | files and reports |

Code: `SP\api\app.py:180-474`. Shapes: `D\api\spec-agent.md:34-111`. Errors: `{error: {code, message, fix}}`. There is no sign-in.

**Events** are `{seq, type, at, run_id, step, data}` (`SP\run\events.py:9-42`), with the same SSE rules. They carry no user text, so the UI must word every step. Order in a saved 60-screen offline run:

1. run.queued (estimate: low_micros, high_micros, minutes_low, minutes_high), run.started
2. step `intake`, plan.ready (profile, screens, consent_required, thin_input)
3. step `plan`, plan.ready again (merges, splits, proposal_changes, consent_requests, fused)
4. `product` and `design` together, validators.done (gate 1, blockers, warnings, degraded)
5. `join`, `freeze`, gate.opened (g15), gate.closed (decision), run.resumed (done)
6. `gloss`; then `screens`, `hero`, `behav` together, one checkpoint (batch) per roughly four screens; `copyl`
7. `assemble`, validators.done (gate 3, content_hash)
8. `verify` for deep apps, validators.done (gate "verify", canaries); `g2summary`
9. gate.opened (g2), gate.closed, run.finished (status "approved", content_hash)

Also: step.started, step.finished, call.finished (kind, tokens, cost_micros), banner (code, message), notice (what), repair.rcode, repair.reask, run.partial (reason, message), run.failed (error).

| | G1.5 structure | G2 final spec |
|---|---|---|
| Opens | deep apps, or when postponing something needs consent (`SP\run\pipeline.py:21-26`) | always |
| Shows | app map, roles, entities, screens, phases, waiting screens, shortened journeys | summary, app map, journeys, screens, data, differences from the Brief, confirm list, capability tiers, store rules, suggestions, risks |
| Approval binds | nothing | `content_hash` only, no version number; a stale hash gets 409 |
| Change | works for moving features between first release and later; the run restarts from the beginning | refused; no reopening after approval |
| Watch for | approving "everything in one release" also restarts | blockers need explicit acceptance; suggestion switches are recorded but change nothing |

Code: `SP\service.py:1195-1348`.

| Profile | Live USD (single runs) | Estimate shown | Live minutes |
|---|---|---|---|
| Quick | 0.04-0.08 | 7-12 min | not recorded |
| Standard | 0.145 | 9-17 min | not recorded |
| Thorough | 0.54 with Verify | 13-34 min | under about 18 |

Source: `D\spec-agent\README.md:15-19`, `HANDOFF.md:83-101`. For 140 screens the estimates reach 26-42 minutes and USD 0.52-1.00.

| | Yoga, Quick | Nashik, Standard | Freight, Thorough | One app, 140 screens (offline) |
|---|---|---|---|---|
| Apps / modules | 1 / 4 | 4 / 5 | 5 / 11 | 1 / 11 |
| Screens | 18 | 37 | 65 (Brief: 132) | 140 |
| Features | 6 | 7, 1 later | 17, 12 later | 29 |
| Roles / journeys | 4 / 4 | 9 / 7 | 15 / 71 | 15 / 65 |
| Entities / endpoints / rules | 5 / 26 / 12 | 10 / 59 / 16 | 22 / 107 / 52 | 22 / 107 / 52 |
| Files / tokens | 69 / 82k | 137 / 214k | 239 / 331k | 282 / 473k |
| Build tasks | 5 | 23 | 41 | 31 |

**Pack folder** (`D\spec-agent\outputs\mock-2026-11-14\`; real structure, placeholder wording):
- **Top level:** AGENTS.md, INDEX.md, index.json, MANIFEST.json (hashes), prefix.bundle.md.
- **`apps\`, `modules\`, `data-model\`**, and **`screens\`** (one card each, 2.6-5.4 KB).
- **`global\`:** design direction, navigation, roles, rules, glossary, behaviours, integrations, tokens, copy per language.
- **`contract\`:** OpenAPI, auth matrix, events, schemas. **`build\`:** build-plan.json.
- **Beside the pack:** `evidence\`, `graph.json`.

All files are written at once at `assemble`, with no event per file (`SP\run\steps_code.py:250-253`).

**Show customers:** app map, screens, journeys, roles, data in plain words, what waits and why, confirm list, differences from the Brief, store rules, languages.
**Internal:** tokens, call kinds, checkpoints, V-codes, critic_vendor, raw YAML and JSON.

## C. Verify

- **When:** only inside deep Spec runs, after `assemble` (`SP\service.py:995-1082`). It has no server. It does one reading test per build task (foundation tasks skipped), then a final critic.
- **Finding:** `{id, cls, node, field, change, reason, severity, source, code}` (`packages\spec-core\src\mde_spec_core\verify_port.py:91-172`).
- **What the user sees:** counts at G2 (`SP\views\g2.py:405-421`) and resulting risks. The raw list is at `/pack/verify`.

## D. Hand-off

- **Old pipeline:** `spec_ready {app_id, version, hash, git_sha, path, repo_dir}` after Gate 2 and a git commit (`D\specs\events-and-api.md:233`). Its receiver is a stub, `NoopFrontendEngine` (`packages\flow\src\mde_flow\handoff.py:238`).
- **New Spec agent:** `spec_ready` not found. The equivalent is `run.finished` (approved, content_hash) plus the pack folder and manifest. Nothing consumes it; the adapter is "designed here, not built" (`D\api\spec-agent.md:7-9`).

## E. Later engines: none built

Files are in `D\architecture-v3\` unless given.

| Item | Status |
|---|---|
| "Mandatory gates G1 Brief, G2 Spec, G3 Front-end preview (last user gate); policy gates G1.5, G2.5, G4" (`00-index-and-decisions.md:71`) | decided, owner |
| After G3, "backend and QA then run automatically" (`:77`) | decided, owner |
| Preview: "web link first, dev build for device, Expo Go only when the SDK matches" (`:73`) | decided |
| "never ship a store app that downloads or executes generated code" (`:87`) | decided |
| Waves: scaffold, foundation, one full journey, screens in parallel, cross-cutting, integrations, polish, full check (`04-spec-package-and-handoffs.md:102-132`) | decided |
| Expo, React Native, Expo Router, TypeScript | set in the stack profile |
| Backend TypeScript and PostgreSQL; preview hosting; coding harness | open (OI-1, OI-2, OI-3) |
| Design step "draws two or three looks on the same three real screens. The user picks one at Gate 2." (`D\status\context-audit-2026-12-22\README.md:105,133`) | idea; "needs the owner's yes" |
| Publishing automation | out of scope (`01-thesis-and-scope.md:35`) |

| Engine | In | Out (`04:165-167`) |
|---|---|---|
| Front-end | Spec slices, build plan, tokens, contract, scenarios | app repo, preview, usage map, deviations, build manifest |
| Backend | approved manifest, contract, fixtures | server, migrations, adapters, seeds, tests, deployment |
| QA | manifest, journeys, deployed backend | release report, regression suite, store-readiness checklist |

**Planned UI** (`06-preview-and-gate-experience.md:14-74`): chat left; right panel with tabs Brief, Structure, Plan, Spec, Preview, Docs. "After approval the user sees backend progress (steps and estimates), the preview stays live". Planned states: BUILDING, PREVIEW_REVIEW, BACKEND_BUILDING, DELIVERED (`02-system-architecture.md:43`).

**Not found:** event names for these engines, Monaco, a code editor, a file tree, live code. One rule limits code views: "No JSON or YAML in primary views; raw files only in the Spec tab and downloads" (`06:7`).

## F. Offline on Windows, no database or key

I did not run these commands.

| Agent | Command | Port | Fake |
|---|---|---|---|
| Research | `uv run python agents/research/tests/e2e/fake_app.py --port 8140 --slow` | 8140 | web, models, storage |
| Spec test app | `uv run python agents/spec/tests/e2e/fake_app.py --port 8150 --slow` | 8150 | models |
| Spec real app | `uv run python -m mde_spec_agent serve --port 8130`, runs with `offline: true` | 8130 | models |
| Verify | inside a deep offline Spec run, e.g. `thorough-freight-fleet-india` | same | models |

The real Research app has no offline mode. Seven offline Spec runs saved on this laptop took 11 to 97 seconds.

## G. Real examples

**Facts** (`D\research-agent\outputs\claude-2026-11-13\*\report.md`):
1. `RI-004` Glofox, official, glofox.com: "All-in-one software to grow your gym or studio"
2. `RI-006` Koalendar pricing, official, koalendar.com: "Start free and keep it free. Upgrade only if you want more flexibility: no surprises, no pressure."
3. `RI-438` Non-FASTag users pay double, official, google.com: "Non -FASTag users will be charged double the fee if they pass through FASTag lanes."
4. `RI-144` Farmer partial cash payment, official, enam.gov.in: "Farmers can avail the facility of partial payment in cash(as per the limits set by the respective states)"
5. `RI-225` E-way bill validity, single source, zaftys.com: "CGST Rules, rule 138(10): e-way bill validity is one day up to 200 km, then one more day per 200 km or part, for ordinary"

**Yoga, 18 screens:** Phone Sign-In; Verify Phone; Weekly Timetable; Class Details; My Bookings; Class Reminders; Class Packs; Pay for Pack; Purchase Confirmation; Studio Schedule; Class Editor; Class Attendance; Language Settings; Profile; Settings; Notification settings; Help and support; Delete account.

**Freight, 65 screens:** Sign in; Verify phone code; Bookings; Booking details; New booking; Booking submitted; Register company; Claims; Raise a claim; Tracked Bookings; Trip Map; Trip Progress; Delivery Proof; My Trips; Trip Details; Trip Status; Trip Document form; Trip Costs; Record Expense; Request Advance; Report Incident; Branch performance; Branch comparison; Branch performance detail; Performance filters; Language settings; Verify; Profile; Trip status updates: new or edit; People; Person details; Invite or edit a person; Forgot password; Reset password; Settings; Notification settings; Notifications; Help and support; Delete account; Consent and age; Permission explanation. Six more each come as a list plus ": details", ": new or edit" and ": status": finance management; Invoices and payments; dispatch assignment; trip updates and delivery proof; fleet management; compliance management.

**Verify finding** (freight, code check; SCR-017 is "Delivery Proof"): `{"change": "declare an exit", "cls": "B", "code": "V-04", "field": "", "id": "V-04:SCR-017:371b68", "node": "SCR-017", "reason": "dead end: no exit and not a terminal screen type", "severity": "warning", "source": "code"}`. A finding from a live model run: not found.

## Things the UI must handle that a designer would forget

1. Facts change after they appear: repeated, upgraded or later rejected. Key them by `fact_id`. The live total can beat the final one (252 against 209).
2. Some topics never get a closing event. Settle them when the run ends.
3. In Spec, "finished" means approved. Generation ends at `gate.opened` for G2.
4. `plan.ready` comes twice, and `run.started` comes again after a G1.5 change.
5. A gate can wait for days, but the stream closes after an hour. Reconnect from the last `seq`; after a resume, replaying from 0 stops at the old `run.partial`.
6. A structure change restarts the run and costs again. Say so before the click.
7. Snapshot `gates` says "closed" before a gate is reached. Use `gate_records`.
8. A run can be refused before it starts, when the estimate exceeds the money left.
9. One Spec run per program: the same inputs join it, different inputs get `run_active`.
10. Verify does not exist for small apps, so do not draw an empty stage.
11. Above 60 screens per app, Spec postpones features unless the person picks "everything in one release". A synthetic 120-screen app with no features to postpone ended partial (`missing_need`).
12. Four of the five freight apps are web portals, so a phone frame is wrong for them.
13. Generated names can be raw: "finance management: new or edit".
14. Spec gives screen regions no order, and G2 has no colours. A wireframe or styled preview would be invented.
15. Lists get long: 885 facts, 475 confirm items, 140 screens. G2 lists are cut at 300.
16. Quotes have broken spacing and can stop mid-sentence. Render web text as plain text.
17. "Official" can mean a vendor describing itself.
18. Money is in micro-USD, times are UTC, and event labels are English only.
