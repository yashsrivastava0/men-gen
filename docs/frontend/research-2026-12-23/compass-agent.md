# Compass, read for the website

How the interview agent behaves, from its code: events, card types, timings, limits and traps a screen has to handle. Written on 2026-12-23 by a research agent for the website rebuild (`feat/web-studio`); kept as it was delivered, so that nobody has to look it up again. The short version and the decisions are in [README.md](README.md).

---

`SRC` = agents\compass\src\mde_compass
`DOCS` = docs
`WEB` = apps\web

D-numbers are entries in `DOCS\implementation\DECISIONS.md`. Everything comes from code, docs and saved runs; I ran nothing.

## 1. HTTP (`SRC\api\routes.py`, prefix `/v1/compass`, port 8110)

`…` means `/sessions/{id}`.

| Route (line) | Send | Receive |
|---|---|---|
| POST /sessions (106) | mode guided/enterprise, locale, user_label ≤120 | 201: id, title, user_label, mode, locale, state, brief_version, approved_version, spent_usd, llm_calls, created_at, updated_at |
| GET /sessions, … (116) | – | `sessions[]`, or one |
| POST …/events (126) | one inbound event | accepted, duplicate, events[]; blocks until the turn ends |
| GET …/stream (134) | after, follow | SSE |
| POST …/uploads (191) | multipart `file`, one per call | same as events |
| GET …/brief/view (222), …/structure (317) | version, lang | view models (section 6) |
| GET …/qa (269), …/history (254) | after, limit ≤200, q | questions with answers; event log |
| POST …/decide-preview (347) | no body | answers[] for the open form; saves nothing |
| POST …/gate (282) | `gate_decision` or `approve_all` | accepted, state, version, brief_hash, baseline, blockers[] |
| GET …/export (304), …/handoff (289) | – | full JSON; handoff is 409 before approval |
| GET /size-bands (365), /strings/{en,hi} (390) | no auth | tier sizes; interface text |

Inbound events all carry `event_id` (`SRC\domain\events.py:28-211`):
- `user_message`: text ≤20,000 characters, input_mode text/voice.
- `batch_answer`: batch_id, decide_rest, ≤12 answers {card_id, action answer/skip/you_decide/none, value, custom_text, ai_suggested}.
- `command`: budget_quick/standard/thorough, finish_with_defaults, ask_more, undo, back, pause, resume, start_over, show_what_you_know.
- `answer_edit` {card_id, value, custom_text}; `brief_edit` {item_id, value}; `brief_feedback` {target, reason, text}; `assumption_decision` {id, decision, value}; `structure_action` {action, section, target, text, band}; `lookup_edit`; `link_added` {url}.
- `value` is an option id, an id list (pick_many; priority in order) or text. "Something else" goes in `custom_text`.

Rules:
- **Auth** (`SRC\api\auth.py:22`): `Authorization: Bearer`, `X-Tenant-Id`, `X-User-Id`, optional `X-Roles`.
- **Errors** (`SRC\api\errors.py:39`): `{code, message}`. 401 unauthorized; 404 not_found; 409 conflict, gate_error, hash_mismatch, invalid_transition; 413 payload_too_large, too_large; 422 validation_failed; 429 budget_exceeded, too_many_streams; 500 internal_error; 502 provider_error; 503 circuit_open, not_ready.
- **Failure inside a turn**: HTTP 200 plus an `error` event, `turn_failed` (`SRC\engine\service.py:544`).
- **Retry**: reuse the `event_id`; a repeat returns `duplicate:true` and no events.
- **Lock**: only at the gate, `version` plus `brief_hash`. Stale `approve_all` is 409 (`service.py:2741`); stale `gate_decision` is 200 with `accepted:false`.
- **Cross-origin**: Compass sends no CORS headers and `WEB\app\vite.config.ts:11` has `proxy: {}`, so add a proxy entry. If Compass serves the build, its CSP blocks inline styles, external fonts and blob workers (`SRC\api\headers.py:43`).

## 2. Live progress (`SRC\api\sse.py:40`)

SSE only. Frames carry `id` (seq), `event` (type) and `data` (idx, direction, type, event_id, turn_id, seq, payload, at). `retry: 3000`; `: keepalive` after 15 s of silence; the stream closes after 900 s. Reconnect with `Last-Event-ID` or `?after=`. EventSource cannot set the auth headers, so read it with fetch.

**Nothing arrives while a turn runs.** Its events are all written at the end (`service.py:636-693`). There is no token streaming: `assistant_delta` is "never emitted today" (`events.py:225`). `progress.stage` is always `interview`. The UI can truthfully show elapsed time, not stages.

| Event | Payload |
|---|---|
| assistant_message | text, language, chips[] |
| notice | code, text, chips[], severity, command, command_label |
| playback | title, items[key, label, value, basis], unclear[] |
| question_batch | batch_id, mode, ui_mode, groups[id, title, cards[]], total, answered, progress{tier, target, hard_cap, committed, closing} |
| card | id, type, question, why_we_ask, options[id, label, description, basis, recommended, reason, ticked], custom_input, you_decide, skip, examples[], unlocks[], must_confirm, language, batch_id, group_id, rephrased, progress |
| progress | stage, n, of_about, note |
| lookup_preview | requests[] |
| probe_result | kind, passed, gaps[], round |
| brief_patch | change_set_id, from_version, to_version, summary, ops[], voided_sections[], undoable |
| brief_ready | version, brief_hash, section_hashes, approvable, blockers[] |
| brief_approved | version, brief_hash, baseline |
| error | code, message |

Order:
- **New session:** assistant_message, card (welcome).
- **Idea:** notice `picked_up`, playback, question_batch, progress, card (repeats the form's first question).
- **Last submit:** lookup_preview, notice `structure_ready`, probe_result ×3 per round, assistant_message, brief_ready.
- **Approval:** brief_approved, assistant_message.

## 3. Interview

| Tier (app size) | Target / hard cap | Per form, live | Per form, mock |
|---|---|---|---|
| Quick (small) | 7 / 10 | 5-6 | 3 |
| Standard (medium) | 12 / 15 | 5-6 | 4 |
| Thorough (large) | 25 / 30 | 7-8 | 5 |

Source: `SRC\config.py:117-131, 286-296`. `DOCS\api\compass.md:157` gives only the mock sizes.

- **Tier:** the user picks it before sending the idea. Otherwise "just build it" gives Quick, enterprise gives Thorough, anything else Standard (`SRC\engine\interview.py:142`). If the idea looks bigger, notice `size_suggestion` offers a one-tap switch.
- **Forms:** one at a time, 1-3 titled groups, submitted once. Real interviews took 3-7 forms of 1-7 questions.
- **Types:** choose_one, pick_many, priority (ranking), open_prompt, confirm, look_signals (visual style, no images), quick_form, upload_or_link.
- **Limits:** question 26 words; option label 8 words; choose_one and look_signals exactly 3 options; pick_many and priority 3-8. Limits for why-text, description and group title: not found.
- **Recommended:** at most one option, with a reason. None of the 82 real questions had one.
- **Escapes:** "something else", "You decide" and skip were enabled on all 82. A `must_confirm` card refuses the last two.
- **Going back:** `answer_edit` changes any answer until approval; only unseen questions are replanned.
- **Closing question:** ranks what matters most. It is dropped if the user stops early or skips twice running.
- **Truthful numbers:** `committed`, `target`, and answers filled in this form. Forms remaining is unknown. The five real interviews asked 8, 13, 14, 14 and 30 questions, all over target.

## 4. Reactions

| Input | Result |
|---|---|
| One word | one open card: "What would you like your app to do?" (`SRC\catalog\slots.yaml:29`) |
| Vague idea | playback lists `unclear[]`, then open questions |
| Over 3,000 characters | read as a document; over 20,000 is 422 |
| File | PDF, DOCX, XLSX, PPTX, CSV, TXT, MD, EML; 15 MB each, 10 files, 60 MB total; no OCR. "I read {name}: …", then `picked_up`. A bad file is a normal message, HTTP 200 |
| Voice | browser dictation only |
| Off-topic, price, time | short reply, then the pending question again as a `card` |
| Unsafe | "I cannot help with that. I can help with a different idea for your app."; no question follows |
| Out of scope (games, AR/VR, trading terminals, others) | notice `declined_category` with an alternative; no question follows |
| Push, live location, biometrics | notice `tier_b`: simulated first, real in a later phase |
| Hindi, Hinglish | only `en` and `hi` exist; Hinglish counts as `hi`. Other languages get English |
| Contradiction | newest answer wins; the Brief shows a "please check" row |
| "Just build it" | the welcome option sets Quick and asks what, who and which city. Typed, it is taken as the idea (by code reading) |
| "That's enough" | notice `finish_defaults`, then the Brief |
| "Wait", "cancel" | pauses; any message resumes |
| Days later | nothing expires; rebuild from `/history` |

## 5. Timing (live runs)

| Step | Seconds | What runs |
|---|---|---|
| Idea to first form | 24-34, once 64 (D-112) | understanding, planning |
| Submit to next form | 19-77 (D-112) | reading answers, planning |
| Last submit to Brief | 123 (D-112), before the 45-75 s structure step existed (D-123) | Brief, structure, checks |
| AI suggestions | 3 (D-112) | |
| Redraft one area | 14 (D-123) | |

Total machine time: bakery Quick 99 s, restaurant Standard 135 s, hospital Thorough 239 s (D-123). A saved latency report: not found.

## 6. The Brief

- **Sections** (`SRC\views\models.py:57`): idea, who, apps_roles, features, structure, look, access, integrations_data, limits, words, details, assumed, unknown, lookup, sources, cannot_build.
- **Row:** id (its edit path), label, value{kind text/list/chips/empty}, badges[you_said/from_document/assumed/typical/suggestion], editable, needs_review, changed, group, status_chip, description.
- **Header and footer:** title, idea_line, version, status draft/in_review/approved, readiness[]; "Looks right", "Change something", approvable, blockers[].
- **Structure** (`models.py:137`): band, counts, verdict fits/over/under, modules with screens, flows with steps, entities with fields and access, role matrix, issues.

| Band (`SRC\catalog\size_bands.yaml`) | Screens | Modules | Flows | Entities |
|---|---|---|---|---|
| small | 8-15 | 2-4 | 2-6 | 3-8 |
| medium | 20-30 | 4-8 | 5-12 | 6-15 |
| large | 40-60+ | 8-14 | 10-25 | 12-30 |

- **Versions:** every change makes a new version with a new sha256 `brief_hash`; `undo` reverses the last one.
- **Edits:** `brief_edit` on a row, or `brief_feedback` in words. Reply: brief_patch, "Updated: …", brief_ready.
- **Gate 1 blockers** (`SRC\engine\gate.py:66-128`): empty required answers, undecided important assumptions, failed checks, a blocking question, a changed hash, a missing approver (enterprise), unaccepted areas (large only).
- **"Change something":** `request_changes` only returns "Which part do you mean?"; then send feedback. Editing after approval reopens the review.
- **Export to Research:** brief and hash, consumer_views (research, blueprint, design, verify), structure, versions, interview, sources, change sets, spend.

## 7. Real examples (`DOCS\compass\research-inputs\*.json`; lengths in characters)

| Source | Question | Options | Why |
|---|---|---|---|
| Quick, yoga, choose_one | "How will members mainly pay for your yoga classes?" (50) | Buy a pack of classes (21); Join a weekly or monthly plan (29); Pay for each class (18) | "This clarifies what a member needs before they can book a spot." (63) |
| Quick, yoga, open | "When a member books a yoga class with a pack, what should happen if they cancel or do not come?" (95) | none | "This affects how members understand their remaining classes and how the studio handles attendance." (98) |
| Quick, yoga, closing ranking | "For the first version of the Sunrise Yoga app, which of these matters most?" (75) | Class booking (13); Weekly class timetable (22); Class packs (11); Class management (16); Attendance list (15); Reminders (9) | "This helps focus the first release on what matters most." (56) |
| Standard, clinics, pick_many | "Besides prescriptions and lab reports, what private information will the clinics keep in the app?" (97) | Consultation notes (18); Medical history (15); Patient contact details (23); Identity documents (18); Payment details (15) | "This helps plan how access to patients’ information should be protected." (72) |
| Thorough, freight, pick_many | "Which services already named for TruckSetu should connect to bookings, trips, billing, or accounting?" (101) | GPS telematics (14); FASTag (6); E-way bill portal (17); GST e-invoice portal (20); Payment gateway (15); SMS and WhatsApp (16); Tally (5) | "This helps distinguish required working connections from features that may be handled manually." (95) |
| Thorough, freight, choose_one | "Load assign hone ke baad, delivery complete maan-ne ke liye kya hona chahiye?" (77) | Office assigns; driver confirms delivery (40) / Customer assigns; driver updates status (39) / Truck owner assigns; office checks proof (40) | "Isse pata chalega ki dispatch aur delivery proof ka flow kiske control mein rahega." (83) |

The 82 real questions: open 34, pick_many 22, choose_one 16, ranking 8, other 2. Across all 128 saved (46 synthetic): average question 71, longest 146; longest why 119; longest option label 51; longest description 81.

| Brief | Yoga studio (small) | Freight fleet (big) |
|---|---|---|
| Apps / roles / features | 1 / 4 / 6 | 6 / 18 / 30 |
| Areas / screens | 4 / 13 | 11 / 132 |
| Journeys / data types | 4 / 5 | 20 / 22 |
| Assumptions (important) | 11 (4) | 18 (6) |
| Screens per area | Account 3, Classes 4, Class Packs 3, Studio Schedule 3 | Fleet Maintenance 25, Driver Trips 20, Dispatch 19, Finance 16, Compliance 13, Organisation Admin 12, Customer Bookings 10, Account 5, three others 4 each |

The README there calls the freight structure "indicative only" (partly fallback).

## 8. Console and owner decisions

- **Renders well** (`WEB\console\agents\compass\interview.js`): one form per batch with saved drafts, a list of blank questions before sending, a "Why am I being asked this?" toggle.
- **Renders badly** (`WEB\console\agents\compass\compass.js`):
  - Playback is bare text inputs with a "?" (1550).
  - Visual questions are three generic swatches (792).
  - By code reading: a suggested single choice does not look ticked (1092), a re-worded question does not update the form (1294), and "approved" shows on any 200 (2145, 2164).
- **Owner complaints:** the same generic questions for unlike ideas (D-090); too slow, "You decide" did nothing, features were single choice (ADR 0016).
- **Owner requests** (`DOCS\implementation\archive\PROGRESS-to-2027-01.md:153`): tiers first, one batch submitted once, multi-select plus own text, only necessary questions, a reserved last question.
- **Layout rules** (D-109): form only, blank means skip, never show the hard cap.

## 9. Offline

```powershell
$env:LLM_MODE='mock'; $env:COMPASS_STRUCTURE='on'; uv run python -m mde_compass --memory --port 8110
```

Open http://127.0.0.1:8110/ui/. It needs no database or key (`DOCS\runbooks\compass.md:53`).

Set `LLM_MODE` explicitly. The code default is mock, but settings also load `.env` (packages\core\src\mde_core\settings.py:160), so a live value there would spend money.

Fake in this mode: `[mock]` questions, cost 0, smaller forms, near-instant replies, playback before the form. Structure is off unless set. A restart loses everything.

## Things the UI must handle that a designer would forget

1. The Brief can take two minutes or more with no events.
2. Events arrive twice, in the POST reply and on the stream. Drop repeats by `seq`.
3. `/events` stays open for the whole turn, one turn at a time. Raise proxy timeouts and queue sends.
4. Half-filled forms exist only in the browser.
5. A side question re-sends the form without `progress`; keep typed answers.
6. A re-worded question arrives as a lone `card` with the same id.
7. `decide-preview` returns `value` as a list even for a single choice. Send `ai_suggested:true` if untouched.
8. Forms can repeat a question, have an empty group title, or a `quick_form` with no options.
9. Past the target, `of_about` equals `n` ("27 of about 27").
10. Assumptions show raw codes ("phone_otp"); blockers show raw slot ids.
11. Server text says "on the right", which is wrong on a phone.
12. The welcome `upload` option replies that upload is unavailable. Call `/uploads` instead.
13. Typing "restart" or "reset" archives the project at once, without confirmation.
14. On approval, check `accepted`, not the HTTP status.
15. `approve_all` skips contradictions and areas the AI could not draft. In enterprise mode it never approves (by code reading); send `gate_decision` with `contributor_id:"approver"`.
16. `footer.approvable` is true before review; check the status too.
17. 132 screens and 18 roles need grouping, search and collapse.
18. A session stops at USD 1.00 of model spend; work is kept.
19. Secrets are masked silently in chat, but not in form answers.
