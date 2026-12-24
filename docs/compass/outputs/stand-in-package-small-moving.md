# Box by Box: the complete package

> **STAND-IN.** The real prompts and the real code of Compass; the answers of the model, the reader and the person were written by coding assistants, no live model call. Invented idea, no real people. Made on 2026-12-24 with prompt 14 finished. The same as data: `stand-in-package-small-moving.json`.

Every line says where it comes from: U = the person said it (part 14), usual = apps of this kind do it, guess = Compass decided and the person can change it, open = only the person can say it. A line without a mark has the mark of its heading.

F = feature, S = screen, R = rule, P = path, M = message, T = thing the app keeps, W = kind of person, L = please look up, C = please check.

## 1. The app

|  | What | From |
| --- | --- | --- |
| **Name** | Box by Box | guess |
| **One sentence** | Box by Box helps the two parents of a family organise moving to another city. | U01, U03 |
| **The problem** | A move to another city is a long row of small things with a date. Two parents share them, and what one forgets the other notices too late. | guess: a move is many small things with dates, spread over two heads |
| **What it must achieve** | No task with a date is forgotten before moving day, both parents know who does what, and on the first evening the right boxes are opened first. | guess: it follows from what they asked for: tasks in time, boxes to open first |
| **How one sees that it works** | On moving day at least 9 of 10 tasks that were due before it are ticked off. | guess: the app knows every task and its date by itself |
| **Where it starts** | The old and the new city are written by each family. Until a country is named, the ready-made list holds only tasks that exist everywhere and names no office. | open: only the city was mentioned, no country |
| **Languages** | English. | guess: the whole talk was in English |
| **Money** | Nobody pays anybody: it is free for families. | U06 |
| **Devices** | Phones of both common kinds, held upright, usable with one thumb. | guess: they stand in the kitchen with a box and tape, a phone is what they have in the pocket |
| **How many apps** | One app for both parents; nobody needs a second one. | guess: both parents do the same things |
| **Size** | 26 features, 20 screens: small |  |


## 2. The niche

|  | What | From |
| --- | --- | --- |
| **Who** | The two parents of a family that is moving to another city. | U01, U03 |
| **Their situation** | Between half-packed boxes with one hand free, or late in the evening when the children sleep; tired, in a hurry, and never sure what the other one has done already. | guess: they described a full box, tape in the hand and a partner who does the other half |
| **What goes wrong today** | Each parent keeps an own list on paper or in the head, they ask each other what is done, a day that slips turns every date wrong, and on the first evening nobody knows which box to open. | guess: this is what happens without a shared plan |

What follows from it, and would fall away in an ordinary app:

1. When moving day slips, only things not booked yet move: F08, F24 (U04)
2. A family that starts late does not lose the early tasks: they stand on top as "Do this now": F06, F05 (U07)
3. When one parent forgets a task, both get a message, not only the one who has it: F29 (U05)
4. A box is written down with its room and a few words, so that it is done before the tape is on: F10 (U08)
5. Boxes can get a mark to be opened first: F27 (U08)
6. Each child has an own page with what to leave in the old city and what to find in the new one: F11 (guess: children have to leave something in one city and find it again in the other)
7. The plan is made for exactly two parents: no groups, no roles to choose, no third seat: F02, F25, F12 (U03)


## 3. The people

**W1 parent** · U02

|  | What | From |
| --- | --- | --- |
| **Who** | One of the two parents of a family that is moving to another city. | U01, U03 |
| **Wants** | To see one thing at a time between two boxes, and to cross it off with one tap. | U09, U12 |
| **Signs in with** | With an email address and the code sent to it; on a new phone the same address brings the plan back. | usual |
| **May see** | Everything in the own move: tasks, boxes, children, both names, the open invitation. | usual |
| **May change** | Everything in the own move and the own name; only whoever started the move can remove the other parent. | usual |
| **Never sees** | The move of another family, the email address of the other parent, and nothing more of a move one has left. | guess: plans with children's names are private |
| **First screen** | S06 |  |


## 4. All features of the first version

### Getting in

**F01 Sign in with email** · parent · S01, S02, S03 · usual
A parent comes in with an email address and finds the plan again on another phone. Why: A lost phone in the middle of a move must not lose the plan (guess: phones vanish between boxes). Starts: Welcome, "Send me the code". Sees: Where the code was sent. Does: Types the email address, then the code. Step by step: Send me the code → Come in. Then: The phone stays signed in; whoever has a move stands in its tasks at each opening. The other side: Nobody else is concerned; the other parent is not told. Rules: R12, R25, R26, R27, R28, R29, R69. Remembers: T1, T8. Leads to: F04, F02, F03. What if: No email comes: The page says to look among unwanted emails, and "Send a new code" sends another one (guess: codes often land there); The address has a typing mistake: The address stands on the page with the code. One goes back and corrects it (guess: typed on a small phone); Both parents use the same address: Both are then one and the same parent in the plan. Welcome says that each needs an address of their own (guess: families often share one address); One comes back with another address than before: There is no move behind it, so No move yet stands there. One signs out and takes the right address (guess: people have more than one address). Not part of it: No password, no coming in with an account from somewhere else (guess: one way is enough). Done when: Sign in on a second phone with the same address: the same tasks stand there.

**F02 Join a family's move** · parent · S03, S05 · usual
The other parent opens a link, says yes and stands in the same plan. Why: With two lists each one thinks the other one has done it (guess: the plan is for two). Starts: No move yet, "I have an invitation"; or the link itself. Sees: Whose move it is, and from where to where. Does: Types a name, says yes or no. Step by step: I have an invitation → Join this move. Then: Both see and change the same tasks, boxes and children; whoever joined can leave again. The other side: The parent who invited gets a message on yes and on no, and sees the name in Our move (guess: one waits for this answer). Rules: R01, R02, R13, R29, R30, R67. Remembers: T1, T7. Needs: F01, F25, F03. Leads to: F05, F32. What if: The link is opened before signing in: Welcome opens, and the app remembers the link. After the code, "I have an invitation" opens it (guess: most open it on a phone new to the app); The link went to the wrong person: Whoever joins first has the place; only looking changes nothing. The one who sent it takes it back or removes that person (guess: links are passed on by mistake); The other parent has already made a plan: The app says that the own plan is lost when nobody else is in it, and asks for a yes (guess: both may have started one); The app is not on the phone yet: A small page in the browser says "You are invited to a move in Box by Box. First get the app, then touch this link again." It leads to the shop of the phone and shows nothing of the move (guess: so it is for nearly every other parent). Not part of it: No place for anybody but the two parents (guess: only the two of them use it). Done when: Join on a second phone: both phones show the same tasks and both names in Our move.

### My profile

**F03 My name in the family** · parent · S04, S05, S18, S19 · usual
Each parent sets the name the other one sees next to a task. Why: An email address next to a task says nothing at a quick glance (guess: one looks for a second only). Starts: Me, "Change my name". Sees: My name as the other parent sees it. Does: Types one name. Step by step: Me → Change my name → Save my name. Then: The new name stands at all my tasks for both, also at those done before. The other side: The other parent sees the new name at the tasks; no message comes and no yes is needed. Rules: R31, R32, R33, R70. Remembers: T1. Needs: F01. Leads to: F09. What if: Both parents choose the same name: The app says that the other one is already called that and asks for another name (guess: two times "Mum" helps nobody); One starts or joins another move: The name comes along and stands ready in the field; it can be changed there (guess: nobody likes typing it again); A typing mistake is seen only later: One changes it back or to something else at any time. No list of earlier names is kept (guess: a name is quickly corrected). Not part of it: No family name, no picture, no age (guess: two people know each other). Done when: Change the name: on the other phone it stands at every task of this parent.

### What the app is for

**F04 Organise the move** · parent · S03, S04, S09, S16 · U01, U02
The two parents organise their move to another city in one place (U01, U03). Why: Otherwise the day stands in one phone and the list in the other one (guess: two parents, two phones). Starts: No move yet, "Start our move" (usual). Sees: From where to where, and when (usual). Does: Types a name and both cities, chooses moving day (usual). Step by step: Start our move → Make our plan (usual). Then: The move is there with its tasks; day and cities can be changed as long as it exists (usual). The other side: The other parent sees nothing of it before joining with a link (usual). Rules: R07, R17, R33, R34, R45. Remembers: T1, T2, T3, T4. Needs: F01. Leads to: F05, F06, F08, F10, F11, F25. What if: Both parents have started a move: There are two plans. One parent invites, the other one joins and thereby leaves their own (guess: both want to begin); The app is closed before "Make our plan": There is no move yet. One begins again at No move yet (guess: three fields are quickly filled); The family does not move after all: The parents leave it. With the last one the plan is deleted (guess: no page of its own for something so rare). Not part of it: No second move at the same time, no button for the end of the move, no amounts of money (guess: one move is enough at a time). Done when: Make a plan: both cities and moving day stand in Our move, and Tasks is not empty (usual).

**F05 List of things to do** · parent · S06, S07 · usual
The parents see everything to do before, on and after moving day, sorted by when it is due. Why: A move has dozens of small things, and one forgotten thing holds up the rest (guess: so many things in few weeks). Starts: Tasks, by itself. Sees: How far moving day is, and what comes next. Does: Reads, touches a task to see more. Step by step: Look at task. Then: Looking changes nothing; both parents have the same list. The other side: The other parent has the same tasks in the same order and is not told who looks. Rules: R03, R05, R06, R07, R09, R17, R19, R22, R36, R37, R38, R54. Remembers: T3. Needs: F04. Leads to: F23, F09, F24, F07. What if: Many tasks have the same date: Those that nobody has stand first, so that they are not overlooked (guess: a task without a name is the one that slips); Moving day has passed: The list goes on with the tasks after it, such as the new school. It does not close by itself (guess: much is left to do in the new city); No internet in the new flat: The list as it was loaded last stands there, with the time on top (guess: the empty flat often has no internet yet). Not part of it: No search, no view by weeks or months, no amounts of money (guess: the app stays small). Done when: With open tasks on three dates, the earliest stands above the others on both phones.

**F06 Ready-made list to start** · parent · S04, S06 · usual
The plan opens with the usual moving tasks, each with its date counted from moving day. Why: Who moves for the first time does not know what has to be cancelled (guess: most families move rarely). Starts: New move, "Make our plan". Sees: The first tasks with their dates. Does: Gives moving day; nothing else. Step by step: Make our plan. Then: The tasks belong to this family: each can be changed or deleted, for both. The other side: The other parent finds the same tasks when joining; until then nobody else has one. Rules: R05, R06, R07, R08, R17, R23, R39, R40, R41, R42, R56, R57. Remembers: T3, T4, T6. Needs: F04. Leads to: F05, F23. What if: A usual task does not fit this family: A parent deletes it for both; the other tasks stay as they are (guess: not every family has a cellar); A usual task was deleted by mistake: It does not come back by itself. A parent writes it again (guess: rare, and quickly done); The new city is in another country: The list knows nothing about visas or customs. The parents write such tasks themselves (guess: made for moves within one country). Not part of it: The list is the same for every family; nobody changes it from inside the app (guess: said to be left out). Done when: Make a plan three weeks before moving day: the missed tasks stand on top as "Do this now" (U07).

**F07 Add my own task** · parent · S08 · usual
A parent writes down something only this family has to do, with a date. Why: No ready-made list knows about the piano, the cat or the garden (guess: every family has its own things). Starts: Tasks, "Add task". Sees: The new task at its place in the list. Does: Types a few words, chooses date and person. Step by step: Add task → Save task. Then: The task stands in the list of both and can be changed or deleted by both. The other side: The other parent sees it in the list; a message comes only when the task is given to them (guess: not every note is news). Rules: R05, R18, R35, R36, R37. Remembers: T3. Needs: F04, F05. Leads to: F09, F13, F24. What if: The same task already stands there: Both stay. A parent deletes one of them (guess: the app cannot know what is meant); The plan holds no more tasks: The app says that the plan is full, and what was typed stays there until one is deleted (guess: nothing typed gets lost); The app is closed while writing: What was typed stands there again when "Add task" is touched next on this phone (guess: a call comes in between). Not part of it: No tasks that repeat, no smaller steps inside a task (guess: one line, one task). Done when: Write a task for Friday: it stands at Friday on both phones.

**F08 Change moving day** · parent · S06, S09 · usual
When moving day slips, a parent changes it, and only the tasks not booked yet move (U04). Why: Dating every task again by hand would take a whole evening (guess: a flat that is ready late is common). Starts: Tasks, "Change moving day"; Our move, "Change day or cities". Sees: How many tasks get another date, which booked ones stay (guess: only what really changes counts). Does: Chooses the new day. Step by step: Change moving day → Save changes. Then: Open tasks not booked have new dates for both; only another change of the day moves them again. The other side: The other parent gets a message, sees the new dates and can change the day again; no answer is needed (guess: both decide in the same way). Rules: R03, R04, R05, R06, R07, R10, R17, R21, R43, R45. Remembers: T2, T3. Needs: F04, F05. Leads to: F30. What if: The booked van stands on the old day: The page names each booked task before one saves. The parents call there themselves and change its date by hand (guess: the app cannot call anybody); Some dates then lie in the past: The page says before saving how many tasks then have to be done now. They stand on top until they are done (guess: a near day leaves no time for some); Both change the day at the same moment: The day saved last counts, and no task moves twice (guess: both hear the news from the landlord); Moving day has passed, but nobody has moved: Nothing happens by itself. The day can still be changed, and the open tasks follow (guess: delays are often known only on the day). Not part of it: No message to movers or other firms about the new day (guess: the app knows only the two parents). Done when: Choose a day two weeks later: an open task stands two weeks later, a booked one where it was.

**F23 Cross off a task with one tap** · parent · S06, S07, S14 · U12
One tap crosses a task off, and the other parent sees it. Why: With a box in the arms there is only one free finger (guess: the moment on moving days). Starts: Tasks, Task or Child, "Done" (usual). Sees: The task crossed off, the next one below it (usual). Does: Touches "Done" once (usual). Step by step: Done (usual). Then: The task stands among the done ones for both, with name and day; "Open again" brings it back (usual). The other side: The other parent sees it crossed off with the name and can open it again; no message comes (guess: many are crossed off on one day). Rules: R03, R20, R21. Remembers: T3. Needs: F05. Leads to: F26. What if: The wrong task was touched: It is found under "Show done tasks" and opened again from there (guess: one finger, quick touch); Both touch "Done" at the same moment: It is crossed off once and carries the name of the first one (guess: both come home from the same errand); The task was late: The task no longer counts as late, and a message not sent yet does not come (guess: nobody wants a warning for something done). Not part of it: No question whether one is sure, no points, no praise (guess: one tap means one tap). Done when: Touch "Done" on one phone: on the other phone, open beside it, the task is crossed off (usual).

**F24 Mark a task as booked** · parent · S07 · U04
A task marked as booked keeps its date when moving day changes. Why: The electrician does not come later just because the flat is ready later (guess: dates agreed with others are fixed). Starts: Task, "Booked" (usual). Sees: The word "Booked" next to the date (usual). Does: Touches "Booked"; a second touch takes it away (usual). Step by step: Look at task → Booked (usual). Then: The task says "Booked" for both and stays at its date until the mark or the date is changed (usual). The other side: The other parent sees "Booked" at the task and can take it away; no message comes (guess: it changes nothing for today). Rules: R03, R04, R05, R17, R21, R44. Remembers: T3. Needs: F05. Leads to: F08. What if: The firm cancels the date: A parent takes the mark away. The task stays at its date and moves with moving day from then on (guess: firms cancel, too); The firm offers another day: A parent changes the date by hand; the mark stays (guess: a new date is just as fixed); The booked day passes and nobody ticks it off: It becomes late like every other task (guess: booked is not done). Not part of it: No booking from the app; the parents agree the date with the firm themselves (guess: the app only remembers it). Done when: Mark a task as booked and change moving day: its date is the same as before (usual).

### Between people

**F09 Say who does what** · parent · S07, S08 · usual
A parent gives a task to one of the two or takes it over; the other one sees it. Why: Without a name each one thinks the other one is calling the school (guess: two parents, one phone call). Starts: Task, "I take it"; Write a task, "Save task". Sees: The name next to the task. Does: Touches "I take it" or chooses a name. Step by step: Look at task → I take it. Then: The name stands at the task for both, and reminders go to that parent until another name is chosen. The other side: Whoever is given a task gets a message and can give it back under "Change task"; no yes is needed (guess: the two talk to each other anyway). Rules: R03, R18, R21, R48, R61, R62, R64. Messages: M15. Remembers: T3, T7. Needs: F05. Leads to: F13, F30. What if: The other parent does not want the task: "Nobody yet" or the name of the giver is chosen under "Change task". Either way the giver gets one message that the task needs a name again (guess: else the giver relies on it); Both touch "I take it" at the same moment: The first touch counts. The second one sees the name of the other parent and can still take the task over (guess: both read the same late task); The other parent has not joined yet: One can take tasks oneself or leave them to nobody. Nothing is given to somebody who is not there (guess: the plan often starts with one parent). Not part of it: No task for both at once, no count of who does more (guess: it should not start a quarrel). Done when: Give a task to the other parent: the name stands there on both phones.

**F25 Send the other parent a link** · parent · S16, S17 · guess: the other parent can only join when somebody sends the link
The parent in the move sends the other one a link and sees whether it was answered. Why: The plan helps only when both look at the same list. Starts: Our move, "Invite the other parent" (usual). Sees: Whether the invitation is still open (usual). Does: Touches "Share the link", chooses whom to send it (usual). Step by step: Invite the other parent → Share the link (usual). Then: The invitation is open until it is answered, taken back or runs out; a yes brings the other parent in (usual). The other side: With the app, the link opens "Join this move" and "No, not our move"; until the answer it can be taken back. Rules: R01, R13, R46, R47, R61, R67. Remembers: T2, T7. Needs: F04. Leads to: F02, F30. What if: The link went to the wrong person: "Take the invitation back" ends it. Whoever is already in is removed in Our move; The other parent says no: The page says so. A new link goes out only when one makes it; The other parent does not react: The page shows how long it still counts, and the same link can be sent again; The other parent does not have the app yet: The words sent with the link say to get the app first. The invitation stays open meanwhile, and the same link works afterwards. Not part of it: No link for grandparents, friends or other helpers. Done when: Send the link to a second phone and join there: Our move shows both names (usual).

**F26 Open a done task again** · parent · S07 · guess: they left it to us; two parents share one plan and nothing changes in secret
A parent opens a task again that was ticked off too early, and the other one sees that. Why: Nobody looks again at a crossed-off task, and the school place is gone. Starts: Task, "Open again" (usual). Sees: Who ticked it off, and when (usual). Does: Touches "Open again" once (usual). Step by step: Show done tasks → Look at task → Open again (usual). Then: The task stands among the open ones for both, until one of them ticks it off again (usual). The other side: Whoever ticked it off gets a message, sees who opened it and can tick it off again. Rules: R03, R10, R24, R49, R61. Remembers: T3. Needs: F23. Leads to: F30, F23. What if: Its date has passed meanwhile: It counts as late at once. The message about late tasks comes only if none has come for this same date; The other parent ticks it off again: The last touch counts, and the task shows whose it was. The app does not decide who is right; One opens a task one has ticked off oneself: No message goes out. Not part of it: No field for a reason. Done when: Open a done task again: on the other phone it is open and names who did it (usual).

### Made for these people

**F10 Box list** · parent · S10, S11, S12 · usual
A parent writes down each box with its room and a few words (U08). Why: In the new flat all boxes look the same from outside (guess: many boxes, one kind). Starts: Boxes, "Add box". Sees: The number to write on the box. Does: Chooses the room, types a few words. Step by step: Add box → Save box → Next box. Then: The box stands in the list of both under its number; the number stays when room or words change (guess: it is written on the box with a pen). The other side: The other parent sees the box and can change it; no message comes. Rules: R18, R21, R22, R50, R51, R52, R53, R58. Remembers: T5, T6. Needs: F04. Leads to: F27, F28. What if: Both write down a box at the same moment: Each box gets its number only when it is saved, so both have different ones (guess: two people pack in two rooms); The wrong number was written on a box: Room and words are changed in the app, so that they fit the number on the box (guess: a pen cannot be taken back); Things for two rooms are in one box: The box goes to the room where most of it belongs. The rest stands in the words (guess: happens with every last box). Not part of it: No search for a single thing, no photo of the box, no labels to print (guess: a few words and a pen are enough). Done when: Save a box for the kitchen: it stands with its number under "Kitchen" on both phones.

**F11 Things for each child** · parent · S13, S14, S15 · usual
For each child the parents see what to leave in the old city and what to find in the new. Why: Between boxes parents forget that the new school wants papers from the old one (guess: school papers take weeks). Starts: Children, "Add child". Sees: What is still to do for this child. Does: Types the first name, ticks off tasks. Step by step: Add child → Save child → Look at task → Done. Then: The usual tasks of the child also stand among all tasks; going back does not take them away (guess: one list for everything). The other side: The other parent sees the child and its tasks too and can change both; no answer is needed. Rules: R06, R07, R17, R18, R21, R22, R23, R54, R55, R56, R57. Remembers: T3, T4, T6. Needs: F04, F05, F06. Leads to: F23, F09. What if: The child is a baby and has no school yet: The parents delete the tasks that do not fit; the others stay as they are (guess: not every child has a school or a club); The child is added two weeks before moving day: Its usual tasks come at once. Those that should already be done stand under "Do this now" (guess: same as in the rest of the plan); Both parents add the same child at the same moment: The child stands there twice. One of them is taken out, and only its own tasks go (guess: easier than comparing names); A child was taken out by mistake: The child is added again and gets the usual tasks anew. Tasks the parents wrote for it are lost (guess: the question before it warns of this). Not part of it: No birthday, no health notes, no papers of the child, no suggestions for schools (guess: the plan needs only a name). Done when: Add a child: the name stands under Children, its tasks stand there and among all tasks.

**F27 Mark a box to open first** · parent · S10, S11, S12 · U08
A parent gives a box the mark that it is one of those the family opens first. Why: On the first evening nobody wants to open every box to find the kettle (guess: first evening in the new flat). Starts: Write a box or Box, "Open first" (usual). Sees: The boxes to open first, on top of the list (usual). Does: Touches the mark once (usual). Step by step: Add box → Open first → Save box (usual). Then: The box stands on top for both until it is unpacked or the mark is taken off again (guess: the mark is for the first days). The other side: The other parent sees the mark in the list and can take it off; no message comes (usual). Rules: R21, R53, R58, R59. Remembers: T5. Needs: F10. Leads to: F28. What if: Nearly every box has the mark: All of them stand on top. The app sets no limit and gives no warning (guess: the family knows best); A change of mind when the box is already closed: A second touch takes the mark off, and the box stands among the others again (guess: one touch there, one touch back); One sets the mark, the other one takes it off: It says so on both phones, and the last touch counts (guess: a mark is quickly set again). Not part of it: No order among the boxes to open first (guess: the number is enough). Done when: Mark a box, open the box list on the other phone: the box stands on top (usual).

**F28 Tick a box as unpacked** · parent · S10, S11 · guess: in the new home one wants to see what is still closed
A parent ticks a box when it is empty, and it leaves the packed ones. Why: Otherwise both look again for boxes the other one has long emptied. Starts: Boxes or Box, "Unpacked" (usual). Sees: Which boxes are still packed (usual). Does: Touches "Unpacked" once (usual). Step by step: Look at box → Unpacked (usual). Then: The box stands only among the unpacked ones for both; "Still packed" brings it back. The other side: The other parent sees it gone from the packed ones and can bring it back; no message comes (usual). Rules: R21, R53, R59. Remembers: T5. Needs: F10. What if: The wrong box was touched: It is found under "Show unpacked boxes", and "Still packed" puts it back; Both tick the same box at the same moment: It is ticked once; the second touch changes nothing; A box is only half empty: It stays packed until somebody touches "Unpacked". There is nothing in between; The last box is unpacked: The plan stays open with its tasks. Nothing closes by itself. Not part of it: No ticking of single things in a box. Done when: Touch "Unpacked": the box is gone from the packed ones on both phones (usual).

### Safety

**F12 Remove a person from the move** · parent · S03, S16 · usual
The parent who started the move removes the other one, who then no longer sees the plan. Why: When a stranger has come in through the link, the plan must be private again (guess: a link can be passed on). Starts: Our move, "Remove the other parent". Sees: The name, and what the person then loses. Does: Says yes or no to the question. Step by step: Remove the other parent. Then: The place of the other parent is empty and a new link can go out; only a new link brings somebody back. The other side: The removed person gets a message, no longer sees the plan and cannot object; they can start their own (guess: somebody has to have the last word). Rules: R14, R15, R60. Messages: M1. Remembers: T1, T2. Needs: F04, F02. Leads to: F25. What if: The person is just looking at the plan: The plan closes in front of them, and No move yet stands there (guess: what is private stays private); The phone of the person has no internet: The plan loaded last can still be read there. It goes as soon as the phone is connected (guess: the app cannot reach the phone before); The real other parent was removed by mistake: A new link brings them back. Their open tasks belong to nobody until somebody takes them (guess: one touch too fast); The parents quarrel and one removes the other: The one who started it keeps the plan. The app does not judge between the two (guess: the app cannot know who is right). Not part of it: No list of blocked people, no report to us (guess: without a link nobody comes in). Done when: Remove the other parent: their phone shows no task any more, and the place in Our move is empty.

### Messages

**F13 Reminder before a task is due** · parent · S07 · usual
The parent who has a task gets a message in time before its date. Why: Between work and boxes nobody opens the list every day (guess: weeks full of other things). Starts: by itself. Sees: Which task, and that its day is near. Does: Touches the message, reads the task. Then: The message changes nothing; the task stays open until somebody ticks it off. The other side: The other parent gets none, except when nobody has the task (guess: it is not their task). Rules: R11, R63, R65, R66. Messages: M2, M3, M4. Remembers: T3. Needs: F05, F09. Leads to: F29. What if: The task changes hands after the reminder: The new one gets no reminder for it any more, but hears that the task is now theirs (guess: two messages for one task are too many); The date of the task is moved: The reminder moves along. If it has already come, it comes once more before the new date (guess: the old one was for another day); The phone does not allow messages: No reminder comes. The task still stands in the list at its date (guess: the list never depends on messages). Not part of it: No time of one's own for each task, no reminder by email (guess: one fixed time is easier to know). Done when: Give yourself a task three days from now: the next morning the reminder stands on the phone.

**F29 Message when a task is late** · parent · S06, S07 · U05
When the last day of a task passes without it being done, both parents get a message. Why: If one has forgotten the electricity, the other one can still step in (guess: two heads forget less than one). Starts: by itself (usual). Sees: Which task is late (usual). Does: Opens the task, takes it or ticks it off (usual). Step by step: I take it → Done (usual). Then: The task counts as late in the list until it is done, deleted or has a new date (usual). The other side: Both get the same words without a name in them; either of them can take the task and finish it (guess: it should help, not blame). Rules: R08, R09, R10, R65, R66. Messages: M5, M6. Remembers: T3. Needs: F05. Leads to: F09, F23. What if: It was done long ago, only not ticked off: One touch on "Done" ends it for both (guess: ticking off is what one forgets); Nobody does anything after the message: No second message comes for this date; the list goes on showing the task as late. After a new date it can come again (guess: a second warning for the same day only annoys); One of the two has switched these messages off: The other one still gets the message. In the list both see the task as late (guess: each one decides for one's own phone). Not part of it: No count of who was late how often (guess: it should not start a quarrel). Done when: Let the date of a task pass: the next morning the message stands on both phones (usual).

**F30 Message about the other parent's changes** · parent · S07, S17 · guess: a task that was given or opened again helps only if the other one hears of it
A parent gets a message when the other one changes something they have to know at once. Why: Otherwise one takes a free day for a moving day that no longer counts. Starts: by itself (usual). Sees: What has changed, and who did it (usual). Does: Touches the message, reads what has changed (usual). Then: The change counts already; nothing has to be confirmed (usual). The other side: The one who made the change is not told whether the message was read. Rules: R61, R62, R64, R65, R66. Messages: M7, M8, M9, M10, M11, M12, M13, M15. Remembers: T3, T7. Needs: F02. Leads to: F31. What if: The other parent gives several tasks one after the other: They come together in one message; The other parent ticks off a task or writes down a box: No message comes; it stands in the list; The change was changed again before one reads it: The message opens the task or the day as it is now; The other parent gives back a task one gave them: One message says that the task needs a name again. Without it one would think it is taken care of. Not part of it: No news about boxes, children or tasks ticked off. Done when: Give the other parent a task by day: within 10 minutes the message stands on their phone and opens it.

**F31 Switch messages on and off** · parent · S18 · guess: the reminder can be switched off, so the other messages can, too
Each parent decides for each kind of message whether it comes to their phone. Why: Who gets too many switches all of them off and misses the late task. Starts: Me, the switches under the email address (usual). Sees: Which kinds are on (usual). Does: Touches a switch (usual). Step by step: Me → Reminders (usual). Then: It counts at once; switching on again does not bring back what was missed (usual). The other side: The other parent is not told and has switches of their own (usual). Rules: R65, R66, R70. Remembers: T1. Needs: F13, F29, F30. What if: The phone itself lets no message through: The app says so next to the switches and shows the way to the settings of the phone; One says no when the phone asks for the first time: The app works without messages and does not ask again by itself; Both have switched off "Late tasks": Nobody gets a message. The task still stands in the list as late. Not part of it: No hours to choose, no messages by email. Done when: Switch off "Reminders": no reminder comes any more, but the message about a late task does (usual).

### Money

not needed: it is free for families, so nobody pays, gets or sees money in the app (U06)

### Settings and account

**F14 Delete my account** · parent · S18, S20 · usual
A parent deletes the account for good, with name and email address. Why: Whoever is done with the app wants nothing of theirs left behind (guess: a move ends one day). Starts: Me, "Delete my account". Sees: What goes and what stays. Does: Reads it, then says yes. Step by step: Delete my account → Delete for good. Then: Name and address are gone at once and do not come back; the same address starts as somebody new. The other side: The other parent gets a message, keeps the plan and can take over the open tasks (guess: somebody must do them now). Rules: R14, R15, R16, R61, R64, R67, R68, R70. Messages: M14. Remembers: T1, T2. Needs: F01. What if: A change of mind the next day: Nothing comes back. One signs in as somebody new and needs a new invitation from the other parent (guess: deleted means deleted); One is still signed in on a second phone: That phone shows Welcome as soon as it is connected, and nothing of the plan (guess: one account, several phones); The internet goes while deleting: Nothing is deleted until the app says so. One stays on the page and touches again (guess: half deleted would be worst). Not part of it: No pause for the account, no copy of the plan to take along (guess: small app). Done when: Delete for good, sign in with the same address: there is no move and no name.

**F32 Leave our move** · parent · S16 · guess: both parents often start a plan each, and then one of them has to get out of the wrong one
A parent leaves the move and can then start or join another one. Why: Whoever joined the wrong move must get out without asking anybody. Starts: Our move, "Leave our move" (usual). Sees: The question, and what happens to the plan (usual). Does: Says yes or no to the question (usual). Step by step: Leave our move (usual). Then: One stands at No move yet and no longer sees the plan; only a new invitation brings one back. The other side: The other parent gets a message at once, between 21 and 8 o'clock only at 8 o'clock, and takes over the open tasks. Rules: R02, R14, R15, R16, R61, R64, R67, R68. Messages: M14. Remembers: T1, T2, T3. Needs: F04. Leads to: F04, F02, F25. What if: One left by mistake: The other parent sends a new invitation. The tasks one had before must be taken again; Both leave at the same moment: The second one is now the last parent and is asked again, because the whole plan would go; The one who started the move leaves: That one now has the right to remove whoever is invited next. Not part of it: No way back into the move on one's own. Done when: Leave on one phone: it shows No move yet, the other phone still shows the whole plan (usual).

**F33 Sign out** · parent · S18 · usual
A parent signs out on this phone; the plan stays as it is. Why: A phone that is sold or lent must not show the family's plan (guess: children and boxes are private). Starts: Me, "Sign out". Sees: That nothing in the plan is lost. Does: Touches once. Step by step: Me → Sign out. Then: This phone shows nothing of the plan and gets no messages; signing in brings everything back. The other side: The other parent notices nothing; the tasks stay with the one who signed out. Rules: R68, R69. Needs: F01. Leads to: F01. What if: Signed out by accident: The same address and a new code bring the whole plan back (guess: nothing was deleted); A task becomes late while one is signed out: The other parent still gets the message. This one sees the late task after signing in (guess: the phone no longer belongs to the plan); Another person uses the phone afterwards: Somebody new can sign in there and sees only their own move (guess: parents share a tablet). Done when: Sign out: Welcome stands there, and no message comes to this phone any more.

**F34 Write to us for help** · parent · S18 · usual
A parent who is stuck writes us an email from the app. Why: When an invitation does not work, there is nobody else to ask (guess: only two people are in the plan). Starts: Me, "Write to us"; The code, "Still nothing? Write to us" (guess: whoever gets no code never reaches Me). Sees: An email with our address already filled in. Does: Writes what went wrong and sends it. Step by step: Me → Write to us. Then: The email stands among the sent ones of the parent; nothing in the plan changes. The other side: The other parent notices nothing; we read the email and answer by email. Rules: R71, R72, R73. Needs: F01. What if: The phone has no email app set up: The app shows our address, and one touch copies it (guess: many only read email in the browser); The code never comes: The page with the code has its own way to us: it opens the same email, or shows our address to copy (guess: without the code one is stuck there); No internet: The email opens all the same; the email app sends it when the phone is connected (guess: the empty flat often has no internet yet). Not part of it: No talking to somebody live, no phone number, no page with questions and answers (guess: the app stays small). Done when: Touch "Write to us": an email opens with our address and two lines about app and phone.

### Behind the scenes

not needed: only two parents who know each other meet in a move, nothing is public, and they said no to somebody who looks after the ready-made list (guess)


## 5. Not included

| What | Kind | Why, in the person's words | Instead | What falls away with it |
| --- | --- | --- | --- | --- |
| N1 Payment anywhere in the app | refused | taken off the list by the person (U06) | Nobody ever pays: it is free for families. | prices; a page to pay; paid extras |
| N2 Invite helpers | refused | taken off the list by the person (U02) | A parent tells a helper in person what to do and keeps the task. | people who see only some tasks |
| N3 Find a thing in the boxes | later | put off by the person (U02) | The few words of every box stand in its row, and the boxes to open first stand on top. | a field to type in above the box list |
| N4 Who needs the new address | later | put off by the person (U02) | One usual task in the ready-made list reminds the parents to tell everybody the new address. | a list of offices and people to tell |
| N5 Compare moving companies | refused | taken off the list by the person (U02) | A parent writes a task of their own, such as calling a company, and puts the answer into its note. | offers side by side |
| N6 What the move costs | later |  | A parent can write a sum into the note of a task. | sums and totals |
| N7 Finish the move | later |  | The plan stays as it is; when nothing is open, no more messages come. | a list of old moves |
| N8 Look after the ready-made list | refused | taken off the list by the person (U02) | The list comes with the app; each family changes its own tasks. | a page for somebody who runs the app |
| N9 Photos of boxes | offered, not picked | they chose room and a few words | Room and a few words. |  |
| N10 Chat between the parents | offered, not picked | two parents live together and talk | A task has a note both can read. |  |
| N11 Changing things without internet | offered, not picked | box numbers have to come from one place | Everything can be read without internet. |  |
| N12 Dates in the calendar of the phone | offered, not picked | reminders do the same here | The app reminds in time. |  |


## 6. The main paths

**P1 Coming in for the first time and making our plan** (parent) · F01, F04, F03, F06, F05 · S01 → S01 → S02 → S02 → S03 → S04 → S04 → S04 → S04 → S06 · U02
1. S01: Write my email address
2. S01: Touch "Send me the code"
3. S02: Write the code from the email
4. S02: Touch "Come in"
5. S03: Touch "Start our move"
6. S04: Write my name
7. S04: Write the old city and the new city
8. S04: Choose moving day
9. S04: Touch "Make our plan"
10. S06: Read what stands under "Do this now"

What if: The email with the code does not come: One stays at The code and touches "Send a new code" (guess: the most common stop); One stops before "Make our plan": There is no move yet. At the next opening No move yet stands there (guess: a child calls, the phone goes away).

Done when: Somebody new stands in Tasks, sees the days to moving day and the usual tasks (usual).

**P2 Coming back on a new phone** (parent) · F01, F05 · S01 → S01 → S02 → S02 → S06 · usual
1. S01: Write the same email address
2. S01: Touch "Send me the code"
3. S02: Write the code from the email
4. S02: Touch "Come in"
5. S06: See the plan as it was on the old phone

What if: Another address is typed than before: No move yet stands there. One goes to Me, signs out and comes in with the right address (guess: many have two addresses); The old phone is still signed in: Both phones work and show the same plan (guess: the old phone often lives on).

Done when: The new phone shows the same open and done tasks as the old one.

**P3 Bringing in the other parent** (parent) · F25, F30 · S16 → S17 → S17 → S16 · guess: somebody has to send the link before the other one can join
1. S16: Touch "Invite the other parent"
2. S17: Touch "Share the link"
3. S17: Send the link in the app the phone offers
4. S16: See the name of the other parent, days later

What if: One closes the phone's choice without sending: One stands at Invite the other parent and touches "Share the link" again; No answer comes: The invitation runs out, and one makes a new one at Invite the other parent.

Done when: Both names stand in Our move, on both phones (usual).

**P4 Joining as the other parent** (parent) · F01, F02, F03 · S01 → S01 → S02 → S02 → S03 → S05 → S05 → S05 → S06 · U02
1. S01: Write my email address
2. S01: Touch "Send me the code"
3. S02: Write the code from the email
4. S02: Touch "Come in"
5. S03: Touch "I have an invitation"
6. S05: Read which move it is and who invites me
7. S05: Write my name
8. S05: Touch "Join this move"
9. S06: See the same tasks as the other parent

What if: The invitation no longer works: One reads that at Invitation, goes back to No move yet and asks for a new link (guess: the link lay around too long); It is the move of somebody else: One touches "No, not our move" and stands at No move yet (guess: the link was sent to the wrong person).

Done when: Both phones show the same tasks, and both names stand in Our move (usual).

**P5 A task of our own, from writing it down to crossing it off** (parent) · F07, F09, F24, F13, F23 · S06 → S08 → S08 → S08 → S08 → S07 → S07 → S07 · U02, U12
1. S06: Touch "Add task"
2. S08: Write what is to do
3. S08: Choose the date
4. S08: Choose who does it
5. S08: Touch "Save task"
6. S07: Touch "Booked" when the date is fixed with somebody
7. S07: Open the reminder on the phone, days later, and read the task
8. S07: Touch "Done"

What if: One goes back before "Save task": The app asks first. Without saving one stands in Tasks, and there is no new task (guess: one is called away while typing); The date with the firm falls through: One stays at Task, takes "Booked" away and gives the task a new date (guess: firms cancel, too).

Done when: The task is crossed off on both phones, and no message about a late task comes (usual).

**P6 Moving day slips** (parent) · F08, F24, F05 · S06 → S09 → S09 → S09 → S06 · U04
1. S06: Touch "Change moving day"
2. S09: Choose the new moving day
3. S09: Read how many tasks move and which booked ones stay
4. S09: Touch "Save changes"
5. S06: See the tasks at their new dates

What if: The internet goes before "Save changes": Day and dates stay as they were. One stays at Change our move until the phone is connected (guess: the new flat often has no internet yet); A booked date does not fit the new day: The task keeps its date. One opens it from Tasks and changes it by hand after a call (guess: the van was ordered for the old day).

Done when: Open tasks stand at new dates, booked and done ones where they were (usual).

**P7 A task was forgotten** (parent) · F29, F09, F23 · S07 → S07 → S07 · U05
1. S07: Open the message that the task is late
2. S07: Touch "I take it"
3. S07: Touch "Done" when it is done

What if: The other parent was faster: At Task stands who ticked it off. Nothing is left to do, and one goes back to Tasks (guess: both got the same message); Neither of them can do it now: One gives it a new date under "Change task"; it is then no longer late (guess: offices are closed on some days).

Done when: The task is crossed off and no longer late, on both phones (usual).

**P8 A task was ticked off too early** (parent) · F26, F30 · S06 → S06 → S07 → S07 → S06 · guess: they left it to us
1. S06: Touch "Show done tasks"
2. S06: Touch the task that is not really done
3. S07: Read who ticked it off
4. S07: Touch "Open again"
5. S06: See the task among the open ones

What if: The wrong done task was opened again: One touches "Done" at Task, and it is crossed off again; The other parent ticks it off once more: Task shows who did it last. The two talk about it; the app does not decide.

Done when: The task is open on both phones, and the other parent sees who opened it (usual).

**P9 A box, from the old kitchen to the new one** (parent) · F10, F27, F28 · S10 → S12 → S12 → S12 → S12 → S11 → S10 → S10 → S11 · U08
1. S10: Touch "Add box"
2. S12: Choose the room it goes to
3. S12: Write a few words about what is in it
4. S12: Touch "Open first"
5. S12: Touch "Save box"
6. S11: Copy the large number onto the box
7. S10: Look at the boxes to open first, on the first evening
8. S10: Touch the box with the kettle
9. S11: Touch "Unpacked"

What if: The app is closed before "Save box": The box has no number yet. One begins again at Boxes with "Add box" (guess: both hands are needed for the tape); The wrong box was ticked as unpacked: One finds it at Boxes under "Show unpacked boxes" and touches "Still packed" (guess: boxes look alike).

Done when: Number, room and words fit the real box; after unpacking it is gone from the packed ones (usual).

**P10 A child changes school** (parent) · F11, F09 · S13 → S15 → S15 → S14 → S14 → S07 · U02
1. S13: Touch "Add child"
2. S15: Write the first name
3. S15: Touch "Save child"
4. S14: Read what to leave and what to find
5. S14: Touch the task about the new school
6. S07: Touch "I take it"

What if: The child was added twice: One opens one of the two, touches "Change child" and takes it out; one stands at Children (guess: both parents had the same thought); The new school is not known yet: The task stays open at Child with its date, until somebody finishes it (guess: places are given late).

Done when: The child stands under Children, and the task about the new school has my name (usual).

**P11 The wrong person is in our move** (parent) · F12 · S16 → S16 → S16 · U02
1. S16: Touch "Remove the other parent"
2. S16: Say yes to the question
3. S16: See that the place of the other parent is empty

What if: One says no to the question: Nothing changes, and one stays at Our move (guess: a touch by mistake); One did not start the move: The button says that only the one who started it can do this. One can leave at Our move (guess: the stranger may have started it).

Done when: The removed phone shows No move yet; in Our move the second place is empty (usual).

**P12 Being removed and starting again** (parent) · F12, F04 · S03 → S03 → S04 → S04 → S06 · guess: the one who is removed has to land somewhere, too
1. S03: Open the message and read that I am no longer in the move
2. S03: Touch "Start our move"
3. S04: Fill in the new move
4. S04: Touch "Make our plan"
5. S06: See my own new plan

What if: One was removed by mistake: The other parent sends a new link. "I have an invitation" leads back into the old plan; One never saw the message: At the next opening No move yet stands there and says the same.

Done when: My own new plan stands in Tasks, and nothing of the old one can be seen (usual).

**P13 Setting up what comes to my phone** (parent) · F31, F03, F34, F33 · S16 → S18 → S19 → S19 → S18 → S18 → S18 → S01 · usual
1. S16: Touch "Me"
2. S18: Touch "Change my name"
3. S19: Write the new name
4. S19: Touch "Save my name"
5. S18: Switch off "Reminders"
6. S18: Touch "Write to us"
7. S18: Touch "Sign out"
8. S01: Stand at the beginning again

What if: One goes back before "Save my name": The old name stays, and one stands at Me (guess: just looking, not changing); One signs out by mistake: One comes in again at Welcome with the same address; name and switches are as before (guess: the button is close to others).

Done when: The other phone shows the new name, no reminder comes, and Welcome stands on this phone.

**P14 Leaving the move and leaving for good** (parent) · F32, F14 · S16 → S16 → S03 → S18 → S20 → S20 → S01 · U02
1. S16: Touch "Leave our move"
2. S16: Say yes to the question
3. S03: Touch "Me"
4. S18: Touch "Delete my account"
5. S20: Read what goes and what stays
6. S20: Touch "Delete for good"
7. S01: Stand at the beginning, as somebody new

What if: One is the last parent in the move: The question says that the whole plan goes. With no one stays at Our move (guess: nobody should lose the plan without knowing); One thinks better of it on the last page: One touches "Keep my account" and stands at Me; the move is already left (guess: two steps, two decisions).

Done when: The same address starts as somebody new, and the other parent still has the whole plan (usual).


## 7. Rules and figures

|  | Rule | From | Counts on |
| --- | --- | --- | --- |
| R01 | A move is used by just the two parents: at most two people are in it. | U03 | F02, F25, S05, S16, S17 |
| R02 | A parent is in one move at a time. Whoever joins another move leaves the one before; the app asks first. | guess: a family moves once, and both parents often start a plan before one invites the other | F02, F32, S05, S03 |
| R03 | Both parents see and change everything in their move, also a task the other one has or has ticked off. Every task shows who changed it last and when. Except: Removing the other parent has its own rule. | guess: they left it to us; two parents share one plan, and nothing changes in secret | F26, F09, F05, F08, F23, F24, S07, S06, S09, S14 |
| R04 | When moving day changes, only tasks not booked yet move. | U04 | F08, F24, S09, S06 |
| R05 | Each open task that is not booked keeps its distance to moving day, a usual one its weeks before or after, an own one that of the date it was given; its date is always counted from the new day. If this date still lies in the past, the task stays under "Do this now". Booked and done tasks keep their date. | guess: what is overdue must not jump ahead | F08, F24, F05, F06, F07, S09, S06 |
| R06 | Tasks for which the app works out a date that already lies in the past stand on top as "Do this now". None of them is left out. | U07 | F06, F05, F08, F11, S06 |
| R07 | Whenever the app itself works out a date that already lies in the past, the task comes under "Do this now" with the date of that day, whether it is a usual one or one the parents wrote. This happens when the plan is made, when moving day is set or changed, and when a child is added. It leaves the group only when it is done, when a parent gives it a date, or when the newly counted date lies ahead. Except: Booked tasks keep their date. | guess: else they would all be late the next morning | F06, F08, F05, F11, F04, S06, S09, S07, S14 |
| R08 | A task that came under "Do this now" counts as late only when it is still open 7 days later. | guess: otherwise a late start would send a pile of messages the next morning | F29, F06, S06 |
| R09 | When the date of a task has passed and it is not done, both parents get a message. Except: A task under "Do this now" becomes late 7 days after the day it came there; the message comes at 9 o'clock on the morning after that. | U05 | F29, F05, S06, S07 |
| R10 | The message about late tasks comes at 9 o'clock on the morning after the date, by the time of the parent's own phone, 1 time for each date of a task. When a late task gets a new date, by hand or because moving day changed, and this date passes too, both get the message again. Tasks that become late on the same day stand in 1 message. | guess: a new date can be forgotten, too | F29, F26, F08, S06, S07 |
| R11 | The reminder comes 2 days before the date at 9 o'clock in the morning to the parent who has the task. When nobody has it, both get it. Except: No reminder for a task that is written down less than 2 days before its date. | guess: two days leave time for a phone call on a working day | F13, S07 |
| R12 | It is free for families: no screen shows a price or asks for a payment. | U06 | F01, S01, S02, S03 |
| R13 | A move has 1 open invitation at a time, and it counts for 7 days. Opening the link changes nothing, as often as anybody does it: only "Join this move" or a confirmed "No, not our move" uses the invitation up. Without an answer it runs out, and the one who sent it can make a new one. | guess: looking must not close the door | F25, F02, S17, S05 |
| R14 | Only the parent who started the move can remove the other one; the other one can leave. When the parent who started it leaves or deletes the account, the one who stays counts from then on as the one who started it and can remove whoever joins next. | guess: somebody must always be able to | F12, F32, F14, S16 |
| R15 | When a parent leaves, is removed or deletes the account, the plan stays whole with the other one. The open tasks that parent had belong to nobody, and in place of the name stands "left our move". | guess: the family still has to move | F12, F32, F14, S16, S06, S07, S20 |
| R16 | When the last parent leaves or deletes the account, the move is deleted at once with all its tasks, boxes and children. The app says so and asks first. | guess: a plan without anybody in it is of use to nobody | F32, F14, S16, S20 |
| R17 | Moving day can stay open or be taken out again; then the usual tasks that are not booked stand without date and messages, in the order in which they are usually done. Booked and done tasks keep date and mark, booked ones also their messages. The app remembers the last known day: when a new day is set, every open task that is not booked, also one the parents wrote, moves by the days between the two. Except: When there never was a day, tasks the parents wrote keep the date they were given. | guess: booked stays, the rest follows | F04, F05, F06, F11, F08, F24, S04, S06, S09, S13, S14 |
| R18 | A move holds up to 300 tasks, 300 boxes and 8 children. A task has at most one parent who does it and belongs to at most one child. A box goes to one room. | guess: far more than a family needs, and still quick to look through | F07, F10, F11, F09, S08, S12, S15 |
| R19 | What a parent sees first after opening is the way to moving day. | U11 | F05, S06 |
| R20 | One tap crosses a task off, and the other parent sees it. | U12 | F23, S06, S07, S14 |
| R21 | What one parent changes stands on the other one's phone within 5 seconds when the app is open there, and else at the next opening. | guess: two people in two rooms must not do the same thing twice | F23, F09, F10, F11, F27, F28, F08, F24, S06, S07, S10, S11, S13, S14, S09 |
| R22 | Without internet everything that was loaded last can be read, and nothing can be changed. | guess: box numbers come from one place, so that two boxes never get the same one | F05, F10, F11, S06, S07, S10, S11, S13, S14 |
| R23 | The ready-made list holds 24 usual tasks for every move and 6 more for each child: 3 to leave in the old city and 3 to find in the new one. Parents can change and delete each of them. | guess: enough to forget nothing, short enough to read once | F06, F11, S06, S14 |
| R24 | Either parent can open a done task again, no matter who ticked it off, and the other parent sees that. | guess: you left this to us; both are responsible | F26, S07, S06, S14 |
| R25 | A sign-in code has 6 digits and works 1 time within 15 minutes. | guess: long enough to change to the email and back | F01, S02 |
| R26 | After 5 wrong tries a code no longer works. A newer code ends the older one. | guess: nobody can guess it | F01, S02 |
| R27 | A new code can be asked for 30 seconds after the last one, and at most 5 times an hour for one address. | guess: nobody can flood another one's mailbox | F01, S01, S02 |
| R28 | A phone stays signed in until the parent signs out or deletes the account. One can be signed in on several phones. | guess: nobody types codes on moving day | F01, S01 |
| R29 | Each email address stands for 1 parent. | guess: the plan must tell the two apart | F01, F02, S01 |
| R30 | Before the yes an invitation shows only who invites, the two cities, moving day and until when it counts; no tasks, boxes or children. | guess: a link can go to the wrong person | F02, S05 |
| R31 | The names of the two parents in a move are different; small and capital letters count as the same. | guess: the name tells who does a task | F03, S19, S04, S05 |
| R32 | A name has 1 to 30 letters. Each parent can change only their own, as often as they like. | guess: it must fit next to a task | F03, S19, S04, S05 |
| R33 | A move needs the name of the parent, the old city and the new city; moving day can stay open. | guess: without them the plan has no title | F04, F03, S04 |
| R34 | A move stays after moving day with everything in it, until the last parent leaves or deletes the account. Nothing ends by itself. | guess: the last box is unpacked months later | F04, S16, S06 |
| R35 | A task needs a few words, up to 120 letters, and a task the parents write needs a date. Who does it can stay open. | guess: every task needs its place in the list | F07, S08 |
| R36 | A task can get only a date from today on. Except: A date that has passed stays until somebody changes it. | guess: nobody plans for yesterday | F07, F05, S08 |
| R37 | When both change the same task at the same moment, what is saved last counts, and the task shows whose change it was. | guess: simple, and both can see it | F07, F05, S07, S08 |
| R38 | "This week" holds the open tasks with a date within the next 7 days that are neither late nor under "Do this now". | guess: no task stands in two groups | F05, S06 |
| R39 | 8 weeks before moving day 6 usual tasks are due: give notice for the old flat, book a van or movers, ask for free days at work, clear out the cellar, measure the new rooms, collect all papers in one folder. Except: While moving day is not known there are no dates. | guess: these take longest | F06, S06 |
| R40 | 4 weeks before moving day 6 usual tasks are due: cancel the electricity, move the internet, have the mail sent on and tell everybody the new address, get boxes and tape, give away what stays behind, find somebody to mind the children. Except: While moving day is not known there are no dates. | guess: firms need some weeks | F06, S06 |
| R41 | 1 week before moving day 6 usual tasks are due: pack what is opened first, use up what is in the freezer, take the furniture apart, keep a parking space free, ask the movers for the time, pack a bag for the first night. Except: While moving day is not known there are no dates. | guess: too early they would only be in the way | F06, S06 |
| R42 | 6 usual tasks belong to moving day and after: on the day read the meters in both flats, hand over the old keys, look for damage in the new flat; 1 week later find out who has to know that you live in the new city now, and tell them, put the name on the door, return the empty boxes. Except: While moving day is not known there are no dates. | guess: holds in every country | F06, S06 |
| R43 | When both change moving day at the same moment, the day saved last counts, and each task moves by the days between the first day and the last one. | guess: one day, one plan | F08, S09, S06 |
| R44 | Only a task with a date can be marked as booked. | guess: without a date nothing is fixed | F24, S07 |
| R45 | Moving day can be any day from today up to 24 months ahead. | guess: nobody plans a move for longer | F08, F04, S09, S04 |
| R46 | The days of an invitation count from the first touch on "Share the link". | guess: before that nobody can have it | F25, S17 |
| R47 | An invitation can be made only while the place of the other parent is empty. | guess: the plan is for two | F25, S17, S16 |
| R48 | When both touch "I take it" at the same moment, the first touch counts. | guess: first come, first served | F09, S07 |
| R49 | A task that is opened again keeps its date, its parent and the mark "Booked". | guess: only the tick was wrong | F26, S07, S06 |
| R50 | Boxes get the numbers 1, 2, 3 and so on in the order of saving. A number is never given a second time in the same move. | guess: the number is written on the box | F10, S10, S11, S12 |
| R51 | A box needs a room; the words, up to 100 letters, can stay empty. | guess: sometimes there is no free hand | F10, S12 |
| R52 | The app offers 8 rooms: kitchen, living room, bedroom, child's room, bathroom, hall, study, cellar. A room the parents type themselves is offered from the next box on. | guess: most boxes need no typing | F10, S12 |
| R53 | When both change the same box at the same moment, what is saved last counts. | guess: simple, and both can see it | F10, F27, F28, S11, S12 |
| R54 | When a child is taken out, its open tasks are deleted at once; its done tasks stay in the list with the name. | guess: what is done was done | F11, F05, S15, S14, S06 |
| R55 | Of a child the app keeps only a first name of up to 30 letters. | guess: children's data stays small | F11, S15 |
| R56 | A child gets its 6 usual tasks 1 time, when it is added. A deleted one does not come back. | guess: what was deleted was not wanted | F11, F06, S14, S15 |
| R57 | Leaving the old school, doctor and clubs is due 6 weeks before moving day; the new school 8 weeks before, the new doctor and clubs 2 weeks after. Except: While moving day is not known there are no dates. | guess: a school place takes longest | F11, F06, S14, S06 |
| R58 | Packed boxes with the mark "Open first" stand above all other packed boxes, the lowest number on top. | guess: needed on the first evening | F27, F10, S10 |
| R59 | An unpacked box keeps its room, words and mark, and either parent can put it back as packed at any time. | guess: a wrong touch must cost nothing | F28, F27, S10, S11 |
| R60 | From the yes on, a removed person can no longer see or change anything in the move. | guess: the reason for removing | F12, S16, S03 |
| R61 | Messages about the other parent come for 6 things only: a task given to me, a task I gave given back, a task I ticked off opened again, moving day changed, my invitation answered, the other parent gone by leaving the move or deleting the account. The sixth always comes, whatever the switch says. | guess: everything else can wait | F30, F09, F32, F14, F25, F26, S07, S06, S17, S18 |
| R62 | The first task given starts a wait of 10 minutes; then 1 message goes out with every task given in that time that is still open and still belongs to this parent. When none is left, no message comes. | guess: one evening of sharing out, one message | F30, F09, S07, S06 |
| R63 | Reminders for tasks with the same date stand in 1 message for each parent. | guess: many tasks fall on the same day | F13, S07, S06 |
| R64 | Between 21 and 8 o'clock no message about the other parent's changes comes; it comes at 8 o'clock if it is still true then. Except: The message to somebody who was removed comes at once. | guess: children sleep then | F30, F32, F14, F09, S18 |
| R65 | All 3 switches are on at the beginning. A switch counts for all phones of the parent. | guess: better one too many than a late task missed | F31, F13, F29, F30, S18 |
| R66 | The phone asks 1 time whether messages may come: when one has made or joined a move. | guess: before that there is nothing to tell | F31, F13, F29, F30, S06, S18 |
| R67 | When a move is deleted, its open invitation ends at the same moment. | guess: the link would lead to nothing | F14, F32, F25, F02, S16, S20, S05, S17 |
| R68 | Leaving the move and deleting the account each ask 1 time before anything happens; signing out does not ask. | guess: signing out loses nothing | F14, F32, F33, S16, S18, S20 |
| R69 | Signing out counts only for this phone; other phones of the same parent stay signed in. | guess: a sold phone, not the other one | F33, F01, S18 |
| R70 | Name, email address and switches of a deleted account are deleted at once. | guess: for good means now | F14, F03, F31, S20 |
| R71 | The email goes to the help address of Box by Box. Until you name it, the place for it stays empty and marked as missing. | open: only you know the address | F34, S18, S02 |
| R72 | How soon we answer is not promised anywhere in the app until you tell us. | open: only you know who answers | F34, S18, S02 |
| R73 | The app fills in only its own version and the kind of phone; no name, task, box or child from the plan. | guess: family matters stay with the family | F34, S18, S02 |


## 8. Messages to the phone

|  | When | To | Text | Opens | Switch | From |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | at once, when the parent who started the move removes the other one (F12) | the one who was removed | You are no longer in the move to Leipzig. You can start a move of your own. | S03 | always comes | guess: one must not find out by an empty app |
| M2 | in the morning, the set number of days before the date of an open task that a parent has (F13) | the parent who has the task | Coming up soon: cancel the electricity. This one is yours. | S07 | Reminders | guess: short enough to read in passing |
| M3 | at the same time as other reminders, when nobody has the task (F13) | both parents | Coming up soon, and nobody has it yet: cancel the electricity. | S07 | Reminders | guess: one of the two should take it |
| M4 | in place of single reminders, when several tasks have the same date (F13) | the parent who has them, or both when nobody has them | Several tasks are coming up soon. The first one: cancel the electricity. | S06 | Reminders | guess: one message, not five |
| M5 | at 9 o'clock on the morning after the date of a task has passed and it is not done; for a task under "Do this now" on the morning after its 7 days are over (F29) | both parents | Late and not done yet: cancel the electricity. Either of you can do it. | S07 | Late tasks | U05 |
| M6 | in place of single messages, when several tasks have become late on the same day (F29) | both parents | Several tasks are late now. The first one: cancel the electricity. Either of you can do them. | S06 | Late tasks | guess: one message, not five |
| M7 | 10 minutes after the other parent has given one a task, when it is the only one and still open and one's own; not when a task is only given back (F30) | the one who now has the task | Sofia has given you a task: call the new school. | S07 | Changes by the other parent | guess: one has to do something now |
| M8 | 10 minutes after the other parent has given one the first of several tasks, when more than one is still open and one's own (F30) | the one who now has the tasks | Sofia has given you several tasks. The first one: call the new school. | S06 | Changes by the other parent | guess: one message, not five |
| M9 | when the other parent opens a task again that one has ticked off (F30) | the one who ticked it off | Sofia has opened a task again that you ticked off: place at the new school. | S07 | Changes by the other parent | guess: one thinks it is done |
| M10 | when the other parent has set or changed moving day (F30) | the other parent in the move | Moving day is now 28 June, set by Sofia. Tasks not booked yet have new dates. | S06 | Changes by the other parent | guess: work and children hang on this day |
| M11 | when the other parent has taken moving day out (F30) | the other parent in the move | Moving day is open again, says Sofia. Usual tasks that are not booked have no dates for now. | S06 | Changes by the other parent | guess: booked dates stay |
| M12 | when the other parent has joined with the link (F30) | the one who sent the invitation | Jonas has joined your move. You both see the same plan now. | S17 | Changes by the other parent | guess: tasks can now be shared out |
| M13 | when the invitation was turned down (F30) | the one who sent the invitation | Your invitation was turned down. Did the link go to the right person? | S17 | Changes by the other parent | guess: one would wait for nothing |
| M14 | at once, between 21 and 8 o'clock only at 8 o'clock, when a parent has left the move or deleted the account and the other one is still in it (F32, F14) | the parent who stays | Jonas has left your move. The plan is still here; the open tasks Jonas had now belong to nobody. | S06 | always comes | guess: the open tasks need a new name soon |
| M15 | when the other parent gives back a task one gave them, by choosing "nobody yet" or one's own name; in place of the message about a task given (F30, F09) | the one who gave the task | Jonas cannot take this task: call the new school. It needs a name again. | S07 | Changes by the other parent | guess: otherwise one relies on the other one |


## 9. What the app must remember

| Thing | Details | How many | Counts on | From |
| --- | --- | --- | --- | --- |
| T1 Parent | the name the other parent sees, the email address for coming in; the other parent does not see it, the move this parent is in, if any, whether this parent started the move, which kinds of messages are switched on | two for each move (guess) | F03, F01, F04, F12, F14, F31, F32, F02 | guess: only the two parents use the app |
| T2 Move | the old city and the new city, moving day, or that it is not known yet, the last known moving day, also after it was taken out, the two parents, and who counts as the one who started it, the children coming along | one for each family at a time (guess) | F04, F08, F25, F12, F32, F14 | guess: a new day is counted from the last one |
| T3 Task | what is to do, in a few words, a few words more, if somebody wrote them, its date, or none, its distance to moving day: for a usual task the weeks before or after, for an own one that of the date it was given, who does it, or nobody, who gave it to this parent, if the other one did, the child it is for, if there is one, whether it came with the ready-made list or a parent wrote it, "Booked": either parent sets it and takes it away, "Do this now": the app sets it when a date it works out already lies in the past; it goes when the task is done, a parent gives it a date, or the newly counted date lies ahead, "Late": the app sets it when the date has passed, under "Do this now" only 7 days after the day it came there; it goes when the task is done or gets a new date, a task never stands in two groups: "Do this now" goes before "Late", who changed it last, and when | 40 to 80 for a family (guess) | F04, F05, F06, F07, F08, F09, F11, F13, F23, F24, F26, F29, F30, F32 | guess: the usual ones and some of their own |
| T4 Ready-made task | what is to do, in a few words, one or two sentences on what to think of, how many weeks before or after moving day it is due, whether every move gets it or each child, for a child: whether it is about leaving the old city or finding something in the new one | 30 in all, the same for every family (guess) | F04, F06, F11 | guess: those for every move and those for a child |
| T5 Box | its number, the room it goes to, a few words about what is in it, the mark "Open first": either parent sets it and takes it away, who wrote it down, and when, who unpacked it, and when | 30 to 100 for a family (guess) | F10, F27, F28 | guess: a household with children |
| T6 Child | the first name, the tasks for this child, who added the child, and when | one to three in a family (guess) | F10, F11, F06 | guess: most families |
| T7 Invitation | the move it is for, who sent it, and when, until when it counts, the link, the answer, and when it came | one for each move, seldom more than three (guess) | F09, F25, F02, F30 | guess: only one other parent is invited |
| T8 Sign-in code | the email address it was sent to, its digits, when it was sent, how often it was typed wrong | one that counts for each address, a handful in a whole move (guess) | F01 | guess: one signs in rarely |

The life of things: every state, how it comes about, what the others see.

| Thing | State | How it gets there | What the others see | What goes on, what comes next | Message |
| --- | --- | --- | --- | --- | --- |
| T1 | without a move (usual) | A parent comes in for the first time, leaves the move or is removed from it. | The other parent of the old move, if there was one, sees "left our move" in place of the name. | No reminders and no messages about tasks come. Whoever was removed gets a message about it. This parent can start a move or join one. |  |
| T1 | in a move (usual) | A parent touches "Make our plan" or "Join this move". | The other parent sees the name in Our move and at the tasks. | Reminders and messages begin. After joining, a message goes to the one who sent the invitation. It ends with leaving, being removed or deleting the account. |  |
| T1 | deleted (usual) | A parent touches "Delete for good". | The other parent sees "left our move" in place of the name, and the open tasks belong to nobody. | Name and email address are gone, and no message comes any more. The same address starts as somebody new. |  |
| T2 | active (usual) | A parent touches "Make our plan". | The other parent sees it only after joining. | Its tasks, boxes, reminders and messages run, also after moving day. If one parent leaves, is removed or deletes the account, it goes on for the other one. |  |
| T2 | deleted (usual) | The last parent leaves the move or deletes the account. | Nobody sees it any more; an open invitation leads to nothing. | All its tasks, boxes and children are deleted with it, and no reminder or message comes any more. It does not come back. |  |
| T3 | open | It comes with the ready-made list, a parent writes it, or a done one is opened again. | The other parent sees it in the list, with its date and who does it. | The reminder and the message about late tasks run. When it is given to the other parent, given back or opened again, a message goes out. If its parent leaves the move, it stays and belongs to nobody. |  |
| T3 | done (usual) | Either parent touches "Done". | The other parent sees it crossed off, with the name and the day. | No reminder and no message about it comes any more, and it stays where it is when moving day changes. Either parent can open it again or delete it. |  |
| T3 | deleted (usual) | Either parent touches "Delete task" and says yes to the question. | It is gone for both. | It does not come back, not even one from the ready-made list. No message goes out. |  |
| T5 | packed (usual) | A parent touches "Save box", or "Still packed" at an unpacked one. | The other parent sees it among the packed boxes. | It counts among those still to unpack. Either parent can change it, mark it, unpack it or delete it. |  |
| T5 | unpacked (usual) | A parent touches "Unpacked". | The other parent finds it only under "Show unpacked boxes". | It no longer counts among those still to unpack and leaves "Open first". Either parent can put it back as packed; room, words and mark are still there. |  |
| T5 | deleted (usual) | A parent touches "Delete box" and says yes to the question. | The box is gone for both. | It does not come back, and its number stays unused. No message goes out. |  |
| T6 | coming along (usual) | A parent writes the first name and touches "Save child". | The other parent sees the child under Children and its tasks in the list. | The usual tasks for a child come into the list. Either parent can change the name or take the child out. |  |
| T6 | taken out | A parent touches "Take child out" and says yes to the question. | The child is gone from Children for both. | Its open tasks are deleted, and no reminder comes for them; done ones stay in the list. Whoever wants the child back adds it anew. No message goes out. |  |
| T7 | sent | A parent touches "Share the link" for the first time. | The other parent sees it only after opening the link. | The days count down; opening the link changes nothing. It is accepted, turned down, taken back or runs out. If the one who sent it leaves or deletes the account, it ends with the move. |  |
| T7 | accepted (usual) | The other parent touches "Join this move". | Both see both names in Our move. | The link no longer works, and a message goes to the one who sent it. If one of the two leaves or is removed later, a new invitation is needed. |  |
| T7 | turned down (usual) | The other parent touches "No, not our move" and says yes to the question. | The one who sent it sees that it was turned down. | The link no longer works, and a message goes to the one who sent it. Only that parent can make a new one. |  |
| T7 | taken back (usual) | The one who sent it touches "Take the invitation back" and says yes to the question. | Whoever opens the link reads that it no longer works. | Nobody can join with it; no message goes out. A new one can be made at once. |  |
| T7 | run out (usual) | Its days are over without an answer. | Both see that it no longer works, the one on the page of the invitation, the other one behind the link. | Nobody can join with it; no message goes out. The parent in the move can make a new one. |  |
| T8 | sent (usual) | A parent touches "Send me the code" or "Send a new code". | The other parent sees nothing of it. | An email goes out: "Your code for Box by Box is 482913." An older code for this address stops working. It is used or runs out. |  |
| T8 | used (usual) | The right code was typed and "Come in" touched. | The other parent sees nothing of it. | It does not work a second time. The phone stays signed in. |  |
| T8 | run out (usual) | Its time is over, it was typed wrong too often, or a newer one was sent. | The other parent sees nothing of it. | Nobody comes in with it. The parent asks for a new one. |  |


## 10. Outside services, and without internet

| Service | For | In the preview | Counts on | From |
| --- | --- | --- | --- | --- |
| Sending emails | The code for signing in. | No email goes out; the screen "The code" shows the code that would have been sent. | F01 | usual |
| Messages to the phone | Reminders, late tasks and changes by the other parent when the app is closed. | The message appears as a strip at the top of the open app. | F13, F29, F30 | usual |
| Keeping the shared plan | The same tasks, boxes and children on both phones and on a new phone. | A made-up family with a made-up plan is kept on this phone only. | F01, F02, F05, F10 | usual |

**Without internet:** What cannot be done now stands in grey. It can still be touched, and then one short line says why, for example "No internet. You can read everything, changes work again when you are connected." (guess: one way for all is learned once; a dead button without a reason makes people touch again); Tasks, boxes and children loaded last can be read; on top stands when they were loaded (usual); Nothing is kept to be sent later: a change counts only when the phone is connected (guess: otherwise the two would see different plans); Crossing off, writing, inviting, coming in, signing out and deleting do not work; everything works again once connected (usual).


## 11. The look

**Style:** One thing at a time: Only the next few tasks, large and quiet, the rest stays out of sight (U09). Not chosen: The list on the fridge, Soft and friendly, Late evening planning.

**Colours:** Cardboard and tape: but green buttons, the orange is too loud. Cardboard and tape: ground #F7F0E6, card #FFFFFF, text #2E2419, quiet text #65553F, buttons and what matters most #1F7A3D, text on them #FFFFFF, marks and chosen things #2A6458, text on those #FFFFFF (U10). Not chosen: First morning there, Lamp between boxes, Children's room wall.

**Main screen:** Along the way to moving day: What to do now stands on top, then this week, then moving day; you see how close it is (U11). Not chosen: One plain list, The move at a glance.

**An app they like:** Our shopping list app. One tap and it is crossed off, and the other one sees it (U12).

**One thought**: A path of boxes to moving day: the next one stands open, all others are still closed. (guess: one thing at a time, on the way to the day)

**Where pictures stand**: No photos. A small drawing of a box stands only where a list is still empty. (guess: pictures would push the next task down)

**Words**: Says "now", "next" and "you both", never "deadline" or "user"; a no sounds like "Not yet. First choose a day." (guess: calm words for tired people)

**Must work for**: One free thumb, dusty fingers, a short look while standing, a flat without lamps. (guess: so it is between two boxes)

**Must not look like**: A planner from the office with tables, bars and red warnings everywhere. (guess: it is a family, not a project)


## 12. The screens

The main places at the bottom: S06 Tasks, S10 Boxes, S13 Children, S16 Our move.

### Getting in

**S01 Welcome** · parent · opened by first opening · from S05, S18, S20 · F01 · R12, R27, R28, R29 · usual
For: What is this, and how do I come in? Shows, the most important first: The name Box by Box and one sentence: "Your move to another city, one thing at a time." (guess: says what it is before asking for anything); One field for the email address; the letters are ready to type; Below it: "No password. We send you a code."; At the bottom: "Two parents? Each one comes in with their own address." (guess: otherwise both are the same person). One can: Send me the code: Sends a code to the address and opens the page for it → S02. Special moments: The very first person of a family: The page looks as always. Whether one starts a move or joins one is asked after the code (guess: one question at a time); One comes from the link of an invitation: On top stands "You have an invitation. Come in first, then you can open it." (guess: else the link seems broken); The address cannot be right: Below the field stands "Please look at the address again." What was typed stays there.

**S02 The code** · parent · from S01 · F01 · R12, R25, R26, R27, R71, R72, R73 · usual
For: Where is my code, and where do I type it? Shows, the most important first: One large field for the code; the numbers are ready to type; Above it "We sent it to" and the address one has typed; Below it: "Nothing there? Look among unwanted emails, too.", and under that "Still nothing? Write to us" (guess: without a code one is stuck here). One can: Come in: Leads to No move yet, or to Tasks when one is in a move. Whoever is in a move and came by a link sees Invitation first → S03 or S06 or S05 (guess: the invitation must not get lost); Send a new code: Sends another code to the same address; the one before no longer works → S02; Still nothing? Write to us: Opens an email to us; without an email app it shows our address to copy → S02 (guess: the same help as in Me). Special moments: The code is wrong: There stands "This is not the code. Please look again." The field is empty again; The code is too old or was typed wrong too often: There stands "This code no longer works." "Send a new code" is the green button; The address was wrong: One goes back; the address stands in its field and can be corrected; A code was sent only a moment ago: "Send a new code" stands in grey, with the seconds left next to it (guess: one sees that waiting is enough); Too many codes were asked for within an hour: There stands "No more codes for now. Try again at 18:40." "Still nothing? Write to us" stays (guess: one must know until when).

**S03 No move yet** · parent · opened by a message · from S02, S05, S16, M1 · F01, F02, F04, F12 · R02, R12, R60 · usual
For: How do I get to our plan: start it or join it? Shows, the most important first: On top "You are in no move yet."; Below it "One of you starts. The other one gets a link." (guess: both would otherwise start one); The two ways as large buttons, small at the bottom "Me". One can: Start our move: Opens the page for a new move → S04; I have an invitation: Opens the invitation from the link; without a link it says where to find it → S05; Me: Opens the page with my address, messages, signing out and deleting → S18. Special moments: The very first person of a family: "Start our move" is the green button, "I have an invitation" stands below it (guess: one of the two has to begin); One has opened the link of an invitation: On top stands "An invitation is waiting for you.", and "I have an invitation" is the green button (guess: the next step should be clear); One was removed or has left: On top stands "You are no longer in the move to Leipzig." Below it "You can start your own or join with a new link." (guess: says it plainly, without a reason); One has turned an invitation down: On top stands "You have said no. The other one has been told." (guess: one sees that it is over).

**S05 Invitation** · parent · opened by a shared link · from S02, S03 · F02, F03 · R01, R02, R13, R30, R31, R32, R67 · usual
For: Whose move is this, and do I want to be in it? Shows, the most important first: Large: "Anna invites you to the move from Hamburg to Leipzig." Below it moving day; A field "My name", with "The other parent sees it next to your tasks."; One sentence: "You both see and change everything." (guess: one should know before saying yes); Until which day the invitation counts. One can: Join this move: One is in the move and stands in its tasks; the other parent gets a message → S06; No, not our move: Asks once, then the invitation is over and the sender gets a message. Whoever is in a move stands in Tasks again → S03 or S06 (guess: one stays where one belongs); To our tasks: Stands there only for somebody who is in a move already; leads back to the tasks → S06 (guess: nobody ends in a page without a way on); Sign out: Stands there only at one's own link; signs out on this phone and keeps the link for whoever comes in next → S01 (guess: the other parent needs an own address). Special moments: The invitation has run out, was used or taken back: There stands "This invitation no longer works. Ask for a new link." Going back leads to No move yet, or to Tasks when one is in a move (guess: not everybody here is without a move); One comes without a link: There stands "Touch the link you were sent, or paste it here." with a field for it (guess: the link sits in another app); One is alone in a move of one's own: Above the buttons stands "When you join, you leave your move to Cologne. Nobody else is in it, so its plan is deleted."; One opens the link one has sent: There stands "This is your own invitation. Send it to the other parent." Below it "Are you the other parent? Then you came in with the same address. Sign out and come in with one of your own." (guess: parents often share one address); One is in a move with the other parent: Above the buttons stands "When you join, you leave your move to Cologne. Sofia keeps its plan, and your open tasks there belong to nobody." After joining Sofia gets a message (guess: somebody is left behind there); The link belongs to the move one is already in: There stands "You are already in this move." The only button is "To our tasks" (guess: old links are touched again).

### My profile

**S19 My name** · parent · from S18 · F03 · R31, R32 · usual
For: What does the other parent see as my name? Shows, the most important first: One field with the name as it is now; the letters are ready to type; Below it: "It stands next to your tasks. The other parent sees it.". One can: Save my name: Keeps the name and leads back to Me → S18. Special moments: The other parent has the same name: There stands "The other parent is already called that. Which other name fits?" The field stays as typed; One goes back after changing it: The app asks "Keep the old name?" Yes leads back to Me, no stays here.

### What the app is for

**S04 New move** · parent · from S03 · F04, F06, F03 · R17, R31, R32, R33, R45 · usual
For: What does the app have to know to make our plan? Shows, the most important first: A field "My name", with "This is what the other parent sees."; Two fields for the cities, "From" and "To"; Moving day, to choose; below it "Day not known yet"; One line: "Your list starts with the usual moving tasks. You add the children later." (guess: says what comes, asks for no more). One can: Make our plan: Makes the move and its tasks; one stands in Tasks → S06; Day not known yet: Leaves the day open; in its place stands "Not known yet", and a day can still be chosen → S04. Special moments: Moving day is only a few weeks away: Below the day stands "Some things are usually done earlier. They stand on top of your list." (guess: otherwise the first look is a shock); One was in a move before: The name from the move before stands there and can be changed; One goes back after typing something: The app asks "Throw away what you wrote?" Yes leads to No move yet, no stays here.

**S06 Tasks** · parent · main place 1 · opened by a message · from S02, S04, S05, S08, S09, M4, M6, M8, M10, M11, M14 · F05, F06, F23, F08, F29 · R03, R04, R05, R06, R07, R08, R09, R10, R15, R17, R19, R20, R21, R22, R23, R24, R34, R38, R39, R40, R41, R42, R43, R49, R54, R57, R61, R62, R63, R66 · usual
For: How far are we, and what is the next thing to do? Shows, the most important first: On top the way to moving day, with where we stand on it: "23 days to moving day" (U11); Always the first group, "Do this now": tasks for which the app worked out a date already past (U07); Directly below it the group "Late": all other late tasks, the oldest first; without any, it is not there (guess: no task stands in two groups); "This week" as quiet rows; below it one closed line, "Later: 14 tasks", with moving day as the end of the way (guess: one thing at a time, the rest out of sight); The first task of the top group stands large and open. Every other row holds task, date, "Booked" and who does it (guess: the next thing catches the eye); Done tasks stand only at the end under "Show done tasks", the newest on top, each with a name. One can: Done: Crosses the task off in its row; it leaves the open ones and the next one moves up → S06; Look at task: Touching a row opens the task → S07; Add task: Opens an empty page for a new task → S08; Change moving day: Opens the page with moving day → S09; Show done tasks: Shows the done tasks at the end of the list; a second touch hides them → S06; Later: Opens the later tasks in small rows by date, moving day as a line between; a second touch closes them → S06 (guess: the rest stays out of sight until one wants it). Special moments: Moving day is not known yet: On top stands "When do you move?" Booked tasks and own ones stand there by date, below them the usual ones without dates, in their order (guess: booked dates count even without a day); Everything for this week is done: There stands "Nothing more this week. Next: clear out the cellar, 3 May." (guess: a quiet moment is good news, too); Tasks stand under "Do this now": Above them stands "Usually done earlier. Start with the first one." One that is still open after 7 days stays there and gets the word "Late" (guess: many at once can frighten); Moving day is here or has passed: The way says "Today is moving day." From the next day on "Day 5 in the new home", and the tasks after it follow (guess: the app is used until the last box); The app is opened again: The line "Later" is closed, also when it was open before (guess: one thing at a time, each time).

**S07 Task** · parent · opened by a message · from S06, S08, S14, M2, M3, M5, M7, M9, M15 · F05, F23, F24, F09, F26, F13, F29, F30 · R03, R07, R09, R10, R11, R15, R20, R21, R22, R24, R37, R44, R48, R49, R61, R62, R63 · usual
For: What exactly is to do, by when, and who does it? Shows, the most important first: What is to do, large; below it the date and how many days are left; Who does it, or "Nobody has it yet"; "Booked" next to the date when the date is fixed with somebody; The few words more: for a usual task what to think of, for an own one what the parents wrote (guess: one should not have to look it up); The child it is for, if there is one; At the bottom who changed it last and when: "Ticked off by Jonas, Tuesday 18:20". One can: Done: Crosses the task off; the page then says who did it and when → S07; Open again: Puts a done task back among the open ones; the other parent sees who did that → S07; I take it: Puts my name to the task, also when the other parent has it → S07; Booked: Marks the date as fixed; a second touch takes the mark away → S07; Change task: Opens the task for writing: words, date, who does it → S08. Special moments: The task is done: On top stands "Done by Jonas, 3 May". In place of "Done" stands "Open again"; The task is late: On top stands "Late since 3 May. Either of you can do it." (guess: both have had the message); The task is already mine: There stands "You do it." in place of "I take it"; The task was deleted meanwhile: There stands "This task is no longer there." and one goes on to Tasks (guess: an older message can still lead here); The task stands under "Do this now": In place of the date and the days left stands "Do this now. Usually done earlier." Once it is late, "Late since" names the end of its 7 days (guess: a past date would only confuse).

**S08 Write a task** · parent · from S06, S07, S14 · F07, F09 · R18, R35, R36, R37 · usual
For: What has to be done, by when, and by whom? Shows, the most important first: A field "What is to do?"; the letters are ready to type; The date, to choose; Who does it: me, the other parent by name, or "nobody yet"; Which child it is for; usually "no child" stands there (guess: most tasks are for all); A second field, "Anything else?", for a phone number or what to bring (guess: one needs it standing in the shop). One can: Save task: Keeps the task and shows it → S07; Delete task: Asks "Delete this task for both of you?" Yes leads to Tasks, no stays here → S06 or S08. Special moments: A new task: The fields are empty, "nobody yet" is chosen, and "Delete task" is not there; One comes from the page of a child: The child is already chosen; The other parent is not in the move yet: Only "me" and "nobody yet" can be chosen; One goes back without saving: The app asks "Throw away what you wrote?" Yes leads back, no stays here; The app was closed while writing a new task: Words, date, person and child stand there again on this phone, above them "You had started this." After saving or throwing away the page is empty (guess: nothing typed gets lost).

**S09 Change our move** · parent · from S06, S16 · F08, F04 · R03, R04, R05, R07, R17, R21, R43, R45 · usual
For: What happens to our plan when the day or a city changes? Shows, the most important first: Moving day, large, with the day that counts until now below it; Once another day is chosen: "9 tasks get a new date, 3 booked ones stay." Only dates that really change count (guess: one sees it before saving); Below it each booked task with its date, the earliest first, also when the day is taken out (guess: these are the ones to call about); The old city and the new city, each to change. One can: Save changes: Keeps day and cities for both; one stands in Tasks and sees the new dates → S06; Day not known yet: Takes the day out, but only after "Save changes". There stands "The usual tasks that are not booked lose their dates. 3 booked ones stay." → S09 (guess: booked means fixed). Special moments: Some dates then lie in the past: There also stands "4 tasks then have to be done now.", also when the day was not known until now (guess: a near day must not be a shock); A day is set for the very first time: There stands "The usual tasks get their dates now. What you wrote yourselves keeps its date." (guess: later on own tasks move, too); The other parent has changed the day meanwhile: There stands "Sofia has just changed moving day to 14 June." The page counts anew before one can save (guess: otherwise one overwrites without knowing); One goes back after changing something: The app asks "Leave without saving?" Yes leads back, and everything stays as it was.

**S16 Our move** · parent · main place 4 · F04, F12, F25, F32 · R01, R14, R15, R16, R34, R47, R60, R67, R68 · usual
For: What is our move, and who is in it? Shows, the most important first: Large: "Hamburg to Leipzig", below it moving day and how many days are left; The two parents by name; "started this move" stands next to the one who did, or who stayed when that one went (guess: one sees who can remove somebody); The first names of the children coming along (guess: the whole family stands there); "Me" at the top right, "Leave our move" at the very bottom. One can: Change day or cities: Opens the page with moving day and both cities → S09; Invite the other parent: Opens the page with the link for the other parent → S17; Remove the other parent: Asks "Remove Jonas? Jonas then no longer sees your plan." After yes the place is empty → S16; Leave our move: Asks once. Yes leads to No move yet, no stays here → S03 or S16; Me: Opens the page with my name, messages and account → S18. Special moments: One is still alone in the move: In the second place stands "Nobody here yet", and "Invite the other parent" is the green button; An invitation is open: In the second place stands "Invited, no answer yet". A touch on "Invite the other parent" shows until when it counts; The last parent touches "Leave our move": The question says "You are the last one here. All tasks, boxes and children are deleted for good."; Moving day is open: In place of the day stands "Moving day not known yet".

### Between people

**S17 Invite the other parent** · parent · opened by a message · from S16, M12, M13 · F25, F30 · R01, R13, R46, R47, R61, R67 · usual
For: How does the other parent get into our plan? Shows, the most important first: In one line how it stands: "Not sent yet" or "Waiting for an answer, until 12 May"; Below it: "Whoever joins first gets the place. Send it only to the other parent." (guess: a link is quickly passed on); What the other parent then sees: "Anna invites you to the move from Hamburg to Leipzig." (guess: one knows what one sends). One can: Share the link: Opens the phone's own choice for sending, with "Join our move in Box by Box. Get the app first, then touch the link." → S17 (guess: the other one mostly has no app yet); Take the invitation back: Asks once, then the link no longer works for anybody → S17; Make a new invitation: Makes a new link, ready to share; an older one no longer works → S17. Special moments: The other parent has said yes: There stands "Sofia is in your move." There is nothing more to send; going back leads to Our move; The answer was no: There stands "The invitation was turned down. Maybe the link went to the wrong person?" "Make a new invitation" is the green button (guess: the usual reason for a no); The invitation has run out or was taken back: There stands "This link no longer works." "Make a new invitation" is the green button.

### Made for these people

**S10 Boxes** · parent · main place 2 · from S12 · F10, F27, F28 · R21, R22, R50, R58, R59 · usual
For: Which boxes do we have, and which do we open first? Shows, the most important first: On top the group "Open first": packed boxes with this mark, the lowest number on top (guess: they are needed on the first evening); Below it all other packed boxes in groups by room, the lowest number on top; One row holds the number, large, and the few words; Above the groups how many are left: "31 of 48 boxes still packed" (guess: one sees the end coming); Unpacked boxes stand only at the end, under "Show unpacked boxes", the last one unpacked on top. One can: Add box: Opens an empty page for a box → S12; Look at box: Touching a row opens the box → S11; Unpacked: Ticks the box in its row; it leaves the packed ones → S10; Show unpacked boxes: Shows the unpacked boxes at the end; a second touch hides them → S10. Special moments: No box yet: There stands "Tape on the first box? Add it here and write its number on it." Below it "Add box" (guess: says what to do with box and pen); The last box is unpacked: There stands "All boxes are unpacked." Below it only "Show unpacked boxes" and "Add box" (guess: a good moment, said plainly); No packed box has the mark: The group "Open first" is not there; the list begins with the first room.

**S11 Box** · parent · from S10, S12 · F10, F27, F28 · R21, R22, R50, R53, R59 · usual
For: Which number is this box, and what is in it? Shows, the most important first: The number, so large that one can read it while writing on the box (guess: the phone lies next to the box); The room it goes to, below it the few words; "Open first", when it has this mark; At the bottom who wrote it down, and when. One can: Next box: Opens an empty page for a box, with the same room chosen → S12 (guess: one packs room by room); Open first: Sets the mark; a second touch takes it away → S11; Unpacked: Ticks the box as unpacked; it leaves the packed ones for both → S11; Still packed: Puts an unpacked box back among the packed ones → S11; Change box: Opens the box for writing: room, words, mark → S12. Special moments: The box was just saved: Above the number stands "Write this on the box." (guess: the one thing to do now); The box is unpacked: There stands "Unpacked by Sofia, 3 July". "Still packed" stands in place of "Unpacked", and "Open first" is not there; The other parent has just deleted it: There stands "This box is no longer in the list." and one goes back to Boxes (guess: two people change one list).

**S12 Write a box** · parent · from S10, S11 · F10, F27 · R18, R50, R51, R52, R53 · usual
For: Where does this box go, and what is in it? Shows, the most important first: The rooms to touch, at the end "Another room" for a name of one's own (guess: touching is faster than typing with tape in the hand); A field "What is in it? A few words."; The mark "Open first", to switch on; For a box that is already there: its number on top, which stays. One can: Save box: Keeps the box and shows its number → S11; Open first: Sets the mark for this box; a second touch takes it away → S12; Delete box: Asks "Delete box 14 for both of you?" Yes leads to Boxes, no stays here → S10 or S12. Special moments: A new box: "The number comes when you save." stands on top, and "Delete box" is not there; One goes back without saving: The app asks "Throw away what you wrote?" Yes leads back, no stays here.

**S13 Children** · parent · main place 3 · from S15 · F11 · R17, R21, R22 · usual
For: What is still to do for each of our children? Shows, the most important first: One row for each child: the first name, below it the next open task with its date (guess: the next thing, not all of them); On the right how many tasks are still open, or "All done" (guess: one look is enough); The children stand in the order in which they were added. One can: Add child: Opens the empty page for a child → S15; Look at child: Touching the row of a child opens it with all its tasks → S14. Special moments: No child yet: There stands "Is a child coming along? Add the name, and the tasks for school, doctor and clubs are there." Below it "Add child" (guess: says what one gets for it); Moving day is not known yet: The next task stands there without a date, with "Date follows when you know moving day" (guess: dates hang on moving day); A task of a child is late: "Late" stands in the row of the child, in front of the task (guess: one should not have to open every child).

**S14 Child** · parent · from S13, S15 · F11, F23 · R03, R07, R17, R20, R21, R22, R23, R24, R54, R56, R57 · usual
For: What do we still have to do for this child? Shows, the most important first: The first name, below it how many tasks are still open; Group "To leave in the old city": the open tasks for the old school, doctor and clubs (guess: leaving comes first); Group "To find in the new city": the open tasks for the new school, doctor and clubs (guess: mirrors the first group); Group "More": open tasks the parents wrote for this child themselves (guess: they fit neither group for sure); In each group the earliest date first; one row holds the task, its date and who does it; Group "Done" at the end: every task crossed off, the newest on top. One can: Done: Crosses the task off in its row; it goes down to "Done" → S14; Look at task: Touching a row opens the task; a done one can be opened again there → S07; Add task for this child: Opens the page for a new task; this child is already chosen → S08; Change child: Opens the page with the name, where the child can also be taken out → S15. Special moments: All tasks are done: On top stands "Everything for Mia is done." Only the group "Done" is left (guess: a clear end for this child); Moving day is not known yet: The tasks stand without dates, in the order in which they are usually done; A task is overdue: It stands first in its group and says "Do this now" or "Late" next to the date (guess: same words as in the list of all tasks); The other parent has just taken the child out: There stands "Mia was taken out of the plan." and one goes back to Children (guess: two people change the same plan).

**S15 Write a child** · parent · from S13, S14 · F11 · R18, R54, R55, R56 · usual
For: What is the child called? Shows, the most important first: One field for the first name; the letters are ready to type; For a new child below it: "The usual tasks for school, doctor and clubs come by themselves." (guess: says why the name is enough); For a child that is already there: the name as it is, and at the bottom "Take child out". One can: Save child: Keeps the name and shows the child; a new one has its tasks at once → S14; Take child out: Asks "Take Mia out? The open tasks for Mia are deleted." Yes leads to Children, no stays here → S13 or S15. Special moments: The name is already there: There stands "Mia is already there. Add a second Mia?" with yes and no (guess: both parents may add the same child); One goes back without saving: The app asks "Throw away what you wrote?" Yes leads back, no stays here.

### Settings and account

**S18 Me** · parent · from S03, S16, S19, S20 · F03, F31, F33, F34, F14 · R61, R64, R65, R66, R68, R69, R71, R72, R73 · usual
For: What stands about me here, and what comes to my phone? Shows, the most important first: My name as the other parent sees it, below it my email address; The switches "Reminders", "Late tasks" and "Changes by the other parent"; a touch changes one at once; Under each switch one line, such as "Before a task of yours is due" (guess: nobody guesses what a switch does); Below them the ways to write to us and to sign out, at the very bottom deleting the account. One can: Change my name: Opens the page with my name → S19; Write to us: Opens an email to us in the email app of the phone → S18; Sign out: Signs out on this phone without a question; Welcome stands there → S01; Delete my account: Opens the page that says what goes; nothing is deleted yet → S20. Special moments: The phone does not allow messages: Above the switches stands "Your phone does not let our messages through." A touch on it opens the settings of the phone (guess: the switches alone would not help); One was never in a move: In place of the name stands "No name yet", under the switches "Messages come once you are in a move." (guess: the name is asked with the move).

**S20 Delete my account** · parent · from S18 · F14 · R15, R16, R67, R68, R70 · usual
For: What goes for good when I delete my account, and what stays? Shows, the most important first: Large on top: "This cannot be undone."; What goes: my name, my email address, my place in the move; What stays with the other parent, by name: all tasks, boxes and children. One can: Delete for good: Deletes the account at once; one stands at Welcome, as somebody new → S01; Keep my account: Changes nothing and leads back to Me → S18. Special moments: One is the last parent in the move: In place of what stays: "You are the last one in this move. All tasks, boxes and children are deleted, too."; One is in no move: There stands only "Your name and your email address are deleted."; The internet goes after the touch: There stands "Not deleted yet. Try again when you are connected." Both buttons stay (guess: one must know where one stands).


## 13. Open points, please look up

|  | Question | Until somebody decides | Counts on |
| --- | --- | --- | --- |
| C1 | In which country or countries do the families move? (In one country / In several countries / Also from one country to another) | The list holds only tasks that exist everywhere and names no office. | F06, F11 |
| C2 | One of you deletes the account while the move is still going on. What happens to what this parent wrote? (It stays with the other parent / It goes, too) | The plan stays whole with the other parent; only the name and the address go. | F14, S20 |
| C3 | To which email address do families write when they need help? (An address of yours / None for now) | The button stands there, and in the preview it shows the email without sending it. | F34, S18 |
| C4 | Do the families need another language besides English? (Only English / A second language) | English only. | F06 |

|  | Question | Where it helps |
| --- | --- | --- |
| L1 | Which tasks stand on well-known checklists for a family's move to another city, and how many weeks before or after moving day? | F06 |
| L2 | How long before moving out are a flat, electricity and internet usually cancelled in different countries? | F06, F05 |
| L3 | What do schools and doctors usually ask for when a child changes to another city? | F11 |
| L4 | What must a phone app ask before it may send messages, on both common kinds of phones? | F13, F29, F30 |
| L5 | What do the app shops demand about deleting an account inside an app? | F14 |
| L6 | How do people who move often mark and number their boxes, so that they find the first ones quickly? | F10, F27 |


## 14. The person's own words

|  | Asked | Answer |
| --- | --- | --- |
| U01 | (first message) | Something that helps families organise moving to another city |
| U02 | You want to help families organise moving to another city. What should they be able to do in the first version? | In the first version: Sign in with email, Join a family's move, My name in the family, Organise the move, List of things to do, Ready-made list to start, Add my own task, Change moving day, Say who does what, Box list, Things for each child, Remove a person from the move, Reminder before a task is due, Delete my account. For later: Find a thing in the boxes, Who needs the new address, What the move costs, Finish the move. Not in the app: Invite helpers, Compare moving companies, Look after the ready-made list. Just the two of us parents, keep it small |
| U03 | (first message) | Just the two of us parents, keep it small |
| U04 | The new flat is ready two weeks late, so moving day slips. What happens to everything already planned? | Only things not booked yet move |
| U05 | Your partner took on cancelling the electricity, and the last day passes without it being done. What happens? | Both of us get a message |
| U06 | A family uses this for a few months, until the last box is unpacked. When do they pay something for it? | Never, it is free for families |
| U07 | You start the plan only three weeks before moving day. Some usual tasks should have been done two months before. What does your list show? | They stand on top as "do this now" |
| U08 | You stand in the kitchen with a full box and tape in your hand. How does it get into the box list? | Room and a few words / and a mark for boxes we open first |
| U09 | How should your moving plan feel when you open it between two boxes? | One thing at a time |
| U10 | Which colours should your tasks and boxes have? | Cardboard and tape / but green buttons, the orange is too loud |
| U11 | What do you want to see first when you open your move? | Along the way to moving day |
| U12 | Which app do you both like to use, and what about it? | Our shopping list app. One tap and it is crossed off, and the other one sees it |

