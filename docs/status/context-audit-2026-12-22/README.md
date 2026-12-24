# Is the context enough for the code generator? (audit, 2026-12-22)

Question from the owner: before real coding starts, do Compass, Research and Spec give the mobile code generator enough, correct and verified context for 20, 60 and 120 screens, without restricting it into a bad design?

**Answer: no, not yet. The generator is not being restricted. It is missing facts, and some of the facts it gets are wrong.** Most of the damage is plumbing: the user or a model supplies the information, and a later step drops, overwrites or replaces it.

Eight separate audits were run at commit `b1bee73`. Their full texts are beside this page (section 9). No live model call was made and no code was changed.

**Do not research this again. Use these pages** (the last four were added on 2026-12-24, for small and medium apps):

| To do this | Open |
| --- | --- |
| Fix something, or see what is still open | [findings.md](findings.md): 111 findings, each once, with code location, change and proof |
| Decide what an agent must hand over | [context-contract.md](context-contract.md): one real card today and as it should be, per agent and per size |
| Check a number or a fix | [recheck.md](recheck.md): a script that measures again in seconds, with today's values |
| See item by item what agent 5 needs, what is missing and from which agent | [CONTEXT-MAP.md](../../frontend-engine/CONTEXT-MAP.md): global, shared by a few screens, one screen, ideas; and the order of work |
| See what happens when screens are really built from a pack | [build-test-2026-12-24.md](build-test-2026-12-24.md): nine builds, three kinds of input, two blind gradings. To repeat it: [build-test-kit](build-test-kit/README.md) |
| See whether a complete package of agent 1 is enough for a builder, compared with today's | [agent-1-package-test](agent-1-package-test/README.md): five readers, two versions of a hand-written package and today's live one |
| See how many questions are needed, how often an assumption is right, and which of the user's facts get lost on the way | [duties-test-2026-12-24.md](duties-test-2026-12-24.md): five small tests. To repeat them: [duties-test-kit](duties-test-kit/README.md) |
| Cut a pack for parallel workers and count what is not said | [recut.md](recut.md): two scripts with their values |
| Look up a count: stories, calls, routes, buttons, fields | [small-medium-functional.md](small-medium-functional.md) |

## 1. How sure this is

- The Compass exports and Research outputs that were read are **real live runs**.
- The Spec Packs that were read are **mock runs**: a model did not write their text. No live pack is saved in the repo, only nine live reports. So wording was not judged. A Spec finding is listed here only if it comes from plain code that also runs live, or from a field that does not exist in the schema. Counts taken from mock packs are marked (mock).
- "Re-checked" below means the lead confirmed it a second time in the code or the files.
- **Nobody has built an app, or even one screen, from a pack.** Every statement about the final app is a prediction until that is done.

## 2. By app size

| Size | Today | Main reason |
| --- | --- | --- |
| About 20 screens | A working prototype is possible, with guessing | The builder must guess the stack versions, the navigation, the sign-in API and the look. Money and status fields are unsafe |
| About 60 screens | Not ready | Screens would compile alone but not fit together: no owner for shared components, no chosen look, most apps in a multi-app product have no sign-in screen |
| About 120 screens | Not ready, and never tried on a good input | The only real large export (freight, 132 screens) is half template. Spec writes 65 screens and leaves 75 waiting, and the code that would build the waiting ones does not exist |

The packager itself scales well. 140 screens assemble offline in under two minutes and each screen file stays near 2,000 tokens.

## 3. Agent 1, Compass

**Good:** it quotes the user word for word, almost never invents a fact, and asks project-specific questions.

**Wrong or missing**

1. **A failure template passes as an approved plan** (re-checked). In freight, 68 of 132 screens and 15 of 22 entities are template. Trip, Truck, Driver, Invoice, Payment and Rate Card each have two "fields": their own name and a sentence about them. Nothing in the export tells the user or Spec. The cause was a cost limit per session that has since been raised; the large run was never repeated.
2. **A later answer overwrites an earlier one** (re-checked). "Phone code for farmers and drivers, email and password for the manager" was saved as `["email_password"]`. Compass noticed the contradiction, and "Approve all" marked it accepted.
3. **"Later" and "day one" are ignored.** The freight user put maintenance, compliance and dashboards in version two. No feature is marked later.
4. **Permissions are empty** in all four exports that were read. The template then gives everyone view access.
5. **Rules and money have no record type.** The marketplace's 4% commission has no field, entity or screen.
6. **Look and brand get lost.** Tone is `calm_simple` in every export because it is assumed, not asked.
7. **Large ideas are cut before planning.** The fact list is cut at 18,000 characters; freight has about 35,700.

**Add or change:** mark template records and re-draft them; merge answers instead of overwriting; settle contradictions with one either-or tap; apply "can wait" to features; fill permissions from what the user said; add rule and money records; ask one short look question set; show one list of what is still unknown. None of this needs a longer interview except the look questions.

## 4. Agent 2, Research

**Good:** every quote is really on the page, gaps are declared honestly, and local rules (Nashik commission, freight e-way bill thresholds, Porto invoicing) are useful.

**Wrong or missing**

1. **Spec throws away most of it** (re-checked in `research_reader.py` and `kit/research.py`). The typed `data` block (flow steps, fields, screen states) is never read, about 65% of the text. A run marked `partial` gives nothing to the product calls: freight's 885 items become zero lines. Only the first pack is read.
2. **"Verified" means "the quote is on the page", not "this is relevant to your app".** In a random sample of 68 facts judged by one reviewer, 13 were useful, 20 weak and 35 noise. The yoga cancellation topic was filled with railway and airline refund rules.
3. **No place for coder facts:** package name and version, config plugin, keys, return link, webhook signature, status list, test credentials. React Native or Expo support was found for 0 of 113 providers.
4. **No fact earned the label "corroborated"** in the four runs, and 98% rest on one web domain. The label "official" is too generous.

**Add or change:** fix the reader first, because it is the cheapest large gain in the project. Then add a relevance check, honest evidence labels and local providers first. SDK and provider build facts belong in a separate dated file made after providers are chosen, not in market research.

## 5. Agent 3, Spec (and Verify)

**Good:** stable ids, identical bytes for the same input, honest trust marks, strong screen states, a sound API style (cursor paging, idempotency, integer money), and cards that do not dictate layout.

**Wrong output from plain code (fix first)**

1. **Template screens are written and real ones wait** (re-checked). The freight pack writes 25 template screens while 33 real approved screens wait for a later release. For "dispatch assignment" it writes 0 of 5 real screens and 4 of 4 template ones. Dispatch Board and Assign Truck Driver are named only in a list no build task reads. The user wanted dispatch on day one.
2. **Every list operation returns one object, not a list** (re-checked): 37 of 37 in the three packs made from real inputs. The first version of this page said 36; that was the lead's counting mistake, and the backend audit was right.
3. **Better model output never reaches the API.** Request and response bodies are built once from the draft. A field a live model adds appears in the entity but not in create, read, update or list. Two audits found this independently.
4. **The app can set what only the server should set** (re-checked): payment `status`, totals, delivery fee, a user's role.
5. **Access rules contradict the user** (re-checked). Customers can edit invoices, payments and rate cards. Drivers approve their own cash advances. Rules such as "customers see only their own bookings" exist only as sentences.
6. **No sign-in API** (re-checked), and most apps in a multi-app product have no sign-in screen: 3 of 4 in the marketplace, 4 of 5 in freight.
7. **No lifecycle step (approve, accept, deliver) can be done from any screen** (mock: 0 of 26), and no check requires it.
8. **Payment and edit screens do not receive the record's id.**

**Made, then not delivered**

- Journeys, personas, stories, sample records and most of the design direction exist in the engine's graph and are never written to the pack. Cards cite story ids that no file defines.
- About half of the pack's files are on no build task's reading list, including behaviours, integrations, roles and copy.
- Expo SDK 58 and React Native 0.88 are recorded in the repo, and the pack says `"stack_kit": "unpinned"` (re-checked).
- `pack/build/`, the build plan, is missing from every pack saved in git because `.gitignore` ignores `build/` (re-checked).

**Missing from the schema:** calculations, conditional display, default sort, filter and search, live data, per-type data for maps, chat, calendar and checkout, a navigation tree, media upload, a shared-component owner.

**Too much**

- 54 to 64% of a screen card is generic text repeated on every screen (mock).
- The first build task claims 5,000 to 8,000 tokens and really reads 60,000 or more, mostly three full colour themes.

**No way back:** the pack tells the builder to `raise_decision`, and nothing receives it (re-checked). After approval any change means a new full run.

## 6. Design: the owner is right, it needs another way

The present pack does not restrict design. It fails design in three other ways:

- **The user's look is lost** (re-checked). The freight user said "deep blue and orange; the logo is a truck-and-bridge mark". Neither appears anywhere in the output, and the pack asks for a logo to be generated.
- **Nobody chooses.** Standard and large packs ship three directions with none marked. The user approves Gate 2 without seeing a colour.
- **A generic theme poses as the brand.** Two different apps share about 66 to 71% of their theme values.

**Recommendation: give all the facts, make one approved look decision, leave each screen's layout free.**

1. Spec writes `intent.md`: who uses it, where, how often, brand in the user's words, apps they like. Facts only.
2. A small **Design step** between Spec and coding draws two or three looks on the same three real screens. The user picks one at Gate 2.
3. It writes one short `DESIGN.md` and one small theme, with an explicit "yours to decide" list.
4. The code engine builds 3 to 5 pilot screens per app first. Those become the examples every other worker follows.

Outside evidence, direction only: in one study of 90 runs building the same web app, a design prompt raised visual quality from 3.0 to 4.5 out of 5, and one paragraph gave the whole gain ([arXiv 2607.02436](https://arxiv.org/abs/2607.02436)). In another, two agents sharing work scored 58% with a full shared spec and 25% with bare signatures ([arXiv 2603.24284](https://arxiv.org/abs/2603.24284)). Neither tested mobile apps. No published test of 60 to 120 React Native screens was found.

**Remove:** unchosen directions, the raw palette data, the ban on look words inside the design call, and the note "the order carries no meaning", which throws away what matters most on a screen.

## 7. What to say, suggest and leave open

| Must be stated | Suggested, can be changed | Left open |
| --- | --- | --- |
| Purpose, users, all screens and how they connect | Colour, type and spacing values | Layout and composition |
| What each action does and what data loads | Component library, icons | Which component shows what |
| Who may see and change which records | State and data libraries, folders | Animation details, illustration |
| Money, status and validation rules | Order of content on a screen | iOS and Android expression |
| Chosen look and pilot screens | | Internal code structure |
| Dated SDK versions, permissions, store duties | | |
| What is unknown | | |

"Anything this pack does not say, you decide" is right for design. For access and money it should be "deny and ask".

## 8. Order of work

1. **Stop wrong output.** Plain code, no live cost: section 5 items 1 to 6 and 8, plus the Research reader (section 4 item 1).
2. **Deliver what already exists.** Write journeys, stories, the full direction, stack versions and sample data into the pack; fix the task reading lists; cut the repeated text.
3. **Fix the source.** Compass items 1 to 6. Then repeat one large interview live, because every freight number here rests on a broken run.
4. **Prove it with real screens.** Build the same three screens from (a) today's pack, (b) the pack with facts restored, (c) that plus `DESIGN.md` and one example. The owner ranks them blind. This decides whether the Design step is worth building.
5. **Build the Design step** if (c) wins. It is new scope for this repo, so it needs the owner's yes.
6. **Make 60 and 120 screens real.** Owners for shared components, checks that whole journeys work across tasks, a decision inbox, partial regeneration, and the second release phase.

Bigger prompts are not the fix. Steps 1 and 2 add correct facts and remove noise at the same time.

## 9. The eight audits

The evidence behind the findings. Open one when a finding needs more detail. Where an audit and [findings.md](findings.md) differ, findings.md is right.

| Audit | File |
| --- | --- |
| Compass | [compass.md](compass.md) |
| Research | [research.md](research.md) |
| Spec, data flow from Brief to pack | [spec-flow.md](spec-flow.md) |
| The pack read as a front-end engine | [consumer.md](consumer.md) |
| The pack read as a backend engine | [backend.md](backend.md) |
| Design freedom and restriction | [design.md](design.md) |
| Scale: 20, 60, 120 screens | [scale.md](scale.md) |
| Outside research, with links | [external.md](external.md) |

## 10. Not proven

- What a live Spec run would write today, and how much a live model repairs the template entities.
- How Compass behaves on a 100-screen idea after its cost limit was raised.
- Whether the Research facts are still true: stored quotes were compared, not live pages.
- Whether the final design will be good or bad.
- The research sample was judged by one reviewer.
