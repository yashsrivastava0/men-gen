# Agent 1's package: everything it hands over

**The owner (2026-12-24):** "Put everything, even basic things like a list of all the features the user has added and the user wants. If the user said that he dismissed some features ... it will be a complete package, for whatever is required to build an application. Only two features: that product cannot be built on that. There is a lot of depth inside of it. The niche it will be going for, that is the thing."

**Status:** a proposal, not final (D-278, D-280), nothing built. How agent 1 gets there: [AGENT-1-DESIGN.md](AGENT-1-DESIGN.md). A complete package, written out: [the trekking example](examples/agent-1/PACKAGE-trekking-dating.md). It replaces the words "short PRD" of the talk before: the user *reads* a short view, the package itself is complete.

## 1. In short

1. The package has **14 parts** (section 2). Together they answer all 25 lines agent 1 is responsible for ([AGENT-DUTIES.md](AGENT-DUTIES.md), section 13).
2. **Every feature of the first version gets a full card of 16 lines** (section 4), not a name and a sentence. Today it has one sentence of 6 to 19 words.
3. **From two features to a whole product:** four questions per feature find what else is needed (section 3). In the example, "like" and "chat" become 25 features.
4. **A "no" is written down as carefully as a "yes"** (section 5). There are four kinds of no. Today a refused feature is easily lost.
5. **The niche is a part of its own** (section 6): who exactly, what is different for them, and what follows for the features. Without it every dating app comes out the same.
6. Complete does not mean more questions. Agent 1 fills the cards itself, marks its guesses, and asks only what is expensive to guess wrong.

## 2. The 14 parts

"Today" is measured on the example packages; it describes the whole chain, not always a fault of agent 1.

| # | Part | What is in it | Today |
| --- | --- | --- | --- |
| 1 | **The app in one page** | name, one sentence, the problem, the goal, how one sees that it works, country, city, money, time zone, languages | good |
| 2 | **The niche** | who exactly, in which situation, what usual apps do wrong for them, what follows from it | no place of its own |
| 3 | **The people** | each kind of person: what they want, which app, how they sign in, first screen, what they may see and change, what they may not | partly; "who may see what" is missing |
| 4 | **All features** | first version, each with a full card, in groups | name, one sentence, linked facts |
| 5 | **Not included** | refused, later, offered but not picked, not possible; each with the reason | later: yes. The rest: mostly lost |
| 6 | **The main paths** | step by step, with every "what if" and how one sees it is done | good for small and medium |
| 7 | **Rules and figures** | each rule as a sentence with its number and unit, who it applies to, exceptions; how money moves | partly; rules do not reach the screens (SPC-30) |
| 8 | **Messages** | which, to whom, when, can it be switched off | missing |
| 9 | **What the app must remember** | things and their details in plain words, how many there are usually and at most, data the user already has | partly; "how many" is missing |
| 10 | **Outside and offline** | outside services and what each is for; what must work without internet | good |
| 11 | **The look** | the feeling, colours, typeface, apps they like **and what about them**, what catches the eye first, words and tone; where pictures are needed. The user's own photos and logo files come later (the owner, 2026-12-24) | feeling assumed in silence, pictures not read |
| 12 | **First list of screens** | each with one sentence, who sees it, which feature it serves | good |
| 13 | **Guesses, open points, "please look this up"** | what agent 1 assumed, what nobody decided (with a safe answer), what agent 2 should find | good, but guesses look like facts in some views |
| 14 | **The user's own words** | every sentence with a number; every line above points to it, or says "usual" or "guess" | good |

**Who reads what.** The user reads one page: parts 1 and 2, the feature list, the "not included" list and the guesses, with every line changeable. Agents 2, 3 and 4 read everything.

## 3. From two features to a whole product

A user names what they are excited about. The rest they expect without saying it. For each feature agent 1 asks itself four questions, not the user:

| Question | For "like" | For "chat" |
| --- | --- | --- |
| What must exist **before**? | sign-up, age check, profile, photos, place, a list of people, filters | a match |
| What comes **after**? | match, message to both, list of matches | new message notice, unread mark |
| Who is **on the other side**, and what can they do about it? | hide the profile, not be told of a "pass" | unmatch, block, report |
| Who **looks after** it, and what if it is misused? | a person of the team who checks reports | the same |

Then it goes through **ten groups that every app has** and says for each "in", "not needed" or "ask": getting in, own profile, the main thing, what happens between people, what is special in this niche, safety, messages, money, settings and account, running it behind the scenes. The groups are the same for every app and stand in a data file; what is in them comes from the idea.

Some basics are not a matter of taste. Apple asks every app with accounts to let people [start deleting the account inside the app](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/), and every app in which people post something for [a filter, reporting, blocking and contact information](https://developer.apple.com/app-store/review/guidelines/) (guideline 1.2).

**Today:** none of the four example lists (6, 9, 18 and 30 features) has a feature called signing in, own profile, settings, help or deleting the account (the freight list comes nearest, with "Company registration" and "App languages"). Agent 3 adds sign-out and account deletion later from the store rules, so they are not lost; but the user never saw them on the list, and nobody asked how they should work.

**Worked example** (invented): *"A dating app for people who love trekking. They like each other and chat."*

| Group | First version | |
| --- | --- | --- |
| Getting in | sign up with a phone code; adults only; first profile step by step; sign in on a new phone | 4 |
| Own profile | photos; trek level and treks done; planned treks; what I am looking for | 4 |
| Main thing | see suggested people; **like or pass**; filters for distance, age and trek level | 3 |
| Between people | match; list of matches and chats; **chat** | 3 |
| Niche | suggest a trek in the chat | 1 |
| Safety | unmatch; block; report; share the trek plan with somebody you trust | 4 |
| Messages | new match, new message, trek tomorrow | 1 |
| Money | nothing in the first version | 0 |
| Settings and account | messages and language; hide my profile; delete my account; help and rules | 4 |
| Behind the scenes | the team checks reported people | 1 |
| | **together** | **25** |

They need about 28 screens (our count): a medium app, from a sentence with two features.

## 4. The full card of one feature

Sixteen lines. Every feature of the first version has all of them, or "does not apply". Each line says where it comes from: **said** (the user's words), **usual** (apps of this kind do it), **guess** (agent 1 decided, the user can change it).

| # | Line | Example: "Like or pass" | From |
| --- | --- | --- | --- |
| 1 | Name, one sentence | Like or pass: a member decides about one suggested person | said |
| 2 | Who, in which app | every member, in the only app | said |
| 3 | Why; which wish it serves | find a partner who loves mountains | said |
| 4 | State, and who decided it | first version; the user, in these words: "they like each other" | said |
| 5 | Where it starts | the suggested person; also inside the full profile | usual |
| 6 | What the person sees | photo, first name, age, trek level, next planned trek, rough distance | niche: guess |
| 7 | What the person does | like or pass. A gesture is allowed, a button is always there too | usual |
| 8 | Step by step | sees a person, may open the profile, decides, the next person appears | usual |
| 9 | Rules and numbers | nobody liked is shown again; a passed person may return after 30 days; 50 likes a day; only people who fit the filters of both | guess (30, 50) |
| 10 | What the other side notices | nothing, until both like each other; a pass is never told | usual |
| 11 | What follows | both liked: a match, a chat opens, both get a message | said |
| 12 | What if | nobody left: offer wider filters. Already liked by this person: match at once. The other one is gone or has blocked: "no longer here", next. No internet: keep the like, send it later. Pressed twice: counts once. Limit reached: say when it goes on. No own photo yet: ask for one first | guess |
| 13 | What must be remembered | who, about whom, like or pass, when | usual |
| 14 | Needs, leads to | needs profile, photos, place; leads to match, chat, messages | usual |
| 15 | **Not** part of it | no comments on photos, no "super like", nobody sees who liked them | said, later |
| 16 | How one sees it is done | A likes B, who had liked A: both see the match. A passes B: B never learns of it | from 9 to 11 |

A second one, for the niche, in short: **Suggest a trek in the chat.** Starts in a chat. One picks a trek and a day; the other says yes, no, or another day. Rules: only day treks for the first meeting (guess), a day in the future. The other side gets a message. What if: one of them unmatches, then the plan is cancelled and the person it was shared with is told. After a yes: "share the plan with somebody you trust?" Not part of it: booking, paying, group treks. Done when both see the same trek with the same day and state.

**Where agent 1 stops:** what happens, in plain words a user can judge. Agent 3 adds how long a text may be, the data fields, the server calls, the arrangement on the screen and the final words of the buttons.

## 5. Not included: four kinds of "no"

| Kind | Example | How the next agents treat it |
| --- | --- | --- |
| **Refused:** the user does not want it | "no comments under photos", "never show the exact place", no video calls | agent 2 does not suggest it, agent 3 does not build it, agent 4 searches for it and sends it back if found. Only the user can reopen it |
| **Later** | undo, photo check by selfie, see who liked you, paid plan, voice messages, group treks | not built; agent 3 leaves room for it where that costs nothing |
| **Offered, not picked** | "boost my profile" was on the card and stayed unticked | not a refusal. Named once at the end: "We left these out, right?" After the yes it counts as refused or later |
| **Not possible now** | real payments; proof that a person is who they say | the reason, and what is there instead |

Each entry has: what, the user's words, the reason, what is there instead, and **what else falls away with it** (no video calls: no camera button in the chat, no camera permission for calls).

Two checks belong to it. Nothing in the first version may need something that is refused or later; if it does, agent 1 asks one either-or question. And a refused thing must not come back under another name.

**Today, measured**

- The Brief has a place for refusals (`declined`), but by itself it is filled only when the user asks for a kind of thing we cannot build (`engine/service.py:1005-1016`); a later change request can write into it too. In the three live interviews it is empty.
- In those interviews 21 cards let the user pick several things, or were about features: 105 options offered, 88 picked, **17 not picked, and none of the 17 noted as left out** (CMP-18). Some of them only exclude each other ("no sign-in at first").
- The list reaches agent 3's input, but no code of agent 3 reads it (SPC-32). A view with the full list, refusals included, is made for agent 4 (`views/consumers.py`, `verify_view`), and no agent reads it (VER-06). A refusal survives only if it is also written as a fact.

## 6. The niche

"Dating app" is a category. "People who go trekking at weekends and want a partner who does the same" is a niche. Four lines:

| Line | Example |
| --- | --- |
| Who exactly | 24 to 40, working in a city, on a trek once or twice a month (guess) |
| Their situation | the first meeting is often outdoors, far from help, without network |
| What usual apps do wrong for them | they judge a photo; nobody sees whether two people can walk the same trek |
| **What follows** | trek level and planned trek on the first view; filter by trek level; suggest a trek in the chat; share the plan; the plan can be read without internet |

**Test:** cross out the niche. If the feature list stays the same, the niche was not understood. In the example five things fall away: trek level, planned treks, the trek filter, suggesting a trek, sharing the plan.

Agent 1 asks one question about it, the most useful one of the talk: *"What do these people miss in the apps they use today?"* Agent 2's quick look adds what people complain about. Agent 3 builds the look from the same four lines, so the app also *looks* like its niche.

## 7. Ready to hand over? Ten checks, all by code

1. Every feature of the first version has all 16 lines, or "does not apply".
2. Each of them has a way in, a path and at least one screen.
3. All ten groups are answered: in, not needed, or asked.
4. Nothing refused appears in features, paths or screens.
5. Nothing in the first version needs something refused or later.
6. Every option that was offered has an end: in, later, refused.
7. Every sentence of the user has a place in the package.
8. Every number has a unit, and says whether it was said or guessed.
9. Every kind of person has a way to sign in, a first screen, and a line "may see, may change".
10. The niche has at least three consequences in the feature list.

What fails is filled by agent 1 or asked, before the user is shown the first yes.

## 8. How deep is a feature today?

| | Yoga, live | Produce market, live | Freight, live | Home services, written by hand |
| --- | --- | --- | --- | --- |
| Features in the first version | 6 | 8 | 30 | 16 |
| Words that describe one feature | 6 | 6 | 12 | 19 |
| Facts linked to one feature | 5.0 | 2.2 | 4.3 | 3.6 |
| Features with no or one fact | 0 | 2 | 8 | 4 |
| Features with a rule or a number | 2 | 1 | 16 | 14 |
| Features with a path that has a "what if" | 6 | 8 | 9 | 16 |

So the parts exist, spread over facts, paths and screens, and they already point to the feature. The card collects them in one place and shows what is empty. In the freight app 17 of 30 features have no path, and six broad features stand beside finer ones that say the same ("fleet management" and "Truck register").

## 9. How much text is that?

Our estimate, not measured: a card has about 150 to 250 words. Ten features (small) make about 4 pages, 25 (medium) about 10. The user reads one page of it; the rest unfolds.

It must not cost the user more time. Of the 16 lines, usually one or two per feature are worth a question (a price, a limit, who may do it), and only for the main features. The most questions stay as proposed: small 7, medium 13.

## 10. What has to change in agent 1

| Change | Why |
| --- | --- |
| Usual features on one card, first version / later / no (CMP-17) | a one-line idea gives no features today |
| The four questions and the ten groups | two features become a product |
| The card with 16 lines, filled per group of features | depth |
| The "not included" list, with all four kinds (CMP-18) | a no is kept |
| The niche as a part of its own | otherwise every app of a category looks alike |
| Size from the finished list, not from the length of the talk | 25 features cannot be "small" |
| The ten checks before the first yes | complete is measured, not felt |

Still no new agent and, in our judgement, no rebuild: the facts, paths, screens and the links between them exist. Agent 3 has to read the refusals (SPC-32), agent 4 has to check them (VER-06).

## 11. Limits

The dating example is invented; nobody played this talk. The figures of section 8 come from three live interviews with played users and one package written by hand. Whether 16 lines are the right number shows only when an app is built from them.
