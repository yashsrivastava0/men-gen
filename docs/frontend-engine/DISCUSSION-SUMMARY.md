# What we have discussed so far: the agents before the front-end engine

**Status, 2026-12-24: a discussion. Nothing is final and nothing of it is built.** The owner said so: "We haven't finalized anything". Everything under "Proposed" waits for the owner's word, also where another page or DECISIONS.md says "decided" (D-269 to D-277 and D-279 are proposals, D-278).

Read this page first. Details: [PRODUCT-TEAM-VIEW.md](PRODUCT-TEAM-VIEW.md) (the agents as a product team, the newest thinking), [AGENT-DUTIES.md](AGENT-DUTIES.md) (who does what), [CONTEXT-MAP.md](CONTEXT-MAP.md) (what agent 5 needs, item by item), [the tests](../status/context-audit-2026-12-22/duties-test-2026-12-24.md).

## 1. What the owner said

| Topic | The owner's words, shortened |
| --- | --- |
| Product | An AI builder for mobile apps. Agents gather the context, an engine writes the Expo / React Native app, the user approves the preview, then a backend agent follows |
| Scope now | Small (about 20 screens) and medium (up to 58 or 60 if the app needs it). Big apps later |
| Input for agent 5 | One shared part and one part per screen, each in detail, plus optional ideas. Do not bind the engine; it must stay free and creative |
| Division | Divide the responsibility between the four agents. They depend on each other. Their positions may change |
| Agent 1 | Talks to the user, asks or takes what is given, answers questions, assumes the best option, helps a confused user, decides how big the app has to be |
| Questions | Small: a few. Medium: 10 to 13 at most. Big, later: 30 to 40. Not hard-coded, not repeated, based on what is missing |
| Features | A dating app needs likes, dislikes, location, comments, double tap, without the user naming everything |
| Agent 2 | Searches on its own for what is missing from outside, for example references |
| Agent 3 | Combines everything and makes it one detailed description |
| Agent 4 | "I'm not sure": check, correct, add depth, perhaps design options, divide the content |
| Sizes of the agents' work | All agents work for small and medium apps, at a smaller scale |
| Later changes | Somebody must take the user's change, check whether it is right and find the places to update |
| Pictures | The user's own product pictures go into the item cards |
| Not now | Real payments, real orders. Do not overcomplicate or overload |

## 2. What we found out about today

| Found | Number |
| --- | --- |
| Questions in the three live interviews that repeated an earlier one | 16 of 51 |
| User sentences that arrive complete on the screen that needs them | 12 of 27 (yoga), 30 of 44 (home services) |
| Points the finished screens call open that are really for the user | 2 of 66 |
| Assumptions that would have built something wrong | 25 of 134 |
| Research facts that were useful | 13 of 68 |
| Repairs proposed by agent 4 that were carried out | 0 of 162 |
| Features agent 1 can offer for a dating app from its fixed list | none about dating (113 features in 16 families) |

The biggest cause: the step of agent 3 that writes the screens never sees the rules the user decided (SPC-30).

Limits: the owners in the interviews were played, coding assistants wrote the texts of the example apps, and nobody has built a whole app from a pack yet.

## 3. Proposed: each agent

| Agent | Does | Hands over | Does not |
| --- | --- | --- | --- |
| **1 Compass, the interviewer** | understands the idea, offers the usual features on one card, asks what is missing, answers the user, shows "We assumed this", collects the look and the pictures, decides the size, draws the outline | the Brief in the user's own words; first yes | search the web, ask twice |
| **2 Research, the scout** | known apps and their features, ideas for the look, how outside services work, the law | findings with source and date, or "not found" | decide or add anything |
| **3 Spec, the writer** | combines both, writes the shared part once and every screen and feature completely, connects everything, prepares three looks | one full description, with the points it could not decide | invent prices, ask again, tell agent 5 how to arrange a screen |
| **4 Verify, the checker and packer** | compares with the Brief, checks every feature, walks from screen to screen, sends mistakes back (two rounds at most), divides | shared part, one sheet per screen, ideas, building order; second yes | write content |
| 5 Front-end engine, later | builds the screens, chooses layout, motion and gestures, uses pretend data | the preview; third yes | |
| 6 Backend, later | replaces the pretend data with a real server | the working app | |

All four share one list of 48 things that must be known: agent 1 is responsible for 25, agent 2 for 3, agent 3 for 18, agent 4 for 2.

## 4. Still to be settled by the owner

| # | Point | Proposed |
| --- | --- | --- |
| 1 | Order of the agents | 1, 2, 3, 4, as today |
| 2 | What agent 4 does | checks, sends back, divides; writes nothing itself |
| 3 | Who makes the design options | agent 3 makes three, the user picks one |
| 4 | Most questions | small 7 (usually 4 to 6), medium 13 (usually 8 to 12), big 40 later |
| 5 | Who decides the size | agent 1 from the idea; the user can change it |
| 6 | Sizes, as guides | small up to about 20 screens, medium 20 to 40, full medium 40 to 60 |
| 7 | Usual features | agent 1 proposes them on one card, agent 2 only offers more; no fixed list per kind of app |
| 8 | Later changes | enter through agent 1; 3 writes, 4 checks, 2 only for a new part |
| 9 | The user's pictures | 1 matches, 3 places them in the description, 4 checks, 5 shows |
| 10 | Sample data | no rows, only a recipe; the engine makes one pretend world |
| 11 | What to build first | agent 3 sees the decided rules (SPC-30), then the feature card and the size in agent 1 |
| 12 | Look at the market twice ([PRODUCT-TEAM-VIEW.md](PRODUCT-TEAM-VIEW.md)) | a quick look beside the first questions, the deep one after the first yes |
| 13 | How the user chooses the look | three complete concepts, shown as pictures of the same screen; nothing is mixed |
| 14 | Who tests the finished app | its own tester, later; agent 4 writes the test list before |

When a point is settled, write it here with the date and into DECISIONS.md.
