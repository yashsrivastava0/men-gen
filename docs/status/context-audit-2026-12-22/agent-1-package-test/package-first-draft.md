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
| How many apps | One. The small team that checks reports uses the same app with its own start screen (*guess*) |
| Size | 25 features, 28 screens: medium |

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
| Who | has a finished profile | signed up, profile not finished | one to three people who check reports |
| Wants | meet somebody who walks like them | get in quickly | see quickly what is wrong and act |
| Signs in with | phone number and code (F01) | the same | the same; the number is marked as team beforehand |
| First screen | S09 Discover | the first unfinished step, S04 to S08 | S27 Reports |
| May see | suggested people, own matches, chats and plans | only the own unfinished profile | reported people, the reported chat, earlier reports |
| May change | own profile, own plans, own settings | own profile | hide, warn or remove a reported person |
| May never see | who liked them before a match; anybody's exact place; that somebody passed, unmatched, blocked or reported them | other people | chats that were not reported |

A fourth person appears without an account: **the trusted friend**, who opens the link of a shared plan in a browser and sees only that plan (F19).

## 4. All features of the first version

Written per feature: where it starts, what one sees and does, what follows, what the other side notices, what if, what is not part of it, and when it is done.

### Getting in

**F01 Sign up with a phone code** · new member · S01, S02, S03 · *usual*
Sees one field for the number with +91 set, then six boxes for the code. Enters both; the code is read from the message by itself where the phone allows it. Then: a new number goes to S04, a known one to the first screen.
Rules: R02, R03. What if: the code does not come, a new one after 30 seconds; wrong code, say how many tries are left; no internet, keep the number and say so.
Not part of it: email, password, Google or Apple sign-in. Done when a new number reaches S04 in under a minute.

**F02 Adults only** · new member · S04 · *usual*
Asks for the birth date once, with the reason "Ridgeline is for adults. Others see only your age." Then: 18 or older goes on; younger sees a friendly full stop, and this number cannot try again until the birthday.
Rules: R01. What if: a date typed by mistake, shown again as "You are 27, right?" before it is kept; afterwards only the team can change it. Not part of it: checking a document. Done when nobody under 18 gets to S05.

**F03 First profile, step by step** · new member · S04 to S08 · *usual*
Five short steps with a line that shows how far one is: birth date, name and photos, my trekking, who I want to meet, where I am. Each step is kept at once. Then: S09 with the first suggestion.
Rules: R04, R05, R06. What if: the app is closed in the middle, it opens at the same step; somebody wants to skip, only the free text "about me" can be skipped. Done when a person who has photos ready is through in about three minutes.

**F04 Sign in again, also on a new phone** · member, team · S01, S02, S03 · *usual*
The same number and code bring back everything: profile, matches, chats, plans. What if: the number has changed, S26 explains how to reach the team. Signing in on a second phone signs out the first (*guess*). Done when all chats are there after changing the phone.

### My profile

**F05 My photos** · member · S05, S21 · *usual*
Two to six photos; the first is the main one. Adds from the phone or camera, changes the order by dragging, removes. The app suggests: "One photo outdoors works best here." Then others see the new order at once.
Rules: R05. What if: a photo is too large, it is made smaller by the app; loading fails, the place shows "try again" and the others stay; the last two cannot be removed, only replaced. Not part of it: filters, video. Done when the order in S21 is the order in S10.

**F06 Trek level and treks done** · member · S06, S09, S10, S21 · U04
Picks one of four levels, each explained in hours and climb (R06), and may add treks done in the last 12 months from the list (T4). Others see the level as a word and a small mountain line, and "9 treks this year".
Rules: R06. What if: level and treks do not fit (Very hard, nothing done), the app asks once "Sure?" and accepts the answer. Not part of it: proof by GPS, connection to a sports app (later). Done when the level is visible on S09 without touching anything.

**F07 My planned treks** · member · S18, S19, S10 · U07, *usual* for the niche
Adds a trek from the list and a weekend. It appears on the profile: "Next: Rajgad, 9 or 10 January". It is an invitation to talk, not a booking.
Rules: R15. What if: the trek is not in the list, it can be typed by name; the weekend is over, it disappears from the profile and counts under "done" after one question. Not part of it: joining somebody's trek with one touch, groups. Done when it is on S10 for others right after saving.

**F08 What I am looking for** · member · S07, S10, S21 · *usual*
Chooses: I am (woman, man, other); I want to meet (women, men, everybody); and one of three: a relationship, something easy, first a trekking partner. The third is shown on the profile, the second is not. Rules: R08. Done when nobody is suggested who does not fit both ways.

### Finding people

**F09 Suggested people** · member · S09, S10 · U12, *usual*
One person at a time with a large photo, first name, age, level, next planned trek, rough distance. A touch opens the full profile S10.
Rules: R07, R08, R09, R10. What if: nobody is left, S09 says so and offers wider filters or "tell me when somebody new is here"; no internet, the last loaded people stay visible with a note; the person was removed meanwhile, the next one comes without a word. Done when the first five people have the same level if five such people exist.

**F10 Like or pass** · member · S09, S10 · U01
Decides with a button, "Like" or "Not now"; a gesture is allowed as well, never alone. Then the next person comes. If the other one had already liked: F12 at once.
Rules: R10, R11, R12. The other side notices nothing until both like each other; a "Not now" is never told. What if: pressed twice, counts once; limit of the day reached, "More from midnight. Look at your matches?"; no internet, the like is kept and sent later. Not part of it: comments, a stronger like, seeing who liked me, taking back (later). Done when A likes B, who had liked A, and both have a match within a few seconds.

**F11 Filters** · member · S11 · U08
Age (18 to 60 and more), distance (5 to 100 km), level (same, one apart, all). Shows how many people fit before closing: "about 40 people". Starts with: own age plus and minus 5, 50 km, one apart (*guess*).
What if: nobody fits, says which of the three costs most. Done when S09 shows only people who fit.

### Between two people

**F12 Match** · both members · S12, S13 · U01
The one festive moment of the app: both photos, both levels, and a first thing in common ("You both planned Rajgad"). Buttons: "Say hello" (S14) and "Keep looking" (S09). Whoever is not in the app gets M1.
Rules: R12. What if: the match happens while one is offline, S12 appears at the next opening, once. Done when it is seen exactly once by each.

**F13 Matches and chats** · member · S13 · *usual*
On top new matches without a message, below the chats, newest first: photo, name, last line, time, a mark for unread, and a small mountain when a trek is planned.
What if: no match yet, S13 explains in one sentence how it works and leads to S09. Done when a new message moves the chat to the top at once.

**F14 Chat** · both members · S14 · U01, U05
Text only. One sees what was sent and what was read. An empty chat offers two or three openings made from both profiles ("Which part of Rajgad did you like best?"); they are put into the field, never sent by themselves.
Rules: R13, R14. The other side gets M2. What if: no internet, the message waits with "not sent yet" and goes later by itself; the other one unmatched while I write, "This chat is closed" and my text is not lost until I leave. Not part of it: pictures, voice, links that open by themselves, deleting on the other phone. Done when a message appears on the other phone within a few seconds.

### Trekking together

**F15 Plan a trek** · both members · S14, S15, S16, S18 · U07
From the chat: pick a trek from the list, a day, a meeting time, a meeting point in words, and a line of text. It appears in the chat as a card: "Rajgad, Saturday 9 January, 6:00, Pune station gate 2". The other one answers: "I'm in", "Other day" or "Not this time".
Rules: R16, R17. Messages: M3, M4, M5. What if: both suggest at the same time, the first counts and the second becomes an "other day"; the plan is changed after a yes, the other one must say yes again; one of them unmatches or blocks, the plan is cancelled and everybody it was shared with sees "cancelled"; the level of the trek is above the level of one of them, a calm hint. Not part of it: booking, paying, route on a map, groups. Done when both see the same trek, day and state.

### Safety

**F16 Unmatch** · member · S14, S10 · *usual*
Menu in the chat, one question before it happens. The chat disappears for both; the other one is not told and does not see me again. Open plans are cancelled. Cannot be taken back.

**F17 Block** · member · S10, S14, S23, S24 · *usual*
Works without a match. Nobody of the two sees the other any more, anywhere. Rules: R18. Can be taken back in S23; an old match does not return.

**F18 Report** · member · S24, from S10 and S14 · *usual*
Reason from a list (fake profile, rude or threatening, under 18, behaved badly on a trek, something else), a line of text if wanted. Offers to block at the same time, already ticked. Ends with "Thank you. We look at it within 24 hours."
Rules: R19, R24. The reported person is not told who it was. What if: reported from a chat, the last 50 messages go with it, and the screen says so. Done when it is in S27 within a minute.

**F19 Share the plan with somebody I trust** · member · S17, S16 · U07
After an agreed plan the app asks: "Tell a friend?" Makes a link and opens the phone's own share window. The friend sees in the browser: my first name, the first name and main photo of the other one, trek, day, meeting time and point, and the time I expect to be back.
Rules: R20. What if: the plan changes, the link always shows the newest state; cancelled, it says so; shared by mistake, "stop sharing" in S16. The other member can see that the plan is shared, not with whom (*guess*). Not part of it: live position, automatic alarm. Done when the link opens on a phone without the app.

### Notices and account

**F20 Notices** · member · S22 and the phone · *usual*
Five kinds, listed in part 8. Asked for permission after the first match, not at the start. Each opens the right place: the chat, the plan, the match. Rules: R23.

**F21 Settings: notices and language** · member · S22 · U03
Switches for new matches, messages and treks; language English or Hindi, changed at once without restarting; hide my profile (F22); links to S23, S26, S25; sign out.

**F22 Hide my profile** · member · S22 · *usual*
One switch. Hidden: not suggested to anybody, own matches and chats go on. S09 then shows "You are hidden" with a button to come back. Rules: R21.

**F23 Delete my account** · member · S25 · *usual, asked for by the stores*
Says in three lines what happens (R22), offers "Hide instead", asks for the reason (may be skipped) and for one confirmation. Afterwards S01 and a last short message on the phone. What if: an agreed trek lies ahead, it says so first; the other one sees "cancelled".

**F24 Help and rules** · everybody · S26 · *usual*
Eight short answers (how suggestions work, levels, reporting, first trek, new number, hiding, deleting, contact), the rules for behaviour in ten sentences, and "Write to us". Can be read without internet.

### Behind the scenes

**F25 The team checks reports** · team · S27, S28 · *guess*
A list, oldest first, three reports on one person together at the top. In S28 the profile, the reason, the reported messages and earlier reports. Four actions: nothing, warn, hide for 7 days, remove. Each needs one line of reason and is kept with name and time. The reported person gets M6 for warn, hide and remove. Rules: R19, R24. Done when a removed person is gone from S09, S13 and all chats of others at once.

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
| Proof that somebody is who they say | not possible now | needs an outside service | report and block | never promise "verified" |
| Real messages and codes in the preview | not possible now | comes with the backend | the code 000000 works in the preview | |

## 6. The main paths

**P1 From the store to the first like** (new member) · S01 → S02 → S03 → S04 → S05 → S06 → S07 → S08 → S09
1. Opens the app, sees in one picture what it is, touches "Start". 2. Number, code. 3. Birth date, confirms the age. 4. First name, two photos. 5. Level, treks done. 6. Who I am, whom I want to meet, what I look for. 7. Allows the place or picks the city. 8. Sees the first person.
What if: under 18, friendly end at S04. Place refused, picks Pune or Mumbai, the distance is counted from the middle of the city. No photos at hand, may leave and is reminded once after a day (M7). Nobody nearby, S09 widens to 100 km and says so.
Done when the first person has the same level or one apart.

**P2 From a like to a talk** (two members) · S09 → S12 → S14
1. A sees B, opens the profile, likes. 2. B had liked A: S12 for A at once, M1 for B. 3. A says hello, B gets M2. 4. B answers.
What if: B has hidden the profile since, the match still counts. B has blocked A, A never sees B at all. Nobody writes for 7 days, both get one reminder with an opening (M7, *guess*).
Done when both see the same chat.

**P3 From the talk to the trek** (two members) · S14 → S15 → S14 → S16 → S17 → S18
1. A touches "Plan a trek", picks Rajgad, Saturday, 6:00, meeting point. 2. The card is in the chat, B gets M3. 3. B says "I'm in", A gets M4. 4. The app asks both: "Tell a friend?" 5. A shares the link. 6. On Friday at 18:00 both get M5. 7. On Sunday the app asks each alone: "Did you go?" Yes adds the trek to "treks done".
What if: B says "Other day", B picks one and A decides. Bad weather, either of them cancels with one line. No network on the hill, S16 with time, point and names opens from the phone.
Done when both and the friend see the same plan.

**P4 Something is wrong** (member) · S14 or S10 → S24 → S13
1. Opens the menu, "Report". 2. Reason, a line, block stays ticked. 3. Sends; back in S13 the chat is gone.
What if: wants only to be left alone, "Unmatch" or "Block" without a report. On a trek without network, the report waits and goes later, and the app says so.
Done when the person is nowhere to be seen any more.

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
| R06 | Levels. **Easy:** up to 3 hours, climb under 300 m. **Moderate:** 3 to 5 hours, 300 to 700 m. **Hard:** 5 to 8 hours, 700 to 1,200 m. **Very hard:** longer, higher, or with a night outside | *guess*, see L2 | S06, S09, S10, S11, S15, S21 |
| R07 | Suggestions: same level first, then one level apart; inside that the nearest first | U08 | S09 |
| R08 | Both must fit: whom I want to meet, age and distance, in both directions | *usual* | S07, S09, S11 |
| R09 | Distance is said only roughly: under 5, about 10, 20, 50 or 100 km. Never a point on a map | U09 | S08, S09, S10 |
| R10 | Never suggested: people I liked, matched, unmatched or blocked, hidden or removed people. Somebody passed may come back after 30 days | *guess* | S09 |
| R11 | 50 likes a day, new at midnight | *guess* | S09, S10 |
| R12 | A match exists when both have liked | U01 | S09, S10, S12 |
| R13 | Nobody can write before a match. After it both can | U05 | S14 |
| R14 | A message has at most 1,000 characters, text only | *guess* | S14 |
| R15 | A planned trek on the profile shows trek and weekend, never time or meeting point. At most 5 at once | *guess* | S10, S19 |
| R16 | A plan lies in the future, at most 90 days ahead. Only treks of one day. One open plan per chat | *guess* | S15 |
| R17 | A plan is: suggested, agreed, cancelled, past. Both can cancel, with one line. A change makes it "suggested" again | *guess* | S14, S16, S18 |
| R18 | A block works both ways and at once. The blocked person is not told | *usual* | S10, S14, S23, S24 |
| R19 | Reported by 3 different members: hidden until the team has looked | *guess* | S24, S27 |
| R20 | A shared link shows only that plan and ends one day after the trek | *guess* | S16, S17 |
| R21 | Hidden: not suggested to anybody. Matches, chats and plans go on | *usual* | S09, S22 |
| R22 | Deleting: gone for all others at once, erased after 30 days. Signing in before that brings the profile back, not the matches | *guess* | S25 |
| R23 | No notices from 22:00 to 7:00, except a change to a trek on the next day | *guess* | S22 |
| R24 | The team answers a report within 24 hours | *guess* | S24, S27 |

## 8. Messages to the phone

| # | When | To | Text (English) | Opens | Can be switched off |
| --- | --- | --- | --- | --- | --- |
| M1 | a match | the one who liked first | "You and Meera like each other" | S12 | yes |
| M2 | a new message, one per chat until it is read | the other one | "Meera: See you at the gate!" | S14 | yes |
| M3 | a trek is suggested, changed or cancelled | the other one | "Arjun suggests Rajgad on Saturday" | S16 | yes, not for cancelled |
| M4 | a plan is agreed | the one who suggested | "Meera is in: Rajgad, Saturday 6:00" | S16 | yes |
| M5 | the evening before the trek, 18:00 | both | "Tomorrow 6:00, Pune station gate 2. Tell a friend?" | S16 | no |
| M6 | the team has decided | the reported person | "Your profile is hidden for 7 days. Why, and what you can do" | S26 | no |
| M7 | one reminder: profile not finished for a day, or a match without a word for 7 days | the member | "Two photos and you are in" | the open step, or S14 | yes |

## 9. What the app must remember

| # | Thing | Details | How many |
| --- | --- | --- | --- |
| T1 | Member | first name, birth date (others see the age), phone (nobody sees it), I am, I want to meet, I look for, about me (300 characters), level, city, rough place, language, state: unfinished, visible, hidden, removed | 500 in the first months, 20,000 later (*guess*) |
| T2 | Photo | belongs to a member, order, picture | 2 to 6 each |
| T3 | Planned trek | member, trek or typed name, weekend | 0 to 5 each |
| T4 | Trek | name, region, level, hours, climb in metres, one picture | about 60 to start, see L3 |
| T5 | Like or pass | who, about whom, which, when | up to 50 likes a day each |
| T6 | Match | the two members, since when, state: open, ended | 0 to 50 each |
| T7 | Message | match, from whom, text, sent, read | up to a few hundred per match |
| T8 | Trek plan | match, trek, day, time, meeting point, line of text, expected back, suggested by, state (R17) | 0 or 1 open per match |
| T9 | Shared link | plan, who shared it, valid until | 0 to 2 per plan |
| T10 | Block | who, whom, when | few |
| T11 | Report | who, about whom, reason, text, messages sent along, state: new, in work, done; action, by whom, reason | a few per week |
| T12 | Treks done | member, trek, month | 0 to 50 each |

**The pretend world for the preview:** 40 members around Pune and Mumbai (all levels, both languages, Indian names), the user is "Meera, 27, Hard"; 6 matches, of which 1 is new and 1 has an agreed trek next Saturday; 4 chats of 5 to 20 messages; 1 person who has already liked Meera, so that the first or second like makes a match; 3 reports for the team.

## 10. Outside services, and without internet

| Service | For | In the preview | See |
| --- | --- | --- | --- |
| Text message with a code | F01 | pretended, code 000000 | L7 |
| Notices to the phone | F20 | pretended inside the app | |
| Place of the phone, only roughly | R09 | real, or the city | |
| The phone's share window | F19 | real | |

**Without internet:** S16 with an agreed plan, S26 and chats already loaded can be read. Messages, likes and reports wait and go later by themselves; one small line says so. Everything else says "You are offline" and offers "Try again".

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

**Where pictures stand:** S01 (a view from a ridge), each member (2 to 6, people outdoors), each trek (one), S12. Until members add their own, free pictures with a licence are used (L6). When a picture is missing: the height line on pine, never a grey figure.

**Words:** warm, short, honest; like a friend who knows the hills. "Trek", not "hike". "Not now", not "reject". Never "hot", "score", "swipe". Buttons say what happens: "Say hello", "Plan a trek", "I'm in". No jokes when something went wrong. Titles in Hindi are written, not translated word by word.

**Must work for:** one hand while standing, sun on the display (strong contrast), large text switched on, cold fingers (large buttons).

## 12. The screens

Four main places at the bottom: **Discover** (S09), **Matches** (S13), **Treks** (S18), **Me** (S20). The team sees one place: **Reports** (S27). "Shows" is in the order of importance. How it is arranged is for the engine to decide.

### Getting in

**S01 Welcome** · everybody signed out · F01, F04
Shows: one large picture, the name, "Find someone who walks like you", button Start, link "I have an account" (same way), language. Goes to S02. Special: a team member or known number lands on their first screen after the code.

**S02 Phone number** · from S01 · F01, F04 · R03
Shows: field with +91, why we ask ("Only for signing in. Nobody sees it."), Send code. The button wakes up at 10 digits. Goes to S03. Special: a number that belongs to a removed person gets "This number cannot be used" and a way to S26.

**S03 Enter the code** · from S02 · F01, F04 · R02
Shows: the number with "change", six boxes, time until a new code. Goes on by itself after the sixth digit: new to S04, unfinished to the open step, member to S09, team to S27. Special: wrong code, expired code, too many tries with the time left.

**S04 Birth date** · step 1 of 5 · F02, F03 · R01
Shows: day, month, year; "Others see only your age"; Next. Asks "You are 27, right?" Special: under 18, the friendly end without a way on.

**S05 Name and photos** · step 2 of 5 · F03, F05 · R04, R05
Shows: first name (2 to 30 letters), six photo places with the first marked "main", a tip, Next (wakes up with name and 2 photos). Special: no permission for photos, explains and opens the phone's settings; a photo still loading does not stop the typing.

**S06 My trekking** · step 3 of 5 · F03, F06 · R04, R06
Shows: four levels, each with hours, climb and a height line; below, treks done in the last 12 months with search; Next. Nothing chosen beforehand. Special: Very hard without any trek asks "Sure?" once.

**S07 Who I want to meet** · step 4 of 5 · F03, F08 · R04, R08
Shows: I am; I want to meet; I look for (three choices with one line each); about me, may stay empty; Next.

**S08 Where I am** · step 5 of 5 · F03 · R04, R09
Shows: why ("We only ever say 'about 10 km away'"), button "Use my place", or choose Pune or Mumbai; Done. Goes to S09. Special: refused by the phone, the choice of the city stays; far from both cities, picks the nearer one and says it starts there first.

### Discover

**S09 Discover** · main place 1 · F06, F09, F10 · R06 to R12, R21
Shows: photo; first name, age; level with height line; next planned trek; rough distance; Not now, Like; a small entry to the filters. Touching the photo opens S10. A mutual like opens S12. Special: loading (the place of the next person, never an empty page); nobody left; limit of the day; hidden; offline.

**S10 Full profile** · from S09, S13, S14, S28 · F05 to F10, F16 to F18 · R06, R09, R11, R12, R15, R18
Shows: all photos; name, age, level; what they look for; planned treks; treks done; about me; rough distance. From S09: Like, Not now. From a chat: "Write". Menu: Report, Block, and Unmatch if matched. Things in common are pointed out ("You have both been to Harishchandragad"). Special: person gone, "This profile is no longer here".

**S11 Filters** · from S09 · F11 · R06, R08
Shows: age from and to, distance, level (same, one apart, all), "about 40 people", Show, Reset. Special: nobody fits, names the filter that costs most.

**S12 It's a match** · from S09, S10, M1 · F12 · R12
Shows: both photos, "You and Arjun", one thing in common, Say hello, Keep looking. Goes to S14 or back to S09. Special: opened later from M1, the same screen; seen once, afterwards the match is in S13.

### Matches and treks

**S13 Matches and chats** · main place 2 · F12, F13 · none
Shows: new matches in a row; chats, newest first, with last line, time, unread, planned trek. Goes to S14. Special: no matches yet; offline with the last known list.

**S14 Chat** · from S13, S12, M2 · F14 to F18 · R13, R14, R17, R18
Shows: name and photo (opens S10), the agreed trek as a line on top, messages with the day between them, field, Send, "Plan a trek". Plan cards stand between the messages with their state and answers. Menu: Unmatch, Block, Report. Special: empty with openings; not sent yet; chat closed; 1,000 characters reached.

**S15 Plan a trek** · from S14, S16 (change) · F15 · R06, R16
Shows: trek (search in the list, own planned treks and common ones first), day, meeting time (starts with 6:00), meeting point, expected back (filled from the hours of the trek), a line of text; Suggest. Goes back to S14 with the card. Special: trek above one's level, a hint; a day in the past or more than 90 days ahead cannot be picked; there is already an open plan, it is opened instead.

**S16 The plan** · from S14, S18, M3, M4, M5 · F15, F19 · R17, R20
Shows: trek with height line, day and time, meeting point, expected back, state, who said what, the hours and climb; Tell a friend; Change; Cancel. Before the answer: I'm in, Other day, Not this time. Shows "shared with a link" and Stop sharing. Special: opens without internet; cancelled, with the line of the other one; past, "Did you go?"

**S17 Tell a friend** · from S16 and after "I'm in" · F19 · R20
Shows: exactly what the friend will see; Share (opens the phone's window); Not now. Special: share window closed without choosing, nothing happens.

**S18 My treks** · main place 3 · F07, F15 · R17
Shows: agreed plans first with the days left, then suggestions waiting for an answer, then my own planned treks; Add. Goes to S16, S19. Special: nothing planned, one sentence and Add; past plans move to "done" after "Did you go?"

**S19 Add a planned trek** · from S18, S21 · F07 · R15
Shows: search in the list, or type a name; weekend; "This is what others see"; Save. Special: already 5, says so and offers to remove one.

### Me

**S20 Me** · main place 4 · F05 to F08 · none
Shows: my profile as others see it, how complete it is, Edit, Settings. Goes to S21, S22. Special: hidden, a line with "Show me again".

**S21 Edit profile** · from S20 · F05 to F08 · R05, R06
Shows: photos, name, level, treks done, what I look for, whom I want to meet, about me, place; each is kept by itself. The birth date is shown with "Write to us to change it". Special: leaving while a photo loads, it goes on.

**S22 Settings** · from S20 · F20 to F23 · R21, R23
Shows: hide my profile; notices (matches, messages, treks); language; blocked people; help and rules; sign out; delete my account. Special: notices switched off in the phone, says so and opens the phone's settings.

**S23 Blocked people** · from S22 · F17 · R18
Shows: name, small photo, since when, Unblock with one question. Special: nobody blocked.

**S24 Report** · from S10, S14 · F17, F18 · R18, R19, R24
Shows: five reasons, a line of text (500 characters), "Also block" already ticked, what is sent along, Send. Goes to "Thank you", then S13 or S09. Special: offline, waits and says so.

**S25 Delete my account** · from S22 · F23 · R22
Shows: what happens in three lines, Hide instead, reason (may be skipped), Delete with a second question. Goes to S01. Special: an agreed trek ahead is named first.

**S26 Help and rules** · from S22, S02, M6 · F24 · none
Shows: eight questions that open, the rules in ten sentences, Write to us. Works without internet.

### Team

**S27 Reports** · first screen of the team · F25 · R19, R24
Shows: people reported by three first, then by age of the report; reason, name, time left of the 24 hours, "Asha is on it". Goes to S28. Special: nothing to do.

**S28 One report** · from S27 · F25 · none
Shows: reason and text, the messages sent along, profile (opens S10), earlier reports and actions; Nothing, Warn, Hide for 7 days, Remove, with a line of reason. Goes back to S27 with the next one. Special: the person has deleted the account meanwhile.

## 13. Guesses, open points, please look up

**We assumed this** (shown to the user before the yes, figures first; one touch changes a line):

1. 50 likes a day. 2. A "Not now" may come back after 30 days. 3. Two photos at least. 4. Four levels with these hours and metres. 5. Suggestions within 50 km at the start. 6. Only treks of one day for a plan. 7. Three reports hide a person until somebody has looked. 8. The team answers within 24 hours. 9. No notices from 22:00 to 7:00. 10. A deleted profile can come back for 30 days. 11. The team works in the same app. 12. The name Ridgeline.

**Open, with a safe answer until somebody decides:** Who is the team at the start? (The user, with their own number.) From which address do we answer "Write to us"? (A stand-in address.) Shall the text for "Write to us" be in Hindi too? (Yes.)

**Please look up** (for agent 2):

| # | Question | Where it helps |
| --- | --- | --- |
| L1 | Three to five similar apps: which features do they all have, what do people complain about? Anything that F09 to F15 miss? | part 4; as an offer to the user |
| L2 | How do trekking sites and clubs in Maharashtra describe difficulty? Do our hours and metres fit? | R06 |
| L3 | About 60 treks around Pune and Mumbai with region, level, hours, climb | T4 |
| L4 | How do good apps show one person at a time without a tilted stack of cards? How do sports apps draw height lines? Describe the layout as a whole and why it works | S09, S10, S16 |
| L5 | How do other apps let people share a plan with a friend? What do they show? | F19, S17 |
| L6 | Free pictures with a licence for apps: people outdoors, ridges, forts of the region | S01, T2, T4 |
| L7 | Codes by text message in India: what does a service need, what does a message cost? | F01 |
| L8 | What do the two app stores ask of dating apps today? | F02, F17, F18, F23 |
| L9 | Free typefaces with a warm, natural character that also have Hindi letters | part 11 |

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
