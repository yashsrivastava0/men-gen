# Agent 3: Spec, the last writer before the front end

**Status, 2026-12-25: the owner has approved this role (D-320 to D-322). It is a design; nothing of it is built. The build prompt is [prompt 16](../build-prompts/16-spec-agent-prompt.md) (D-323), with one screen written out in full.** For agent 3 this page wins over [AGENT-DUTIES.md](AGENT-DUTIES.md) (sections 5 and 6), [PRODUCT-TEAM-VIEW.md](PRODUCT-TEAM-VIEW.md), [CONTEXT-MAP.md](CONTEXT-MAP.md) and [DISCUSSION-SUMMARY.md](DISCUSSION-SUMMARY.md) where they differ. The agents before it: [agent 1](AGENT-1-DESIGN.md), [agent 2](../build-prompts/15-market-research-agent-prompt.md).

**Since then (2026-12-31).** Part of this design differs from the code: a book run ends at PRINT and **does not run Verify** (section 9 shows it as planned). The owner's newer decisions for Spec are in [the agents checklist](../implementation/AGENTS-CHECKLIST.md), checklist C; where the two differ, the checklist wins.

After Spec nobody writes any more: Verify (agent 4) only checks, and the front-end engine (agent 5) writes the real code. **What Spec leaves out, the engine has to make up. What Spec fixes too tightly, the engine cannot do better.** Both ruin the app.

Today's Spec (`agents/spec`) is too thin in both directions:
- On `main` its screen step reads only the rules, the special moments and the open points of Compass's package (`agents/spec/src/mde_spec_agent/lanes/screens/rules.py`). What a screen shows, what its buttons do, the messages and the look never arrive.
- It may not say anything about layout (decision AD-66, checks V-24 and V-25). So it does not bind the engine, but it does not help it either.

**What the owner asked for (2026-12-25):** Spec is the last touch and gives the complete context, from the design to the API, the routes and the logic. It fills the gaps of agents 1 and 2. Every screen has depth, also with 60 screens. It gives good options, for example premium colours and typefaces, layouts, the bar, the place of the components, and never "AI slop". It must not restrict the front-end engine or hard-code anything for it. The apps are of every category, and the engine builds them modern, with effects and motion.

## 1. The role

> Compass says **what** the user wants. Market Research shows **how the best apps do it**. Spec **decides, connects and deepens** all of it and hands over two things: **exactly how the app works**, and **excellent offers for how it can look, move and feel**.

**The measure:** two engines get the same book. Their apps **work the same**, may **look different**, and inside each app all screens look like **one family**.

## 2. What is missing when Spec starts

Counted by script in one finished Compass package (medium, 26 screens, STAND-IN: [stand-in-package-medium-trek-partners.md](../compass/outputs/stand-in-package-medium-trek-partners.md)):

| Part | Compass gives | Still missing |
| --- | --- | --- |
| 138 buttons and touches | what one touches, what follows | what is sent and from where, waiting, second press. Failures are known, but written elsewhere |
| 26 screens | purpose, content by importance | addresses, what "back" does; loading is named on 1 screen |
| 12 things it keeps | details in words | field kinds, who writes, who may see, formulas, server calls |
| Between screens | from where, to where | shared state, what loads again after a change |
| Look | style, one set of colours, main screen | dark mode, typefaces, components, motion, layouts to choose from |

## 3. The line between fixed and free

| Topic | **Fixed:** the app must do this | **Free:** Spec offers, the engine may do better |
| --- | --- | --- |
| Action | "Like" sends one like; if both like, there is one match | tap, swipe, double tap; how it moves |
| Screen | what one must be able to find and do here, what matters most | order, place, size, grouping, what opens on a touch |
| Ways | the main places (at most 5), what leads where, what is handed over | kind of bar or menu, sheet or full page, transition |
| Danger | nothing is deleted by accident | a question, an undo, holding the button |
| Failure | what is kept, what one can do next | in place, a banner, a full page |
| Words | the meaning, the facts, the text key | the wording |
| Look | the user's own brand and own words ("not like Tinder"); text can be read | everything else, until it is chosen (section 4) |
| Rights, amounts, states, data, calls, all names | everything | nothing: parallel workers must agree |

**Spec first loosens, then enriches.** In that package 50 of 111 lines about screen content already name a place, a size or a gesture. The user said one of them; 49 come from Compass itself. Passed on as rules they would tie the engine down. So Spec splits each such line: the **fact** becomes fixed, the **form** becomes one offer among others.

## 4. Many options and still one app: choose once, then keep

| Level | Spec offers | Who chooses, when | After that |
| --- | --- | --- | --- |
| **1 Look**, whole app | 3 complete looks | the user, at the second yes | same everywhere |
| **2 Patterns**, whole app: bar or menu, list row, detail page, form, sheet, empty state, feedback, motion | 2 or 3 for each, one recommended per look | the engine, before the first screen | written into its own record, same everywhere |
| **3 Layout**, per screen | 3 for a main screen, 2 for an ordinary one | the worker of that screen | uses the chosen look and patterns |
| **4 Special touches** | 1 to 3 ideas per screen | the same worker | a small budget, so that not everything glitters |

At every level the engine may make its own, as long as the fixed part holds. Loose parts are never offered to be mixed: each option is complete in itself.

### 4.1 What a look contains

- **The idea in one sentence.** Everything follows from it; what does not follow is left out.
- **Colours:** the user's chosen colours grown into a full set: shades, light and dark, success, warning, error, and how much of each. Plus one tested alternative set.
- **Typefaces:** 2 tested pairs, free for use in apps, with every script and weight the app needs. One may be the phone's own typeface, used with character.
- **Shapes, spacing, depth, icons, pictures, sound and touch feedback, motion** (what moves, why, how fast).
- **Components:** the family of this app, with states.
- **Three things that would spoil exactly this app,** each with the better way.

### 4.2 Every kind of app, modern and advanced

There is no list "dating looks like this, health like that": that is how all apps of one kind become the same (today's data ties moods to categories, `vocab/direction_axes.yaml`). Instead Spec derives a **character** for each app from its package:

| Question | Pulls towards |
| --- | --- |
| Used in a hurry, or for pleasure? | brisk and quiet, or rich and cinematic |
| What carries it: photos, numbers, words, a map, people? | the lead of every layout |
| Ten times a day, or once a month? | speed and density, or guidance |
| What may go wrong: money, health, nothing? | calm and proof, or play |
| Who, where, one hand, bright sun, old phone? | size, contrast, how much effect |

**Effects are offered where they carry meaning:** the photo that grows into its page, a card that follows the finger, glass surfaces, drawn graphics, touch feedback, live status on the lock screen. Each offer says what it is for, what the phone needs, what happens on an older phone, and when a person has switched motion off. A library with 26 phone abilities and 20 small-delight patterns exists already; today almost none of it reaches the engine.

## 5. The layout of each screen: research, made better

Research describes how other apps lay out such a screen. Spec turns that into layouts **for our screen**:

1. Take the **thought**, not the screen: why does it work there?
2. Fill it with our real content. **Every part and every button gets a place** (in one study 33% of AI designs lacked a control that was asked for).
3. Repair what people complain about in those apps.
4. Dress it in the roles of the look and the patterns of the app.
5. Add empty, loading, very full, failed, sold out; small phone, large text, dark.
6. Say how it opens, what stays in place, what moves.
7. Give it one thing a person remembers.

**Each layout says:** the idea; zones from top to bottom with their share of the height; place and size of each component; what is fixed, what scrolls; the bar at the bottom or top; what the thumb reaches; states; motion; when it is good, when it is weak; which reference it comes from and what was not taken. The options differ in **structure**, not only in colour.

**Research stays readable.** Each layout names the number of its reference. The research sheet itself, with its layouts, real content and build hints, goes along unchanged, as D-300 promises; the engine may open it at any time.

Invented example, restaurant app, screen "Menu":

> **Layout B, "Tonight's table".** A few dishes large, like the board on the wall, instead of a long list.
> **Top 45%:** one dish photo from edge to edge, name and price large on its lower left. **Below:** the groups in one row that moves sideways and stays at the top while scrolling. **Then** the dishes: name and one line left (65%), photo right (30%), the plus on the photo's lower right corner, in reach of the thumb. **Above the bar,** only when something is in it: "3 dishes, $24.50". **Bar:** three places, the phone's own.
> **Moves:** the touched photo grows into the dish page; going back, it returns to its place.
> **States:** sold out: the row stays, the photo turns grey, a word stands where the plus was. No photo: a text row without a hole. Large text: the photo goes below the text.
> **Good** with few dishes and good photos. **Weak** with more than 40 dishes: then layout C.

## 6. How the options become good and not "AI slop"

What we know ([external.md](../status/context-audit-2026-12-22/external.md), section 4; single studies): a text about functions alone gave plain design in all 45 runs (3.0 of 5), one paragraph with a clear design idea gave 4.7. "Avoid the AI look" does not work; a concrete choice does. Too much direction makes results alike again. AI designs fit well but lack originality (0.59, people 0.76).

1. **Make more than needed, keep the best.** 6 ideas for looks, 3 remain. The judge is another call than the writer, because models are lenient with their own work.
2. **Tests for the options:**
   - *Swap* (looks, main screens, touches): would it fit any other app as well? Then it is slop, out. A settings page may be ordinary.
   - *Difference:* do the options differ in their structure?
   - *Fit:* has every part and button a place? (code)
   - *Readable and real:* contrast, the typeface exists, is free, has the scripts (code)
   - *At home on the phone:* [Expo's list of 20 typical faults](https://raw.githubusercontent.com/expo/skills/main/plugins/expo/skills/expo-design-system/references/native-slop.md) (web pop-ups, everything a card, emoji as icons, broken dark mode) as questions for the review, not as bans.
3. **Memory of looks.** A new look is compared with those already given out, so that two restaurants do not get the same one. Apple's rules also turn away apps that cannot be told apart.
4. **Short.** A look has 2 to 3 pages. The richness lies in the choice, not in the length.
5. **Look at it.** Code draws a simple picture of each layout from its zones and colours. Once our gateway can read pictures (agent 2 brings that), the judge sees the picture too.

## 7. Screen 60 as deep as screen 1

1. **A list of questions per kind of screen** (list, form, page, map, chat, payment ...). Every one is answered or marked "not needed, because". Depth is counted in answers, not in pages. Asked everywhere: first time, loading, empty, very full, failed, no internet, too late, not allowed, two people at the same moment, an old link, closed half way.
2. **Small portions.** One call writes one main screen or at most three ordinary ones, also when there are 60.
3. **Anchor screens first.** One finished screen per family (all lists, all forms ...) sets the level. Each later order names it as the example. In a test with code, workers followed an example from the same place in 347 of 360 cases, one from elsewhere in 13.
4. **Families.** What all lists share stands once. Each list sheet says its own content and its differences, so depth comes without repeats.
5. **Thin ones go back.** Code compares every sheet with its anchor. The last wave gets the same deepening as the first.
6. **Family check at the end:** all lists side by side, all forms side by side: same words, same behaviour, same patterns?

## 8. How the parts hang together

- **The name book.** Every address, field, state, call, text key and component gets its name before the screens are written. In [our test](../status/context-audit-2026-12-22/build-test-2026-12-24.md) three builders of one booking could not finish it, because each invented own names.
- A worker who needs a new name asks for it; code adds it for everybody. Nobody invents one alone.
- **Hand-over table:** for each step between two screens, what is passed on and what happens if it is missing.
- **Each path is walked** from the first to the last screen, also backwards and half way out.
- **Every line has a number and its origin** (said, approved, found, usual, decided, open), so a later change finds every place it touches.

**Who wins:** the user's words, then what the user approved, then what research found, then what is usual, then Spec's decision. When research contradicts something approved, the user sees it at the second yes. Refused things appear nowhere. Business facts are never invented: "open", with a safe stand-in. A new feature is an offer to the user, never added silently.

## 9. Inside the agent

Eight jobs, each a set of single model calls. Plain code steers; no free-running agents. All write into **one store of records**, nobody writes files.

| Job | Does |
| --- | --- |
| Editor | settles guesses, finds and conflicts, group by group |
| Architect | ways, things and states, server calls, shared state: the name book |
| Art director | character, looks, patterns, components, motion |
| Screen writer | the fixed half: how each screen works |
| Layout designer | the free half: how it can look, from the finished content |
| Word writer | all texts, languages, notifications |
| Judge | tests the options (section 6), never its own work |
| Critic | plays the front-end engine: "What must I still make up? What ties my hands for no reason?" |

```
package + research book
 1  SORT (code): one order per screen, path, thing
 2  SETTLE (editor, groups side by side)
 3  BACKBONE (architect)          |  CHARACTER AND LOOKS (art director, judge)
    code freezes the name book    |  patterns, components
 4  ANCHOR SCREENS, one per family: write, lay out, check
 5  ALL OTHER SCREENS in waves, side by side:
      screen writer -> layout designer -> fit check (code)
      beside them: words, notifications, pretend data
 6  CONNECT (code): sources, ways, rules, states; holes become orders
 7  DEEPEN (critic, side by side): at most 6 questions per screen, then written again
 8  FAMILY CHECK
 9  PRINT (code) -> Verify, exact gaps come back, at most 2 rounds -> second yes   (Verify: planned, not wired)
```

**Why two writers per screen:** the layout designer starts from a finished list of parts, so no button is forgotten; and the logic is not bent to make a layout pretty. A run can be stopped and resumed after every step.

## 10. From design to API: complete, but no code

The real code is generated from this book. So every place where code needs a decision has one:

| | Written as |
| --- | --- |
| Logic, money | rule with formula **and one example in numbers**, so it can be tested |
| States | table: from, to, who moves it, by what, what the others see |
| Data | fields with kind, limits, who writes, who sees, how many |
| API | each call: what goes in, what comes back, errors, paging, live updates, whose data |
| Routes | address, what it needs, who may enter, back, link from a notification |
| Shared state | who writes, who reads, when it is emptied, what loads again |
| Components | what it shows, variants, states, longest text, where used |
| Phone | iPhone and Android differences, permissions, packages, versions with date |

**Every button has these answers** (invented example, "Place order"):

| Fixed | Example |
| --- | --- |
| When it works | basket not empty, time chosen, restaurant open |
| What is sent, from where | dishes from the basket, time from this screen, person from the sign-in |
| Never sent | the total; the server works it out |
| Second press | the same order is never sent twice |
| Success, and where to | Order status; back from there never leads into the finished order |
| Loaded again or emptied | basket emptied, My orders loaded again |
| Ways to fail | dish sold out: the rest stays, new total. Just closed: next opening offered |
| No internet | nothing was sent, the basket stays |
| **Free, with offers** | the wording, how waiting looks, how success feels, whether it is a button or a slide |

**What only Spec would notice** (invented):

| App | Compass and research brought | Spec adds |
| --- | --- | --- |
| Restaurant | order and collect; time shown before ordering | the price changes while the dish is in the basket; who moves "being cooked" to "ready" |
| Shop, iPhone | browse, basket, order; filters | each size and colour has its own stock; two people want the last piece; the back swipe after ordering |
| Dating, Gen Z, Android | like, match, chat; short questions | both like at the same moment: one match, not two; a blocked person leaves every list; every swipe also has a button |

## 11. The final output: the build book

Records with the numbers of Compass and research (F07, S03, P02), printed by code. **What the engine can import is a file, not prose.**

```
build-book/
  START.md                how to read it, what is fixed, what is free, order of building
  works/                  THE FIXED HALF
    global/               app, people, navigation + routes.json, data + contract.yaml (API),
                          shared state, rules, behaviour everywhere, phone, notifications,
                          pretend data (there is no server yet), decisions and open points
    paths/P01.md ...      every path with all branches
    screens/S01.md ...    one complete sheet per screen
  looks/                  THE FREE HALF
    character.md          what kind of app this is, and why
    look-1.md ... 3       + tokens.json for each (light and dark)
    patterns.md           bar, list, form, sheet, feedback, motion: 2 or 3 each
    components.md         the family of components
    screens/S01.md ...    layouts and special touches for each screen, with the numbers of
                          the research sheets they come from
  words/<language>.json   every text
  build/plan.json         groups, order, and for each worker exactly the files to read
  tests.md                "given, when, then" for every screen and path
```

| Estimates, 3,000 characters a page | 18 screens | 40 screens | 60 screens |
| --- | --- | --- | --- |
| Global part, looks, patterns | 28 | 50 | 62 |
| Paths | 4 | 13 | 22 |
| Main screens, 3 pages + 1.5 of layouts | 8 = 36 | 18 = 81 | 25 = 113 |
| Ordinary screens, 1.5 + 0.5 | 10 = 20 | 22 = 44 | 35 = 70 |
| **Together** | **about 90** | **about 190** | **about 265** |
| Model calls | about 60 | about 135 | about 185 |

The book is long, each worker's part is short: at most about 28 pages (the limit of 28,000 tokens per task that exists today). After the second yes the two looks that were not chosen are left out. In the largest live run so far a call cost USD 0.0065; ours are longer, so I expect roughly USD 1 for 18 screens and 2 to 3 for 60 with the same models. Not measured.

## 12. The second yes

The user sees one page: what will be built in plain words, the three looks drawn on their own main screen, at most 8 offers of extra features, at most 5 open points with a ready answer. The layouts and patterns are not shown: they are for the engine.

## 13. What Spec does not do

Write code · force a layout · add features on its own · ask the user during the work · search the web · invent business facts · copy another app · write chapters about law, privacy or payment providers.

**Verify (agent 4)** checks and sends back exact gaps, for every size of app, and writes nothing. Cutting the book into parts and collecting the tests is plain code in Spec (changes D-275).

## 14. What stays of today's Spec

- **Keep:** the order "plan, freeze, then screens side by side", stopping and resuming (`agents/spec/.../run/`); the printed files (`packages/spec-core/.../pack.py`); the checks by code (`validators/`); the search for refused things (`refused.py`); the libraries for phone abilities, delight and states (`packages/spec-core/.../data/`).
- **Change:** workers get the whole Compass sheets; the button record; three looks for every size, picked by the user (today code takes the first); the ban on layout words stays for the fixed half only (changes AD-66).
- **New:** loosening, character, patterns, layouts, judge, anchor screens, deepening, family check, memory of looks.
- **Goes:** template screens, sample rows (0 of 156 were valid), the same checks on every card, moods tied to categories.

## 15. Settled together with the role

1. The user picks the **look**; the engine picks patterns and layouts.
2. iPhone and Android phones, up to about 60 screens. Web apps and bigger apps later.
3. If the user only *wished* for a look in Compass, one of the three may be bolder than the wish. If it was a *rule*, none may leave it.

**What this changes in earlier decisions**

| Earlier | Now |
| --- | --- |
| AD-66: Spec says nothing about layout, no hints, no component names | that holds for the fixed half only; the free half offers looks, patterns, layouts and touches (D-321) |
| D-275: Verify cuts the result into parts; Verify writes the test list | plain code in Spec does both. It prints again after every repair, so the cut still comes last (D-322) |
| D-300: research's layouts reach agent 5 word for word | still true; beside them stand Spec's layouts for our screen (D-321) |
| Three directions are written for medium apps and code takes the first | three for every size, the user picks |

## 16. What comes next

The owner sends [prompt 16](../build-prompts/16-spec-agent-prompt.md) to a cloud session. It builds the whole agent without a model key and runs the tests of section 17 as far as that is possible; a live run comes later.

**The Compass that counts is `claude/pensive-davinci-ux3tv0`** (the owner, 2026-12-25, D-323), not the one on `main` (D-285). It is not merged. It already passes the whole screen sheets, the messages and the look on to Spec. The counts in sections 2 and 3 come from a package of the build on `main`; in the bakery package of the chosen build 75 of 120 content lines name a place, a size or an arrangement, none of them said by the user.

## 17. How we will know it is good

| Test | Passed when |
| --- | --- |
| **Works the same** | separate builders of one path use the same names everywhere (last time 2 to 4 places did not fit) |
| **Free** | two builders with the same book and look arrange at least 30% of the screens differently, and every fixed answer is still right |
| **Not slop** | judges who do not know which is which prefer screens made with the free half; the swap test finds no look that fits any app |
| **Every category** | five very different apps get five clearly different looks; two apps of the same kind as well |
| **Depth** | the last ten screens of a 60-screen app answer as many questions as the first ten |
| **One family** | a reader finds no list or form that behaves differently from its family |
| **Nothing lost** | every sentence of the user is complete on its screens (old packs: 12 of 27 and 30 of 44) |

## 18. Not proven yet

- No real model has written a Compass package or a research book; both may be weaker than the examples.
- That better options make better apps is likely, not proven: in one study three options made results more varied, but users asked for corrections just as often.
- Whether text alone can carry a layout well enough; that is why code should draw it.
- Pages, calls and cost are estimates. Nobody has built and run a whole app from any of our books.
