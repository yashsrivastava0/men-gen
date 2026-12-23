# Website research, 2026-12-23

Everything looked up, measured and tried before the website rebuild on `feat/web-studio`. It is saved in full so that it is never redone. The design that came out of it is [../WEBSITE-V5.md](../WEBSITE-V5.md).

| Page | What it holds |
| --- | --- |
| [compass-agent.md](compass-agent.md) | How the interview agent really behaves: events, card types, timings, limits, traps |
| [research-spec-verify-agents.md](research-spec-verify-agents.md) | The same for Research, Spec and Verify |
| [integration.md](integration.md) | What the browser may call, what the proxy does, what does not exist yet |
| [motion-3d-code-streaming.md](motion-3d-code-streaming.md) | 3D, shaders, physics, code editors, streaming: cost and choice |
| [ux-sources.md](ux-sources.md) | Reading notes on waiting, clarifying questions and glass |
| [other-builders.md](other-builders.md) | Emergent, Lovable, Replit, Rork, Base44, v0 and others |
| this page | Our own measurements, and the findings in short |

## 1. What was wrong with the site (version 4), seen in Edge at the owner's window size

Window 1528 × 732 at 1.25 device pixels, day and night.

| Seen | Effect |
| --- | --- |
| When the questions start, the colourful app on the phone turns into a grey outline, then into another app | The best moment of the homepage is lost at the moment of commitment |
| Brief, Research and Plan are white text on glass over flowers | Hard to read; scrolling the plan runs at 44 to 54 frames a second |
| One or two answers fit on the screen; "Send answers" is two scrolls down | The interview feels like a long form |
| Every step looks the same, and the step names appear in three rows | No sense of progress |
| "40 clinics" gave a Brief for "one clinic with 6 doctors" | A company stops trusting it |
| The journey ends at "Back to your projects" | There is no coding stage |
| No connection to any agent | All of it is example data |
| Below the first screen: an empty phone and four icon cards | The generic part |

## 2. Speed, measured on the owner's laptop

Intel Iris Xe, Windows 11, Edge, about 1 GB of free memory. Frames a second (60 is the display's limit).

| What | Result | Decision |
| --- | --- | --- |
| Homepage first screen as it is | 60 | keep |
| Scrolling the plan on glass (version 4) | 44 to 54 | paper instead of glass |
| Paper panel without blur | 58.7 | yes |
| Paper panel with a live blur behind it | 42.7 | no |
| Map with 140 real phones | 5.1, and 1,228 ms to build | no |
| Map with 140 drawings (one SVG symbol each) | 58.4, and 42 ms to build | yes |
| HTML phone turned and tilted with CSS 3D | 60 | yes |
| Blurring the moving meadow live | 55 with one 83 ms jump | no |
| Fading to a picture blurred once (836 × 470, 9 to 22 KB) | 60 | yes, and the meadow then rests |
| Code view that keeps every line in the page | 45.8, with a 533 ms freeze | no |
| Code view that draws visible lines only | 60 | yes (CodeMirror 6) |
| Water reveal (WebGL2), created when needed | one stall of 50 to 100 ms | no |
| Water reveal, prepared in advance | 60 in six passes of six, longest frame 17 ms | yes, once |

## 3. The questions Compass really asks

Counted from the 82 questions in five real runs (`docs/compass/research-inputs/`). The hand-written samples are left out: they are shorter and would flatter the design.

| | |
| --- | --- |
| Length | average 86 characters or 14.6 words; middle 86.5 or 14; longest 146 or 25 |
| Longer than 90 characters | 34 of 82 |
| Kinds | open question 34, pick many 22, choose one 16, rank 8, upload or link 1, short form 1 |
| Answers on a card | 3 answers on 22 cards, 4 on 6, 5 on 10, 6 on 4, 7 on 3, 8 on 1 |
| Style questions with pictures (`look_signals`) | the type exists in the code; none in the saved runs |

Other builders ask in 5 to 15 words (middle 7) with 3 to 5 answers. **Rule for the card:** it must take a 146 character question in at most three lines, 3 to 8 answers with an explanation each, and an open question, without the main button leaving the screen.

## 4. The waits, and what the page may say

| Wait | Really takes | What we know while waiting |
| --- | --- | --- |
| Idea to first questions | 24 to 34 s, once 64 s | nothing: Compass sends events only when a turn is finished |
| One group of answers to the next | 19 to 77 s | nothing |
| Last answer to the Brief | about 123 s, plus 45 to 75 s for the screen list | nothing, then the Brief, then the screens |
| Changing the Brief | about 14 s | nothing |
| Research | 5.3 to 9.5 minutes | every search, page, fact and topic, live |
| Plan | estimated 7 to 42 minutes by size | every step, and about four screens at a time |

So the page says the elapsed and usual time where nothing is known, and names real things ("Reading koalendar.com, pricing") where something is. It never invents steps.

## 5. What other builders do, and where there is room

Details and links: [other-builders.md](other-builders.md). None was tested signed in.

- Conversation left and preview right is standard (Lovable, Replit, Rork, Base44).
- Lovable builds native Expo apps since 2026-12-17. Rork shows a counter ("4 of 4") and at most two rounds of questions.
- Replit left Monaco for CodeMirror 6 in March 2022: phones, size, customisation.
- **Nobody was found** who says how much time is left, shows what an edited answer changes, has a map for 100 or more screens, puts sources next to decisions, or greets a returning person with what happened meanwhile.
- The common complaints are paying again for failed fixes, ignored instructions and lost work.
- Looks that read as generic in 2026: cream pages with orange buttons, typewriter text in the input, tilted floating screenshots, purple gradients, gradient text, glass cards, logo rows.

## 6. Outside evidence used

- **One question at a time.** Nosek, Sriram and Umansky (2012, PMC3355147): people answered more completely when questions came one by one; the page itself was behind a robot check, so only its abstract was read. SurveyMonkey's and Google's paging studies: paging costs a little time and does not hurt completion on short forms.
- **Asking first helps when the task is uncertain and hard to undo** (Berkeley, 2026, 30 people, a student project). It also adds effort, so each question must show its use.
- **Naming the work helps** (Buell and Norton, 2011, "labour illusion"; Yocco, Smashing Magazine, 2026): "verb + the specific thing + the limit" instead of "Working…".
- **Glass over a busy picture hurts reading** (Nielsen Norman Group on Liquid Glass).
- **Canvas views of whole flows** exist for finished apps (FlutterFlow's storyboard, Google Stitch), not for plans.

## 7. Mock-ups tried in Edge before planning

All were temporary page injections, removed again. What worked, in numbers:

- **Questions, wide window:** a 56 px header; a 468 px paper column flush with the left edge; the question docked at its bottom (20 px, one-line reason, answer rows with a tick box, a number key and an explanation; "Something else"; "You decide"; one coral button); on the right the phone at about 620 px height on the soft meadow and a 300 px card "Your app so far".
- **Questions, phone (390 × 700):** a 52 px top bar, the phone preview peeking out 206 px wide, a sheet with 24 px corners, the question at 19 px, rows with 14 px corners, everything on one screen by day and at night.
- **Map:** 47 real freight screens grouped by area, phone tiles and browser-window tiles, one journey highlighted.
- **Build:** 384 px of narration, a navy code panel with a file list and "Following", the phone with a caption, an "Example build" badge.
- **Water reveal:** WebGL2, premultiplied alpha, 280 × 610 canvas over the phone's screen, 900 ms; the shader is in `apps/web/app/app/components/build/`.

## 8. Facts about the agents' example runs

- Compass exports: small `quick-yoga-studio-bengaluru`, medium `standard-produce-marketplace-nashik`, large `thorough-freight-fleet-india`.
- Research: the yoga run covered 15 of 15 topics with 45 searches and 73 pages in 334 seconds and kept 209 items.
- Spec: 18, 37 and 65 screens in the mock runs of 2026-11-14. Their structure is real; their wording is placeholder. A readable pack for the yoga studio exists since 2026-12-23 (`docs/spec-agent/outputs/stand-in-2026-12-23/`, written by a coding assistant through the real engine, not by the product's models).
- Four of the freight example's five apps are web portals, so the map draws browser windows as well as phones.
