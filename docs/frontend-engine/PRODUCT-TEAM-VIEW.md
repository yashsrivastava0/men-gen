# Our agents, seen as a product team

**Question of the owner (2026-12-24):** think like a company. How does a team build an app from the first idea to the release, which documents does it write, and which agent takes over which part? "You need to think on your own. I can be wrong."

**Status:** a proposal, not final (D-278, D-279), nothing built. It corrects some points of [AGENT-DUTIES.md](AGENT-DUTIES.md); section 8 lists them. Numbers with a slash are "yoga app, 16 screens / home services app, 58 screens".

## 1. In short

1. A real team looks at the market **before** it finishes the brief. We only do it afterwards. A test says: a quick look beside the first questions helps, but it must not replace what the model knows, and nobody should wait for it (section 6).
2. The order is not "architecture, then design". It is: **what people want to do, then the screens and paths, then data and server calls.** The look is made beside it. A server call without a screen that needs it is a guess.
3. References from other apps are taken in three different ways: **habits are followed, features are chosen, the look is never mixed.** That is the protection against "khichdi".
4. The user must **see** the look before saying yes, not read about it. Today nobody shows it.
5. The list of tests is written **before** the app is built, from the user's own sentences.

## 2. The phases of a real team, and who does them here

| Phase | Who in a company | What is written | Here | Today |
| --- | --- | --- | --- | --- |
| 1 First talk | account manager, analyst | notes, goal, who it is for | agent 1 | good |
| 2 Quick look at the market | market researcher | similar apps, usual features, complaints | agent 2, first visit | **missing** |
| 3 Requirements | product manager with the client | product brief: users, features, what is left out, main paths, first list of screens | agent 1 | good, features only from the user |
| | | **the client says yes** | gate 1 | works |
| 4 Deep research | researcher, technical scout | details of outside services, law, how others solve the hard steps, looks | agent 2, second visit | works, much noise |
| 5 Full product document (PRD) | product manager | user stories, rules, special cases, when a thing is done | agent 3 | good stories, rules get lost |
| 6 Paths and pages | UX designer | page list, routes, menu, what each page shows first | agent 3 | good list, weak links |
| 7 Architecture | architect | data, status words, server calls, errors, outside services | agent 3 | good base, gaps in the wiring |
| 8 Look | visual designer | one concept, colours, type, motion, pictures | agent 3, beside 6 and 7 | written, never shown |
| 9 Every page in detail | UX designer, copywriter | one sheet per page | agent 3 | half |
| 10 Review and test plan | product owner, test lead | check list, division of the work, tests | agent 4 | only for the largest apps |
| | | **the client says yes, seeing the look** | gate 2 | works, without the look |
| 11 Front end | front-end developers | the app with pretend data | agent 5 | not built |
| | | **the client tries it and says yes** | gate 3 | not built |
| 12 Backend | backend developers | server, accounts, payments | agent 6 | not built |
| 13 Test of the finished app | testers | test report | its own tester, never the builder | not built |
| 14 Release and changes | release manager, support | store release, new versions | later; changes enter through agent 1 | not built |

**The PRD is written by two agents.** Agent 1 writes the half the client can judge: goal, users, features, what is left out, main paths. Agent 3 writes the half only a specialist can: stories with special cases, rules, figures, technical needs. One document grows; nobody writes it twice.

## 3. What others do

- **BMad Method** (a much used set of AI roles; read in a [published copy of its user guide](https://cdn.jsdelivr.net/npm/@ptnglobal/bmad-method@4.43.1/docs/user-guide.md), 2026-12-24): analyst (ideas, market research, competitor analysis, project brief), product manager (PRD with stories), UX expert, architect "from PRD + UX spec", product owner with a master check list. If the documents do not agree they go back; if they do, **the product owner divides them**. So three of our points have the same answer there: market before brief, screens before architecture, and the checker divides.
- **[MetaGPT](https://arxiv.org/html/2308.00352v7)** (research paper): the product manager analyses competition and user needs to write the PRD, then architect, project manager, engineer. Roles hand over fixed documents instead of talking, to avoid errors that grow from step to step.
- Agencies describe the same order: discovery with PRD and paths first, then wireframes, then the look ([one example](https://www.lowcode.agency/blog/mobile-app-discovery-phase); vendor blogs, seen as search results).

Difference on purpose: they use five to eight roles, we use four agents. The roles 5 to 9 share one document and decide together, so they are steps inside agent 3, not agents. Every extra hand-over is a place where facts get lost.

## 4. Each agent in detail

### Agent 1: analyst and product manager for the client

| Step | What | Result |
| --- | --- | --- |
| 1 | Listens, says back in three lines | kind of app, for whom, main wish |
| 2 | Offers the usual features at once, from its own knowledge, on one card: first version, later, no | the basics, accepted by the user |
| 3 | Starts the quick look of agent 2 at the same time (only the kind of app and the country, never a name). What it finds comes with the next questions: "similar apps also have ..." | a few good extras, real figures, complaints |
| 4 | Asks what only the user knows, in batches with ready answers | rules, prices, who may do what, countries, languages |
| 5 | Asks for the feeling, own logo, colours, photos, and one app they like **and what about it** | the wish for the look |
| 6 | Decides the size, draws the outline | kinds of people, main paths step by step, what can go wrong, screens with one sentence, things the app keeps |
| 7 | Shows "We assumed this" | every guess can be changed |

**Hands over the product brief,** a complete package of which the user reads a short view ([AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md)). Never searches itself, never uses technical words, never asks twice.

### Agent 2: market researcher and technical scout, two short visits

| Visit | When | Looks for | Limit |
| --- | --- | --- | --- |
| **Quick look** | after the first message, while the user answers the first questions | similar apps, usual features, what people complain about | a few searches; the result is kept per kind of app and country and used again for the next user |
| **Deep look** | after the first yes | how others solve the main paths and special cases; how outside services work; the law; how the similar apps look, each as a whole | by size of the app |

**Hands over** facts with link, date and "seen in 3 of 4 apps". Never decides, never adds, says "not found".

For the look it writes, per app: colours, kind of typeface, layout of the main screen, movement, and **what it wants to make people feel**. Then two lines that matter most: *what they all do* and *what nobody does*.

### Agent 3: product manager, UX designer, architect, visual designer, writer

The order inside is fixed, because each step needs the one before:

1. **Completes the product document:** user stories, rules with figures, special cases, when each thing is done.
2. **Pages and paths:** page list, routes, menu, first screen per kind of person, what each page shows first.
3. **Architecture:** data with limits, status words and who moves them, server calls that these pages need, errors, what several screens share, outside services and what is pretended for now.
4. **Look, beside 2 and 3:** three complete concepts (section 5).
5. **Every screen in full:** what loads, what is typed and allowed, every button with everything that follows, own empty, failed and too-late states, real words.
6. **Connects:** every rule on its screens, every value with a source, every screen with a way in and out.

Steps 1 to 5 all read the user's own sentences, not only the step before. This is what fails today (SPC-30).

### Agent 4: product owner and test lead

1. Compares the end with the product brief: every sentence of the user has a place.
2. Compares the parts with each other: story, screen, button, call, data, rule.
3. Reads one sheet like a developer who knows nothing else, and lists what they would have to guess.
4. Sends back with the exact gap, two rounds at most.
5. Checks the look: one concept, nothing taken from a competitor, readable.
6. **Writes the test list** from the accepted stories, with plain code: "like somebody who already liked you: a match appears". The tester of phase 13 uses it.
7. Divides: shared part, one sheet per screen, ideas, order of building.

## 5. How to use other apps without a "khichdi"

Three kinds of things, three rules:

| | Example | Rule | Why |
| --- | --- | --- | --- |
| **Habits:** how something works | swipe or tap to like; a timetable by day; the basket at the bottom | follow what most of them share | people spend their time in other apps and expect the same ([Jakob's law](https://lawsofux.com/jakobs-law/)) |
| **Features** | undo, who liked you, waiting list | take one only if it serves a main wish of this user, or answers a known complaint; otherwise "later" | all features of five apps together are nobody's app |
| **Look** | colours, type, shapes, pictures, movement | **never take a part.** Understand why it works for them, then make an own concept | the colour of one, the type of another and the cards of a third do not belong together |

**One concept, everything follows from it.** A concept is one sentence, for example for a dating app for trekkers: "A field notebook two people write together." From it follow the paper-like ground, the handwriting-like headline, stamps for a match, photos like glued-in prints, slow page turns. Whatever does not follow from the sentence is left out.

1. Agent 2 describes each similar app as a whole and says what they all do and what nobody does.
2. Agent 3 writes three concepts from the user's feeling, place and people. At least one leaves the usual look of the category.
3. **The user sees all three on the same main screen** and picks one, or says "you choose". Drawn by code from the colours, type and shapes, no model needed.
4. The other two are thrown away. Nothing is mixed afterwards.
5. Agent 4 checks: every colour, type and shape belongs to the chosen concept; no logo, text or picture of another app.
6. Agent 5 builds two or three main screens first; the rest follows them.

**Premium fonts need a licence.** A normal desktop licence usually does not allow use inside an app; an app licence is bought extra ([Fontspring](https://www.fontspring.com/license/fontspring/desktop), [Monotype](https://foundrysupport.monotype.com/hc/en-us/articles/10840068991636-App-License)). So research names the *character* of a typeface, agent 3 picks a free one with the same character, and a paid font is used only when the user owns it.

Evidence that a decided look matters: in one study a detailed functional description without any design text was rated 3.0 of 5 in all 45 runs, with one paragraph of design intent 4.7 (one web app; [external.md](../status/context-audit-2026-12-22/external.md), 4.1). Telling a model only "avoid the AI look" does not work; a concrete choice does (same page, 4.2).

## 6. Test: does the feature list need a web search?

Three one-line ideas (dating, yoga studio, farm produce). One helper listed features from knowledge only, another only what it read about real apps. Neither saw the other ([data and limits](../status/context-audit-2026-12-22/market-look-test/README.md)).

| | Number |
| --- | --- |
| features read on the web | 89 |
| already known without searching | 49 |
| new | 40, of these 15 useful for this user |
| basics on the knowledge list that the web did **not** show | 8 of 34, for example sign-up, the age check, Marathi and Hindi |
| time | knowledge 71 seconds, web 11 minutes, each for all three ideas |

1. **Knowledge brings the basics, the web brings the extras.** Companies advertise what is special, not that one can sign up. A list copied from competitors would have holes.
2. **The web helps most where the app is special.** For the yoga studio 7 useful finds, among them: a class booked every week by itself, bringing a guest, and a rule that somebody who moves up from the waiting list late is not punished.
3. **"Most apps have it" can hardly be proven.** 19 of 89 features were read for more than one app, for produce none.
4. **The look is hard to find by searching.** Of nine apps: colours for 4, the name of a typeface for 0, the main screen for 1. A company's own brand page is the best source. The model's memory is no safe source either: it did not know Tinder's new look of July 2026 and guessed Mindbody's colours wrong.

So: agent 1 does not wait. The quick look runs beside the questions. For the look, agent 2 opens the brand pages of two or three apps in the deep visit, and says honestly what it did not find. Only three ideas were tried, and no real user chose from the lists.

## 7. Is it enough for 20, 60 or 120 screens?

Counted in our example apps:

| | Yoga, small | Home services, full medium | Freight, big |
| --- | --- | --- | --- |
| **Agent 1:** facts from the user | 33 | 49 | 151 |
| features | 6 | 18 | 30 |
| main paths, steps, "what if" cases | 4, 12, 6 | 16, 61, 36 | 20, 106, 36 |
| screens in the outline | 13 | 46 | 132 |
| things the app keeps, with fields | 5, 20 | 15, 107 | 22, 154 |
| **Agent 3:** screens | 16 | 58 | 134 |
| user stories | 12 | 41 | 62 |

The amount is there. What is missing is not more text but the **links** between the parts, and rules that arrive on their screens. From small to medium the detail grows with the app. From medium to big it does not: 132 screens have only 20 paths and 36 "what if" cases, the same 36 as 46 screens. That is why a big app has to be written part by part later.

Rule for "enough": every screen can be built without asking. Not a number of pages.

## 8. What changes against the earlier proposals

| Before | Now | Why |
| --- | --- | --- |
| Research once, after the first yes | twice: a quick look before the feature card, a deep one after the yes | section 6; real teams do the same |
| Agent 1 proposes features from its own knowledge | the same, at once; the quick look adds extras a little later | section 6 |
| Three looks, described in text | three concepts, shown on the same screen | nobody can choose a look by reading |
| Agent 4 checks and divides | it also writes the test list and checks the look for mixing | a team plans tests before it builds |
| Research names colours and fonts | it explains the whole look and what nobody does | parts of looks lead to mixing |

The quick look changes ADR 0010, which put all research after gate 1. Its reasons stay valid and are answered: money for abandoned ideas (few searches, kept per kind of app and used again), vague queries (only the kind of app is needed here), interruptions (it runs while the user answers), privacy (no name, no user text in a search).

## 9. Still open for the owner

1. Quick look at the market beside the first questions: yes or no?
2. Show the three looks as pictures at the second yes: yes or no?
3. Who tests the finished app: a seventh agent, or a part of agent 5 and 6 that did not write the code? Proposed: its own tester, later.
