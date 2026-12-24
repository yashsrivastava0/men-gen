# Five small tests behind the division of work

These are the measurements under [AGENT-DUTIES.md](../../frontend-engine/AGENT-DUTIES.md) (2026-12-24). No product code ran, no live model call was made. The readers were coding assistants who could not see each other's answers. Everything needed to repeat it is in [duties-test-kit/](duties-test-kit/README.md).

| Test | Question | Result in one line |
| --- | --- | --- |
| 1 | Who can fill the 47 needed facts, and how many questions are left? | 1 to 3 questions for a small app, 3 to 4 for a medium one |
| 2 | How good were the questions of the three real interviews? | 16 of 51 repeat an earlier one |
| 3 | How often is an assumption right? | of 134 assumptions 70 were right, 39 needed one small correction, 25 would have built something wrong |
| 4 | Which of the user's facts reach the screen that needs them? | 12 of 27 (small) and 30 of 44 (medium) are complete on the screen |
| 5 | Who can close the points that the finished packs call open? | 2 of 66 are really for the user; 17 to 25 the user had already answered, wholly or in part |

## 1. Who can fill the 47 facts

Six people type one message each, for example "A food delivery app for our town. People order from the local restaurants, riders deliver, and the restaurants see their orders." Two readers per message marked for each of the 47 facts ([needs.md](duties-test-kit/needs.md)) who can fill it, and wrote the questions that are left. They were told "as few as possible, as many as needed", and nothing about the limits the owner has in mind.

The two numbers in each cell are the two readers.

| App | Said | Follows from it | Usual answer | Look up | Can wait | Ask | Questions | Screens, guessed |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| water reminder (small) | 3 / 2 | 29 / 27 | 10 / 12 | 4 / 4 | 0 / 0 | 1 / 2 | 1 / 1 | 5-8 / 5-8 |
| dating for trekkers (small) | 3 / 4 | 22 / 21 | 14 / 14 | 4 / 4 | 2 / 2 | 2 / 2 | 1 / 1 | 12-18 / 14-22 |
| candle shop (small) | 2 / 2 | 21 / 22 | 12 / 11 | 2 / 2 | 3 / 3 | 7 / 7 | 3 / 3 | 10-16 / 12-20 |
| eye clinic (medium) | 3 / 3 | 19 / 18 | 11 / 12 | 4 / 4 | 2 / 3 | 8 / 7 | 4 / 4 | 18-28 / 20-30 |
| food delivery (medium) | 2 / 2 | 18 / 21 | 16 / 13 | 5 / 4 | 2 / 2 | 4 / 5 | 3 / 3 | 20-30 / 24-36 |
| home tutors (medium) | 2 / 2 | 18 / 20 | 16 / 14 | 3 / 3 | 4 / 4 | 4 / 4 | 3 / 3 | 18-26 / 22-34 |
| **average, small** | 2.7 | 23.7 | 12.2 | 3.3 | 1.7 | 3.5 | 1.7 | |
| **average, medium** | 2.3 | 19.0 | 13.7 | 3.8 | 2.8 | 5.3 | 3.3 | |

- The two readers gave the same mark in 257 of 282 cases (91 per cent), and agreed on "ask or not" in 277 (98 per cent).
- **For each app both readers wrote the same questions**, only in other words. All 30 fall into four topics:
  1. **Where?** Country or town, and languages. Asked in 10 of 12 readings; it decides money, law, addresses and names.
  2. **How does it really run with you?** "Is an appointment fixed at once, or does the front desk confirm it?" "Who gives the rider the job?" "What happens after the trial class?" "Does everybody in the family have their own phone?" Asked for all three medium apps and the water reminder.
  3. **Money:** who pays whom, for what, how much.
  4. **What do you already have?** Name, logo, photos, price list.
- **No question waits for the web.** None of the 30 closes a fact that has to be looked up. What has to be looked up is always the same: how known apps do it (12 of 12), current tool versions (12), the law (10), how a chosen service works (8).
- Six apps, three with one or two kinds of people, three with three or four. That number alone separates small from medium here.
- One question often takes several facts together ("What is your clinic called, in which city, and which languages do your patients speak?"). One touch per question would give about 1 to 7 questions (small) and 4 to 8 (medium).
- The look was never counted as "must ask", because a wrong guess is seen at once and changed in one place. It is still worth asking, as a wish.

By responsible agent, average per app (small / medium):

| | Said | Follows | Usual | Look up | Can wait | Ask |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Compass, 24 facts | 2.7 / 2.3 | 7.2 / 3.7 | 10.3 / 11.3 | 0 / 0.2 | 0.7 / 2.2 | 3.2 / 4.3 |
| 2 Research, 3 facts | | | | 2.3 / 2.7 | 0.7 / 0.3 | |
| 3 Spec, 18 facts | | 14.5 / 13.3 | 1.8 / 2.3 | 1.0 / 1.0 | 0.3 / 0.3 | 0.3 / 1.0 |
| 4 Verify, 2 facts | | 2.0 / 2.0 | | | | |

## 2. The questions of the three real interviews

Every question is judged one by one in [real-interviews.md](duties-test-kit/real-interviews.md).

| | Small (yoga) | Medium (produce) | Large (freight) | All |
| --- | --- | --- | --- | --- |
| answered | 8 | 13 | 30 | 51 |
| useful | 5 | 8 | 19 | 32 |
| repeats an earlier question | 2 | 4 | 10 | 16 |
| changes no screen | 1 | 1 | 1 | 3 |

In the freight interview "which outside services?", "what must be ready first?" and "who uses it?" were each asked three times, and the logo twice, with the same answer word for word. In none of the three did anybody ask for an app the user likes, for photos, or what a person should see first. The yoga studio was never asked which packs it sells and for how much, and that is one of the few points still open at the end.

**Why they repeat.** Every question names the lines of Compass's own list that it is for.

| | Its line had been asked about before | New line |
| --- | --- | --- |
| 16 repeats | 14 | 2 |
| 3 without effect | 2 | 1 |
| 32 useful | 6 | 26 |

In 10 of the 14 the earlier answer had even filled the line. The cause is in the code: a line counts as half open until all its parts are covered (`engine/needs.py:116-126`), and a half open line may be asked about again without saying which part is missing (`engine/question_validators.py:638-666`). A plain rule would stop these 14: **a line that was answered is closed, unless the new question names what is still missing.** The six useful questions on an old line all ask for something new, so they would pass.

The runs are of 2026-11-10, after the rules above were in place. Since then one fix of 2026-12-23 (`1b2198fd`, parts of one answer are joined) touched this path; it has not been tried live. The judgement of the 51 questions is by one person (the lead).

## 3. How often is an assumption right?

The first messages of three owners (yoga studio, produce marketplace, home services), and 67 things they said only later. Two assistants wrote down what they would have assumed; a third compared this with the real answers.

| | Right | One number, word or option to change | A screen, step, button or right would be wrong |
| --- | --- | --- | --- |
| Yoga studio, 12 facts | 12 of 24 | 6 | 6 |
| Produce marketplace, 12 facts | 14 of 24 | 6 | 4 |
| Home services, 43 facts | 44 of 86 | 27 | 15 |
| **all** | **70 of 134 (52%)** | **39 (29%)** | **25 (19%)** |

The assistants also said how sure they were. That tells where a question pays:

| Sure | Assumptions | Right | Small correction | Built wrong |
| --- | --- | --- | --- | --- |
| 80 to 100 | 25 | 24 | 0 | 1 |
| 60 to 79 | 45 | 28 | 6 | 11 |
| 40 to 59 | 37 | 15 | 11 | 11 |
| below 40 | 27 | 3 | 22 | 2 |

- Below 40 are mostly figures: hours, minutes, rupees. Nearly always wrong, but changed in one place.
- 22 of the 25 expensive mistakes are between 40 and 79. Wrong for both assistants, and expensive, were 11 of the 67 facts (3 of 12, 2 of 12, 6 of 43): the second language, staff as a kind of person of their own, instructors who may only look, staff accounts under one business, spot checks of listings, a note beside the photos, calls nobody asked for, free cancelling when the professional is late, the meeting before the first job, who may open the papers, the cash that is taken off a payout.
- The two assistants are the same model and got the same marks in 63 of 67 cases, so the second one adds little.

## 4. What arrives on the screen

Every sentence of the user was followed through the finished pack (33 in the yoga app, 49 in the home services app) to the screens that need it. One reader per app; the lead checked a dozen verdicts in the files and found them right.

| | Small | Medium |
| --- | --- | --- |
| sentences of the user | 33 | 49 |
| background, or a repeat of another one | 6 | 5 |
| a screen needs them | 27 | 44 |
| **complete on the screen** | **12 (44%)** | **30 (68%)** |
| only in the shared part, the screen does not point to it | 7 | 3 |
| an important part is missing | 3 | 7 |
| the screen says otherwise, or asks for it again | 4 | 4 |
| found nowhere | 1 | 0 |

A builder can still find the seven and three sentences of the fourth line, if they read all shared rules and notice which ones count here.

Small, for example: the city Bengaluru is nowhere in the pack. "The first person on the waiting list gets the spot" is asked again on the screen with the waiting list. "The attendance list can come in the second version", but the schedule asks for it now. Medium: sign-in wants an email and a secret instead of a mobile number and a code. The fee of Rs 199 at the door is missing where a booking is moved. That cancelling is free when the professional is 30 minutes late is not on the cancel screen. A professional who drops three jobs is paused, but no screen lets them drop one. When two files disagree, the pack does not say which one wins.

**Where they get lost.** The rules of the two users contain 22 figures (21 in the home services app, 1 in the yoga app). Each was searched in Compass's outline and on the finished screens:

| Where Compass wrote the figure down | Figures | On a screen |
| --- | --- | --- |
| in its sentence about a screen | 11: 18 percent, 7 days, two hours, 8 am to 8 pm, 5 photos, 10 minutes, 4 digits, Rs 99, every Monday, 24 hours, Rs 5,000 | 11 |
| in the steps of a main job | 7: 4 hours, below 3 stars, 3 days; Rs 199, 30 minutes, Rs 100, 12 months | 3 (the first three) |
| only in the list of rules | 4: Rs 149, 3 jobs, 6 months; 4 hours in the yoga app | 0 |

The reason is in the code. The step that writes the screens gets the idea, the names, the things with their fields, the calls and the texts of the outline, and at most three rules that are marked "to confirm" (`lanes/screens/scrn/slots.py:362-366`; the common part, `lanes/screens/common.py:97-125`, has no rules either). The decided rules, 18 of 23 and 62 of 77, are never shown to it (SPC-30).

## 5. Who can close the open points

The screens of the two packs list 66 points as open (14 small, 52 medium). Two judges sorted them: the lead, and a reader who did not see the lead's list. They chose the same class in 52 of 66.

| Who can close it | Lead, small / medium | Second reader, small / medium |
| --- | --- | --- |
| the user has already answered it | 3 / 5 | 3 / 6 |
| the user has answered an important part | 1 / 8 | 2 / 14 |
| the writer: a link or a field is missing | 1 / 15 | 1 / 15 |
| a usual answer exists | 6 / 19 | 4 / 11 |
| matters only with real money, a real server or a lawyer | 1 / 4 | 3 / 5 |
| **really for the user** | **2 / 1** | **1 / 1** |

- Both judges: the user had already said 17 of the 66, wholly or in part. At least one judge: 25.
- Both judges: 2 are for the user. Which class packs does the studio sell, and for how much? How does a customer get money back that was paid in cash?
- Examples of points that were already answered: "how long before class start a cancellation still returns the credit" (the owner: up to 4 hours before), "whether instructors see only the classes they teach" (only who booked their own class), "whether the customer may see the professional's mobile number" (they chat without seeing each other's number).

## 6. Two counts

**Can a change find its places?** A rule was followed by its id to the screens: 2 of 23 rules (small) and 10 of 77 (medium) reach one, always through a field that is worked out from the rule; no card lists its rules. The limit for free cancelling, "4 hours" in both apps, stands as plain text 7 times in 4 files of the small pack and 12 times in 5 files of the medium one. The rule that holds it in the medium app (`RUL-S016`) is linked to no screen. The records keep the ids of the user's facts (`graph.json`), but only 1 of 33 / 16 of 49 of them lead to a screen, and none is in the pack.

**Pages** (3,000 characters each):

| | Small | Medium |
| --- | --- | --- |
| the pack today, everything | 86 | 349 |
| the same app in the new form | 17 (5.7 shared, 11 screens) | 92 (29 shared for three apps, 63 screens) |

## 7. What this does not prove

- The messages were written by the lead, the owners of the three interviews and of the home services app were played, not real business people. Real owners will surprise us more often, so the number of right assumptions is an upper limit.
- One round, six ideas, one kind of reader. The reader of the small app in test 4 also opened the run's `graph.json` and a page of this repository that names the 4-hour case; the lead had checked that case before.
- The two packs have a real structure, but their wording came from coding assistants, not from live models (D-242).
