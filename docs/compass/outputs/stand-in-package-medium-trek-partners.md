# Pagdandi (working name): the complete package

> Every line says where it comes from: U03 = you said it (part 14), usual = apps of this kind do it, guess = we decided and you can change it, open = only you can know. F = feature, R = rule, S = screen, P = path, M = message, T = thing the app keeps, V = outside service, N = not included, L = please look up. Words on buttons and in messages are written here in the language of this document; the app shows them in the languages named in part 1.

## 1. The app

|  |  |
| --- | --- |
| Name | Pagdandi (working name) (*guess*) |
| One sentence | A dating app for adults who love trekking: they look at each other's photos and trekking style, like each other and chat (U02) |
| The problem | People who love trekking rarely meet a partner who shares it, and on usual dating apps they cannot see who really walks (*guess*) |
| What it must achieve | Two trekkers who like each other really start to talk. The figure: 60 of 100 matches have a message from both sides within 7 days (*guess*) |
| Where it starts | Pune and Mumbai in India. Indian time, kilometres and metres, dates as day and month (U09) |
| Languages | English and Hindi (U09) |
| Money | Free. There is no price anywhere in the first version; a paid plan may come later (U07) |
| Devices | Phones, Android and iPhone, held upright (*usual*) |
| How many apps | One app. Trekkers and the people who look after it use the same app; the phone number decides which pages open (*guess*) |
| Size | 20 features, 26 screens: medium |

## 2. The niche

|  |  |
| --- | --- |
| Who exactly | Adults in Pune and Mumbai who go trekking in their free time, beginners and experienced, and look for a partner who likes the same (U02, U09) |
| Their situation | Mostly in the evening on the sofa or in a train, one hand free, 5 to 10 minutes. At the weekend on a hill with weak signal, cold or wet hands and little battery (*guess*) |
| What usual apps do wrong for them | Usual dating apps show a face and a joke. They do not say how far, how fast and how often somebody walks, and they give no easy way from the chat to a first trek (*guess*) |

What follows from it, and would fall away without these people:

1. Level, pace and kinds of trek stand directly under the photo, before any text, because a slow walker and a ridge runner do not suit each other (F04, F05, S06, S08, S09, R05; *guess*).
2. People who share the most kinds of trek come first, not the ones with the most likes (F05, S08, R07; *guess*).
3. A trek can be suggested inside the chat, with trail, day and meeting point, and is answered with yes or no (F10, S13, S14, S15, R19, R20; U01).
4. A trek is shown like a walk in a sports diary: length, climb and hours in large figures (F10, S14, S15, R19; U06).
5. Chats and agreed treks can be read without signal, and what is written on the hill is sent later (F08, F10, S13, S15, R27; *guess*).
6. A person's place is only the name of their city, because strangers may meet far from other people (F03, F07, S08, S09, R10; U01).

## 3. The people

|  | W01 Trekker | W02 Caretaker |
| --- | --- | --- |
| Who | An adult who loves trekking and looks for a partner. Somebody who looks after the app needs a second phone number to be a trekker as well (*guess*) | The owner of the app or a helper who checks reports and answers letters every day. Never a trekker with the same phone number (*guess*) |
| Wants | To find somebody who treks the same way, like each other, chat and perhaps go on a first trek (U02) | To see quickly what is urgent, decide fairly and remove people who harm others (*guess*) |
| Signs in with | With the phone number and a code sent to it (U01) | With a phone number that is on the list of caretakers, and a code sent to it. The list is filled when the app is built, with the numbers the owner names; no page in the app changes it (*guess*) |
| First screen | S08 Trekkers | S24 Reports |
| May see | Photos, first name, age, city, text and trekking style of others who fit; their own matches, chats, treks, reports and letters (*guess*) | Every report with the profile it is about and the part of the chat sent with it, earlier warnings, and all letters (*guess*) |
| May change | Their own profile, their choices, their own likes, chats and treks, and their account (*usual*) | The decision on a report, a warning, the removal of a person, and the answer to a letter (U01) |
| Never sees | Another person's phone number, birth date or exact place, who liked them without a like back, who blocked them and who reported them (*guess*) | Chats nobody has reported, likes, and phone numbers in full; only the last 3 digits are shown (*guess*) |

## 4. All features of the first version

### Getting in

**F01 Join with a phone number** · Trekker, Caretaker · S01, S02, S03 · U01
One gets in with the own phone number and a code that is sent to it. Why: A password is forgotten, and an e-mail address is quickly made up; a phone number keeps most false profiles out (*guess*).
Starts: The button "Start" on S01 (*usual*). One sees and does: On S02 the country code +91 is filled in, and one types the 10 digits of the number. A line says what the number is used for: only to sign in, nobody sees it. "Send code" sends it. On S03 one types the 6 digits; when the phone offers the code by itself, one touch fills it in. The figures are in R01 (*guess*). Then: A new number goes on to S04. A number that has a profile goes to S08, a caretaker's number to S24, a removed number to S23 (*guess*). The other side: Nobody is told that somebody has joined. Others see the person only when the profile is complete (R04) (*usual*).
Rules: R01, R02. What if: The code does not come: after the wait in R01 "Send a new code" becomes strong; only the newest code counts (*guess*); Wrong code: "This code is not right. 4 tries left"; after the last try the waiting time is shown in minutes (*guess*); No internet: S02 reads "No internet. We cannot send a code", and the number stays typed (*guess*); The number was mistyped: S03 shows the number in full with "Change number" (*guess*). Not part of it: No sign-in with a password, an e-mail address or another account (*guess*); No looking around without an account (*guess*). Remembers: T01. Leads to: F02, F16.
Done when: A new number gets a code, and after typing it S04 stands there; the same number signs in the next day without giving the birth date again (*usual*).

**F02 Confirm you are an adult** · Trekker · S04, S26 · U01
Before one sees anybody, one gives the birth date and confirms to be an adult. Why: Children must not get into a dating app, and everybody relies on the age shown (*guess*).
Starts: It opens by itself after the first code (S04) (*usual*). One sees and does: One picks day, month and year; nothing is filled in beforehand. Then the app shows "You are 29. Is this right? You cannot change it later", with "Yes" and "Change". The lowest age is in R03 (*guess*). Then: The age, never the birth date, stands on the profile and grows by itself on the birthday. One goes on to S05 (*guess*). The other side: Others see only the age in years (*usual*).
Rules: R03. What if: Younger than the lowest age: S04 reads "This app is for adults. You can join on [date]", and there is only "Close" (*guess*); The same person tries again with another date: the number stays refused until that day (R03) (*guess*); A wrong year was confirmed: one writes to the caretakers on S21, and they correct it once (*guess*); The app is closed in the middle: the next time it opens here again (*guess*). Not part of it: No check of an identity card (*guess*). Remembers: T01. Needs: F01. Leads to: F03.
Done when: With a birth date 17 years ago nobody gets further; with one 18 years ago to the day S05 opens (*usual*).

**F16 Get back in on another phone** · Trekker, Caretaker · S01, S02, S03, S18 · *guess*
On another phone one types the same number and has everything back. Why: Without it a new phone means a lost profile and lost chats.
Starts: S01 on the new phone, exactly like the first time. For a new number a trekker touches "Change my number" on S18 (*usual*). One sees and does: Same number: number, code, done. New number: on S18 one touches "Change my number", types the new one on S02 and the code sent to it on S03. Then: Profile, likes, matches, chats and treks are there. The old phone shows S01 with "You have signed in on another phone". After a change of number S18 shows the new one. The other side: The matches notice nothing (*usual*).
Rules: R01, R02, R34. What if: The new number already has an account: "This number is already in use", and nothing changes; The old number no longer works and one is signed out: on S03 "I cannot get the code" shows how to reach the caretakers: [contact address]. They cannot move the account to another number; one joins anew with the new number (*open*); Messages that were waiting for internet on the old phone and were never sent are lost; the old phone says so before it signs out. Not part of it: No use on two phones at the same time. Remembers: T01. Needs: F01.
Done when: After signing in on a second phone the last chat stands there word for word, and the first phone shows S01 (*usual*).

### My trekking profile

**F03 Show photos and a few lines** · Trekker · S05, S17, S09, S08 · U01, U08
One shows photos, first name, age, city and a short text, and others see them (U01). Why: Without faces and a few own words nobody can say whether they like somebody (*guess*).
Starts: While joining it opens after the birth date (S05); later by "Change photos and words" on S17 (*usual*). One sees and does: One adds photos from the phone or takes one, drags them into order (the first is the large one), and types the first name. One picks the city, Pune or Mumbai, picks woman, man or another gender, and may write a short text. The text field starts empty with the hint "What do you love about being on a hill?". The limits are in R04 (*guess*). Then: The profile looks on S17 just as others see it. While joining one goes on to S06. A change counts at once (*guess*). The other side: Others see the photos, first name, age, city and text on S08 and S09. Nobody is told about a change (*guess*).
Rules: R04, R10. What if: Only one photo so far: the button ("Go on" while joining, "Save" later) stays pale and it reads "One more photo, please" (*guess*); The phone does not allow the app to see the photos: "Pagdandi may not see your photos" with a button to the phone's settings; taking a new photo still works when the camera is allowed (*guess*); No internet while a photo is being added: it stands there half pale with "Try again"; the others are kept (*guess*); Somebody deletes a photo when only two are left: it cannot be deleted, only replaced (*guess*). Not part of it: No comments and no hearts on single photos (U01); No sign that photos have been checked (U01); No last name, no job, no school (*guess*). Remembers: T02. Needs: F02. Leads to: F04, F05.
Done when: A profile with two photos, name, gender and city can be saved, and another phone shows exactly the same (*usual*).

**F04 Tell how you trek** · Trekker · S06, S17, S08, S09 · U01
One says how one treks: level, pace and the kinds of trek one loves. Why: A slow walker and a ridge runner would both be unhappy on the first trek (*guess*).
Starts: While joining it opens after the photos (S06); later by "Change how I trek" on S17 (*usual*). One sees and does: One touches one level: beginner (new, or up to 3 treks), regular (a few each year), experienced (long or steep treks). One touches one pace: slow with many breaks, steady, fast. One touches the kinds one loves: forts, forest, ridges, waterfalls, sunrise, night, monsoon, several days with a camp. Nothing is chosen beforehand. How many of each is in R05 (*guess*). Then: Level, pace and kinds stand directly under the photo on S08 and S09, and they decide the order in which others come (R07) (*guess*). The other side: Others see it from then on. Kinds of trek that both have chosen are shown stronger on their S09 (*usual*).
Rules: R05, R07. What if: Somebody has never been on a trek: "Beginner" says "new is fine", and they go on like everybody else (*guess*); Six kinds are touched: the sixth is not taken, and it reads "5 at most. Take one away first" (*guess*); Nothing chosen: "Go on" stays pale and the missing part is marked (*guess*); Somebody claims more than is true: nobody checks it; matches can ask in the chat (*guess*). Not part of it: No list of treks one has done; No reading of walks from other apps (*guess*). Remembers: T02. Needs: F03. Leads to: F05, F07.
Done when: Level, pace and two kinds are chosen, and on another phone they stand under the photo (*usual*).

### Finding each other

**F05 Look through other trekkers** · Trekker · S08, S09, S07 · U01
One sees one trekker after the other, with large photos and trekking style (U01, U05). Why: It is the reason to open the app; without it nobody finds anybody (*guess*).
Starts: S08 opens when one comes into the app, and by "Trekkers" in the bottom row (*usual*). One sees and does: One trekker fills the page: large photo, then first name, age, city, level, pace, kinds of trek. A touch on the photo shows the next photo. A touch on the name opens S09. With "Like" or "Pass" the next one comes. Swiping to the side does nothing (*guess* from U05, U06). Then: The person is decided and does not come again at once (R08). The order is in R07 (*guess*). The other side: The person on the page is not told that somebody has looked at them or passed (*guess*).
Rules: R06, R07, R08, R10, R29. What if: Nobody left: "You have seen everybody who fits today" with a button "Change whom I see", which opens S07; there one can also choose both cities (*guess*); The person has left or paused in that very moment: a like brings "[first name] cannot be seen any more" and the next one comes (*guess*); No internet: the trekkers already loaded, up to 10, can be looked at, but "Like" and "Pass" are pale (*guess*); Somebody passed by mistake: the person comes back after the time in R08 (*guess*). Not part of it: No list of who has liked one; No comments under photos; No distance and no map (*guess* from U01); No throwing of cards to the left and right (*guess* from U06). Remembers: T02, T04. Needs: F03, F04, F07. Leads to: F06.
Done when: With three matching test people S08 shows them one after the other, those with the most shared kinds first (*usual*).

**F06 Like each other** · Trekker · S08, S09, S10, S11 · U02, U01
When both like each other, they are a match and may write (U02). Why: It keeps people from getting messages from somebody they do not want (*guess*).
Starts: The button "Like" on S08 or S09 (*usual*). One sees and does: One touch on "Like". If the other one has liked before, S10 opens at once; if not, the next trekker comes, without any hint (*usual*). Then: A match stands on S11 for both until one of them writes or suggests a trek, then on S12. A like without an answer ends by itself (R08) (*guess*). The other side: The other one hears nothing of a like alone. With the second like they get M01 and see the match on S11 (*guess*).
Rules: R08, R09, R07, R29. What if: Both like in the same second: there is one match, and S10 opens for both (*guess*); The likes of the day are used up: "Like" is pale with "30 likes today. New ones at midnight"; looking and passing go on (*guess*); The other one pauses before liking back: the like waits (R23) (*guess*); No internet: the like is not sent and the person stays on the page (*guess*). Not part of it: No taking back of a like (*guess*); No special or paid likes (U07). Remembers: T04, T05. Needs: F05. Leads to: F08.
Done when: Phone A likes B, nothing happens on B; B likes A, and both have the match (*usual*).

**F07 Choose who you see** · Trekker · S07, S08 · U01
One sets age, distance and whom one wants to meet (*guess* from U01). Why: Without it one sees mostly people who would never fit (*guess*).
Starts: While joining after S06; later by the button at the top right of S08 or "Whom I see" on S17 (*usual*). One sees and does: On S07 one picks women, men, everybody; a youngest and an oldest age with two handles; and only my city or both cities. What is filled in at the start is in R11 and R12. Nothing is filled in for whom one wants to meet (*guess*). Then: S08 begins again with the new choice. People one has already matched with stay (*guess*). The other side: Others do not see the choice. They stop or begin to see one as R06 says (*guess*).
Rules: R06, R11, R12, R10. What if: The choice is so narrow that nobody fits: S07 shows "0 trekkers fit" before saving (*guess*); Nothing chosen for whom to meet: "Go on" stays pale (*guess*); Somebody moves to the other city: the city is changed on S05, and S08 follows (*guess*). Not part of it: No choosing by level or pace (*guess*); No distance in kilometres (*guess*). Remembers: T03. Needs: F03. Leads to: F05.
Done when: With "women, 25 to 32, only my city" nobody else turns up on S08 (*usual*).

### Talking

**F08 Chat** · Trekker · S13, S12, S11 · U02, U01
Two people who have liked each other write to each other (*guess* from U02). Why: Without it a match would be a dead end (*guess*).
Starts: "Say hello" on S10, a match on S11, a chat on S12, or a touch on M01 or M02 (*usual*). One sees and does: One types into the line at the bottom of S13 and touches the arrow. The limits are in R13. In an empty chat three first sentences stand ready, made from what both love, for example "You love forts too. Which one was your best?"; a touch puts it into the line, and one can change it before sending (*guess*). Then: The message stands on the right with its time and one tick for sent, two for read. The chat moves to the top of S12; a new match leaves S11 with its first message (*guess*). The other side: The other one gets M02, sees the number beside Chats in the bottom row, and reads the message on the left side of S13. They see that one has read theirs. They do not see whether one is typing or online (*guess*).
Rules: R09, R13, R27, R29. What if: No internet: the message stands there with a small clock and is sent by itself later (R27); the order stays the order in which it was written (*guess*); The match was ended while one was typing: the line is gone and it reads "This match has ended"; what was not sent is deleted (*guess*); The other one never answers: nothing happens, the match stays; one can end it (*guess*); Too long: from 450 letters on the letters left are shown, and at 500 no more can be typed (*guess*). Not part of it: No photos in the chat (U01); No video calls (U01); No voice messages in the first version (U01); No chats with more than two people (*guess*). Remembers: T06, T05. Needs: F06. Leads to: F10.
Done when: Phone A writes, phone B shows it within 5 seconds, and A sees two ticks after B has opened the chat (*usual*).

**F09 End a match** · Trekker · S13, S12, S11 · U01
One ends a match, and the chat closes for both. Why: Without it people simply stop answering, and the list fills with chats that are over (*guess*).
Starts: Three dots at the top right of S13, or holding a finger on a line on S11 or S12, then "End match" (*usual*). One sees and does: The app asks "End the match with [first name]? The chat is gone for both, and you will not see each other again." with "End it" and "Back" (*guess*). Then: The chat is gone from the own S12 at once. What it means for both is in R14 (*guess*). The other side: The other one gets no message on the phone. On S12 the line of the chat reads "This match has ended", without the name of who ended it (*guess*).
Rules: R14, R32. What if: There is an agreed trek: the question adds "Your trek on [day] will be called off", and the other one gets M06 (*guess*); Both end it at the same moment: it is gone for both, and neither sees the line (*guess*); No internet: "No internet. The match has not ended yet" (*guess*); Somebody ended it by mistake: it cannot be brought back (*guess*); Nobody has written yet: the match leaves S11 for both at once, and the other one finds the line "This match has ended" on S12 (*guess*). Not part of it: No question for the reason and no reason shown to the other (*guess*). Remembers: T05, T06, T07. Needs: F06.
Done when: Phone A ends the match; the chat is gone on A, and on B the line reads "This match has ended" (*usual*).

### Going on a trek together

**F10 Suggest a trek in the chat** · Trekker · S13, S14, S15, S11, S12 · U01
One match suggests a trek to the other in the chat, with trail, day and meeting point, and the other says yes or no. Why: Without it the two write for weeks and never fix a day, or agree so loosely that one of them stands at the wrong place (*guess*).
Starts: The button "Suggest a trek" above the writing line on S13. It is there from the first moment of a match (*guess*). One sees and does: On S14 one types the trail name, picks the day in a calendar and the time (filled in: 6:00), and types the meeting point. Length, climb and hours are three number fields that may stay empty. The limits are in R19. "Send" is pale until trail, day, time and meeting point are filled in. After sending, a trek card stands in the chat on S13; if nobody has written yet, the match moves from S11 to S12 now. The other person touches the card, reads everything on S15 and touches "Yes, I am coming" or "No" (*guess*). Then: After a yes the card in the chat turns green and reads "Agreed". After a no it turns grey and reads "Not this time", and either of the two can suggest a new trek at once. The day after the trek the card reads "Over" (*guess*). The other side: The match gets M03 and sees the card in S13. The one who suggested gets M04 or M05. Nobody outside the two ever sees the trek (*guess*).
Rules: R19, R20, R21, R27, R32. What if: The other never answers: the trek ends by itself at the time in R21, the one who suggested it gets M08, and a new one can be suggested (*guess*); Both send at the same moment: R20 decides. The second one reads "[first name] was faster. Look at this suggestion first" and lands on S15; what they had typed stays on S14 (*guess*); No internet while sending: the trek is not sent, S14 keeps everything typed and reads "No internet. Your trek is not sent yet" with a button "Try again" (*guess*); One of the two wants another day after a yes: the trek is called off (F17) and a new one is suggested. The agreed trek is never changed quietly (*guess*). Not part of it: No list of trails to pick from; the name is typed (*guess*); No map and no pin; the meeting point is words only (*guess* from U01); No treks with more than these two people (*guess* from U01). Remembers: T07, T05. Needs: F08. Leads to: F17.
Done when: On phone A a trek for next Saturday is sent; on phone B M03 comes, the card opens S15, and after "Yes, I am coming" both phones show "Agreed" on the card (*usual*).

**F17 Take back a trek** · Trekker · S15, S13 · *guess*
Either of the two can call off a trek: the one who suggested it before the answer, and both of them after a yes. Why: Without it somebody gets up at four in the morning and waits alone at the meeting point.
Starts: The button "Take back" (not yet answered) or "Call off" (agreed) at the bottom of S15 (*usual*). One sees and does: After a touch the app asks: "Call off this trek? [first name] is told at once." One can add a line (R22), for example the reason. Then "Yes, call it off" or "Keep it". Then: The card in the chat and S15 read "Taken back" or "Called off by [first name]", with the line that was added. A new trek can be suggested at once. The match and the chat stay as they are. The other side: The other one gets M06 at once, at night only as R28 allows, and sees the added line on S15.
Rules: R22, R28, R32. What if: No internet: calling off does not work. S15 reads "No internet. [first name] does not know yet. Please try again or call off later", and the trek stays agreed; The starting time has passed: the button is gone, and S15 reads "This trek has started"; Both call it off at the same moment: the first one counts, and the second reads that it is already called off; The other one says yes in the same moment as it is taken back: what arrives first counts; if the yes was first, the app asks once more whether to call off the agreed trek. Not part of it: No changing of an agreed trek; one calls it off and suggests a new one; No mark on the profile for people who call off often. Remembers: T07. Needs: F10. Leads to: F10.
Done when: An agreed trek is called off on phone A; phone B gets M06 within a minute and S15 shows "Called off" with the added line (*usual*).

### Feeling safe

**F11 Block a person** · Trekker · S09, S13, S16, S19 · U01
One blocks a person, and from then on neither sees the other or can write. Why: When somebody gets nasty it has to stop at once, not after a caretaker has read it (*guess*).
Starts: Three dots at the top right of S09 or S13, then "Block". It is also a switch on S16 (*usual*). One sees and does: The app asks "Block [first name]? You will not see each other any more" with "Block" and "Back". One touch on "Block" is enough; no reason is asked for (*usual*). Then: What a block does is in R15. The person stands on S19 from then on (*guess*). The other side: The other person gets no message on the phone. If there was a match, they read the same line as after any ended match; if there was none, they simply never see one again (*guess*).
Rules: R15, R14, R06, R32, R27. What if: Both block each other: both blocks count, and they see each other again only when both have unblocked (*guess*); There is an agreed trek: before blocking it reads "Your trek on [day] will be called off", and the other one is told that it is off (*guess*); No internet: the person disappears from the own phone at once and the block is sent when the internet is back; until then messages may still arrive at the app but are not shown (*guess*); The other person writes in that very moment: the message is not delivered (*guess*). Not part of it: No blocking by phone number or from the contacts of the phone (*guess*); No sign to the other person that they are blocked (*guess*). Remembers: T08, T05. Leads to: F18.
Done when: Phone A blocks B; B is gone from S08, S11 and S12 of A, and B can no longer open the chat (*usual*).

**F12 Report a person** · Trekker · S16, S22, S09, S13, S12, S19 · U01
One tells the caretakers what a person has done, and somebody looks at it. Why: A block protects only one person; a report protects all the others too (*guess*).
Starts: Three dots at the top right of S09 or S13, then "Report" (*usual*). One sees and does: On S16 one picks one reason: nasty or insulting, false photos or false person, younger than 18, wants money, danger or threat. One can add a text (R16). The switch "Block this person too" is on; what stays when one turns it off is in R17. Then "Send" (*guess*). Then: The report stands on S22 with "We are looking at it". What becomes of it is in R17 and R18 (*guess*). The other side: Caretakers get M13. The reported person hears nothing until a caretaker warns or removes them, and never learns who it was (*guess*).
Rules: R16, R17, R18, R31, R14, R27. What if: The same person is reported again by the same one: the new text is added to the open report (*guess*); The reason is danger: after sending, "Are you in danger now? Call 112" stands there with a button to call (*guess*); No internet: the report waits on the phone and is sent by itself; S22 shows "Waiting for internet" (*guess*); The other one ended the match before: from the line "This match has ended" in Chats one can still report (*guess*). Not part of it: No reporting of a single message; the last part of the chat goes along by itself (*guess*); No photos can be added. Remembers: T09. Needs: F15. Leads to: F11, F15.
Done when: A report from phone A stands on S24, and S22 on phone A shows it with "We are looking at it" (*usual*).

**F18 See and unblock blocked people** · Trekker · S19 · *guess*
One sees everybody one has blocked and can unblock them. Why: A touch in anger or by mistake would last for ever.
Starts: "Blocked people" on S18 (*usual*). One sees and does: One touches "Unblock" beside a name. The app asks "Unblock [first name]? You may see each other again among the trekkers" (*usual*). Then: The person leaves the list. What comes back and what does not is in R15. The other side: The other person is not told (*usual*).
Rules: R15. What if: The blocked person has left or been removed: the line reads "No longer here" and can only be taken off the list; The person was reported as well: they can be unblocked, and the report goes on; No internet: "Unblock" is pale. Not part of it: No short text why one has blocked somebody. Remembers: T08. Needs: F11. Leads to: F05.
Done when: After unblocking, both can turn up on S08 of the other again, and the old chat is not there (*usual*).

### Messages and account

**F13 Get told about new matches and chats** · Trekker · S18, S13, S08, S09 · U01
The phone tells people about new matches, chats and treks while the app is closed. Why: A match is forgotten when nobody hears of it, and the talk never begins (*guess*).
Starts: The first time the phone asks for permission is right after the first like, on S08 or S09. The switches are on S18 (*guess*). One sees and does: After the first like a sentence explains: "May we tell you when somebody you like likes you back?" With "Yes" the phone's own question comes. Later one turns three switches on or off: New matches, Chats, Treks. All three are on at the start (*guess*). Then: The messages M01 to M08 come to the phone. A touch opens the page that stands in the message (*guess*). The other side: The other person does not see whether somebody has messages turned on (*usual*).
Rules: R28. What if: The app is open: no message comes to the phone. The number on Chats or Matches in the bottom row goes up; in the open chat the message simply appears (*guess*); Several messages from the same chat: only the newest stands on the phone, with their number, for example "3 messages" (*guess*); Permission was refused: everything works, and S18 says how to allow it (*guess*); The message is touched too late, and the match or trek is over: the page opens and says that it has ended (*guess*). Not part of it: No message that somebody has liked one without a like back; No reminders like "You have not been here for long" (*guess*). Remembers: T12. Needs: F06, F08. Leads to: F08.
Done when: Phone A is closed, phone B writes, and within a minute M02 stands on phone A; with the switch Chats off nothing comes (*usual*).

**F14 Pause or delete my account** · Trekker · S20, S18, S01 · U01
One hides for a while, or deletes the account and everything in it. Why: Somebody who has met a person wants to be left alone, but does not want to lose the chat. And whoever leaves wants to be sure that nothing stays (*guess*).
Starts: "Pause or leave" on S18 (*usual*). One sees and does: On S20 a switch "Hide me" starts and ends the pause. Under it stands "Delete my account". It says what will be gone, asks for the word DELETE to be typed, and then deletes (*guess*). Then: Pause: R23. Leaving: R24; one is signed out and S01 reads "Your account is being deleted. You can come back until [date]" (*guess*). The other side: Pause: matches notice nothing. Leaving: matches read "This match has ended" (R14) and are not told why; an agreed trek is called off and the other one gets M06 (*guess*).
Rules: R23, R24, R06. What if: Somebody pauses with an agreed trek: the trek stays, and S20 says so (*guess*); Somebody comes back within the time: profile and choices are there, the matches are not (*guess*); Somebody who has been reported leaves: the report is still decided, and the number stays blocked if the decision is to remove (*guess*); No internet: neither works, and S20 says that nothing has changed (*guess*). Not part of it: No end date for a pause (*guess*); No file with the own data to take along from the app (*guess*). Remembers: T01. Needs: F01.
Done when: With the switch on, a new person on another phone does not find the profile; after deleting, signing in after 31 days begins with the birth date (*usual*).

**F19 Choose the language** · Trekker, Caretaker · S01, S18 · *guess*
One uses the whole app in English or in Hindi and can change it at any time (U09). Why: Somebody who cannot read the first page well is gone at once.
Starts: On S01 before joining, later on S18 (*usual*). One sees and does: One touches "English" or "हिन्दी". The first choice follows the phone (R30) (*usual*). Then: Every page, button and phone message is in that language at once. Level, pace and kinds of trek are translated too. The other side: Others notice nothing. What one writes oneself stays as it was written.
Rules: R30. What if: Two matches use different languages: each sees the app in the own language and the messages as they were written; The phone uses a third language: English is chosen. Not part of it: No translating of chats. Remembers: T01.
Done when: One touch on "हिन्दी" changes S01 without closing the app, and M02 comes in Hindi (*usual*).

**F20 Write to the caretakers** · Trekker, Caretaker · S21, S23, S26 · *guess*
One writes a letter to the caretakers and reads the answer in the app. Why: Without it a wrong removal could never be put right, and people with a problem would be alone.
Starts: "Write to us" on S21; for a removed person the field on S23 (*usual*). One sees and does: One picks what it is about (my account, a person, something does not work, something else), writes 10 to 1,000 letters and touches "Send". A caretaker reads it on S26 and answers with up to 1,000 letters. Then: The letter stands on S21 with "Open", later with the answer below it. The time for the answer is in R26. The other side: Caretakers get M15 and see the letter on S26. The writer gets M12 and reads the answer on S21, a removed person on S23.
Rules: R26, R33, R27. What if: A second letter while one is open: it is added to the open one; No internet: the letter stays typed, with "Not sent yet. Try again"; A removed person has written their one letter: the field is gone, and the letter and its state stand there; The caretaker finds that the removal was wrong: with "Open the account again" on S26 the person is active again and gets M16. Not part of it: No calling and no chat with the caretakers. Remembers: T10. Needs: F01. Leads to: F15.
Done when: A letter from phone A stands on S26, the answer stands on S21 of phone A, and M12 has come (*usual*).

### Looking after the app

**F15 Check reports and remove people** · Caretaker · S24, S25, S26, S23 · U01
Caretakers see each report and decide what happens to the person. Why: Without somebody who decides, a report is only a button, and nasty people stay (*guess*).
Starts: S24 opens when a caretaker signs in; M13 leads straight to S25 (*usual*). One sees and does: One touches the top report. S25 shows every open report about this person with its reason, text and chat, then the reported profile and earlier warnings. One touches one of the decisions in R25. A warning and a removal need 10 to 300 letters that the person will read; "nothing wrong" needs none (*guess*). Then: The report leaves the open list and stands under "Decided". A warned person stays in, a removed one is out at once (R26) (*guess*). The other side: The one who reported gets M09 and reads the answer in R31. A warned person gets M10 and reads the text on S21. A removed one gets M11 and reads it on S23. Matches of a removed person read "This match has ended". With "nothing wrong" the reported person hears nothing (*guess*).
Rules: R16, R17, R18, R25, R26, R31, R33, R28. What if: Two caretakers open the same report: the second one sees "[name] is reading this" and can only read (*guess*); Several people report the same person: the reports stand together as one line with their number and are decided together (*guess*); The reported person has left meanwhile: the report can still be decided (*guess*); No internet while deciding: nothing has been decided, and S25 says so (*guess*). Not part of it: No reading of chats that nobody has reported (*guess*); No automatic removal by counting reports (*guess*). Remembers: T09, T11, T01. Needs: F12. Leads to: F20.
Done when: A report from phone A stands at the top of S24; after "remove" phone B shows S23 and phone A has M09 (*usual*).

## 5. Not included

| # | What | Kind | Why | Instead | What falls away with it |
| --- | --- | --- | --- | --- | --- |
| N01 | List treks you have done | later | (U01) | They write about past treks in their short text or in the chat. | photo per trek; counting treks |
| N02 | See who liked you | later | (U01) | They learn about a like only when they like the person too. | number of likes received |
| N03 | Send photos in the chat | later | (U01) | They write; photos are on the profile. | camera button in the chat |
| N04 | Share the plan with a friend | later | (U01) | They tell a friend themselves, outside the app. | list of friends |
| N05 | Join a group trek first | offered, not picked | (*usual*) | A trek is always between the two of a match. | group chat; list of treks for everybody |
| N06 | Show that photos are real | later | (U01) | They report a profile whose photos look false. | mark for real photos |
| N07 | Pay for extras | offered, not picked | (*usual*) | Everything in the app is free. | price page; payment |
| N08 | Video calls | **refused** | No video calls (U01) | They write in the chat. | call button; call list |
| N09 | Comments on photos | **refused** | No comments on photos (U01) | Only somebody who is a match can write, and only in the chat. | reactions under photos |
| N10 | The exact place | **refused** | Never the exact place (U01) | A profile shows only the city. | map; distance on a profile |

Areas every app has, and why they are not here:

- Money: not needed (The app is free for now; a paid plan may come later.)

## 6. The main paths

**P01 The first five minutes** (Trekker, *guess*) · S01 → S02 → S03 → S04 → S05 → S06 → S07 → S08
1. She reads what the app is for, leaves the language on English and touches "Start". (S01) 2. She types her phone number and asks for the code. (S02) 3. She types the code that has just come. (S03) 4. She gives her birth date and confirms her age. (S04) 5. She adds two photos, her first name, her city, that she is a woman, and one sentence. (S05) 6. She chooses beginner, steady, and the kinds forest and sunrise. (S06) 7. She chooses whom she wants to meet, the age, and only her city. (S07) 8. The first trekker stands there, large, with level, pace and kinds of trek. She touches "Like". (S08)
What if: The code does not come: she waits for the time in R01 and asks for a new one; She has no good photo at hand: she closes the app, and the next time it opens at the photos again; Nobody fits yet in her city: S08 offers to see both cities.
Done when: She has seen the first trekker, and her own profile can be seen by others, no later than 5 minutes after "Start".

**P02 From a like to a chat** (Trekker, *guess*) · S08 → S09 → S10 → S13
1. He sees Asha and touches her name to read more. (S08) 2. He looks at all photos, sees that both love forts, and touches "Like". (S09) 3. Nothing tells him whether she likes him; the next trekker comes. (S08) 4. Asha sees him the next evening and touches "Like". (S08) 5. Asha sees that both like each other. He gets M01 at the same moment. (S10) 6. He touches the message and writes the first sentence. (S13) 7. Asha gets M02, opens the chat and answers. (S13)
What if: Asha never likes him back: the like ends as R08 says, and nobody is told; Nobody writes: the match stays under Matches on S11; One of them does not want to go on: the match is ended (R14).
Done when: Both have written at least one message.

**P03 From a match to an agreed trek** (Trekker, *guess*) · S11 → S13 → S14 → S15
1. She touches Rohan, a match she has not written to yet. (S11) 2. They write to each other, and she touches "Suggest a trek". (S13) 3. She types the trail, picks Saturday, leaves 6:00, types the meeting point and sends it. (S14) 4. The trek card stands in the chat as suggested. Rohan gets M03. (S13) 5. Rohan reads day, time, meeting point, length, climb and hours, and touches "Yes, I am coming". (S15) 6. The card reads agreed; she gets M04. (S13) 7. On the evening before both get M07 and look at time and meeting point once more. (S15)
What if: Rohan says no: she gets M05 and can suggest another day; Rohan does not answer: the trek ends as R21 says, and she gets M08; Rain is coming: either of them calls it off (R22), and the other one gets M06; No signal at the meeting point: the agreed trek can still be read (R27).
Done when: The trek reads agreed on both phones, and both have had M07.

**P04 Somebody gets nasty** (Trekker, *guess*) · S12 → S13 → S16 → S22
1. She opens the chat with a new message. (S12) 2. The message is an insult. She touches the three dots and "Report". (S13) 3. She chooses the reason, leaves "Block this person too" on and sends it. (S16) 4. The chat is gone. A caretaker gets M13 and decides on S25. (S12) 5. She gets M09, touches it and reads the answer. (S22)
What if: She is in danger: S16 shows the number 112 first; He ended the match before she could report: she reports him from the line "This match has ended" on S12; She blocked somebody by mistake: she unblocks on S19; the old chat stays gone (R15).
Done when: He cannot reach her any more, and she has read an answer within the time in R18.

**P05 A caretaker's morning** (Caretaker, *guess*) · S24 → S25 → S26
1. He opens the app and sees 2 reports and 1 letter; the report with the reason danger is on top. (S24) 2. He reads the reason, the chat sent along and the earlier warnings, writes a short text and removes the person. (S25) 3. The next report is on top. He opens it, too, and decides "nothing wrong". (S24) 4. He opens the letters, reads the one from a removed person and answers it. (S26) 5. It reads that no reports are open. (S24)
What if: He is not sure: he goes back, and the report stays open for another caretaker; He forgets a report: M14 comes 4 hours before the time is over; The letter shows that the removal was wrong: he opens the account again.
Done when: No report and no letter is over its time.

**P06 Changing the profile, getting help, unblocking and leaving** (Trekker, *guess*) · S17 → S05 → S18 → S21 → S19 → S20 → S01
1. He looks at his own profile and touches "Change photos and words". (S17) 2. He puts a new photo in the first place and saves. (S05) 3. He sees the new photo and touches "Settings". (S17) 4. He touches "Help". (S18) 5. He reads the advice for a first trek and goes back. (S21) 6. He touches "Blocked people". (S18) 7. He unblocks somebody he blocked by mistake and goes back. (S19) 8. Months later he has found somebody. He touches "Pause or leave" and first hides himself, later he deletes the account. (S20) 9. Welcome opens and says until which day he can come back. (S01)
What if: He changes his mind: he signs in again within the time in R24, and his profile is back; He deletes the account with an agreed trek: the other person gets M06.
Done when: Nobody finds his profile any more, and after the time in R24 his profile, chats and treks are deleted.

**P07 A removed person writes a letter** (Trekker, *guess*) · S23 → S01 → S02 → S03 → S26
1. He gets M11, touches it and reads why his account is closed. (S23) 2. He closes the page. The next day he tries to join again. (S01) 3. He types his number. (S02) 4. He types the code. (S03) 5. The same page opens again. He writes his letter and sends it. (S23) 6. A caretaker gets M15, reads it and answers. (S26) 7. He gets M12 and reads the answer. (S23)
What if: He waits too long: the field for the letter is gone (R26); He tries with another number: it is a new account; when he is reported again, he is removed again; The caretaker was wrong: the account is open again, because the profile was still kept (R26), and he signs in as before; his matches are gone.
Done when: He has read an answer to his letter.

## 7. Rules and figures

| # | Rule | From | Counts on |
| --- | --- | --- | --- |
| R01 | A code has 6 digits and counts for 10 minutes; a new one can be asked for after 60 seconds, and after 5 wrong tries one waits 30 minutes. (Trekker, Caretaker) | *guess* | F01, F16, S02, S03 |
| R02 | One phone number is one account on one phone; signing in on another phone brings everything back there and signs out the old phone. (Trekker, Caretaker) | *guess* | F01, F16, S02, S03, S18 |
| R03 | Only people who are 18 or older get in; nobody can change the own birth date later, a caretaker can correct it once after a letter, and a younger person's number is refused until the day they turn 18. (Trekker, Caretaker) | *guess* | F02, S04, S26 |
| R04 | A profile is shown only when it has 2 to 6 photos, a first name of 2 to 20 letters, a gender and a city; the short text is free and has at most 300 letters. (Trekker) | *guess* | F03, S05, S08, S17 |
| R05 | Everybody chooses 1 level of 3 (beginner, regular, experienced), 1 pace of 3 (slow, steady, fast) and 1 to 5 kinds of trek of 8; somebody who has never trekked joins as a beginner like everybody else. (Trekker) | *guess* | F04, S06, S09, S17 |
| R06 | Two people see each other only when each fits the other's age, distance and whom-to-meet choice, and neither is blocked, matched, paused, leaving or removed. (Trekker) | *guess* | F05, F07, F11, F14, S07, S08 |
| R07 | Trekkers come in this order: most shared kinds of trek, then same level, then last opened the app; the app never says or hints that somebody has already liked them. (Trekker) | *guess* | F05, F04, F06, S08 |
| R08 | One can give 30 likes a day, counted from midnight; a passed person comes back after 30 days, and a like without a like back ends after 60 days without a word to either side. (Trekker) | *guess* | F05, F06, S08, S09 |
| R09 | A match starts the moment the second like arrives; only then can the two write to each other, and it stays until somebody ends it. (Trekker) | *guess* from U01, U02 | F06, F08, S08, S09, S10, S11, S13 |
| R10 | Of a person's place only the city, Pune or Mumbai, is shown; there is no map, no distance on a profile, and the app never asks the phone where it is. (Trekker) | U01, U09 | F03, F05, F07, S05, S08, S09 |
| R11 | The distance choice has 2 steps: only my city, or both cities (about 150 km apart); a new person starts with only my city. (Trekker) | *guess* | F07, S07 |
| R12 | The age choice goes from 18 to 80 with at least 4 years between lowest and highest; a new person starts with 5 years younger to 5 years older, but never below 18 or above 80. (Trekker) | *guess* | F07, S07 |
| R13 | A chat message is text only, 1 to 500 letters, and cannot be changed or taken back after sending. (Trekker) | *guess* | F08, S13 |
| R14 | Ending a match closes the chat for both at once and for good; the two never see each other again, and the other one reads only "This match has ended" in Chats for 7 days. So long the app keeps the messages, only for a report (R16), and then deletes them. (Trekker) | *guess* | F09, F11, F12, S11, S12, S13 |
| R15 | A block works at once, ends the match and the chat, and looks to the other person exactly like an ended match; unblocking lets the two see each other again in Trekkers, but the old match and chat do not come back. (Trekker) | *guess* | F11, F18, S09, S13, S19 |
| R16 | A report needs 1 of 5 reasons and may have up to 500 letters of text; the last 50 messages of the chat with that person go with it, also when the match has ended and the messages are still kept (R14), and the reported person is not told who reported. (Trekker) | *guess* | F12, F15, S16, S25 |
| R17 | A reported person stays visible to others until a caretaker has decided; the one who reported stops seeing them among the trekkers at once. When "Block this person too" is off, an existing match and its chat stay. (Trekker) | *guess* | F12, F15, S08, S16, S25 |
| R18 | Every report is decided within 24 hours; reports with the reason danger come first, then the oldest first. (Caretaker) | *guess* | F15, F12, S24, S25, S22 |
| R19 | A suggested trek is for 1 day, from tomorrow to 90 days ahead (after 19:00 from the day after tomorrow); it has a trail name of 3 to 60 letters, a time, a meeting point typed in words of 3 to 80 letters, and if known the length from 1 to 60 km, the climb from 0 to 4,000 m and the time on foot from 1 to 24 hours. (Trekker) | *guess* | F10, S14, S15 |
| R20 | A match has at most 1 open or agreed trek at a time; when both send one at the same moment, the first to arrive counts and the other person sees it instead of their own. (Trekker) | *guess* | F10, S13, S14, S15 |
| R21 | A suggested trek can be answered until 20:00 on the day before it; without an answer it ends by itself and the one who suggested it is told. (Trekker) | *guess* | F10, S13, S15 |
| R22 | The one who suggested can take a trek back before the answer; after a yes either of the two can call it off until its starting time, and the other one is told at once; a line of up to 100 letters can go with it. (Trekker) | *guess* | F17, S15 |
| R23 | A pause hides a person from Trekkers at once, and so long the person sees no new trekkers either; it has no end date; matches, chats and treks go on, and likes from before wait until the person is back. (Trekker) | *guess* | F14, S08, S20 |
| R24 | Leaving hides the person and ends all matches and treks at once; everything is deleted after 30 days except what R33 keeps, and signing in within these 30 days brings back the profile but not the matches. (Trekker) | *guess* | F14, S03, S20 |
| R25 | A caretaker chooses 1 of 3 decisions: nothing wrong, warning, or remove; a person with 2 warnings can only be cleared or removed the next time. (Caretaker) | *guess* | F15, S25, S24 |
| R26 | A removed person is out at once, their number cannot join again, and they can write 1 letter within 30 days; letters are answered within 3 days. The profile of a removed person is kept hidden for 40 days, then it is deleted; until then a caretaker can open the account again. (Trekker, Caretaker) | *guess* | F15, F20, S21, S23, S26 |
| R27 | Without internet one can still read the own profile, the last 200 messages of each chat, all agreed treks, the advice for a first trek and the number 112; messages, blocks and reports made then wait and are sent when the internet is back, everything else needs internet. (Trekker) | *guess* | F08, F10, F11, F12, F20, S12, S13, S15, S14, S16, S17, S21 |
| R28 | Between 22:00 and 7:00 the phone stays silent and gets the messages at 7:00, except when a trek within the next 24 hours is called off or when a caretaker gets a report with the reason danger; these two come at once. (Trekker, Caretaker) | *guess* | F13, F17, F15, S18 |
| R29 | Everything in the app is free; no price, plan or payment is shown anywhere. (Trekker) | U07 | F05, F06, F08, S08, S13 |
| R30 | The app starts in the language of the phone when it is English or Hindi, otherwise in English; what people write themselves is not translated. (Trekker, Caretaker) | *guess* | F19, S01, S18 |
| R31 | The reporter is told that the report is decided and reads one of 2 answers: we have acted, or we found nothing against the rules; the exact decision is not named. (Trekker, Caretaker) | *guess* | F12, F15, S22, S25 |
| R32 | When a match ends, by an end, a block, a leaving or a removal, its open or agreed trek is called off at the same moment and the other person is told with M06. (Trekker) | *guess* | F10, F17, F09, F11, S13, S15 |
| R33 | Decided reports, warnings and answered letters are kept for 180 days and then deleted; the numbers of removed people are kept as long as the app exists. (Caretaker) | *guess* | F15, F20, S24, S26 |
| R34 | Without the old phone number an account cannot be moved to another number: whoever asks at the [contact address] is told so and joins anew with the new number. (Trekker) | *guess* | F16, S03 |

## 8. Messages to the phone

| # | When | To | Text | Opens | Switch in the settings | From |
| --- | --- | --- | --- | --- | --- | --- |
| M01 | At the moment the second like arrives. The one who gave it sees S10 instead and gets no message. When the app is open for the other one, S10 opens after the present page is left. | W01 | "You and {first name} like each other. Say hello!" | S13 | New matches | U01 |
| M02 | Within a minute after a chat message arrives. Several from the same chat become one with their number. When this chat is open, no message comes. | W01 | "{first name} has written to you." | S13 | Chats | *guess* from U01 |
| M03 | At the moment a trek is suggested. When the chat is open, the card simply appears. | W01 | "{first name} suggests a trek: {trail}, {day}. Are you coming?" | S15 | Treks | *guess* |
| M04 | At the moment the other one says yes. | W01 | "{first name} is coming: {trail}, {day}, {time}." | S15 | Treks | *guess* |
| M05 | At the moment the other one says no. | W01 | "{first name} cannot come to {trail} on {day}." | S15 | Treks | *guess* |
| M06 | At the moment a suggested trek is taken back or an agreed one is called off, also when it is called off because the match ended. At night as R28 says. | W01 | "{first name} has called off {trail} on {day}." | S15 | always comes | *guess* |
| M07 | At 18:00 on the day before an agreed trek, to both. When the yes comes after 18:00 on that day, right after the yes. | W01 | "Tomorrow: {trail} with {first name}, {time}, {meeting point}." | S15 | Treks | *guess* |
| M08 | When the time to answer is over, to the one who suggested. | W01 | "No answer to your trek {trail} on {day}. It has ended." | S15 | Treks | *guess* |
| M09 | At the moment a caretaker decides, to everybody who reported this person. When the app is open, a dot stands on "Me" in the bottom row until the answer has been read. | W01 | "We have looked at your report. Read our answer." | S22 | always comes | *guess* |
| M10 | At the moment a caretaker gives a warning. When the app is open, the letter opens by itself. | W01 | "You have a warning from Pagdandi. Please read it." | S21 | always comes | *guess* |
| M11 | At the moment a caretaker removes a person. When the app is open, S23 opens by itself. | W01 | "Your account has been closed. Read why." | S23 | always comes | *guess* |
| M12 | At the moment a caretaker answers a letter. When the app is open, a dot stands on "Me" in the bottom row until it has been read. For a removed person it opens S23. | W01 | "We have answered your letter." | S21 | always comes | *guess* |
| M13 | At the moment a report arrives. A further report about the same person brings no second message, unless it is the first one with the reason danger. | W02 | "New report: {reason}." | S25 | New reports | *guess* |
| M14 | When a report has been open for 20 hours. | W02 | "A report has waited for 20 hours. 4 hours are left." | S25 | always comes | *guess* |
| M15 | At the moment a letter arrives. | W02 | "A new letter is waiting for an answer." | S26 | New letters | *guess* |
| M16 | When a removed account is opened again. | W01 | "Your account is open again. Welcome back!" | S01 | always comes | *guess* |

## 9. What the app must remember

| # | Thing | Details | How many |
| --- | --- | --- | --- |
| T01 | Account | Phone number; only the person sees it, caretakers see the last 3 digits; Birth date; nobody else sees it, others see only the age; Language: English or Hindi; Kind of person: trekker or caretaker; Day of joining and day last opened; nobody else sees them; Since when hidden, or until when one can come back | 1 per phone number (*guess*) |
| T02 | Trekking profile | Photos, 2 to 6, in an order; First name, 2 to 20 letters; Age, from the birth date; City: Pune or Mumbai; Woman, man or another gender; Short text, up to 300 letters; Level: beginner, regular, experienced; Pace: slow, steady, fast; Kinds of trek, 1 to 5 of 8: forts, forest, ridges, waterfalls, sunrise, night, monsoon, several days with a camp | 1 per trekker; caretakers have none (*guess*) |
| T03 | Choice of whom to see | Whom: women, men or everybody (women, men and people of another gender); only the person sees it; Youngest and oldest age; only the person sees them; Only my city or both cities; only the person sees it | 1 per trekker (*guess*) |
| T04 | Like | Who likes whom; When it was given; Also a pass is kept, with its day; nobody else ever learns of it | Up to 30 new ones a day per person (*guess*) |
| T05 | Match | The two people; Since when; Who ended it; only the app knows, nobody is told | Any number per person (*guess*) |
| T06 | Chat message | Text, 1 to 500 letters; Who wrote it and when; Only the two of the match see it; caretakers see the last 50 when one of the two reports; how long they are kept after the match has ended stands in R14 | Any number; the last 200 of each chat are kept on the phone (*guess*) |
| T07 | Trek | Trail name, 3 to 60 letters; Day and time; Meeting point in words, 3 to 80 letters; Length in km, climb in m, hours; each may be missing; Who suggested it; The last moment to answer; The line added when it was called off; Only the two of the match see it | 1 open or agreed per match; older ones stay as cards in the chat (*guess*) |
| T08 | Block | Who has blocked whom and when; only the one who blocked sees it | Any number per person (*guess*) |
| T09 | Report | Reason, 1 of 5: nasty or insulting, false photos or person, younger than 18, wants money, danger; Text, up to 500 letters; The last 50 messages of the chat; Who reported whom and when; the reported person never learns who; The decision, its text, the caretaker and the time; the reporter reads only the answer in R31 | 1 open one per person about the same person (*guess*) |
| T10 | Letter | What it is about; Text, 10 to 1,000 letters; Who wrote it and when; The answer, up to 1,000 letters, and its time | 1 open one per person; a removed person has 1 in all (*guess*) |
| T11 | Warning | The caretaker's text, 10 to 300 letters; The day; The report it belongs to; the warned person does not see it | At most 2 per person (*guess*) |
| T12 | Phone message switches | For trekkers: New matches, Chats, Treks; For caretakers: New reports, New letters; All are on at the start; only the person sees them | 1 set per account (*guess*) |

**The life of things.** Every state, who changes it, and what the others see.

| Thing | State | How it gets there | What it means for the others |
| --- | --- | --- | --- |
| Account | being set up | The person has typed the first code but has not finished birth date, photos, trekking style and choice. (*guess*) | Nobody sees them |
|  | active | All four parts are finished, or the person comes back from a pause or from leaving, or a caretaker opens a removed account again. (*guess*) | Others who fit can see and like them |
|  | paused | The person turns on "Hide me"; it ends when they turn it off. (*guess*) | Nobody new sees them; matches can go on writing |
|  | leaving | The person deletes the account; signing in within the time in R24 makes it active again, otherwise everything is deleted. (*guess*) | Their matches read that the match has ended |
|  | removed | A caretaker removes the person. Only a caretaker can open the account again, as long as the profile is kept (R26). (*guess*) | Their matches read that the match has ended and get no message; the message goes to the removed person; M11 |
| Like | waiting | One person touches "Like". (*guess*) | The other one is not told and sees no sign |
|  | both like | The other one likes as well; the match begins. | Both see the match; M01 |
|  | ended | The time in R08 is over, or one of the two blocks, leaves or is removed. (*guess*) | Nobody is told; the two may be shown to each other again if nothing else stands against it |
| Match | new | The second like arrives. (*guess*) | Both see it under Matches and can write; M01 |
|  | writing | The first message or the first trek is sent. | Both see it under Chats; M02 |
|  | ended | One of the two ends it, blocks, leaves or is removed. It cannot come back. (*guess*) | The other one reads "This match has ended" for 7 days and cannot write |
| Chat message | waiting for internet | It is written without internet and goes by itself later. (*guess*) | The other one does not see it yet |
|  | sent | It has reached the app. (*guess*) | The other one sees it; M02 |
|  | read | The other one opens the chat. (*guess*) | The writer sees two ticks |
| Trek | suggested | One of the two sends it. (*guess*) | The other one can say yes or no; the sender can take it back; M03 |
|  | agreed | The other one says yes. (*guess*) | Both can read it, and call it off until the starting time (R22). From then on it can only be read; M04 |
|  | refused | The other one says no. | Both can suggest a new one; M05 |
|  | taken back | The sender takes it back before the answer. (*guess*) | The other one can no longer answer; M06 |
|  | no answer | The time in R21 is over. (*guess*) | Both can suggest a new one; M08 |
|  | called off | Either of the two calls it off after a yes, or the match ends. (*guess*) | Nobody can bring it back; a new one can be suggested while the match lasts; M06 |
|  | over | The day of an agreed trek has passed. (*guess*) | Both can still read it and suggest a new one |
| Block | on | A person touches "Block". (*guess*) | The other one reads that the match has ended, or notices nothing |
|  | taken off | The same person touches "Unblock". (*guess*) | The other one is not told; both can see each other again |
| Report | new | A person sends it. (*guess*) | Caretakers see it on their list; M13 |
|  | being read | A caretaker opens it; it is new again when they go back without deciding, or by itself after 30 minutes without a decision. (*guess*) | Other caretakers can only read it |
|  | decided | A caretaker chooses 1 of 3 decisions. (*guess*) | The reporter reads the answer; M09 |
| Letter | open | A person sends it. (*guess*) | Caretakers see it on their list; M15 |
|  | answered | A caretaker answers. (*guess*) | The writer reads the answer; M12 |
| Warning | not read | A caretaker gives it. (*guess*) | Caretakers see that it has not been read; M10 |
|  | read | The person opens it. (*guess*) | Caretakers see that it has been read |

**The pretend world for the preview:** The preview starts on S01. Any 10 digits and the code 123456 sign one in as Asha, 29, from Pune, regular, steady, who loves forts and sunrise. There are 24 made-up trekkers with first names such as Rohan, Meera, Kabir, Isha, Dev and Tara, 14 in Pune and 10 in Mumbai, of all levels. Asha has 3 matches nobody has written to, 4 chats, 1 agreed trek with Rohan next Saturday, 1 suggested trek from Kabir she has not answered, 1 ended match, 1 blocked person, 1 decided report and 1 answered letter. Three of the 24 have already liked her, so a like brings a match. The pretend people answer a message after 5 seconds and a trek after 10 seconds with yes. The number 9000000002 with the same code opens the caretaker's side with 5 open reports, one of them with danger, and 2 letters. The number 9000000003 opens the closed account. All people, photos and trails are made up (*guess*).

## 10. Outside services, and without internet

| Service | For | Features | In the preview |
| --- | --- | --- | --- |
| V01 Sending text messages with codes | Sends the sign-in code to Indian phone numbers. | F01, F16 | The code is always 123456, and nothing is sent. |
| V02 Messages to the phone | Brings M01 to M16 to Android phones and iPhones while the app is closed. | F13 | The message appears as a band at the top of the screen. |
| V03 A place where photos are kept | Keeps the profile photos and gives them out in small and large sizes. | F03 | A fixed set of made-up portraits is in the app. |

**Without internet:** Works without internet: reading the own profile, the last 200 messages of each chat, agreed treks, the advice for a first trek and the number 112 (*guess*). Waits and goes later by itself: chat messages, blocks and reports (*guess*). Does not work: joining, new trekkers, like and pass, suggesting, answering or calling off a trek, saving the profile, pausing and leaving. It reads "No internet. Please try again later", and what was typed stays (*guess*).

## 11. The look

|  |  |
| --- | --- |
| Style | "Warm and natural" (U03, a wish) |
| Colours | Forest morning (U04, a wish) |
| Main screen | "One at a time, big photo" (U05, a wish) |
| An app the user likes | "Strava, how the walks are shown. It should not look like Tinder." (U06, a wish) |
| The set of colours | ground #F5F7F2, cards #FFFFFF, text #1C2B22, quiet text #566459, main colour #1F6B45, text on the main colour #FFFFFF, second colour #B5471F, text on the second colour #FFFFFF |
| What catches the eye first | On Trekkers the large photo of one person catches the eye, then the first name, then level, pace and kinds of trek on a white band directly under it (U05) |
| Letters | Friendly, slightly round letters that are easy to read in English and Hindi; names and trail names are large, everything else is calm (*guess*) |
| Words | Like a friend on the trail: short, warm, never pushing. Example: "No new matches yet. There are many paths." (*guess*) |
| Where pictures stand | Photos of people stand on Trekkers, One trekker, Matches, Chats and in the chat. Where a photo is missing or still loading stands a soft green shape of hills with the first letter of the name. Welcome shows two people on a mountain path. The kinds of trek have small line drawings (*guess*) |
| Must not look like | It must not look like Tinder: no stack of cards, no throwing to the left and right, no flames, no red and pink (U06); No red hearts everywhere; the like is a plain word on a green button (*guess*); No counters that push, such as how many likes one has received (*guess*) |

## 12. The screens

Main places at the bottom: **Trekkers** (S08), **Matches** (S11), **Chats** (S12), **Me** (S17). "Shows" is in the order of importance. How it is arranged is free.

### Getting in

**S01 Welcome** · from S02, S04, S18, S20, S23, M16 · Trekker, Caretaker · F01, F19, F14, F16 · R30 · *usual*
What is this app, and is it for me? (*guess*).
Shows: One large photo of two people on a mountain path in the morning (*guess*); The name and one sentence: "Meet people who love trekking as much as you do." (*guess*); The two languages side by side: English and हिन्दी; the one of the phone is chosen (*guess* from U09); The button "Start"; In quiet letters: "For adults only. Free." (*guess*); Under "Start" in small letters: "By starting you agree to [terms of the app]" (*open*).
One can: Touch a language: The page changes at once; Touch "Start": The page for the phone number opens, → S02; Touch "[terms of the app]": The text opens over the page and can be closed.
Special: After leaving, signing out or signing in elsewhere, one line at the top says what has happened (*guess*); No internet: the page looks the same; the next page says it (*guess*).

**S02 Phone number** · from S01, S03, S18 · Trekker, Caretaker · F01, F16 · R01, R02 · *usual*
Which number is mine? (*guess*).
Shows: The field for the number, with +91 in front and the number pad open (*guess*); One line: "Only to sign in. Nobody sees your number." (*guess*); The button "Send code".
One can: Type the number and touch "Send code": The code is sent, → S03; Go back while joining or signing in: Welcome opens, → S01; Go back while changing the number: Nothing has changed, Settings open, → S18.
Special: Number too short or too long: "An Indian number has 10 digits" (*guess*); Too many wrong codes before: "Please wait 24 minutes", counting down (*guess*); Changing the number: the title reads "Your new number", and the old one stands above the field (*guess*); No internet: "No internet. We cannot send a code" (*guess*).

**S03 Code** · from S02 · Trekker, Caretaker · F01, F16 · R01, R02, R24, R34 · *usual*
Is this really my number? (*guess*).
Shows: Six boxes for the digits, the number pad open (*guess*); "Sent to +91 [number]" with "Change number" (*guess*); "Send a new code", pale and with the seconds left until it works (*guess*); "I cannot get the code" (*guess*).
One can: Type the last digit of a new number: The birth date is asked, → S04; Type the last digit of a number that is still refused because the person is too young: The page with the date from which one can join opens, → S04; Type the last digit of a known number: The trekkers open, → S08; Type the last digit of a caretaker's number: The reports open, → S24; Type the last digit of a removed number: The reason for the closing opens, → S23; Type the last digit when changing the number: The new number counts, Settings open, → S18; Touch "Change number": One goes back, the number stays typed, → S02; Touch "Send a new code": A new code is sent, the old one no longer counts; Touch "I cannot get the code": A box shows how to reach the caretakers: [contact address].
Special: Wrong code: the boxes empty themselves and the tries left are shown (*guess*); Code too old: "This code has run out" and "Send a new code" is strong (*guess*); Somebody who is leaving signs in within the time in R24: "Welcome back. Do you want your profile back?" with "Yes" and "No, delete it" (*guess*); Setting up was not finished: one lands on the first page that is still missing, S04, S05, S06 or S07 (*guess*).

**S04 Birth date** · from S03 · Trekker · F02 · R03 · U01
How old am I? (*guess*).
Shows: Three fields: day, month, year (*guess*); One line: "Others see only your age. You cannot change the date later." (*guess*); The button "Go on" (*usual*).
One can: Touch "Go on" and confirm the age: The date is kept and the profile begins, → S05; Touch "Close" when too young, or go back: Welcome opens, → S01.
Special: Too young: only the sentence with the date from which one can join (*guess*); A date that does not exist: "Please look at the date again" (*guess*); No internet: "No internet. Please try again"; the date stays (*guess*); Somebody who was too young comes back before the day: the three fields are missing, only the sentence with the date and "Close" stand there (*guess*).

### My trekking profile

**S05 Photos and words** · from S04, S06, S17 · Trekker · F03 · R04, R10 · U01
How do others see me? (*guess*).
Shows: Six places for photos, the first one large; empty ones show a plus (*guess*); First name, city (Pune or Mumbai), and woman, man or another gender (*guess*); The age, which cannot be touched (*guess*); The short text with the letters that are left (*guess*); The button "Go on" while joining, later "Save" (*usual*).
One can: Touch a plus: One picks a photo from the phone or takes one; Drag a photo: The order changes; the first is the large one; Touch a photo: One can replace or delete it; Touch "Go on" while joining: How I trek opens, → S06; Touch "Save" later: The change counts at once and the own page opens, → S17; Go back later (from Me), with changes: The app asks "Leave without saving?", → S17.
Special: While joining: at the top "Step 1 of 3", and one cannot skip (*guess*); Photos not allowed: one sentence and a button to the phone's settings (*guess*); No internet: what is typed stays, saving is pale, and it reads "No internet. Not saved yet" (*guess*); While joining there is no way back to the birth date. When one closes the app, everything typed is kept, and this page opens the next time (*guess*).

**S06 How I trek** · from S05, S07, S17 · Trekker · F04 · R05 · U01
How do I walk, and what do I love? (*guess*).
Shows: Level: three large choices, each with half a line that explains it (*guess*); Pace: three choices (*guess*); Kinds of trek: eight choices with small drawings, and how many are chosen, for example "3 of 5" (*guess*); The button "Go on" while joining, later "Save" (*usual*).
One can: Touch a level or a pace: It is chosen, the one before is not; Touch a kind: It is chosen or taken away; Touch "Go on" while joining: Whom I see opens, → S07; Touch "Save" later: The change counts at once, → S17; Go back while joining: Photos and words open, everything is kept, → S05; Go back later (from Me): With changes the app asks "Leave without saving?" first, → S17.
Special: While joining: at the top "Step 2 of 3" (*guess*); Something is missing: that part has a line "Please choose one" (*guess*); No internet: "No internet. Not saved yet"; the choice stays on the page (*guess*).

**S17 Me** · main place 4 · from S05, S06, S08, S11, S12, S18, S07 · Trekker · F03, F04 · R04, R05, R27 · *usual*
How do I look to others, and where do I change it? (*guess*).
Shows: The own profile just as others see it: photo, first name, age, city, level, pace, kinds, text (*guess*); "Change photos and words", "Change how I trek", "Whom I see", "Settings", one under the other (*guess*); The bottom row: Trekkers, Matches, Chats, Me.
One can: Touch "Change photos and words": The page opens, → S05; Touch "Change how I trek": The page opens, → S06; Touch "Whom I see": The page opens, → S07; Touch "Settings": Settings open, → S18; Touch the band about a letter from the caretakers: Help opens with the warning on top, → S21; Touch "Trekkers" in the bottom row: The trekkers open, → S08; Touch "Matches" in the bottom row: The matches open, → S11; Touch "Chats" in the bottom row: The chats open, → S12.
Special: Paused: a band at the top reads "You are hidden. Nobody new can see you" (*guess*); No internet: the own profile can be read, changing is pale (*guess*); A warning is not read yet: a band at the top "Please read the letter from the caretakers"; a touch opens it (*guess*); A decided report or an answered letter has not been read yet: a dot stands beside "Settings" and on "Me" in the bottom row (*guess*).

### Finding each other

**S07 Whom I see** · from S06, S08, S17 · Trekker · F07, F05 · R06, R11, R12 · U01
Whom do I want to meet? (*guess*).
Shows: Whom: women, men, everybody (*guess*); Age: two handles on one line with both figures above (*guess*); Where: only my city, or both cities (*guess*); How many fit now, for example "48 trekkers fit"; from 100 on "more than 100" (*guess*); The button "Go on" while joining, later "Save" (*usual*).
One can: Change a choice: The number of those who fit changes; Touch "Go on" or "Save": The trekkers open with the new choice, → S08; Go back while joining: How I trek opens, → S06; Go back later without saving (when one came from Trekkers): Nothing changes, → S08; Go back later without saving (when one came from Me): Nothing changes, → S17.
Special: While joining: at the top "Step 3 of 3" (*guess*); Nobody fits: "0 trekkers fit. Try a wider age or both cities" (*guess*); No internet: the choice stays, "Save" is pale (*guess*).

**S08 Trekkers** · main place 1 · from S03, S07, S09, S10, S11, S12, S16, S17, S20 · Trekker · F05, F06, F03, F04, F07, F13 · R06, R07, R08, R10, R29, R04, R09, R17, R23 · *guess* from U05
Is this somebody I would like to meet? (*guess*).
Shows: One trekker at a time; the photo fills two thirds of the page; First name, age and city on the lower edge of the photo (*guess*); Directly under it level, pace and kinds of trek; the shared ones are strong (*guess*); The first two lines of the short text (*guess*); Two buttons with words, "Pass" and "Like", within reach of the thumb (*guess*); At the top right the button for whom one sees; at the bottom Trekkers, Matches, Chats, Me (*guess*).
One can: Touch "Like", and the other has not liked yet: The next trekker comes; Touch "Like", and the other has liked before: The match opens, → S10; Touch "Pass": The next trekker comes; Touch the photo: The next photo of the same person comes; Touch the name or the text: The whole profile opens, → S09; Touch the button at the top right: Whom I see opens, → S07; Touch "Matches": The matches open, → S11; Touch "Chats": The chats open, → S12; Touch "Me": The own page opens, → S17; Touch "Show me again" (only while hidden): The page for the pause opens, → S20.
Special: Hidden: "You are hidden, so you see nobody new" with "Show me again" (*guess*); Seen everybody: "You have seen everybody who fits today" with a button to change the choice (*guess*); Likes used up: "Like" is pale with the time when new ones come (*guess*); Loading for longer than 3 seconds: the outline of a page with "Looking for trekkers" (*guess*); No internet: "No internet" at the top, the buttons are pale (*guess*); The very first like: before the next trekker comes, the question stands there whether the phone may tell one about matches and messages (F13) (*guess*).

**S09 One trekker** · from S08, S11, S13, S16 · Trekker · F03, F04, F05, F06, F11, F12, F13 · R05, R08, R09, R10, R15 · U01
Do I like this person? (*guess*).
Shows: All photos, large, one under the other; the first is on top (U05); First name, age and city directly under the first photo (*guess*); Level, pace and kinds of trek; the kinds both love are strong (*guess*); The short text (*guess*); The buttons "Like" and "Pass", always visible at the bottom (*guess*); At the top right three dots with "Report" and "Block" (*guess*).
One can: Touch "Like", and the other has not liked yet: The next trekker opens; nothing tells whether the other one likes, → S08; Touch "Like", and the other has liked before: The match opens, → S10; Touch "Pass": The next trekker opens, → S08; Touch "Write" (when it is a match): The chat opens, → S13; Touch "Report": The report page opens, → S16; Touch "Block": The app asks "Block [first name]? You will not see each other any more", then the person is gone, → S08; Go back: One returns to where one came from, → S08.
Special: It is a match already: "Write" stands there instead of "Like" and "Pass" (*guess*); The likes of the day are used up: "Like" is pale and reads "30 likes today. New ones at midnight"; "Pass" still works (*guess*); The person has paused, left or been removed meanwhile: "[first name] cannot be seen any more" with a button to the next one (*guess*); No internet: photos already loaded can be seen, the buttons are pale (*guess*); The very first like: before the next trekker comes, the question stands there whether the phone may tell one about matches and messages (F13) (*guess*).

**S10 Both like** · from S08, S09 · Trekker · F06 · R09 · *guess* from U02
Who likes me back? (*guess*).
Shows: Both photos side by side and "You and [first name] like each other" (*guess*); What both share, for example "You both love forts and sunrise treks" (*guess*); The buttons "Say hello" and "Later" (*usual*).
One can: Touch "Say hello": The chat opens, → S13; Touch "Later": The next trekker comes; the match stands under Matches, → S08.
Special: Nothing shared: "Two different ways to trek. Ask about it!" (*guess*); The match has already ended again: "This match has ended" with "Go on" (*guess*).

### Talking

**S11 Matches** · main place 2 · from S08, S12, S13, S17 · Trekker · F06, F09, F08, F10 · R09, R14 · *usual*
Whom have I not written to yet? (*guess*).
Shows: Large photos in two columns, each with first name, one shared kind of trek, and "since 2 days". The newest comes first; 20 at once (*guess*); A dot on matches one has not opened yet (*guess*); The bottom row: Trekkers, Matches, Chats, Me.
One can: Touch a match: The empty chat opens, → S13; Hold a finger on it, then "See profile": The profile opens, → S09; Hold a finger on it, then "End match": The app asks first, then the match is gone; Touch "Trekkers": The trekkers open, → S08; Touch "Chats": The chats open, → S12; Touch "Me": The own page opens, → S17.
Special: None yet: "No new matches. Look through other trekkers" with a button (*guess*); All have a message or a trek: "Your talks are under Chats" (*guess*); No internet: the list as it was, with "No internet" at the top (*guess*).

**S12 Chats** · main place 3 · from S08, S11, S13, S16, S17 · Trekker · F08, F09, F12, F10 · R14, R27 · *usual*
Who has written to me? (*guess*).
Shows: One line per chat: small photo, first name, the first words of the last message or the trail of the last trek, its time, and a dot with the number of unread messages. The newest message comes first; 20 at once (*guess*); A small mountain beside the name when a trek is open or agreed, with its day (*guess*); A line with the first name and "This match has ended", without the photo, until it goes by itself. It does not say who ended it (*guess*); The bottom row: Trekkers, Matches, Chats, Me.
One can: Touch a chat: It opens at the first unread message, → S13; Hold a finger on a chat, then "End match": The app asks first, then the chat is gone; Touch the line "This match has ended": One can choose "Take off the list"; the line is gone; Touch the line "This match has ended", then "Report": The report page opens, → S16; Touch "Trekkers": The trekkers open, → S08; Touch "Matches": The matches open, → S11; Touch "Me": The own page opens, → S17.
Special: No chats yet, but matches: "Nobody has written yet. Say hello first" with a button to Matches (*guess*); No chats and no matches: "Chats begin when two people like each other" with a button to Trekkers (*guess*); No internet: the list as it was, with "No internet" at the top (*guess*).

**S13 One chat** · from S09, S10, S11, S12, S14, S15, M01, M02, S16 · Trekker · F08, F09, F10, F11, F12, F13, F17 · R09, R13, R14, R15, R20, R27, R29, R21, R32 · U02
What do we say to each other? (*guess*).
Shows: At the top the photo and first name of the match, and three dots (*guess*); An open or agreed trek as a narrow band under it: trail, day, state (*guess*); The messages, the newest at the bottom, the own on the right, with day and time (*guess*); The trek card where it was sent: trail, day, length, climb and hours in large figures, state. Cards of earlier treks stay where they were, in grey, and can still be opened (*guess* from U06); The writing line with the arrow, and above it "Suggest a trek" (*guess*).
One can: Write and touch the arrow: The message is sent; Touch "Suggest a trek": The page for it opens, → S14; Touch the trek card or the band: The trek opens, → S15; Touch the photo or name: The profile opens, → S09; Touch the dots, then "End match": The app asks first, then the chat is gone, → S12; Touch the dots, then "Block": The app asks first, then the person is gone, → S12; Touch the dots, then "Report": The report page opens, → S16; Go back (to a chat with a message or a trek): The chats open, → S12; Go back (when nobody has written or suggested a trek yet): The matches open, → S11.
Special: Nothing written yet: "You both love [kind of trek]" and three first sentences to touch (*guess*); A trek is open or agreed: "Suggest a trek" is missing, the band stands there (*guess*); The match has ended: "This match has ended", no messages, no writing line (*guess*); No internet: "No internet. Your messages are sent later"; the last messages can be read (*guess*); The other one has paused: nothing looks different (*guess*).

### Going on a trek together

**S14 Suggest a trek** · from S13 · Trekker · F10 · R19, R20, R27 · U01
What do I suggest to this person, where and when? (*guess*).
Shows: First name and small photo of the match at the top, so one knows to whom it goes (*guess*); Four fields in this order: trail, day, time (filled in: 6:00), meeting point with the hint "A public place, for example a station" (*guess*); Three small number fields side by side: length in km, climb in m, hours. Under them: "Leave empty if you do not know" (*guess* from U06); One line in quiet letters: "First trek together? Meet by day, in a public place, and tell a friend." (*guess*); The button "Send" (*usual*).
One can: Fill in the fields: The button "Send" becomes strong when trail, day, time and meeting point are there; Touch "Send": The trek goes to the match and its card stands in the chat, → S13; Go back: If something was typed, the app asks "Throw this away?" first, → S13.
Special: A field is wrong, for example a day in the past: the line under the field says what is allowed, and nothing is sent (*guess*); No internet: "No internet. Your trek is not sent yet" with "Try again"; everything typed stays (*guess*); The match has sent a trek in the meantime: "[first name] was faster" with a button that opens it (*guess*); The match ended while one was typing: "This match has ended" and one goes back to Chats (*guess*); The calendar does not offer days that R19 does not allow. Under it stands: "One day at a time. Talk about longer treks in the chat." (*guess*).

**S15 One trek** · from S13, M03, M04, M05, M06, M07, M08 · Trekker · F10, F17 · R19, R20, R21, R22, R27, R32 · U01
What exactly is planned, and am I coming? (*guess*).
Shows: The state in one strong line: waiting for your answer, waiting for [first name], agreed, not this time, taken back, called off, no answer, or over (*guess*); The trail name in large letters, under it the day with its weekday and the time (*guess*); Length, climb and hours as three large figures side by side, like a walk in a sports diary; a figure that was not given is left out (*guess* from U06); The meeting point in words, exactly as it was typed (*guess*); Who suggested it, and for an open one how long there is to answer, for example "Answer by Friday, 20:00" (*guess*); The line added when it was called off (*guess*).
One can: Touch "Yes, I am coming" (only the one who was asked): The state turns to agreed and the other one is told, → S13; Touch "No" (only the one who was asked): The state turns to "not this time" and the other one is told, → S13; Touch "Take back" (only the one who suggested, before the answer): The app asks first, then the trek is taken back; Touch "Call off" (both, after a yes): The app asks first, then the trek is called off; Go back: The chat opens, → S13.
Special: Too late to answer: the buttons are gone and it reads "The time to answer is over" (*guess*); No internet: an agreed trek can still be read, with the line "As of [time]"; the buttons are pale (*guess*); The match has ended or the other person has left: "This trek will not happen. The match has ended", without buttons (*guess*); On the day itself the meeting point and the time stand at the very top (*guess*).

### Feeling safe

**S16 Report a person** · from S09, S13, S12, S19 · Trekker · F12, F11 · R16, R17, R27 · U01
What has this person done? (*guess*).
Shows: "You are reporting [first name]" with the small photo; after an ended match only the first name (*guess*); Five reasons, one of them to choose (*guess*); A text field: "What happened? You can leave this empty", with the letters that are left (*guess*); The switch "Block this person too", turned on (*guess*); One line: "The last messages of your chat are sent along. [first name] is not told who reported." (*guess*); The button "Send" (*usual*).
One can: Pick a reason: "Send" becomes strong; Touch "Send", then "Go on" (after a report from a profile): The trekkers open, → S08; Touch "Send", then "Go on" (after a report from a chat): The chats open, → S12; Touch "Send", then "See my reports": The own reports open, → S22; Go back (when one came from a profile): Nothing is sent; the profile opens again, → S09; Go back (when one came from a chat): Nothing is sent; the chat opens again, → S13; Go back (when one came from the line of an ended match): Nothing is sent; the chats open again, → S12.
Special: Sent: "Thank you. We look at it within 24 hours" with "Go on" and "See my reports" (*guess*); Danger was chosen: above it "In danger now? Call 112" (*guess*); No internet: "Your report is sent as soon as there is internet" (*guess*).

**S19 Blocked people** · from S18 · Trekker · F18, F11, F12 · R15 · *usual*
Whom have I blocked? (*guess*).
Shows: One line per person: small photo, first name, blocked on [day], "Unblock". The newest comes first, 20 at once (*guess*); At the top one sentence: "They cannot see you and are not told." (*guess*).
One can: Touch "Unblock" and confirm: The line disappears; Touch the name, then "Report": The report page opens, → S16; Go back: Settings open, → S18.
Special: Nobody blocked: "You have not blocked anybody." (*guess*); No internet: the list can be read, "Unblock" is pale (*guess*); Somebody is no longer in the app: "No longer here" and "Take off the list" (*guess*).

**S22 My reports** · from S16, S18, S21, M09 · Trekker · F12 · R18, R31 · *usual*
What came of my report? (*guess*).
Shows: One line per report: first name, reason, day, and the state: waiting for internet, we are looking at it, decided. The newest comes first (*guess*); For a decided one the answer in R31, in a full sentence (*guess*); Under it "Not happy with the answer? Write to us" (*guess*).
One can: Touch a report: It opens on the same page with one's own text; Touch "Write to us": Help opens, → S21; Go back: Settings open, → S18.
Special: No reports: "You have not reported anybody." (*guess*); The reported person has left: "This person is no longer here" stands beside the name (*guess*); No internet: the list as it was, with "As of [time]" (*guess*).

### Messages and account

**S18 Settings** · from S03, S17, S19, S20, S21, S22, S24, S02 · Trekker, Caretaker · F13, F16, F19, F14 · R02, R28, R30 · *usual*
How does the app behave for me? (*guess*).
Shows: Language: English or हिन्दी (U09); Phone messages: for trekkers the switches New matches, Chats and Treks; for caretakers New reports and New letters. Under them: "Silent from 22:00 to 7:00" (*guess*); Only for trekkers: My number, with "Change my number". A caretaker's number stands on the list of caretakers and is changed there (*guess*); Only for trekkers: Blocked people, My reports, Help, Pause or leave (*guess*); "Sign out" at the very bottom (*guess*).
One can: Choose a language: The whole app changes at once; Turn a switch on or off: It counts from the next message on; Touch "Change my number" (only trekkers): The page for the new number opens, → S02; Touch "Blocked people": The list opens, → S19; Touch "My reports": The own reports open, → S22; Touch "Help": Advice and letters open, → S21; Touch "Pause or leave": The page for both opens, → S20; Touch "Sign out": The app asks first, then Welcome opens; everything is kept, → S01; Go back as a trekker: The own page opens, → S17; Go back as a caretaker: The reports open, → S24.
Special: Phone messages are not allowed on the phone: instead of the switches it reads "Your phone does not let Pagdandi send messages" with a button to the phone's settings (*guess*); No internet: language works, all else reads "No internet" (*guess*); Paused: at the top "You are hidden" with a way to S20 (*guess*).

**S20 Pause or leave** · from S08, S18 · Trekker · F14 · R23, R24 · U01
Do I want a break, or do I want to go? (*guess*).
Shows: The switch "Hide me" with one sentence: "Nobody new sees you. Your matches and chats stay." (*guess*); Under it, set apart, "Delete my account" with what will be gone: photos, likes, matches, chats and treks; and one line: "Reports, warnings and answered letters are deleted after 180 days" (R33) (*guess*); An agreed trek, if there is one: "You have a trek with [first name] on [day]." (*guess*).
One can: Turn on "Hide me": One is hidden at once; Turn off "Hide me": One is visible again, the trekkers open, → S08; Touch "Delete my account", type DELETE, confirm: The account is being deleted, Welcome opens, → S01; Go back: Settings open, → S18.
Special: Paused: "You have been hidden since [date]" (*guess*); No internet: "No internet. Nothing has changed" (*guess*); A report about oneself is open: deleting works, and nothing is said about the report (*guess*).

**S21 Help** · from S18, S22, M10, M12, S17 · Trekker · F20 · R26, R27 · *usual*
What can I do, and who helps me? (*guess*).
Shows: Letters from the caretakers, the newest first; unread ones and warnings on top with a mark (*guess*); "Before your first trek together": five short pieces of advice, for example: meet by day, meet in a public place, tell a friend, have your own way home, trust your feeling (*guess*); "Write to us" with the choice what it is about (*guess*); In danger call 112 (*guess*); "My reports".
One can: Touch a letter: It opens to its full length and counts as read; Touch "Write to us", write and send: The letter stands on top with "Open"; Touch "My reports": The own reports open, → S22; Go back: Settings open, → S18; Touch "112": The calling page of the phone opens with the number.
Special: No letters yet: that part is missing, the advice stands on top (*guess*); A warning: "This is a warning" with the caretaker's text and how many there are, for example "1 of 2"; one can answer with a letter (*guess*); No internet: the advice, 112 and letters read before can be read (*guess*).

**S23 Account closed** · from S03, M11 · Trekker · F15, F20 · R26 · *usual*
Why am I out, and can I say something about it? (*guess*).
Shows: "Your account has been closed" with the date (*guess*); The caretaker's text with the reason (*guess*); A field for one letter, with the last day to send it (*guess*); The button "Close".
One can: Write a letter and touch "Send": The field turns into "Sent on [date]. We answer within 3 days"; Touch "Close": Welcome opens, → S01.
Special: The letter has been answered: the answer stands under it; when the account is open again, a button "Go on" leads to signing in on S01 (*guess*); The time for the letter is over: the field is gone (*guess*); No internet: the reason can be read, the letter stays typed (*guess*).

### Looking after the app

**S24 Reports** · from S03, S18, S25, S26 · Caretaker · F15 · R18, R25, R33 · U01
What needs me first? (*guess*).
Shows: Open reports: each with reason, first name of the reported person, how many people have reported them, and the hours left, for example "5 hours left". The order is in R18; 20 at once, more while scrolling (*guess*); At the top how many reports and how many letters are open (*guess*); Under "Decided" the reports of the last 180 days (*guess*); "Letters" and "Settings" at the bottom (*usual*).
One can: Touch a report: It opens, → S25; Touch "Letters": The letters open, → S26; Touch "Settings": Settings open, → S18.
Special: Nothing open: "No open reports. Thank you for looking after everybody." (*guess*); A report is over its 24 hours: the hours stand in the warning colour, for example "2 hours late" (*guess*); No internet: the list as it was, with "As of [time]" (*guess*); The very first time it opens: "May we tell you when a report or a letter arrives?" With "Yes" the phone's own question comes; with "No" everything still stands here (*guess*).

**S25 One report** · from S24, S26, M13, M14 · Caretaker · F15 · R16, R17, R18, R25, R31 · U01
What has happened, and what do I decide? (*guess*).
Shows: All open reports about this person, the newest first: for each the reason, the text, the time and the first name of the one who reported (*guess*); Under each report the part of the chat that was sent along with it, both sides marked by name (*guess*); The reported profile with all photos, the text and the last 3 digits of the phone number (*guess*); Earlier warnings with date and text, for example "1 of 2" (*guess*); The buttons "Nothing wrong", "Warn", "Remove" (*usual*).
One can: Touch "Nothing wrong": All reports shown here are decided, the next ones stand on the list, → S24; Touch "Warn" and write the text: The app asks once more, then the person gets the warning, → S24; Touch "Remove" and write the text: The app asks "Remove [first name] for good?", then the person is out, → S24; Go back: The report stays open, → S24.
Special: Two warnings already: "Warn" is missing, with a line that says why (*guess*); Somebody else is reading it: the buttons are pale, with the name of the other caretaker (*guess*); Decided already: decision, text, day and name of the caretaker, without buttons (*guess*); There was no chat: "They have not written to each other" (*guess*); Open for 30 minutes without a decision: "This report is open to all caretakers again" with a button "Go on reading"; what was typed stays (*guess*).

**S26 Letters** · from S24, M15 · Caretaker · F20, F15, F02 · R26, R33, R03 · *usual*
Who is waiting for an answer? (*guess*).
Shows: Open letters, the oldest first, each with first name, what it is about, the first line and the days left; 20 at once (*guess*); Letters from removed people have a mark "Closed account" (*guess*); Under "Answered" the letters of the last 180 days (*guess*).
One can: Touch a letter: It opens in full on the same page with a field for the answer; Write an answer and touch "Send": The letter goes to "Answered"; Touch "Open the account again" (only for a removed person): The app asks first, then the person can sign in again; Touch "Correct the birth date" (only for a letter about "my account", and only once per person): The caretaker types the right date, the app asks once more, and the new age stands on the profile; Touch "See the report" (only for a removed person): The report opens, → S25; Go back: The reports open, → S24.
Special: Nothing open: "No open letters" (*guess*); No internet: the answer stays typed and is not sent (*guess*).

## 13. Guesses, open points, please look up

**Please check these**

- C01 Is a birth date typed by oneself enough to show that somebody is an adult? (F02, S04, R03) The law may ask for more, and a check changes how everybody joins. Answers: Yes, typing it is enough at the start (our proposal); Every new person must also show a document
- C02 Which choices should there be for woman, man and other genders? (S05, F03, F07) It stands on every profile and decides who meets whom. Answers: Woman, man, another gender (our proposal); Woman, man; Woman, man, and a field for own words
- C03 May somebody see that their message has been read? (F08, S13, T06) Some feel pushed by it, others want to know. Answers: Yes, both see it (our proposal); No, nobody sees it
- C04 May two people who have only just matched suggest a trek at once? (F10, S13) Two strangers may meet in a far place. Answers: Yes, from the first moment (our proposal); Only after each has written 5 messages
- C05 Who looks at the reports every day? (F15, W02, R18) The reports have to be decided within a day, also at the weekend. Answers: The owner alone; The owner and one or two helpers (our proposal)

**We assumed this, figures first**

- The rules of part 7 that are marked as a guess: R01, R02, R03, R04, R05, R06, R07, R08, R09, R11, R12, R13, R14, R15, R16, R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R30, R31, R32, R33, R34
- A26 At the start there are up to 5,000 trekkers in both cities together. (F05, S08)
- A27 The phone needs Android 10 or iOS 16 or newer. (F01)
- A28 People can be of the same gender or not; the app treats all matches the same. (F07)
- A29 What should count as the sign that the app is doing well? Matches in which both write. (T05, T07)

**Open, you tell us**

- O01 What is the app called? (S01, M10) Pagdandi (working name)
- O02 How can people reach the caretakers when they cannot sign in? (S03, F16) [contact address]
- O03 Which phone numbers are caretakers? (W02, S24) 9000000002 in the preview
- O04 Which terms and which text about private data do people agree to? (S01, F02) [terms of the app]

**Please look up**

| # | Question | Where it helps | About which place |
| --- | --- | --- | --- |
| L01 | What does the law in India ask of a dating app about age, private data and deleting it? A good answer names the law, the lowest age, and the time for deleting. | R03, R24, F02 | India |
| L02 | How do 3 to 5 known dating apps limit free likes a day, and what do they show when they are used up? A good answer gives the figure for each. | R08 | India |
| L03 | How do 3 walking or sports apps show length, climb and time of a walk? A good answer describes the order and size of the figures for each. | S15, F10 | anywhere |
| L04 | Which services send sign-in codes to Indian numbers, and what must be registered before? A good answer names 2 or 3 with price per message and waiting time. | F01, R01 | India |
| L05 | Which kinds of trek do people around Pune and Mumbai really go on? A good answer gives the 8 to 10 most common kinds in English and Hindi. | R05, F04 | Pune and Mumbai |
| L06 | How do 3 to 5 dating apps handle reports: which reasons, how fast, what does the reporter read? A good answer gives this for each. | R16, R18, R31 | anywhere |

## 14. The user's own words

| # | Asked | Answer |
| --- | --- | --- |
| U01 | What should trekkers be able to do in your dating app? | "First version: Join with a phone number, Confirm you are an adult, Show photos and a few lines, Tell how you trek, Look through other trekkers, Like each other, Choose who you see, Chat, End a match, Suggest a trek in the chat, Block a person, Report a person, Get told about new matches and chats, Pause or delete my account, Check reports and remove people. Later: List treks you have done, See who liked you, Send photos in the chat, Share the plan with a friend, Show that photos are real. No: Join a group trek first, Pay for extras. No video calls. No comments on photos, people get nasty. Never the exact place. Voice later. Who liked you: later, maybe paid." |
| U02 | (own message) | "I want to create a dating app for people who love trekking. They like each other and chat." |
| U03 | Which style fits your app? | "Warm and natural" |
| U04 | Which colours should it have? | "Forest morning" |
| U05 | How should the main screen show things? | "One at a time, big photo" |
| U06 | Is there an app you like, and what about it? Do you have a logo or fixed colours? | "Strava, how the walks are shown. It should not look like Tinder." |
| U07 | A trekker has found three people they like and wants to chat with them. What does that cost them? | "Free for now. Later maybe a paid plan." |
| U08 | You never want the exact place shown. When someone looks through other trekkers, what may they see about where a person is? | "Start with Pune and Mumbai. English, and Hindi also." |
| U09 | Where do the trekkers live who will be the first to like each other and chat here? | "Start with Pune and Mumbai. English, and Hindi also." |
