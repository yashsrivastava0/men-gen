# Ridgeline: the complete package of agent 1

> Hand-written example (2026-12-24) of what agent 1 should hand over for a medium app. The idea, the user and the answers are invented. How agent 1 gets here: [AGENT-1-DESIGN.md](../../AGENT-1-DESIGN.md).
>
> Every line says where it comes from: **U03** = the user said it (part 14), *usual* = apps of this kind do it, *guess* = agent 1 decided, the user can change it. F = feature, R = rule, S = screen, P = path, M = message, T = thing the app keeps, L = please look up.

## 1. The app

| | |
| --- | --- |
| Name | Ridgeline (working name, *guess*) |
| One sentence | A dating app for people who trek: they find each other by how they walk, like each other, chat, and plan a first trek (U01, U07) |
| The problem | On usual dating apps nobody can see whether the other person can really walk a trek (U04) |
| What it must achieve | Two people who match go on a trek together. The figure to watch: how many matches lead to an agreed plan (*guess*) |
| Where it starts | Pune and Mumbai, India (U03). Indian time, kilometres, metres of climb |
| Languages | English first, Hindi too; can be changed in the app (U03) |
| Money | Free. No payment anywhere in the first version (U06) |
| Devices | Phones, iPhone and Android, held upright (*usual*) |
| How many apps | One. The small team that checks reports uses the same app (*guess*). A trusted friend opens one page in the browser, without the app (S29) |
| Size | 25 features, 29 screens: medium |

## 2. The niche

| | |
| --- | --- |
| Who exactly | 22 to 40, working or studying in Pune or Mumbai, on a trek once or twice a month, mostly at weekends (*guess* from U03, U04) |
| Their situation | The first meeting is often outdoors, early in the morning, far from help and without network |
| What usual apps do wrong for them | They judge a photo. "I went with someone who gave up after one hour" (U04) |

What follows from it, and would fall away in an ordinary dating app:

1. The trek level stands on the first view of a person, as large as the age (F06, S09).
2. Suggestions are sorted by level first, then by distance (R07, U08).
3. A profile shows planned treks, so there is something to talk about (F07).
4. The chat has a button for planning a trek (F15, U07).
5. The plan can be shared with a friend and read without internet (F19, U07).

## 3. The people

| | Member | New member | Team |
| --- | --- | --- | --- |
| Who | has a finished profile | signed up, profile not finished | one to three people who check reports; at the start the owner |
| Wants | meet somebody who walks like them | get in quickly | see quickly what is wrong and act |
| Signs in with | phone number and code (F01) | the same | the same; we mark the number as team by hand |
| First screen | S09 Discover | the first unfinished step, S04 to S08 | S27 Reports. From there "Go to my profile" leads to S09, or to S04 if there is none: a team number can also be an ordinary member. Back by "Reports" in S22 |
| May see | suggested people, own matches, chats and plans | only the own unfinished profile | reported people, the last 50 messages of a reported chat, earlier reports |
| May change | own profile, own plans, own settings | own profile | warn, hide or remove a person, remove one photo |
| Never sees | who liked them before a match; anybody's exact place; that somebody passed or blocked them; who reported them. After an unmatch only that the chat is gone and a common plan is cancelled | other people | chats that were not reported |

**The trusted friend** has no account. They open the link of a shared plan and see only that plan (F19, S29).

## 4. All features of the first version

Written per feature: where it starts, what one sees and does, what follows, what the other side notices, what if, what is not part of it, and when it is done.

### Getting in

**F01 Sign up with a phone code** · new member · S01, S02, S03 · *usual*
Sees one field for the number with +91 set, then six boxes for the code. Enters both; the code is read from the message by itself where the phone allows it. Then: a new number goes to S04, a known one to the first screen.
Rules: R02, R03. What if: the code does not come, a new one after 30 seconds; wrong code, say how many tries are left; no internet, keep the number and say so.
Not part of it: email, password, Google or Apple sign-in. Done when a new number reaches S04 in under a minute.

**F02 Adults only** · new member · S04 · *usual*
Asks for the birth date once, with the reason "Ridgeline is for adults. Others see only your age." Then: 18 or older goes on; younger sees a friendly full stop; the number and the birthday are kept, so it cannot try again before.
Rules: R01. What if: a date typed by mistake, shown again as "You are 27, right?" before it is kept; afterwards only by writing to us (S26). Not part of it: checking a document. Done when nobody under 18 gets to S05.

**F03 First profile, step by step** · new member · S04 to S08 · *usual*
Five short steps with a line that shows how far one is: birth date, name and photos, my trekking, who I want to meet, where I am. Each step is kept at once. Then: S09 with the first suggestion.
Rules: R04, R05, R06. What if: the app is closed in the middle, it opens at the same step; somebody wants to skip: treks done and "about me" may stay empty, nothing else. Done when a person who has photos ready is through in about three minutes.

**F04 Sign in again, also on a new phone** · member, team · S01, S02, S03 · *usual*
The same number and code bring back everything: profile, matches, chats, plans. What if: the number has changed, S26 explains how to reach the team. Signing in on a second phone signs out the first (*guess*). Done when all chats are there after changing the phone.

### My profile

**F05 My photos** · member · S05, S21 · *usual*
Two to six photos; the first is the main one. Adds from the phone or camera, changes the order by dragging, removes. The app suggests: "One photo outdoors works best here." Then others see the new order at once.
Rules: R05. What if: a photo is too large, it is made smaller by the app; loading fails, the place shows "try again" and the others stay; the last two cannot be removed, only replaced. Not part of it: filters, video. Done when the order in S21 is the order in S10.

**F06 Trek level and treks done** · member · S06, S09, S10, S21 · U04
Picks one of four levels, each explained in hours and climb (R06), and may add treks done in the last 12 months from the list (T4). Others see the level as a word and a small mountain line; S10 also says "9 treks in 12 months" and names them. The same trek twice counts twice. The level is what one can walk, not what one likes best. The mountain line is a small drawing made from hours and climb, not a real profile.
Rules: R06. What if: level and treks do not fit (Very hard, nothing done), the app asks once "Sure?" and accepts the answer. If three different people say after a trek that the level did not fit (F15), S20 asks the member to look at the level again (*guess*, answers U04). Not part of it: proof by GPS, connection to a sports app (later). Done when the level is visible on S09 without touching anything.

**F07 My planned treks** · member · S18, S19, S10 · U07, *usual* for the niche
Adds a trek from the list and a weekend. It appears on the profile: "Next: Rajgad, 9 or 10 January". It is an invitation to talk, not a booking.
Rules: R15. What if: the trek is not in the list, it can be typed by name; the weekend is over, it leaves the profile and S18 asks "Did you go?", without a message; a yes adds it to "treks done". The same trek is also an agreed plan, S18 shows it once, as the plan, and only M8 asks. An agreed plan never shows on the profile. Not part of it: joining somebody's trek with one touch, groups. Done when it is on S10 for others right after saving.

**F08 What I am looking for** · member · S07, S10, S21 · *usual*
Chooses: I am (woman, man, other); I want to meet (women, men, everybody); and one of three: a relationship, something easy, first a trekking partner. The choice is shown on the profile and does not change the suggestions. "Other" is suggested to those who want to meet everybody. Rules: R08. Done when nobody is suggested who does not fit both ways.

### Finding people

**F09 Suggested people** · member · S09, S10 · U12, *usual*
One person at a time with a large photo, first name, age, level, next planned trek, rough distance. A touch opens the full profile S10.
Rules: R07, R08, R09, R10. What if: nobody is left, S09 says so and offers wider filters (at the start this happens often, so the offer names the filter that brings most people); no internet, see part 10; the person was removed meanwhile, the next one comes without a word. Done when the first five people have the same level if five such people exist.

**F10 Like or pass** · member · S09, S10 · U01
Decides with a button, "Like" or "Not now"; a gesture is allowed as well, never alone. Then the next person comes. If the other one had already liked: F12 at once.
Rules: R10, R11, R12. The other side notices nothing until both like each other; a "Not now" is never told. What if: pressed twice, counts once; limit of the day reached, looking and "Not now" go on, Like says "More from midnight". Not part of it: comments, a stronger like, seeing who liked me, taking back (later). Done when A likes B, who had liked A, and both have a match within a few seconds.

**F11 Filters** · member · S11 · U08
Age (18 to 60 and more), distance (5 to 200 km, so that Pune and Mumbai can meet), level (same, one apart, all). Shows how many people fit before closing: "about 40 people". Starts with: own age plus and minus 5, 50 km, one apart (*guess*).
What if: nobody fits, says which of the three costs most. Done when S09 shows only people who fit.

### Between two people

**F12 Match** · both members · S12, S13 · U01
The one festive moment of the app: both photos, both levels, and a first thing in common ("You both planned Rajgad"). Buttons: "Say hello" (S14) and "Keep looking" (S09). Whoever is not in the app gets M1 and sees S12 at the next opening, once; after that the match is in S13.
Rules: R12. Done when each has seen it once.

**F13 Matches and chats** · member · S13 · *usual*
On top new matches without a message, below the chats, newest first: photo, name, last line, time, a mark for unread, and a small mountain when a trek is planned.
What if: no match yet, S13 explains in one sentence how it works and leads to S09. Done when a new message moves the chat to the top at once.

**F14 Chat** · both members · S14 · U01, U05
Text only. One sees what was sent and what was read. An empty chat offers two or three openings made from both profiles ("Which part of Rajgad did you like best?"); they are put into the field, never sent by themselves.
Rules: R13, R14. The other side gets M2. What if: the other one unmatches or blocks while I have the chat open, "This chat is closed", and it is gone when I leave; the other one was removed or has deleted the account, the chat stays readable with "This person is no longer here", without a field. Openings come in the language of the app. Not part of it: pictures, voice, links that open by themselves, deleting on the other phone. Done when a message appears on the other phone within a few seconds.

### Trekking together

**F15 Plan a trek** · both members · S14, S15, S16, S18 · U07
From the chat: pick a trek from the list or type a place (also "a coffee first"), a day, a meeting time, a meeting point in words, and a line of text. It appears in the chat as one card per plan, which moves to the end when something changes: "Rajgad, Saturday 9 January, 6:00, Pune station gate 2". The other one answers: **"I'm in"** (agreed), **"Other day"** (opens S15 with everything filled in; all but the trek can be changed; sends it back as their suggestion) or **"Not this time"** (declined; the card stays, a new plan is possible).
Rules: R16, R17; the whole life of a plan stands in part 9. Messages: M3, M4, M5, M8. What if: both suggest at the same time, the first counts and the second one sees it opened; the trek is above the level of one of the two, both see a calm hint; the typed place has no hours, the person enters when they expect to be back. After the day the app asks each alone: "Did you go?" and "Did Arjun's level fit?", yes or no, about the other one. For a typed place only "Did you meet?"; it does not count under "treks done". Nobody sees the other's answer.
Not part of it: booking, paying, route on a map, groups. Done when both see the same trek, day and state.

### Safety

**F16 Unmatch** · member · S14, S10 · *usual*
Menu in the chat, one question before it happens. The chat disappears for both, without a message about it, and we are not suggested to each other again. An open or agreed plan is cancelled: the other one gets M3 without a reason. Cannot be taken back.

**F17 Block** · member · S10, S14, S23, S24 · *usual*
Works without a match. Chat, suggestions and plans with this person disappear for both; only S23 and, for 30 days, the list in S26 still show the name to whoever blocked. Treks done stay. Rules: R18. Plans end as with F16. Works on the own phone at once, also without internet. Can be taken back in S23; an old match does not return.

**F18 Report** · member · S24 · *usual*
Reason from a list (fake profile, rude or threatening, under 18, behaved badly on a trek, something else), a line of text if wanted. Offers to block at the same time, already ticked. Ends with "Thank you. We look at it within 24 hours."
Rules: R19, R24. The reported person is not told who it was. What if: reported from a chat, the last 50 messages go with it, and the screen says so; the chat is already gone, S26 lists the people of the last 30 days. Done when it is in S27 within a minute.

**F19 Share the plan with somebody I trust** · member, friend · S17, S16, S29 · U07
After an agreed plan the app asks: "Tell a friend?" Makes a link and opens the phone's own share window. The friend sees in the browser: my first name, the first name and main photo of the other one, trek, day, meeting time and point, and when we expect to be back.
Rules: R20. What if: the plan changes, the page always shows the newest state; shared by mistake, "stop sharing" in S16. The other member can see that the plan is shared, not with whom (*guess*). Not part of it: live position, automatic alarm. Done when the link opens on a phone without the app.

### Notices and account

**F20 Notices** · member · S22 and the phone · *usual*
All of them stand in part 8, with the switch each belongs to. The phone's permission is asked for after the first like: "Shall we tell you when it is a match?" Rules: R23.

**F21 Settings: notices and language** · member · S22 · U03
Three switches (part 8); language English or Hindi, changed at once without restarting; hide my profile (F22); ways to S23, S25, S26; sign out.

**F22 Hide my profile** · member · S22 · *usual*
One switch. Hidden: not suggested to anybody, own matches and chats go on. S09 then shows "You are hidden" with a button to come back. Being hidden by the team is something else (part 9). Rules: R21.

**F23 Delete my account** · member · S25 · *usual, asked for by the stores*
Says in three lines what happens (R22), offers "Hide instead", asks for the reason (may be skipped) and for one confirmation. Afterwards S01 and a last short message on the phone. What if: an agreed trek lies ahead, it says so first; the other one gets M3.

**F24 Help and rules** · everybody · S26 · *usual*
Eight short answers (how suggestions work, levels, reporting, first trek, new number, hiding, deleting, contact), the rules for behaviour in ten sentences, a list "Report somebody I talked to", the legal texts, and "Write to us" (opens the phone's mail). Can be read without internet. S02 says that going on means accepting the rules.

### Behind the scenes

**F25 The team checks reports** · team · S27, S28 · *guess*
A list, oldest first, three reports on one person together at the top. In S28 the profile, the reason, the reported messages and earlier reports. Five actions: nothing, warn, remove one photo, hide for 7 days, remove the person; for somebody hidden also "Show again". Each needs one line of reason and is kept with name and time. The reported person gets M6 for everything except "nothing" and reads the reason in S20; a removed one reads it in M6 and in S02. With only one photo left the profile is not suggested until there are two again. Rules: R19, R24. Done when a removed person is suggested to nobody any more and every chat with them says "This person is no longer here".

## 5. Not included

| What | Kind | Why, in the user's words | Instead | What falls away with it |
| --- | --- | --- | --- | --- |
| Comments on photos | **refused** | "people get nasty" (U02) | openings in the chat | no text field on S10 |
| Video calls | **refused** | not wanted (U02) | meeting on a trek | no camera or phone button in S14 |
| The exact place of a person | **refused** | "never the exact place" (U02, U09) | rough distance (R09) | no map with people |
| Voice messages | later | "later" (U02) | text | |
| Seeing who liked me | later | "later, maybe paid" (U02) | the match | no hint "3 people like you" either |
| Paid plan | later | "free for now" (U06) | | no price, no shop, no lock symbols |
| Taking back a "Not now" | later | offered, not picked; confirmed at the end | the person may return (R10) | |
| Photo check by selfie | later | offered, not picked; confirmed at the end | reporting (F18) | no "verified" mark |
| Group treks | later | offered, not picked; confirmed at the end | plan for two (F15) | |
| Keeping out people I know; facts like work, height, smoking | later | basics of other apps, not asked for (*guess*) | block (F17), "about me" | |
| Proof that somebody is who they say | not possible now | needs an outside service | report and block | never promise "verified" |
| Real messages and codes in the preview | not possible now | comes with the backend | the code 000000 works in the preview | |

## 6. The main paths

**P1 From the store to the first like** (new member) · S01 → S02 → S03 → S04 → S05 → S06 → S07 → S08 → S09
1. Opens the app, sees in one picture what it is, touches "Start". 2. Number, code. 3. Birth date, confirms the age. 4. First name, two photos. 5. Level, treks done. 6. Who I am, whom I want to meet, what I look for. 7. Allows the place or picks the city. 8. Sees the first person.
What if: under 18, friendly end at S04. Place refused, picks Pune or Mumbai, the distance is counted from the middle of the city. No photos at hand, may leave and goes on at the same step. Nobody nearby, S09 offers a wider distance.
Done when the first person has the same level or one apart.

**P2 From a like to a talk** (two members) · S09 → S12 → S14
1. A sees B, opens the profile, likes. 2. B had liked A: S12 for A at once, M1 for B. 3. A says hello, B gets M2. 4. B answers.
What if: B has hidden the profile since, the match still counts. B has blocked A, A never sees B at all. Nobody writes for 7 days, both get one reminder (M7, *guess*).
Done when both see the same chat.

**P3 From the talk to the trek** (two members) · S14 → S15 → S14 → S16 → S17 → S18
1. A touches "Plan a trek", picks Rajgad, Saturday, 6:00, meeting point. 2. The card is in the chat, B gets M3. 3. B says "I'm in", A gets M4. 4. S17 offers "Tell a friend?", to B at once, to A when M4 is opened. 5. A shares the link, the friend opens S29. 6. On Friday at 18:00 both get M5. 7. On Sunday at 18:00 M8 asks each alone. A yes adds the trek to "treks done" once.
What if: B says "Other day", picks one in S15, and now A answers. Bad weather, either of them cancels with one line. No network on the hill, S16 with time, point and names opens from the phone.
Done when both and the friend see the same plan.

**P4 Something is wrong** (member) · S14 or S10 → S24 → S13
1. Opens the menu, "Report". 2. Reason, a line, block stays ticked. 3. Sends; back in S13 the chat is gone.
What if: wants only to be left alone, "Unmatch" or "Block" without a report. On a trek without network, the block works at once and the report goes later.
Done when the person is seen nowhere except in S23 and S26.

**P5 I need a break** (member) · S20 → S22 → S25
1. Settings. 2. "Hide my profile", or "Delete my account". 3. Reads what happens. 4. Confirms.
What if: comes back within 30 days with the same number, everything except the matches is there again (R22). Blocked somebody by mistake, S22 → S23, "Unblock". Does not understand a rule, S26.

**P6 I want to meet people who fit better** (member) · S09 → S11 → S09, and S20 → S21, S18 → S19
1. Opens the filters, sees "about 40 people". 2. Sets level and distance, comes back to new suggestions. 3. In "Me" adds a photo outdoors and the treks done. 4. In "My treks" adds a planned trek for a weekend.
What if: nobody fits, S11 names the filter that costs most. Five planned treks already, removes one first.
Done when the next suggestions follow the new filters and others see the new photo and trek.

**P7 A report is checked** (team) · S27 → S28 → S27
1. Opens the oldest report. 2. Reads profile, reason, messages. 3. Chooses an action with a line of reason. 4. The next one.
What if: two of the team open the same one, the second sees "Asha is on it". The report was a mistake, "nothing", and the reporter is not told a result.

## 7. Rules and figures

| # | Rule | From | Counts on |
| --- | --- | --- | --- |
| R01 | Only from 18 years, counted from the birth date | *usual* | S04 |
| R02 | The code has 6 digits and is valid for 5 minutes. A new one after 30 seconds. After 5 wrong tries wait 15 minutes | *guess* | S03 |
| R03 | One account per phone number | *usual* | S02 |
| R04 | A profile is shown to others when it has first name, birth date, 2 photos, level, the three choices of F08 and a place | *guess* | S05 to S08 |
| R05 | 2 to 6 photos. The first is the main one | *guess* | S05, S21 |
| R06 | Levels. **Easy:** up to 3 hours, climb under 300 m. **Moderate:** 3 to 5 hours, 300 to 700 m. **Hard:** 5 to 8 hours, 700 to 1,200 m. **Very hard:** longer, higher, or with a night outside. Hours are the whole walk up and down without breaks, climb is all metres up together | *guess*, see L2 | S06, S09, S10, S11, S15, S21 |
| R07 | Suggestions: same level first, then one level apart; inside that the nearest first | U08 | S09 |
| R08 | Both must fit: whom I want to meet, age and distance, in both directions | *usual* | S07, S09, S11 |
| R09 | Distance is said only roughly: under 5, about 10, 20, 50, 100 or 200 km. Never a point on a map. The place is kept to about 1 km and renewed at most once a day when the app is opened | U09 | S08, S09, S10 |
| R10 | Never suggested: people I liked, matched, unmatched or blocked, reported by me, hidden or removed people, people who have not opened the app for 60 days. Somebody passed may come back after 30 days | *guess* | S09 |
| R11 | 50 likes a day, new at midnight | *guess* | S09, S10 |
| R12 | A match exists when both have liked | U01 | S09, S10, S12 |
| R13 | Nobody can write before a match. After it both can | U05 | S14 |
| R14 | A message has at most 1,000 characters, text only | *guess* | S14 |
| R15 | A planned trek on the profile shows trek and weekend, never time or meeting point. At most 5 at once. It may have a night outside | *guess* | S10, S19 |
| R16 | A plan lies in the future, at most 90 days ahead. Only treks without a night outside. One plan per chat that is suggested or agreed. "Expected back" = meeting time + the way there and back (T4, the longer one if they come from two cities) + the hours of the walk + 1 hour; both can change it | *guess* | S15 |
| R17 | Until the meeting time both may suggest a change of day, time, meeting point, expected back and the line. **What was agreed stays valid until the other one says "I'm in" to the change;** a no or no answer leaves the agreed plan as it is. Another trek is a new plan. Both can cancel, with one line | *guess* | S14, S15, S16, S18 |
| R18 | A block works both ways and at once. The blocked person is not told | *usual* | S10, S14, S23, S24 |
| R19 | Reported by 3 different members: hidden by the team until somebody has looked | *guess* | S24, S27 |
| R20 | A shared link shows only that plan and ends one day after the trek | *guess* | S16, S17, S29 |
| R21 | Hidden by me: not suggested to anybody. Matches, chats and plans go on | *usual* | S09, S22 |
| R22 | Deleting: gone for all others at once, erased after 30 days. Signing in before that brings the profile back, not the matches | *guess* | S25 |
| R23 | No notices from 22:00 to 7:00; they come at 7:00. Except a change or cancellation of a trek on the same or the next day | *guess* | S22 |
| R24 | The team answers a report within 24 hours | *guess* | S24, S27 |

## 8. Messages to the phone

This table is the only place where notices are described. While the app is open, a small line on top says the same and opens the same; not for the chat one is in.

| # | When | To | Text (English) | Opens | Switch in S22 |
| --- | --- | --- | --- | --- | --- |
| M1 | a match | the one who is not in the app | "You and Meera like each other" | S12 the first time, then S14 | Matches |
| M2 | a new message, one per chat until it is read | the other one | "Meera: See you at the gate!" | S14 | Messages |
| M3 | a trek is suggested, changed or cancelled | the other one | "Arjun suggests Rajgad on Saturday" / "The trek on Saturday is cancelled" | S16; when the chat is gone, S18 | Treks; cancelled always comes |
| M4 | an answer: I'm in, Not this time | the one who suggested | "Meera is in: Rajgad, Saturday 6:00" / "Not this time, says Meera" | S16 | Treks |
| M5 | the evening before the trek, 18:00 | both | "Tomorrow 6:00, Pune station gate 2. Tell a friend?" | S16 | always comes |
| M6 | the team has decided | the reported person | "Your profile is hidden for 7 days" / "Your profile was removed: threats in a chat" | S20 with the reason; when removed, S02 | always comes |
| M7 | a match without a word for 7 days, once | both | "You and Arjun have not talked yet" | S14 | Matches |
| M8 | the day after the trek, 18:00 | each alone | "Did you go to Rajgad?" | S16 with the two questions | Treks |

## 9. What the app must remember

| # | Thing | Details | How many |
| --- | --- | --- | --- |
| T1 | Member | first name, birth date (others see the age), phone (nobody sees it), I am, I want to meet, I look for, about me (300 characters), level, city, rough place, language, **my filters** (age from and to, distance, level), my three switches, team yes or no, last opened, state (below) | 500 in the first months, 20,000 later (*guess*) |
| T2 | Photo | belongs to a member, order, picture | 2 to 6 each |
| T3 | Planned trek | member, trek or typed name, weekend | 0 to 5 each |
| T4 | Trek | name in English and Hindi, region, level, hours, climb in metres, night outside yes or no, way from Pune and from Mumbai in hours, best months, one picture. We keep the list by hand; members cannot change it | about 60 to start, see L3 |
| T5 | Like or pass | who, about whom, which, when | up to 50 likes a day each |
| T6 | Match | the two members, since when, seen by each, state (below) | 0 to 50 each |
| T7 | Message | match, from whom, text, sent, read | up to a few hundred per match |
| T8 | Trek plan | match, trek or typed place, day, time, meeting point, line of text, expected back, suggested by, state (below), the line of who cancelled, each one's two answers afterwards | 0 or 1 suggested or agreed per match; old ones stay |
| T9 | Shared link | plan, who shared it, valid until | 0 to 2 per plan |
| T10 | Block | who, whom, when | few |
| T11 | Report | who, about whom, reason, text, messages sent along, state (below), action, by whom, reason | a few per week |
| T12 | Treks done | member, trek, month | 0 to 50 each |

**The life of things.** Every state, who changes it, and what the others see.

| Thing | State | How it gets there | What it means for the others |
| --- | --- | --- | --- |
| Member | unfinished | signs up | nobody sees them |
| | visible | finishes S08; ends hiding | suggested (R08, R10) |
| | hidden by me | S22 | not suggested; chats go on |
| | hidden by the team | S28 or R19; ends after 7 days or by the team | not suggested; others notice nothing. The person reads chats, sees and can cancel plans, but cannot write, like or suggest. S09 and S20 say why; when R19 did it: "We are looking at a report, usually within 24 hours". "Show me again" does not work |
| | removed | S28 | suggested to nobody; chats of others stay readable with "This person is no longer here"; plans are cancelled; the number cannot sign in again |
| | deleted | S25 | like removed; signing in within 30 days asks "Bring your profile back?" (R22) |
| Match | open | both liked | both can write |
| | ended | unmatch, block | the chat is gone for both; messages are kept for 30 days, only for reports |
| Plan | suggested | S15, "Other day" | the other one answers |
| | agreed | "I'm in" | S17 offers to tell a friend; stands on top in S14 and S18 |
| | agreed, change suggested | one of the two changes it | the old version counts and S29 shows it; the card shows both; the other one answers (R17) |
| | declined | "Not this time" | the card stays; a new plan is possible |
| | cancelled | either of the two; unmatch, block, removed, deleted | M3; S29 says "cancelled" |
| | lapsed | a first suggestion nobody answered by the meeting time | the card says so; no message |
| | past | the day after | M8; "done" for whoever says yes |
| Report | new, in work, done | sent; opened by one of the team; action chosen | "Asha is on it" for the rest of the team |

**The pretend world for the preview:** 40 members around Pune and Mumbai (all levels, both languages, Indian names). The user is Meera, 27, woman, wants to meet men, level Hard, Pune, already signed in; signing out shows S01. Meera's number is 90000 00001. Any other number and the code 000000 make a new member; a number ending in 99 opens the team side with 3 reports. Meera has 6 matches: 1 new without a word (Arjun), 4 chats of 5 to 20 messages (one with a declined plan, one with a suggested plan waiting for her answer), 1 with an agreed trek next Saturday (Rohan). The second person in Discover has already liked her, so a like makes a match. The pretend people answer: a message gets a fitting line after about 3 seconds, a plan gets "I'm in" after about 5. Dates count from today.

## 10. Outside services, and without internet

| Service | For | In the preview | See |
| --- | --- | --- | --- |
| Text message with a code | F01 | pretended, code 000000 | L8 |
| Notices to the phone | F20 | pretended inside the app | |
| Place of the phone, only roughly | R09 | real, or the city | |
| The phone's share window | F19 | real | |

**Without internet, one rule for every screen:** what was loaded before stays readable, with one small line "Offline". Messages, "Like", "Not now", reports and blocks are kept and go later by themselves; a message says "not sent yet". Nothing else can be changed; its button says "You are offline". An agreed plan (S16) and S26 are always kept on the phone. Only a screen that was never loaded shows "You are offline" and "Try again".

## 11. The look

| | Chosen | From |
| --- | --- | --- |
| Style | warm and natural. Not chosen: modern and clean; quiet and minimal; bold and playful | U10 |
| Colours, "Pine and clay" | ground #FAF6EE, cards #FFFFFF, text #22301F, quiet text #5A6656, main colour pine #2F5D46 with white on it, second colour clay #A8481F with white on it. A dark version is agent 3's task | U11 |
| Main screen | one person at a time, the photo fills most of it | U12 |
| An app the user likes | Strava: "how the walks are shown", as a line with height. So: the level and each trek get a small height line, not a badge | U13 |
| Must not look like | Tinder (U13): no red-pink gradient, no flame, no stack of tilted cards | U13 |
| Logo, own pictures | none given. Pictures from the user come in a later version | |

**One thought for the look:** *a trail map on paper.* Ground like paper, thin height lines, much room, photos of people outdoors, the match as the one big moment. Agent 3 makes three versions **inside** this choice: typeface, shapes and movement differ; colours and style stay.

**Where pictures stand:** S01 (a view from a ridge), each member (2 to 6, people outdoors), each trek (one), S12. Until members add their own, free pictures with a licence are used (L7). When a picture is missing: the height line on pine, never a grey figure.

**Words:** warm, short, honest; like a friend who knows the hills. "Trek", not "hike". "Not now", not "reject". Never "hot", "score", "swipe". Buttons say what happens: "Say hello", "Plan a trek", "I'm in". No jokes when something went wrong. Titles in Hindi are written, not translated word by word.

**Must work for:** one hand while standing, sun on the display (strong contrast), large text switched on, cold fingers (large buttons).

## 12. The screens

Four main places at the bottom: **Discover** (S09), **Matches** (S13), **Treks** (S18), **Me** (S20). The team side (S27, S28) has no bottom row. What happens without internet stands in part 10 and is not repeated here; notices stand in part 8, states in part 9. "Shows" is in the order of importance. How it is arranged is for the engine to decide.

### Getting in

**S01 Welcome** · everybody signed out · F01, F04
Shows: one large picture, the name, "Find someone who walks like you", button Start, link "I have an account" (same way), language. Goes to S02. Special: a team member or known number lands on their first screen after the code.

**S02 Phone number** · from S01 · F01, F04 · R03
Shows: field with +91, why we ask ("Only for signing in. Nobody sees it."), "By going on you accept the rules" (opens S26), Send code. The button wakes up at 10 digits. Goes to S03. Special: a number that belongs to a removed person gets "This number cannot be used" and a way to S26.

**S03 Enter the code** · from S02 · F01, F04 · R02
Shows: the number with "change", six boxes, time until a new code. Goes on by itself after the sixth digit: new to S04, unfinished to the open step, member to S09, team to S27. Special: wrong code, expired code, too many tries with the time left; a deleted account within 30 days asks "Bring your profile back?"

**S04 Birth date** · step 1 of 5 · F02, F03 · R01
Shows: day, month, year; "Others see only your age"; Next. Asks "You are 27, right?" Special: under 18, the friendly end without a way on.

**S05 Name and photos** · step 2 of 5 · F03, F05 · R04, R05
Shows: first name (2 to 30 letters), six photo places with the first marked "main", a tip, Next (wakes up with name and 2 photos). Special: no permission for photos, explains and opens the phone's settings; a photo still loading does not stop the typing.

**S06 My trekking** · step 3 of 5 · F03, F06 · R04, R06
Shows: four levels, each with hours, climb and a height line; below, treks done in the last 12 months with search, each with its month; Next. Nothing chosen beforehand. Special: Very hard without any trek asks "Sure?" once.

**S07 Who I want to meet** · step 4 of 5 · F03, F08 · R04, R08
Shows: I am; I want to meet; I look for (three choices with one line each); about me, may stay empty; Next.

**S08 Where I am** · step 5 of 5 · F03 · R04, R09
Shows: why ("We only ever say 'about 10 km away'"), button "Use my place", or choose Pune or Mumbai; Done. Goes to S09. Special: refused by the phone, the choice of the city stays; far from both cities, picks the nearer one and says it starts there first.

### Discover

**S09 Discover** · main place 1 · F06, F09, F10 · R06 to R12, R21
Shows: photo; first name, age; level with height line; next planned trek; rough distance; Not now, Like; a small entry to the filters. Touching the photo opens S10. A mutual like opens S12. Special: loading (the place of the next person, never an empty page); nobody left, with the filter that brings most; limit of the day; hidden by me, with "Show me again"; hidden by the team, with the reason and until when. After the first like the phone's permission for notices is asked for.

**S10 Full profile** · from S09, S14, S28 · F05 to F10, F16 to F18 · R06, R09, R11, R12, R15, R18
Shows: all photos; name, age, level; what they look for; planned treks; treks done; about me; rough distance. From S09: Like, Not now. From a chat: "Write". Menu: Report, Block, and Unmatch if matched. Things in common are pointed out ("You have both been to Harishchandragad"). From S28 the team sees the same profile without any button; the photo to remove is picked in S28. Special: person gone, "This profile is no longer here".

**S11 Filters** · from S09 · F11 · R06, R08
Shows: age from and to, distance, level (same, one apart, all), "about 40 people", Show, Reset. Special: nobody fits, names the filter that costs most.

**S12 It's a match** · from S09, S10, M1 · F12 · R12
Opens by itself for the one whose like made the match; the other one, if in the app, gets the line of M1. Shows: both photos, "You and Arjun", one thing in common, Say hello, Keep looking. Goes to S14 or back to S09. Special: none; it is seen once.

### Matches and treks

**S13 Matches and chats** · main place 2 · F12, F13 · none
Shows: new matches in a row; chats, newest first, with last line, time, unread, planned trek. Goes to S14. Special: no matches yet, one sentence how it works and a way to S09.

**S14 Chat** · from S13, S12, S16, M1, M2, M7 · F14 to F18 · R13, R14, R17, R18
Shows: name and photo (opens S10), the agreed trek as a line on top, messages with the day between them, field, Send, "Plan a trek". Plan cards stand between the messages with their state and answers. Menu: Unmatch, Block, Report. Special: empty with openings; not sent yet; chat closed; "This person is no longer here"; I am hidden by the team, so no field; 1,000 characters reached.

**S15 Plan a trek** · from S14, S16 (Change, Other day) · F15 · R06, R16, R17
Shows: trek (search in the list with picture, region, level and best months; own planned treks and common ones first; or type a place), day, meeting time (starts with 6:00), meeting point, expected back (filled in by R16), a line of text; Suggest. For Change and Other day the trek is fixed, everything else is open, and the button says "Send the change". Goes back to S14 with the card. Special: trek above one's level, a hint; a day in the past or more than 90 days ahead cannot be picked; a plan is already suggested or agreed, S16 opens instead; another agreed trek on that day, a hint, still possible.

**S16 The plan** · from S14, S18, M3, M4, M5, M8 · F15, F19 · R17, R20
Shows: trek with picture and height line, day and time, meeting point, expected back, state, who said what, the hours and climb; Tell a friend; Change; Cancel (asks for one line). While it waits for my answer: I'm in, Other day, Not this time. While it waits for the other one: Change, Cancel. Shows "shared with a link" and Stop sharing. On the day of the trek: "Call 112". Special: declined, cancelled with the line, lapsed: no buttons except "Plan another", and that only while the match is open; past: the questions of F15.

**S17 Tell a friend** · from S16, and by itself the first time an agreed plan is opened · F19 · R20
Shows: exactly what the friend will see; Share (opens the phone's window); Not now. In the preview also "See it as your friend" (S29). Special: share window closed without choosing, nothing happens.

**S18 My treks** · main place 3, from M3 · F07, F15 · R17
Shows: agreed plans first with the days left, then suggestions, first those that wait for me; then my own planned treks (touch: change in S19, or remove); Add. A trek that has passed asks "Did you go?" on top until it is answered. Goes to S16, S19. Below: past and cancelled ones, closed at first. Special: nothing planned, one sentence and Add.

**S19 Add a planned trek** · from S18, S21 · F07 · R15
Shows: search in the list, or type a name; weekend; "This is what others see"; Save. Special: already 5, says so and offers to remove one.

### Me

**S20 Me** · main place 4 · F05 to F08 · none
Shows: my profile as others see it, how complete it is, Edit, Settings. Goes to S21, S22. Special: hidden by me, a line with "Show me again"; hidden or warned by the team, the reason, until when, and "Write to us" (S26), also from M6; "Three people say your level did not fit. Look at it?" (S21).

**S21 Edit profile** · from S20 · F05 to F08 · R05, R06
Shows: photos, name, level, treks done, planned treks (opens S19), I am, what I look for, whom I want to meet, about me, place; each is kept by itself. The birth date is shown with "Write to us to change it". Special: leaving while a photo loads, it goes on.

**S22 Settings** · from S20 · F20 to F23 · R21, R23
Shows: hide my profile; three switches (Matches, Messages, Treks); language; blocked people; help and rules; sign out; delete my account; for the team also Reports (S27). Special: notices switched off in the phone, says so and opens the phone's settings.

**S23 Blocked people** · from S22 · F17 · R18
Shows: name, small photo, since when, Unblock with one question. Special: nobody blocked.

**S24 Report** · from S10, S14, S26 · F17, F18 · R18, R19, R24
Shows: five reasons, a line of text (500 characters), "Also block" already ticked, what is sent along, Send. Goes to "Thank you", then back to S13, S09 or S26. Special: an agreed trek with this person, says that blocking cancels it.

**S25 Delete my account** · from S22 · F23 · R22
Shows: what happens in three lines, Hide instead, reason (may be skipped), Delete with a second question. Goes to S01. Special: an agreed trek ahead is named first.

**S26 Help and rules** · from S02, S20, S22 · F18, F24 · none
Shows: eight questions that open, the rules in ten sentences, "Report somebody I talked to" (people of the last 30 days, opens S24), the legal texts, Write to us.

### Team

**S27 Reports** · first screen of the team · F25 · R19, R24
Shows: people reported by three first, then by age of the report; reason, name, time left of the 24 hours, "Asha is on it"; "Go to my profile", language, sign out. Goes to S28. Special: nothing to do.

**S28 One report** · from S27 · F25 · none
Shows: reason and text, the messages sent along, profile (opens S10), earlier reports and actions; Nothing, Warn, Remove one photo (picked here), Hide for 7 days, Remove, or Show again, with a line of reason. Goes back to S27 with the next one. Special: the person has deleted the account meanwhile.

### In the browser

**S29 The shared plan** · from the link of S17 · F19 · R20
Shows: "Meera is trekking with Rohan", his main photo, trek, day, meeting time and point, expected back, state; "Call 112". No button to join, no way into the app except its name. In the language of the one who shared. In the preview it opens inside the app. Special: cancelled; sharing stopped or ended, "This plan is no longer shared".

## 13. Guesses, open points, please look up

**We assumed this** (shown to the user before the yes, figures first; one touch changes a line):

1. 50 likes a day. 2. A "Not now" may come back after 30 days. 3. Two photos at least. 4. Four levels with these hours and metres. 5. Suggestions within 50 km at the start. 6. No nights outside for a plan of two. 7. Three reports hide a person until somebody has looked. 8. The team answers within 24 hours. 9. No notices from 22:00 to 7:00. 10. A deleted profile can come back for 30 days. 11. After a trek we ask each alone whether the level fitted. 12. The name Ridgeline.

**Open, with a safe answer until somebody decides:** Who is the team at the start? (The owner of the app, with their own number.) From which address do we answer "Write to us"? (A stand-in address.) Shall the text for "Write to us" be in Hindi too? (Yes.)

**Please look up** (for agent 2):

| # | Question | Where it helps |
| --- | --- | --- |
| L1 | Three to five apps: the big dating apps in India, dating apps for outdoor people, apps to find trek partners. Which features do they all have, what do people complain about? What do F09 to F15 miss? At most five offers | part 4; as an offer to the user |
| L2 | How do trekking sites and clubs in Maharashtra describe difficulty? Do our hours and metres (R06) fit, and do rock patches and rain have to count? | R06 |
| L3 | About 60 treks within 4 hours of Pune or Mumbai, with all details of T4 | T4 |
| L4 | One person at a time without a tilted stack of cards: how do good apps do it, and why does it work? | S09, S10 |
| L5 | How do people arrange a trek for two: what do they agree on before? How do invitation cards in chats work? | F15, S15, S16 |
| L6 | How do other apps let people share a plan with a friend? What do they show? (A live position is not wanted) | F19, S17, S29 |
| L7 | Pictures for the preview, free for apps: about 80 people outdoors (faces only where the licence allows it), 60 treks, 1 for S01 | S01, T2, T4 |
| L8 | Codes by text message in India: what does a service need, what does a message cost? What do the two app stores ask of dating apps? | F01, F02, F05, F17, F18, F23 |
| L9 | How do sports apps draw height lines? Free typefaces with a warm, natural character that also have Hindi letters, one for titles and one for text | part 11 |

## 14. The user's own words

| # | Asked | Answer |
| --- | --- | --- |
| U01 | (first message) | "I want to create a dating app for people who love trekking. They like each other and chat." |
| U02 | Batch 1: These parts are usual. First version, later, or no? (20 lines, 16 ticked) | Kept the ticked ones. "No video calls. No comments on photos, people get nasty. Never the exact place. Voice later. Who liked you: later, maybe paid." |
| U03 | Batch 1: Where does it start, and in which languages? | "Start with Pune and Mumbai. English, and Hindi also." |
| U04 | Batch 1: What do trekkers miss in the dating apps they use now? | "On normal apps you can't see if the person can really walk. I went with someone who gave up after one hour." |
| U05 | Batch 1: After two people like each other, who may write first? | "Both. Nobody before the match." |
| U06 | Batch 2: Is it free, or does somebody pay? | "Free for now. Later maybe a paid plan." |
| U07 | Batch 2: How do two people get from the chat to their first trek? | "They plan it in the chat. And share it with a friend, for safety." |
| U08 | Batch 2: What counts more when we suggest people: the same level, or living close by? | "Same level first, then close by." |
| U09 | The optional last one, because two wishes did not fit: You want to see who is near, and never the exact place. Shall we say only "about 10 km away"? | "Yes, rough is fine." |
| U10 | Look: four styles as pictures | "Warm and natural" |
| U11 | Look: four sets of colours, each on the picture of the main screen | "Pine and clay" |
| U12 | Look: one person at a time, a list, or a map of treks? | "One at a time, big photo" |
| U13 | Look: an app you like, and what about it? | "Strava, how the walks are shown. It should not look like Tinder." |
