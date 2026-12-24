# What we have discussed so far: the agents before the front-end engine

**Status, 2026-12-24: a discussion. Nothing is final and nothing of it is built.** The owner said so: "We haven't finalized anything". Everything under "Proposed" waits for the owner's word, also where another page or DECISIONS.md says "decided" (D-269 to D-277, D-279 to D-282 are proposals, D-278).

Read this page first; it tells the whole discussion. The details:

| Page | What it holds |
| --- | --- |
| [AGENT-1-DESIGN.md](AGENT-1-DESIGN.md) | **the newest, waits for the owner's yes:** agent 1 from the first message to the hand-over, at most 8 questions, the look apart, what each following agent does with the result, order of work |
| [The trekking example](examples/agent-1/PACKAGE-trekking-dating.md) | a complete package written out, as agent 1 should hand it over: 25 features, 29 screens, 19 pages |
| [AGENT-1-ROLE.md](AGENT-1-ROLE.md) | 14 duties of agent 1 and what a beautiful question is; its numbers of questions are replaced |
| [AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md) | everything agent 1 hands over: 14 parts, the full card of a feature, what is left out, the niche |
| [PRODUCT-TEAM-VIEW.md](PRODUCT-TEAM-VIEW.md) | the agents seen as a product team, how to use other apps without mixing them, a test of the market search |
| [AGENT-DUTIES.md](AGENT-DUTIES.md) | who does what, the shared list of 48 things, questions, pictures, later changes, features and size |
| [CONTEXT-MAP.md](CONTEXT-MAP.md) | what agent 5 needs, item by item, with hand-written target examples |
| [The audit](../status/context-audit-2026-12-22/README.md) | today's state, measured: findings, tests, outside evidence |

## 1. Where we stand

1. The four agents before the front end stay four, in today's order. Each gets a clear duty. No rebuild.
2. The user says yes three times: to the package of agent 1, to the full plan with the look, and to the preview of the app.
3. The first repair is needed whatever else is decided: the step of agent 3 that writes the screens must see the rules the user decided (SPC-30). It was offered on 2026-12-24 and is **not ordered yet**.
4. The design of agent 1 waits for the owner's yes ([AGENT-1-DESIGN.md](AGENT-1-DESIGN.md)); 19 points in section 8, two of them now answered (4 and 18).

## 2. What the owner said

| Topic | The owner's words, shortened |
| --- | --- |
| Product | An AI builder for mobile apps. Agents gather the context, an engine writes the Expo / React Native app, the user approves the preview, then a backend agent follows |
| Scope now | Small (about 20 screens) and medium (up to 58 or 60 if the app needs it). Big apps later |
| Think like a company | Go through the whole life of an app: research, requirements, architecture, design, front end, backend, test, release. The order may be wrong; correct it |
| Own thinking | "You are only thinking of what I am telling you. You need to think on your own. I can be wrong" |
| Input for agent 5 | One shared part and one part per screen, each in detail, plus optional ideas. Do not bind the engine; it must stay free and creative |
| Division | Divide the responsibility between the four agents. They depend on each other. Their positions may change |
| Agent 1 | Talks to the user, asks or takes what is given, answers questions, assumes the best option, helps a confused user, decides how big the app has to be |
| Agent 1's result | A complete package with everything needed to build, even basic things: all features the user wants, the ones they dismissed, depth in every feature, the niche. "Only two features: that product cannot be built on that" |
| Questions (the newest word, 2026-12-24 evening) | "Max of 8, max to max", normally 6 or 7, one of them optional at the end if something is unclear; batches of 3 or 4; the look separate, 3 or 4 questions. Not hard-coded, not repeated, based on what is missing. Earlier that day: medium 10 to 13, big 30 to 40 |
| How it asks | "In the most beautiful manner", never generic, based on what the user has and has not said. The look as choices: colour sets, modern or minimalist, with a box for own words. It may assume and add, "but it should be correct and logical" |
| Its output | Detailed, about 20 pages, only the necessary things, used by the next agents directly; the frontend shows only what is necessary, beautifully. No chapters about privacy and security. Cost does not matter |
| Features | A dating app needs likes, dislikes, location, comments, double tap, without the user naming everything |
| Agent 2 | Searches on its own for what is missing from outside: competitors, their features, layout, colours, fonts. "We can take it as a reference, not as the exact copy" |
| No mixing | "Suppose we copy one other and we create something like a khichdi. That is bad" |
| Agent 3 | Combines everything and makes it one detailed description |
| Agent 4 | "I'm not sure": check, correct, add depth, perhaps design options, divide the content |
| Sizes of the agents' work | All agents work for small and medium apps, at a smaller scale |
| Later changes | Somebody must take the user's change, check whether it is right and find the places to update |
| Pictures | The user's own product pictures go into the item cards; later said: in the future, not right now |
| Not now | Real payments, real orders. Do not overcomplicate or overload |

## 3. What we found out about today

| Found | Number |
| --- | --- |
| Questions in the three live interviews that repeated an earlier one | 16 of 51 |
| User sentences that arrive complete on the screen that needs them | 12 of 27 (yoga), 30 of 44 (home services) |
| Points the finished screens call open that are really for the user | 2 of 66 |
| Assumptions that would have built something wrong | 25 of 134 |
| Research facts that were useful | 13 of 68 |
| Repairs proposed by agent 4 that were carried out | 0 of 162 |
| Features agent 1 can offer for a dating app from its fixed list | none about dating (113 features in 16 families) |
| Words that describe one feature in the live interviews | 6, 6 and 12 |
| Options offered in those interviews and not picked, noted as left out | 0 of 17 |
| Live questions about the look / without anything to tap / with a recommendation | 2 / 24 / 0 of 54 |
| Agents after agent 1 that read the user's refusals | 1 of 3 (only Research) |
| Features of real apps a model knows without searching | 49 of 89; 15 of the 40 new ones were useful |
| Basic features that a web search did not show | 8 of 34 |
| Similar apps whose colours / typeface / main screen were found by searching | 4 / 0 / 1 of 9 |

The biggest cause of faults on the screens: the step of agent 3 that writes them never sees the rules the user decided (SPC-30).

Limits: the owners in the interviews were played, coding assistants wrote the texts of the example apps, and nobody has built a whole app from a pack yet.

## 4. Proposed: each agent

### Agent 1, Compass: the analyst who talks to the user

- **Gets:** the idea, answers, files, links, pictures; later every wish for a change.
- **Does:** says back what it understood. Offers the usual features at once on one card (first version, later, no). Finds what else each feature needs (before, after, the other side, who looks after it). Asks only what the user alone knows and what is expensive to guess wrong. Asks about the niche. Asks at most 8 questions in batches of 3 or 4, then 3 or 4 about the look, drawn on the user's own screen. Enriches every answer, keeps every sentence, settles contradictions. Decides the size. Shows its guesses.
- **Hands over:** the complete package: 14 parts, a card of 16 lines for every feature of the first version, everything that is left out with the reason. The user reads one page of it and says the **first yes**.
- **Does not:** search the web, talk about technology, ask twice.

### Agent 2, Research: the market researcher

- **Gets:** for the quick look only the kind of app and the country, never a name; for the deep look the package.
- **Does, quick look beside the first questions:** similar apps, usual features, complaints. **Deep look after the first yes:** how others solve hard steps, how outside services work, the law, the look of similar apps, each as a whole.
- **Hands over:** facts with link and date, or "not found".
- **Does not:** decide, add, or suggest again what the user refused.

### Agent 3, Spec: product manager, screen designer, architect, visual designer

- **Gets:** the approved package and the research.
- **Does, in this order:** user stories, rules and special cases; screens, routes and menu; data, server calls and errors; beside that three complete looks; then every screen in full; then it connects everything.
- **Hands over:** one full description, with the points it could not decide.
- **Does not:** invent prices, ask again, tell agent 5 how to arrange a screen.

### Agent 4, Verify: the checker and test planner

- **Gets:** the package of agent 1 and the description of agent 3.
- **Does:** every sentence of the user has a place; every feature has a screen, a button, a call and a result; nothing refused has come back; the look is not mixed. Sends gaps back, two rounds at most. Writes the test list. Divides.
- **Hands over:** the shared part, one sheet per screen, ideas, building order, test list. The user says the **second yes**, seeing the look.
- **Does not:** write content.

### Later

Agent 5 builds the front end with pretend data and chooses layout, motion and gestures; the user tries it: **third yes**. Agent 6 builds the backend. A tester who did not build the app tests it. Then the release.

All four share one list of 48 things that must be known: agent 1 is responsible for 25, agent 2 for 3, agent 3 for 18, agent 4 for 2.

## 5. The complete journey, with one example

"A dating app for people who love trekking. They like each other and chat." (Invented.)

1. Agent 1 says back what it understood and offers the usual features on one card.
2. Beside it, agent 2 looks at similar apps. "Similar apps also hide rude messages. Do you want that?"
3. Agent 1 asks what only the user knows, and what these people miss in today's apps.
4. Two features have become 25, about 28 screens; three are refused, six come later, all written down. **First yes.**
5. Agent 2 makes the deep look.
6. Agent 3 writes everything out. A like for somebody who already liked you makes a match, opens a chat and tells both.
7. Agent 4 checks and writes the test: "Like somebody who already liked you: a match appears."
8. The user sees three looks as pictures of the same screen and picks one. **Second yes.**
9. Agent 5 builds two or three main screens first, then the rest. The user tries it. **Third yes.**
10. Backend, test, release.

## 6. How much detail, by size

| In our example apps | Small | Medium | Big (later) |
| --- | --- | --- | --- |
| Final screens | 16 | 58 | 134 |
| Features | 6 | 18 | 30 |
| Main paths, steps | 4, 12 | 16, 61 | 20, 106 |
| "What if" cases | 6 | 36 | 36 |
| User stories | 12 | 41 | 62 |

Enough in amount for small and medium; the links between the parts are weak. Too thin for big apps, which have to be written part by part.

## 7. Using other apps without a "khichdi"

Habits are followed (what most apps do). Features are chosen (only what serves this user's main wish). The look is never mixed: each of the three looks comes from one sentence, the user picks one, the other two are thrown away. A paid typeface only when the user owns the licence for apps.

## 8. Still to be settled by the owner

| # | Point | Proposed |
| --- | --- | --- |
| 1 | Order of the agents | 1, 2, 3, 4, as today |
| 2 | What agent 4 does | checks, sends back, divides, writes the test list; writes no content |
| 3 | Who makes the design options | agent 3 makes three, the user picks one |
| 4 | Most questions | said by the owner on 2026-12-24: at most 8, normally 6 or 7, and 3 or 4 about the look; big apps later |
| 5 | Who decides the size | agent 1 from the finished feature list; the user can change it |
| 6 | Sizes, as guides | small up to about 20 screens, medium 20 to 40, full medium 40 to 60 |
| 7 | Usual features | agent 1 proposes them on one card, agent 2 only offers more; no fixed list per kind of app |
| 8 | Later changes | enter through agent 1; 3 writes, 4 checks, 2 only for a new part |
| 9 | The user's pictures | later, not now (the owner). Then: 1 matches, 3 places them in the description, 4 checks, 5 shows |
| 10 | Sample data | no rows, only a recipe; the engine makes one pretend world |
| 11 | What to build first | agent 3 sees the decided rules (SPC-30), then the feature card and the size in agent 1 |
| 12 | Look at the market twice | a quick look beside the first questions, the deep one after the first yes |
| 13 | How the user chooses the look | three complete concepts, shown as pictures of the same screen; nothing is mixed |
| 14 | Who tests the finished app | its own tester, later; agent 4 writes the test list before |
| 15 | How deep agent 1 describes a feature | a card of 16 lines for every feature of the first version, in plain words |
| 16 | What happens to a "no" | four kinds (refused, later, not picked, not possible), each written down and respected by agents 2, 3 and 4 |
| 17 | The niche | a part of its own, with at least three consequences in the feature list |
| 18 | The look during the interview | said by the owner on 2026-12-24: a batch of its own. Proposed: style, colours, main screen, an app they like; four sets of colours made for this app instead of random ones; agent 3's three looks stay inside the choice |
| 19 | A second reading before the first yes | a separate call reads the package like a builder and lists contradictions; one repair |

When a point is settled, write it here with the date and into DECISIONS.md.

## 9. How the discussion went

| Step | The owner asked | The answer in short |
| --- | --- | --- |
| 1 | Do agents 1 to 4 give agent 5 enough? | The base is good; what is missing are links, rules on the screens, and the look ([audit](../status/context-audit-2026-12-22/README.md)) |
| 2 | Do not bind the engine, but give enough. What is missing from where? | Say *what* has to be there and what happens, leave open *how* it looks |
| 3 | Small and medium only; every screen in detail | One shared part, one sheet per screen, optional ideas ([CONTEXT-MAP.md](CONTEXT-MAP.md)) |
| 4 | Divide the work between the four agents | One list of things that must be known, each with one responsible agent; tests ([AGENT-DUTIES.md](AGENT-DUTIES.md)) |
| 5 | What about usual features, for example of a dating app? And the size? | They were forgotten, the owner was right; agent 1 proposes them on one card and decides the size (section 16 there) |
| 6 | Who writes user stories, routes and screens? | Agent 3; agent 4 checks |
| 7 | Think like a company, on your own | Screens before architecture, a quick market look beside the questions, three looks shown as pictures, tests written before building ([PRODUCT-TEAM-VIEW.md](PRODUCT-TEAM-VIEW.md)) |
| 8 | What does the first agent do? | Eight steps from one line to the first yes |
| 9 | It must be a complete package, with refused features and depth | 14 parts, 16 lines per feature, four kinds of "no", the niche ([AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md)) |
| 10 | The whole role of the first agent, and beautiful questions | 14 duties, 4 batches with one look question each, situations instead of topics, one file with two faces ([AGENT-1-ROLE.md](AGENT-1-ROLE.md)) |
| 11 | The first agent for approval: at most 8 questions, the look apart, a detailed result of about 20 pages for the agents after it | The design with an order of work, and a complete package written out and tested with readers ([AGENT-1-DESIGN.md](AGENT-1-DESIGN.md)) |

**Where the advisor changed its mind:** research "after the first yes only" became two visits; "a short PRD" became a complete package with a short view for the user; "agent 4 checks and divides" got the test list and the check for refused things.
