# Agent 1, the design for the owner's approval

**Status, 2026-12-24 (night):** built with prompt 14, offline only and not yet run with a real model (D-285; where the build differs from this page is written there and in [the package page](../packages/compass.md#the-complete-package)). It replaces the numbers of [AGENT-1-ROLE.md](AGENT-1-ROLE.md) (four batches, 13 questions, one look question in each batch); the duties and the way of asking described there stay. After the yes, section 11 is the order of work. The build prompt for it: [prompt 14](../build-prompts/14-compass-complete-package-prompt.md); sending it is the owner's yes.
**The owner:** "It is the most important agent. Its output should be detailed. It can assume stuff, it can add stuff, but it should be correct and logical. In a beautiful manner it will ask a question. After this, my approval, we will be going on with implementation."

**See the result first:** [the complete package of one app](examples/agent-1/PACKAGE-trekking-dating.md), written by hand as agent 1 should write it, from one sentence, 8 questions and 4 questions about the look.

## 1. In short

1. The user writes anything: one line, a page, a document. Agent 1 finds out what is missing and asks **only that**. No question is stored anywhere.
2. **At most 8 questions,** normally 6 or 7, fewer when the user has said a lot. Two batches of 3 or 4, plus one optional last question, only if something is still unclear.
3. **A separate batch about the look,** 3 or 4 questions, shown as pictures: style, colours, main screen, an app they like.
4. Everything else it fills in itself, logically, and shows its guesses on one page before the yes.
5. It hands over **one complete package of about 15 to 20 pages** for a medium app (small: 6 to 10): every feature and every screen described, everything that was refused, all rules and figures.
6. No pictures from the user in this version. The package already says where pictures stand, so they can be added later.
7. The package is made for the ones who come after: agent 2 enriches it, agent 3 completes it, the front-end engine builds from it (sections 6 and 7).

## 2. The talk, step by step

| Step | What the user sees | What happens behind it |
| --- | --- | --- |
| 1 | An empty field: "What do you want to build?" Text, a document or a link | reads everything, fills the list of 48 things that must be known |
| 2 | Two or three lines: "A dating app for trekkers, for phones. They like each other and chat. Right?" together with batch 1 | the kind of app, the niche, the usual features; the quick look of agent 2 starts beside it |
| 3 | **Batch 1:** 3 or 4 questions on one page. The first is nearly always the feature card: first version, later, no | the most expensive gaps first |
| 4 | One line: "Good. Both can write, it starts in Pune and Mumbai." Then **batch 2:** 3 or 4 questions | chosen anew from the answers; the finds of agent 2 come in here ("similar apps also ...") |
| 5 | **The look:** 3 or 4 questions as pictures | made for this app, section 4 |
| 6 | Only if needed: **one last question** about something that does not fit together | "You want to see who is near, and never the exact place. Is 'about 10 km' fine?" |
| 7 | **The page to approve:** the app in two lines, all features, what is left out, "We assumed this" with the figures first, the chosen look. Every line can be changed with one touch | writes the package; code checks it; a second reading with fresh eyes; one repair |
| 8 | "Yes, build this" | the package is frozen with a version; agent 2 starts |

In every step the user can say "you decide" for one question or for everything, ask something back, go back and change an answer, or stop and return later.

## 3. How it finds the right questions

The list of 48 things is a **checklist, not a questionnaire**. It says what must be known for any app; it holds no question. For each new message:

1. **Fill.** What did the user say? What follows from it? What is usual for this kind of app?
2. **Mark.** Each line: said, follows, usual, must be looked up, can wait, **only the user knows**, or **half sure**.
3. **Weigh.** For the last two: how much would a wrong guess break? A price in one place: little. "Who confirms a booking?": several screens and the data.
4. **Pick.** The three or four heaviest. Two lines that belong together become one question.
5. **Write.** A situation, not a topic, in the user's own words and language. 3 to 5 ready answers that would each make a different app, at most one recommended, with the reason. Always a box for own words, and "you decide". What is written in the box counts more than the tap.
6. **Check.** Not asked before, not answered already, not about technology, and it changes something in the package. Then the swap test: put another app into the question; if it still fits, it is generic. Otherwise it is dropped.

**The number is a result.** Examples:

| The user gives | Questions | Look |
| --- | --- | --- |
| one line ("create a dating app") | 6 or 7, perhaps the 8th | 4 |
| half a page with users, prices, rules | 3 to 5 | 3 or 4 |
| a complete document | 0 to 3: only gaps and contradictions | 2 or 3; what the document says about the look is not asked |
| "just make it, you decide" | 0 or 1 | 0 or 1: four pictures to pick from |

**Does a limit of 8 fit?** In our test two readers counted what only the user can fill: 3.5 lines (small) and 5.3 lines (medium), enough for 1 to 4 questions; with the half-sure and expensive ones 3 to 6 for small and 6 to 10 for medium ([AGENT-DUTIES.md](AGENT-DUTIES.md), section 7). So 8 is enough for small apps, and for medium apps in most cases. What does not fit into 8 is not guessed silently when it is expensive (section 5, "The user decides"). In the same test 25 of 134 guesses would have built something wrong. **That is why the page "We assumed this" is as important as the questions:** it is where the user catches these without being asked.

**What makes a question beautiful**

| Poor | Good |
| --- | --- |
| "Who are your users?" | "Who is Ridgeline for: people who trek every weekend, beginners who want company, or both?" |
| "What features do you want?" | a card with 16 usual parts already ticked: "Take away what you do not want" |
| "Please specify the messaging permissions." | "Two people like each other. Who may write first?" Both / she / the one who liked first |
| "Do you need a cancellation policy?" | "Somebody cancels one hour before the class. Is the credit lost?" Yes / No / Only the second time |

Each one says in a few words why it is asked. After each batch one line shows what has become clear. A situation answers several lines at once: "cancels one hour before" gives the rule, the number, the exception and the message together. That is how 8 questions can carry so much.

**Today, measured on our three live interviews** (54 questions, [AGENT-1-ROLE.md](AGENT-1-ROLE.md), section 11): 24 had nothing to tap, 0 had a recommendation, 4 began with a situation, 2 were about the look; 16 of 51 repeated an earlier one.

## 4. The look: a batch of its own

These do not count among the 8. They are pictures, not words.

| # | Question | What is shown |
| --- | --- | --- |
| 1 | Which style? | four small pictures of **this app's own main screen**: for example modern and clean, quiet and minimal, warm and natural, bold and playful |
| 2 | Which colours? | the same screen in four sets of colours, in the chosen style |
| 3 | How shall the main screen feel? | two or three ways to show the main thing: one large at a time, a list, a map or a calendar; whatever fits this app |
| 4 | An app you like, and **what about it**? | one line of text, may be skipped; together with "Do you have a logo or fixed colours?" |

**One change to the owner's idea.** Not random colours: random sets are sometimes ugly, unreadable or wrong for the topic. Instead: **four that differ strongly and all fit this app,** newly made for each app, checked by code for readability, and a button "Show me four others". It feels as free as random, and every set is readable and fits the topic. One of the four leaves what is usual in this kind of app.

**Every one of these questions has a box for own words:** "no pink", "our green is #1F6F43", "like the walls of my studio". Agent 1 sorts it into the right place and notes whether it is a **rule** ("it must be our green") or a **wish** (a tap).

The pictures are drawn by code from the colours, the style and the app's own words. No model has to paint them. The website can already draw the user's own app in different styles (`components/questions/Looks.tsx`); agent 1's questions only have to reach it. The choice is binding: agent 3 later makes its three versions **inside** the chosen style and colours (typeface, shapes, movement), never against them.

If the user says "you decide", agent 1 chooses from the niche and says why.

## 5. What it adds itself, and how it stays logical

Agent 1 may assume and add. Nine rules keep that correct; the last three come out of the test in section 10:

1. **Everything has a source:** said, usual, or guess. A guess is never written like a fact.
2. **From a feature to its neighbours.** What must exist before, what comes after, who is on the other side, who looks after it? So "like" and "chat" become 25 features ([AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md), section 3).
3. **What the user said wins.** Over what is usual, over what competitors do, over its own taste. A refused thing never returns.
4. **Figures always have a value.** "A limit per day" does not help anybody. "50 a day (guess)" does.
5. **Everything fits together.** A rule names its screens, a screen names its rules and features, a path uses only screens that exist, nothing needs something that is left out. Code checks this, not a person.
6. **Only what is needed.** Every line must change something that is built. No chapters about market size, strategy, security or law. Sign-in, blocking or deleting an account are in it because they are screens, not because of a policy.
7. **Everything stands in one place only.** The feature says how it works, the screen says what is on it, notices stand only in the table of messages, what happens without internet only in part 10. Whatever is told twice sooner or later says two different things.
8. **Everything has a life.** For each thing that changes (a person, a match, a plan, a booking) one table: every state, who changes it, what the others see, which message goes out. 3 of the 5 serious gaps of the first draft were here.
9. **A second reading with fresh eyes.** Before the user is asked for the yes, a separate call reads the package like a builder who knows nothing else and lists contradictions and gaps. Agent 1 repairs once. What is left becomes a guess or the optional last question.

**The user decides, not the agent** (the owner, 2026-12-24: guessing is not always right, the user is the main one; D-283):

- Guessing is only for what is usual and cheap to change. What only the user can know, or what is expensive to get wrong, is asked.
- Facts about the user's business (prices, names, partners, opening hours) are never invented: "you tell us", with a marked stand-in.
- When the 8 questions are used up and expensive points remain, they stand on top of the page to approve as **"Please check these"**, at most 5, each with 2 or 3 ready answers and a safe proposal. Small guesses stay in "We assumed this" below.
- The marks said, usual, guess and open travel to agents 2, 3 and 4. A guess never becomes a fact on the way.

## 6. The package, and what each following agent does with it

| Part | Agent 1 writes | Agent 2 adds | Agent 3 completes | The front-end engine gets |
| --- | --- | --- | --- | --- |
| App, niche, people | who, where, goal, languages, who may do what | what these people complain about in other apps | first screen and rights per person | app frame, languages, roles |
| Features | what it is, how it works, rules, "what if", when it is done | how good apps solve it, what most have and we lack (as an offer) | user stories, every state | every button with its result |
| Not included | refused, later, not possible | does not search for refused things | does not build them | never sees them, except "leave room for" |
| Main paths | step by step over the screens | the usual number of steps, where people give up | all branches | navigation and order |
| Rules and figures | each rule with its number and its screens | usual figures in the field, marked "usual" | the rule at the button, in the data and in the call | checks and texts in the right place |
| Messages | which, to whom, when, text, what opens | limits of the phone systems | the event behind each | notices and where they lead |
| What the app remembers | things, details, how many; **the life of each thing**; the pretend world | real lists (treks, categories) with source | fields, limits, states, calls | types and pretend data |
| Outside, offline | what for | how the service works in an app | what is pretended now | the pretended service |
| The look | style, colours, main screen, app they like, words | how that app and the category look as a whole; free pictures and typefaces | three versions inside the choice, all sizes and states | colours, type, shapes, movement, pictures |
| **Screens** | purpose, from, to, what is shown in order of importance, what one can do, rules, special moments | good examples for the difficult ones, as ideas | full sheet: fields, limits, all states, final words, calls | one sheet per screen |
| Guesses, look up | what to find, and where it helps | the answers | takes them in as offers | |
| The user's words | every sentence | | reads them again | |

**How agent 2 enriches without breaking anything.** It never writes into agent 1's text. It attaches a find to a number: "to F15: three of four apps let both suggest another day; link, date". Agent 1's sentence stays, the find stands beside it, agent 3 decides. New features become an offer to the user at the second yes.

**Which screens are searched for?** Not all 29. Those that carry the app (here S09, S10, S14, S16) and those marked "look up". For a settings page nobody needs a reference.

## 7. What the front-end engine needs, and where it comes from

| The engine asks | First from | Finished by |
| --- | --- | --- |
| Which screens are there, and how do I get from one to the other? | agent 1 | agent 3 |
| What stands on this screen, what is most important? | agent 1 | agent 3 |
| What happens when I press this? | agent 1, in words | agent 3, with call and states |
| Which rule counts here, with which number? | agent 1 | agent 3 puts it at the button |
| What if it is empty, too late, offline, gone? | agent 1, the special ones | agent 3, all |
| Which data, with which details, how many? | agent 1 | agent 3 |
| What does the pretend world look like? | agent 1, two or three sentences | agent 3, the recipe |
| Which words, which tone, which languages? | agent 1 | agent 3 |
| Colours, style, feeling? | the user, through agent 1 | agent 3 |
| Typeface, shapes, movement, pictures? | agent 2 finds, agent 3 decides | the engine is free inside that |
| How exactly is it arranged and animated? | nobody prescribes it | **the engine decides** |
| How do I know that it is right? | agent 1: "done when" | agent 4: the test list |

**Agent 1 writes a small sheet for every screen,** not one sentence. A measured reason: in the yoga and home services examples, 11 of 11 figures that agent 1 had written into its sentence about a screen arrived on the finished screen, but 0 of 4 figures that stood only in the list of rules.

## 8. All situations

| Situation | What agent 1 does |
| --- | --- |
| Very vague ("make me an app") | one question first: what shall somebody be able to do with it? With three examples that differ |
| A long document | reads it, says back what it found, asks only gaps and contradictions |
| "Make it like Tinder" | asks what about it: the way it works, the look, or both. Takes the way it works, never name, look, texts |
| Two answers do not fit | one either-or question with a recommendation; this is what the optional 8th is for |
| "You decide", "next", very short answers | stops asking, decides, shows it on the page of guesses |
| The user asks something back | answers in two sentences and goes on where it was |
| The user changes an earlier answer | says what else changes with it, updates everything |
| Too much for a first version | proposes a first version and puts the rest under "later" |
| Something we cannot build | says so at once, offers what is possible |
| Several kinds of people, or several apps | decides one app or more, says why, can be changed |
| Hindi, Hinglish or another language | talks like the user; the package is in English, the user's words stay as they are |
| The user sends a picture | "Pictures come in a later version. Tell me in one line what it shows." The talk goes on |
| The user leaves and comes back | everything is kept, goes on at the same question |
| The model fails or is slow | asks the next useful question from what it knows; nothing is lost |
| The idea is harmful or illegal | says no politely, with a reason |

## 9. The page to approve

Twenty pages are for the agents, not for the user. The user sees one page they can read in two minutes: the app in two lines; the features in groups; what is left out; the guesses, figures first, each with "change"; the picture with the chosen look; the number of screens. Everything can be opened further.

## 10. Test with independent readers

Five independent readers (assistants without any other knowledge of the app) got only the document and listed everything they would still have to decide. Counted are only questions about the product; field names and layout are not agent 1's work.

| Open points a front-end builder found | Today: the live yoga package | Example, first draft | After one repair, same screens | After one repair, four other screens |
| --- | --- | --- | --- | --- |
| **Serious** (several screens or the data would change) | 14 | 5 | **1** | **2** |
| Medium (one screen would change) | 26 | 22 | 22 | 26 |
| Small | 14 | 35 | 35 | 20 |
| Contradictions among them | 13 | 17 | 12 | 14 |
| Could draw the whole navigation without asking? | no | almost | nearly | nearly |
| Could make the pretend data without asking? | no | mostly | yes | partly |

**What this says:**

1. **The complete package removes most serious gaps:** 14 became 5, and 1 or 2 after one repair.
2. **More text brings more contradictions.** The careful first draft had 17, most of them because the same thing was told in two places. Code found only the crossed references (5 before the readers came, 0 later), not the contradictions in meaning. So a second reading is needed (rules 7 to 9 in section 5).
3. **The medium points do not go away.** Each new reader finds others: what exactly happens to a plan with somebody who was removed, whose level is asked for. That is agent 3's work, and why agent 1's package is not the last document.
4. **The market researcher** found 5 of the 9 look-up requests clear and 4 to sharpen (which apps? how many pictures? which kind of hours?). A look-up request therefore says what the answer should look like and how much of it is needed.

**Limits:** one reader for each column; the yoga app is another and smaller app; the example was written by hand, by a stronger writer than the model that will do the work. After the readers came a second repair (42 places; the most important: an agreed trek stays valid until the other one accepts the change); it was checked by code, not read again. Everything: [the test](../status/context-audit-2026-12-22/agent-1-package-test/README.md).

## 11. What has to be built, in this order

Agent 1 stays; it is extended. Each step works and is tested on its own, without live calls.

| # | Step | What changes | Done when |
| --- | --- | --- | --- |
| 1 | **The questions** | one kind of talk instead of three lengths (today 7, 12 or 25 as target, 10, 15 or 30 at most; `config.py:117-125`). Batches of 3 or 4, never more than 8. A line that is answered is closed (CMP-15) | ten test ideas from one line to a full document: never more than 8, nothing asked twice |
| 2 | **Features** | the card with proposals of the model, first version / later / no; the four questions about neighbours; the four kinds of "no" (CMP-17, CMP-18) | "create a dating app" gives a full list, no word about dating in code or data |
| 3 | **The look** | a batch of picture cards. Today the code forbids talking about colours (`frames/10_brand_and_tone.yaml`, `no_ask.yaml`) and knows three fixed moods | four readable sets per app; the choice is in the package |
| 4 | **The package** | richer records for features, screens, rules, messages, niche; written in parts, group by group; the table with the life of each thing; the second reading and one repair; size from the feature list, not from the talk | the checks of [AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md), section 7, pass for a small and a medium app; the second reading finds planted contradictions |
| 5 | **The page to approve** | features, left out, guesses, look; the long document can be opened | a guess is changed with one touch, everything that hangs on it follows |
| 6 | **Hand-over** | agents 2 and 3 read the new parts, refusals included (SPC-32), and agent 3's screen step sees the rules (SPC-30) | a planted refusal is not built; a planted rule arrives on its screen |
| 7 | **Live proof** | three talks with a real model: small, medium, a full document; inside the budget | readers find no missing basics; length and time are measured |

**One technical point that decides the shape.** A text of 19 pages (about 47,000 characters, the example) does not fit into one of our calls: the gateway cuts what a model may read of such material at 20,000 characters (`untrusted.py:23`, `DEFAULT_MAX_UNTRUSTED_CHARS`). So the package is saved as **numbered records** (feature, screen, rule ...), and the document is printed from them by code. Each later step gets the records it needs, whole: for one screen its sheet, its features and its rules.

**Cost and time.** The live yoga interview cost USD 0.03, the produce market USD 0.11. A longer package means perhaps 20,000 more written tokens, about one cent at the price of today's small models (USD 0.50 per million in `pricing.yaml`). More important is waiting time: the parts have to be written side by side while the user answers the batch about the look. To be measured in step 7.

## 12. What stays open

- Whether 8 questions are enough for the largest medium apps shows only in live talks. If not, the page of guesses gets longer, not the talk.
- The example was written by a stronger writer than the model that will do the work. The first live packages will be weaker; the checks and one repair round are there for that.
- The rule of 8 questions replaces the numbers in [AGENT-DUTIES.md](AGENT-DUTIES.md), section 7 (small 7, medium 13, big 40).
