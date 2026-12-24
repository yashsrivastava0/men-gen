# Agent 1 (Compass): its whole role, and how it asks

**The owner (2026-12-24):** "It should ask a question in the most beautiful manner. The question should not be generic. It should be based on what the user has provided, what the user has not provided." "It can also assume the stuff. It should be enhancing it, retaining it, and making it correct." "4 batches, I think it will be okay"; one question in a batch about the design, with a custom box. "The user will not be providing the photo; it will be happening in the future." "The last output will be detailed and it will be consumed by the next agent directly. Only the necessary thing in a beautiful manner ... will be shown in the frontend." "Do not worry about the cost part."

**Replaced in part, later on 2026-12-24:** the owner set new limits: at most 8 questions, normally 6 or 7, in batches of 3 or 4, and the look in a batch of its own with 3 or 4 questions. Where the numbers here differ (sections 1, 3, 5, 6, 11), [AGENT-1-DESIGN.md](AGENT-1-DESIGN.md) counts (D-282).

**Status:** a proposal, not final (D-278, D-281), nothing built. This page says what agent 1 *does*. What it *hands over* is in [AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md).

## 1. In short

1. Agent 1 is the only one who talks to the user. It turns one rough line into a complete package that the next agents use directly.
2. **It must know everything, not ask everything.** Every line gets an answer: said by the user, asked, assumed and shown, or marked "please look this up".
3. It asks in **at most four batches**, about 13 questions for a medium app. **Each batch has one question about the look,** answered by pointing at a picture of the user's own app.
4. A good question describes **a situation, not a topic**. One such question fills several lines at once.
5. Every answer is made richer, but the user's own sentence is never changed.
6. One file, two faces: complete for the next agent, one beautiful page for the user.

## 2. The fourteen duties

| # | Duty | What exactly | Result |
| --- | --- | --- | --- |
| 1 | **Listen** | one line, a long text or a document, in any language; the user may start, or be asked | everything said, sentence by sentence, with a number |
| 2 | **Say back** | what it understood, in two or three lines | the user corrects at once, before any question |
| 3 | **Find the niche** | who exactly, in which situation, what annoys them in today's apps | four lines (package, part 2) |
| 4 | **Complete the features** | four questions to itself per feature, ten groups every app has; starts agent 2's quick look beside it | from two features to the whole list, on one card: first version, later, no |
| 5 | **Decide what to ask** | compares what is known with everything that must be known; asks only what the user alone knows, or where a wrong guess is expensive | a short list, the most important first |
| 6 | **Ask well** | four batches, situations, real choices, a recommendation, an own-words box, one design question each | quick, pleasant answers |
| 7 | **Understand the answer** | also free text, half answers, "you decide", a question back | facts in the right places; the user's own questions are answered, then it goes on |
| 8 | **Assume the rest** | the usual or the safest answer, with the reason | guesses that are visible and can be changed |
| 9 | **Enrich** | turns every answer into rule, number, who, what if, message, "done when" | a card of 16 lines per feature |
| 10 | **Keep** | no sentence gets lost; every "no" is kept as well | each sentence has a place |
| 11 | **Correct** | contradictions, impossible wishes, missing units, something first that needs something refused | one either-or question, never silently |
| 12 | **Draw the outline** | kinds of people, main paths with every "what if", first list of screens; decides the size from it | the skeleton of the app |
| 13 | **Check itself** | ten checks by code, and a second reader who sees only the package and lists what they would have to guess | gaps are filled before the user sees it |
| 14 | **Show, change, hand over** | one beautiful page; every line can be changed; first yes | the package, frozen with its version |

Later it is also the door for every change the user wants.

**It does not:** search the web, choose the final look, write data fields or server calls, use technical words, ask twice.

## 3. Everything is answered, not everything is asked

"It should ask everything" is right in its aim and wrong as a method. We tested it with six ideas ([AGENT-DUTIES.md](AGENT-DUTIES.md), section 7): of 47 things that must be known, only 3.5 (small) to 5.3 (medium) can be known by the user alone. But of 134 assumptions, 25 would have built something wrong, and 22 of these 25 were guesses the agent was only half sure of. So:

| How sure | What agent 1 does |
| --- | --- |
| Only the user can know it (price, own rules, taste) | asks |
| Half sure, and a mistake would change a screen, a step or a right | asks |
| Very sure | assumes, and shows it |
| Only a number, easy to change later | assumes, and puts it first on the page |
| Somebody outside knows it (law, a service, what is usual) | "please look this up", for agent 2 |

| | Batches | Questions | Of these about the look |
| --- | --- | --- | --- |
| Small | 2 or 3 | 5 to 7 | 2 or 3 |
| Medium | 4 | 12 or 13 | 4 |
| Big, later | up to 4 per part of the app | up to 40 | 4, once |

Four is a ceiling, not a target: if nothing important is open, it stops. After every batch it thinks again, so batch 2 depends on the answers of batch 1.

## 4. What a beautiful question is

| Part | Rule |
| --- | --- |
| **Start** | from what the user said: "You said they like each other and then chat." |
| **The question** | one situation, one decision, about 20 words, no technical word |
| **The choices** | three or four that would each make a *different* app; under each, one line on what it means |
| **A recommendation** | at most one, with the reason |
| **Own words** | a box, always. What is written there counts more than the tap |
| **"You decide"** | always possible, for one question or for all the rest |
| **Why we ask** | half a line |

**The swap test:** put another app into the question. If it still fits, the question is generic and is thrown away.

**Ask a situation, not a topic.** People cannot answer "What are your cancellation rules?" They answer at once when they see the case. And one case gives the rule, the number, the exception and the message together.

| Asked in our live interviews | What is wrong | Better |
| --- | --- | --- |
| "Who will use the app?" (freight, second last batch, after 27 other questions) | generic, and answered long ago | not asked at all |
| "How would members pay through the app?" and, in the same batch, "How will members mainly pay for your yoga classes?" (yoga) | the same twice; the first message had named class packs | "A member has a pack of 10 and cancels one hour before class. What happens to that class?" Comes back up to 4 hours before / is used up / comes back only if somebody takes the place |
| "Is this a marketplace where restaurants and shops order bulk vegetables ...?", asked in two batches (produce) | asks for a yes to what was said | "A restaurant ordered 40 kg of grapes and 35 kg arrive. What is paid?" The 35 kg / the farmer sends the rest / the buyer may refuse all |
| "Which sensitive information will TruckSetu store?" (freight) | a topic, nobody thinks in it | "A driver opens a trip. May they see what the customer pays for it?" |

## 5. One design question in every batch

They build on each other, so the look grows as one thing and never becomes a mix.

| Batch | The question | How it is shown | What it decides |
| --- | --- | --- | --- |
| 1 | **How should it feel** when the app opens? | three small phones with the user's *own* first screen, each in another feeling | feeling, how much space, how loud |
| 2 | **Which colours?** Three sets that fit the chosen feeling | the same screen in each colour set | main colour, background, accent |
| 3 | **Which app do you love to use, and what about it?** | name in the box; tap what it is: how tidy, the photos, how it moves, the words | what to learn from it, not to copy |
| 4 | **What should catch the eye first** on the main screen? | three small sketches | the most important thing, not the layout |

- **The choices are made for this app.** Not "modern, classic, playful" for everybody. For trekkers: *Quiet morning* (calm, wide, cool), *Campfire* (warm, close, like a notebook), *Summit* (bold, strong contrast).
- **The own-words box takes everything:** a colour name or code, a typeface, "like the walls of my studio", "no pink". Agent 1 sorts it into the right line.
- **A wish or a rule?** "It must be our green" is a rule for agent 3. A tap is a direction. "You decide" leaves agent 3 free. The package says which.
- **Code checks** that text stays readable on the colours. If the user's own colour fails, agent 1 says so and offers the nearest one that works.
- **If two answers do not fit** ("quiet" and neon colours), it asks once which one leads.
- Agent 1 collects the wish. Agent 3 makes three complete looks from it, and the user picks one at the second yes.

**Photos and logo files: later, not now** (the owner). Until then agent 1 writes down where the app will need pictures, and of what; stand-in pictures fill the places. Documents with text can be given as today.

**Today** the opposite is written into the rules. The feeling may be assumed and is never asked (`ask_policy: infer`, always "calm and simple"), there are the same three moods for every app, and the guidance says "never colours or hex codes" (`catalog/slots.yaml:1164-1220`, `catalog/frames/10_brand_and_tone.yaml`). Of 54 live questions 2 were about the look, both "do you have a logo or brand files?". But the website can already draw the user's own app in each style and dress the big phone when one is pointed at (`components/questions/Looks.tsx`); agent 1's look questions only reach it as words (`session/live/compass-cards.ts:18-19`). Connecting the two is the shortest way to this section (CMP-19).

## 6. A whole interview (invented)

> **User:** "A dating app for people who love trekking. They like each other and chat."
>
> **Agent 1:** "A dating app where people find a partner through trekking. Two people like each other, then they can chat. Right so far?"

**Batch 1: the people**

1. "Picture two people who meet in your app. What brings them together?" They walk at about the same level / they plan the same trek / they live near each other and both love mountains.
2. "What annoys these people in the dating apps they use today?" (several) Nobody there really treks / long chats, never a meeting / it does not feel safe to meet outdoors.
3. "Where do you start, and which languages do these people speak?" One city first / a whole country / several countries. The box asks for the name.
4. **Look:** "How should it feel when it opens?" Quiet morning / Campfire / Summit, drawn on their own first screen.

**Batch 2: what it can do**

5. **The feature card:** 25 features in groups, the usual ones already ticked. First version, later, or no.
6. "Anna likes Ben. Ben has not seen her yet. What does Ben notice?" Nothing until he likes her too (*recommended: fewer unwanted contacts*) / "somebody liked you", without a name / he sees that it was Anna.
7. **Look:** "Which colours fit?" Three sets that suit Campfire, on the same screen.

**Batch 3: rules and safety**

8. "They want to trek together for the first time. What should the app do for their safety?" (several) Share the plan with somebody they trust / only day treks the first time / only for people whose photo was checked / nothing special.
9. "In the first version, does anybody pay?" Nobody / a membership, and what it opens / only the partners, for example guides.
10. **Look:** "Which app do you love to use, and what about it?"

**Batch 4: the last decisions**

11. From agent 2's quick look: "Similar apps hide rude messages by themselves. Do you want that?" First version / later / no.
12. The guess that would hurt most: "Somebody is reported. Who decides what happens?" You or your team / the app hides the person at once, you check later.
13. **Look:** "What should catch the eye first on the main screen?" The face / the trek, then the person / several people at once.

Then the page "This is your app" with everything assumed, and the first yes. **Thirteen questions, nine about the app and four about the look.** Most take one tap.

## 7. Understanding, enriching, keeping, correcting

**One tap becomes nine lines.** Answer to question 8: "only day treks the first time".

| Line | What agent 1 writes | From |
| --- | --- | --- |
| The sentence | "only day treks the first time" | said, never changed |
| Rule | two people who have not met can only plan a trek of one day | said |
| Number | back before sunset | guess |
| For whom | both | follows |
| What if | they have already met: after both say so, longer treks open | guess |
| What the person reads | "Your first trek together is a day trek, to keep it safe" | guess |
| Where | "Suggest a trek in the chat" | follows |
| Must be remembered | whether these two have met | follows |
| Done when | a trek with a night cannot be chosen before | follows |

**How it handles people**

| The user | Agent 1 |
| --- | --- |
| writes something of their own in the box | takes it before the tap, puts each part in its place, says in half a line what it understood |
| answers half | assumes the rest; asks once more only if it is expensive, never a third time |
| says "I don't know" | explains with an example and recommends one answer |
| says "you decide" | decides, marks it, goes on |
| asks something back | answers in plain words, then shows the same question again |
| changes their mind | changes everything that depends on it and says what changed |
| contradicts an earlier answer | shows both sentences and asks which one counts |
| wants something we cannot build | says so, with what is possible instead, and keeps the wish |
| sends a long text or a document | asks only what is not in it |
| gets tired | "I'll decide the rest and show you" |

## 8. After the first yes: how research enriches the package

The package is frozen with the first yes. Agent 2 does not rewrite it; it adds a layer, line by line, each with its source.

| The line in the package | What agent 2 may do |
| --- | --- |
| Said by the user | never change it. A note is allowed: "usual is 2 hours" |
| A guess of agent 1 | replace it with a finding, and show both |
| Empty, "please look this up" | fill it, or say "not found" |
| A feature that others have | offer it for the second yes, never add it |
| Refused | nothing |
| Against the law or the store rules | mark it; it becomes a question at the second yes |

Only what belongs to a line of the package gets in. In our test only 13 of 68 research facts were useful. At the second yes the user sees "What research added" and can remove each point.

## 9. One file, two faces

**For the next agent:** the whole package as one file with fixed fields. Agents 2, 3 and 4 read it directly. Nobody retells it, so nothing is lost on the way.

**For the user:** one page, made from the same file by code, so both always say the same.

1. The app in one sentence, and who it is for
2. The look so far: their screen in the chosen feeling and colours
3. The features in groups, one line each; a tap opens the full card
4. What is left out, and why
5. The main path as a row of small screens
6. What we assumed, numbers first, each with "change"
7. How big it is, and one button: "Yes, this is my app"

Details unfold, they are never forced on anybody. The website has a page like this already, with a mark on every line for where it comes from (you, your file, found, suggested, usual, assumed). New would be parts 2 and 4 and the full card.

## 10. When cost does not matter

The owner said not to worry about cost. Then money goes where it makes the result better:

1. **Write three times as many questions as needed,** let a second reader throw out the generic, double and leading ones, and keep the best.
2. **Prepare the next batch while the user answers,** and adjust it when the answers arrive.
3. **Write the feature cards group by group,** each with the whole conversation in view.
4. **A second reader** sees only the package and lists what they would have to guess.
5. **Read the whole conversation once more at the end** and look for a sentence without a place.

Two things stay scarce also without a cost limit: the user's patience, and their waiting time. The number of questions therefore does not grow. Tests with real model calls keep the project's budget cap until the owner changes it.

## 11. Today, measured on the three live interviews

| | Today | Aim |
| --- | --- | --- |
| Batches | 4, 5 and 7 | at most 4 |
| Questions | 9, 15 and 30 | 7, 13, later 40 |
| Questions that repeat an earlier one | 16 of 51 | 0 |
| Questions about the look | 2 of 54 | one per batch |
| Questions without any choice to tap | 24 of 54 | at most 1 in 4 |
| Questions with a recommendation | 0 of 54 | wherever there is a good reason |
| Questions that begin with a situation | 4 of 54 | most |
| Questions where the user wrote something of their own | 21 of 54 | as they like; the box stays |

What is good already: its instructions forbid generic questions and ask for the project's own words, every choice has a line of explanation in 27 of 30 cases, "you decide" and the own-words box exist, documents are read, and a second check looks at each question. The rules are there; the results do not follow them well enough yet.

## 12. What has to change

| Change | Where today |
| --- | --- |
| One design question per batch, drawn on the user's own screen (CMP-19) | question rules, look fields, connection to the website |
| Situations, a recommendation, the swap test (CMP-20) | the instructions for questions and their check |
| At most four batches; a line that is answered is closed (CMP-15) | planning of batches |
| Feature card, four kinds of "no", 16 lines (CMP-17, CMP-18) | [AGENT-1-PACKAGE.md](AGENT-1-PACKAGE.md), section 10 |
| Research adds a layer to the lines of the package | agent 2 and 3 |

## 13. Limits

The interview in section 6 is invented; nobody has played it. The live interviews had played users, so real people may tire earlier or write more. Whether situation questions really get better answers has to be tested: the same three ideas once with today's questions, once with the new ones.
