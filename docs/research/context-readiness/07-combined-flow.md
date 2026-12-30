# 07 · How the four agents work as one

## Contents

1. The idea in one line
2. The flow
3. Understanding intent and behaviour (Compass)
4. What to ask, what to assume, what to research
5. How each step adds depth without losing what the user said
6. Findings this flow depends on

## 1. The idea in one line

The user says it once. Every later step adds depth to the same lines, and no step may delete a line the user said. A cut is allowed only when it is recorded with a reason.

## 2. The flow

Today's code does not run this exactly (Verify is not on the book path, G-1301). The diagram is the target order from `docs/frontend-engine/AGENT-DUTIES.md`, section 1.

```
 USER
   |  talks to Compass only
   v
 1 COMPASS   asks 1-3 questions (small) or 3-4 (medium)
   |         assumes the rest and marks each as ASSUMED
   |         writes Brief + package, one ID and one status per line
   v
 ==== GATE 1: user says yes to the Brief and the assumptions ====
   v
 2 RESEARCH  the only step with web search; adds RESEARCHED lines with sources
   |         (Claude has no web search here: G-1102; a search key is needed)
   v
 3 SPEC      joins 1 and 2; DECIDES what is not the user's business
   |         writes the build book: one global part, one part per screen
   v
 4 VERIFY    checks that every line is kept or cut with a reason
   |         cuts the book into shared part + screen parts (G-1302)
   |         repairs gaps, and sends them back to the writer (G-1303)
   v
 ==== GATE 2: user says yes to the Plan view ====
   v
 5 HARNESS   reads only the build book (records.json): one global sheet,
             one sheet per screen (G-1203: reading path still open)
```

Status today: Spec writes `records.json` and `build/`, the harness reads `records.json`, and Verify runs only in the deep profile (G-1305) and is not on the book path (G-1301). The target above needs Verify on that path.

## 3. Understanding intent and behaviour (Compass)

Compass is the only step that talks to the user. It must catch four things, not only the app's purpose:

| What to catch | Example | Carried to | Finding |
|---|---|---|---|
| What the app is for, and what is out of scope | "book a class, not pay for it" | global sheet | none (exists) |
| Who uses it, and what each role may do | a member sees own bookings; an admin never sees bank details | roles, row access | B-3001 (MUST), G-3204 (MUST) |
| What happens on each screen | what a button sends, what the user sees next | per-screen sheet | G-1003 (WORTH IT) |
| Money, sensitive data, outside services | "members pay on the day"; "health notes" | money record, sensitive marks | G-2201 (MUST), G-3501 (MUST) |

Compass keeps only what the next agents need. It already writes the package, but the hand-off views do not carry it (G-1001), and the sample world and pictures are dropped on the way (G-1002, G-1005). Compass should not ask for detail that Spec can derive from the user's words.

## 4. What to ask, what to assume, what to research

**Ask the user only what nobody else can know.** Sizes from `AGENT-DUTIES.md` section 1: about 1 to 3 questions for a small app, 3 to 4 for a medium one. Typical questions:

- who the users are, and which role approves what (G-3507, WORTH IT)
- how money is paid, when money is named (G-2201, MUST; one question, not two: G-3303 is the same question)
- platform: iPhone, Android or both (G-3405, WORTH IT)
- sign-in methods (G-3302, WORTH IT), and whether children use the app (G-3502, WORTH IT)

**Assume, and show the assumption for approval (marked ASSUMED).** The user can change any of these at Gate 1 or Gate 2. None needs a question:

- currency and country, from the place (G-2204, WORTH IT; G-1401, WORTH IT)
- time zone of the place (G-3201, WORTH IT)
- units (G-3404, WORTH IT)
- the booking horizon of a dated list (G-2104, WORTH IT)
- the sample world, one set for all screens (G-1002, MUST)
- icon style and status colours (G-3101, G-1004)
- back and signed-in rules for the first screen (G-2003, G-2001, WORTH IT)
- success and wait words on each save button (G-2202, G-2203, WORTH IT)

**Research only what the world knows, and only what the agents cannot know:**

- how the stores judge the app: payments, privacy, reminders (B-3302, MUST: the rule facts must be mapped; the research step supplies the facts)
- reference apps, one line of what to take and what to leave (G-3103, WORTH IT)
- how good apps start: sign-in, first screen (I-2002, IDEA)
- outside services: what they do when down (G-3205, WORTH IT)

Research writes lines with sources. Spec decides. Research does not decide the product.

## 5. How each step adds depth without losing what the user said

Rules every step follows:

1. **Every line keeps its ID and its status.** A status is SAID (the user's words), ASSUMED (shown for approval), RESEARCHED (with a source), DECIDED (by Spec or agent 5, with a reason) or OPEN (a question). This is a proposed field, not built. Cost: one field per line; no question and no call.
2. **A step may add, split or refine a line. It may not delete a SAID line.** A line that is not needed is listed as not needed, with a reason. Today 264 package lines are flagged "in no record" and handed on as open points (B-4001, WORTH IT). The fix is that every line is used, or listed with a reason, before the book is written (P-4001, WORTH IT).
3. **Verify checks the chain, not only the text.** Every SAID ID must appear in the build book, or be cut with a reason. Verify then divides the checked whole into one shared part and one part per screen, and counts that nothing is lost or doubled (G-1302, WORTH IT). Verify's gaps go back to the writer that owns them (G-1303, WORTH IT).
4. **The hand-off carries the whole package to the build book**, not only the four views (G-1001, WORTH IT).
5. **Facts must survive the writer's compression.** Spec must not drop: the sample world (G-1002), the role topics (B-3001), the choice values of a filter (B-3202, P-3203, MUST), the font groups of a look (B-1401, MUST). Each of these is a field, not prose.
6. **Depth is added in layers.** Compass gives intent. Research gives facts. Spec gives the exact parts, rules and calls. Verify gives proof. Agent 5 gives the look and the code. Each layer adds; none rewrites a SAID line.

What the user said and what was assumed are both visible at Gate 1 and Gate 2. The user sees the difference, and can change it.

## 6. Findings this flow depends on

| Step | Findings (level) |
|---|---|
| Compass | G-1001 (WORTH IT), G-1002 (MUST), G-1003 (WORTH IT), G-1005 (WORTH IT), G-2201 (MUST), G-3501 (MUST), G-3507 (WORTH IT), G-3405 (WORTH IT) |
| Assume and show | G-2204, G-1401, G-3201, G-3404, G-2104, G-2202, G-2203 (all WORTH IT) |
| Research | G-1102 (WORTH IT), G-3103 (WORTH IT), B-3302 (MUST), G-3205 (WORTH IT), I-2002 (IDEA) |
| Spec | B-3001 (MUST), G-3204 (MUST), B-3202 (MUST), P-3203 (MUST), B-1401 (MUST), B-3301 (MUST), B-3303 (MUST), G-3504 (MUST), B-2001 (WORTH IT) |
| Verify | G-1301 (WORTH IT), G-1302 (WORTH IT), G-1303 (WORTH IT), B-4001 (WORTH IT), P-4001 (WORTH IT), G-1305 (WORTH IT) |
| Harness | G-1203 (WORTH IT), G-1201 (WORTH IT), G-1402 (WORTH IT) |

Costs of the extra steps (for example, Verify on the book path costs about N+2 calls, per G-1301) are in the notes for each finding. Nothing in this file adds a question beyond the ones listed in section 4.
