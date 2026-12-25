# Rules

## RUL-001

A move is used by just the two parents: at most two people are in it. (S)
- **Figures:** 2 parents in a move
- **Example:** Anna and Jonas are in the move: two people are allowed. A third person who touches "Join this move" does not get in and reads "This invitation no longer works. Ask for a new link."
- **Screens:** SCR-005, SCR-016, SCR-017
- **Server calls:** getInvitationByLink, joinMove, getMove, getMyInvitation, shareInvitation, makeInvitation

## RUL-002

A parent is in one move at a time. Whoever joins another move leaves the one before; the app asks first. (A)
- **Figures:** 1 move for each parent
- **Example:** Anna is in the move to Leipzig: one move is allowed. A second one at the same time is not: when she joins the move to Hamburg and says yes, she is out of the one to Leipzig at that same moment.
- **Screens:** SCR-005, SCR-003
- **Server calls:** getMe, getInvitationByLink, joinMove, makeMove

## RUL-003

Both parents see and change everything in their move, also a task the other one has or has ticked off. Every task shows who changed it last and when. (A)
- **Exceptions:** Removing the other parent has its own rule.
- **Screens:** SCR-007, SCR-006, SCR-009, SCR-014
- **Server calls:** getMove, changeMove, listTasks, getTask, addTask, changeTask, markTaskDone, openTaskAgain, takeTask, setTaskBooked, deleteTask, listChildren, getChild, addChild, changeChild, takeChildOut, listBoxes, getBox, addBox, changeBox, setBoxOpenFirst, markBoxUnpacked, markBoxStillPacked, deleteBox

## RUL-004

When moving day changes, only tasks not booked yet move. (S)
- **Screens:** SCR-009, SCR-006
- **Server calls:** previewMovingDay, changeMove, setTaskBooked

## RUL-005

Each open task that is not booked keeps its distance to moving day, a usual one its weeks before or after, an own one that of the date it was given; its date is always counted from the new day. If this date still lies in the past, the task stays under "Do this now". Booked and done tasks keep their date. (A)
- **Example:** A task lies 7 days before moving day. Moving day changes to 21 June, so its new date is 14 June. When it is booked, it keeps the old date.
- **Formula:** last_moving_day + distance_days = 14
- **Screens:** SCR-009, SCR-006
- **Server calls:** previewMovingDay, changeMove, makeMove, addChild

## RUL-006

Tasks for which the app works out a date that already lies in the past stand on top as "Do this now". None of them is left out. (S)
- **Screens:** SCR-006
- **Server calls:** previewMovingDay, changeMove, makeMove, listTasks, listChildren, getChild, addChild

## RUL-007

Whenever the app itself works out a date that already lies in the past, the task comes under "Do this now" with the date of that day, whether it is a usual one or one the parents wrote. This happens when the plan is made, when moving day is set or changed, and when a child is added. It leaves the group only when it is done, when a parent gives it a date, or when the newly counted date lies ahead. (A)
- **Exceptions:** Booked tasks keep their date.
- **Example:** On 5 May the app works out 1 May for a task. That lies in the past, so it comes under "Do this now" with the date 5 May.
- **Formula:** max(day_of_counting, counted_date) = 5
- **Screens:** SCR-006, SCR-009, SCR-007, SCR-014
- **Server calls:** previewMovingDay, changeMove, getEarliestReadyTask, makeMove, addChild

## RUL-008

A task that came under "Do this now" counts as late only when it is still open 7 days later. (A)
- **Figures:** 7 days
- **Example:** A task comes under "Do this now" on 1 May. It may be done until the end of 8 May. When it is still open on 9 May, it is late.
- **Formula:** max(due_on, do_now_since + 7) = 8
- **Screens:** SCR-006
- **Server calls:** listTasks, getTask, listChildren, getChild

## RUL-009

When the date of a task has passed and it is not done, both parents get a message. (S)
- **Exceptions:** A task under "Do this now" becomes late 7 days after the day it came there; the message comes at 9 o'clock on the morning after that.
- **Figures:** 7 days; 9 o'clock in the morning
- **Example:** A task has the date 14 May and is still open when the day ends. Both parents get the message on 15 May at 9 o'clock.
- **Formula:** due_on + 1 = 15
- **Screens:** SCR-006, SCR-007

## RUL-010

The message about late tasks comes at 9 o'clock on the morning after the date, by the time of the parent's own phone, 1 time for each date of a task. When a late task gets a new date, by hand or because moving day changed, and this date passes too, both get the message again. Tasks that become late on the same day stand in 1 message. (A)
- **Figures:** 9 o'clock in the morning; 1 time for each date of a task; 1 message for all of the same day
- **Example:** Three tasks had the date 14 May and are all still open. On 15 May at 9 o'clock each of the 2 parents gets 1 message that names all three, so 2 messages go out and not 6.
- **Formula:** messages_for_the_day * parents = 2
- **Screens:** SCR-006, SCR-007

## RUL-011

The reminder comes 2 days before the date at 9 o'clock in the morning to the parent who has the task. When nobody has it, both get it. (A)
- **Exceptions:** No reminder for a task that is written down less than 2 days before its date.
- **Figures:** 2 days before the date; 9 o'clock in the morning
- **Example:** A task has the date 14 May. The reminder comes on 12 May at 9 o'clock. When the task is written on 12 May at 15 o'clock, this moment is over and no reminder comes.
- **Formula:** due_on - 2 = 12
- **Screens:** SCR-007
- **Server calls:** addTask, changeTask

## RUL-012

It is free for families: no screen shows a price or asks for a payment. (S)
- **Screens:** SCR-001, SCR-002, SCR-003

## RUL-013

A move has 1 open invitation at a time, and it counts for 7 days. Opening the link changes nothing, as often as anybody does it: only "Join this move" or a confirmed "No, not our move" uses the invitation up. Without an answer it runs out, and the one who sent it can make a new one. (A)
- **Figures:** 1 open invitation in a move; 7 days
- **Example:** The link is shared for the first time on 5 May. The invitation counts until the end of 12 May. "Join this move" on 13 May no longer works.
- **Formula:** shared_at + 7 = 12
- **Screens:** SCR-017, SCR-005
- **Server calls:** getInvitationByLink, joinMove, turnInvitationDown, getMyInvitation, shareInvitation, makeInvitation, takeInvitationBack

## RUL-014

Only the parent who started the move can remove the other one; the other one can leave. When the parent who started it leaves or deletes the account, the one who stays counts from then on as the one who started it and can remove whoever joins next. (A)
- **Screens:** SCR-016
- **Server calls:** joinMove, getMove, removeOtherParent, leaveMove, deleteAccount

## RUL-015

When a parent leaves, is removed or deletes the account, the plan stays whole with the other one. The open tasks that parent had belong to nobody, and in place of the name stands "left our move". (A)
- **Screens:** SCR-016, SCR-006, SCR-007, SCR-020
- **Server calls:** joinMove, removeOtherParent, leaveMove, deleteAccount

## RUL-016

When the last parent leaves or deletes the account, the move is deleted at once with all its tasks, boxes and children. The app says so and asks first. (A)
- **Screens:** SCR-016, SCR-020
- **Server calls:** joinMove, leaveMove, deleteAccount

## RUL-017

Moving day can stay open or be taken out again; then the usual tasks that are not booked stand without date and messages, in the order in which they are usually done. Booked and done tasks keep date and mark, booked ones also their messages. The app remembers the last known day: when a new day is set, every open task that is not booked, also one the parents wrote, moves by the days between the two. (A)
- **Exceptions:** When there never was a day, tasks the parents wrote keep the date they were given.
- **Example:** The last known moving day was 14 June, then it was taken out. Now 21 June is set. A task the parents wrote for 1 June, open and not booked, lies 13 days before the old day and so 13 days before the new one: it moves by 7 days to 8 June.
- **Formula:** new_moving_day + (due_on - last_moving_day) = 8
- **Screens:** SCR-004, SCR-006, SCR-009, SCR-013, SCR-014
- **Server calls:** previewMovingDay, changeMove, makeMove, listTasks

## RUL-018

A move holds up to 300 tasks, 300 boxes and 8 children. A task has at most one parent who does it and belongs to at most one child. A box goes to one room. (A)
- **Figures:** 300 tasks in a move; 300 boxes in a move; 8 children in a move
- **Example:** The 300th task, the 300th box and the 8th child can still be saved. The 301st task, the 301st box and the 9th child cannot. A task with 1 doer and 1 child is allowed, one with 2 doers or 2 children is not.
- **Screens:** SCR-008, SCR-012, SCR-015
- **Server calls:** getTaskChoices, addTask, changeTask, takeTask, addChild, addBox

## RUL-019

What a parent sees first after opening is the way to moving day. (S)
- **Screens:** SCR-006
- **Server calls:** listTasks

## RUL-020

One tap crosses a task off, and the other parent sees it. (S)
- **Screens:** SCR-006, SCR-007, SCR-014
- **Server calls:** markTaskDone

## RUL-021

What one parent changes stands on the other one's phone within 5 seconds when the app is open there, and else at the next opening. (A)
- **Figures:** 5 seconds
- **Example:** Anna ticks a task off while Jonas has the app open. It may stand crossed off on his phone after 5 seconds at the latest. After 6 seconds is too late.
- **Screens:** SCR-006, SCR-007, SCR-010, SCR-011, SCR-013, SCR-014, SCR-009
- **Server calls:** getMe, changeMyName, joinMove, turnInvitationDown, getMove, previewMovingDay, changeMove, removeOtherParent, leaveMove, deleteAccount, listTasks, getTask, getTaskChoices, addTask, changeTask, markTaskDone, openTaskAgain, takeTask, setTaskBooked, deleteTask, listChildren, getChild, addChild, changeChild, takeChildOut, listBoxes, getBox, addBox, changeBox, setBoxOpenFirst, markBoxUnpacked, markBoxStillPacked, deleteBox, getMyInvitation

## RUL-022

Without internet everything that was loaded last can be read, and nothing can be changed. (A)
- **Screens:** SCR-006, SCR-007, SCR-010, SCR-011, SCR-013, SCR-014
- **Server calls:** listTasks, listChildren, listBoxes, getMyInvitation

## RUL-023

The ready-made list holds 24 usual tasks for every move and 6 more for each child: 3 to leave in the old city and 3 to find in the new one. Parents can change and delete each of them. (A)
- **Figures:** 24 usual tasks for every move; 6 tasks for each child; 3 to leave
- **Example:** A family with 2 children gets 24 usual tasks for the move and 6 for each child: 36.
- **Formula:** 24 + 6 * children = 36
- **Screens:** SCR-006, SCR-014
- **Server calls:** makeMove, deleteTask, addChild

## RUL-024

Either parent can open a done task again, no matter who ticked it off, and the other parent sees that. (A)
- **Screens:** SCR-007, SCR-006, SCR-014
- **Server calls:** openTaskAgain

## RUL-025

A sign-in code has 6 digits and works 1 time within 15 minutes. (A)
- **Figures:** 6 digits; 1 time; 15 minutes
- **Example:** A code was sent at 18:00:00. Typed at 18:15:00 it still works, at 18:15:01 it does not. Used once, it does not work a second time. Six digits are taken, five or seven are not.
- **Screens:** SCR-002
- **Server calls:** requestCode, verifyCode

## RUL-026

After 5 wrong tries a code no longer works. A newer code ends the older one. (A)
- **Figures:** 5 wrong tries
- **Example:** After 4 wrong tries the right code still lets the parent in. After the 5th wrong try even the right code no longer works.
- **Screens:** SCR-002
- **Server calls:** requestCode, verifyCode

## RUL-027

A new code can be asked for 30 seconds after the last one, and at most 5 times an hour for one address. (A)
- **Figures:** 30 seconds; 5 times an hour
- **Example:** The last code went out at 18:00:00. At 18:00:30 a new one can be asked for, at 18:00:29 it cannot. The 5th code within an hour for one address still goes out, the 6th does not.
- **Screens:** SCR-001, SCR-002
- **Server calls:** requestCode

## RUL-028

A phone stays signed in until the parent signs out or deletes the account. One can be signed in on several phones. (A)
- **Screens:** SCR-001
- **Server calls:** verifyCode, refreshSession, signOut, deleteAccount

## RUL-029

Each email address stands for 1 parent. (A)
- **Figures:** 1 parent for each address
- **Example:** The address anna@example.com stands for 1 parent. Whoever comes in with "Anna@Example.com" on a second phone is the same parent; a second parent with this address cannot come into being.
- **Screens:** SCR-001
- **Server calls:** verifyCode

## RUL-030

Before the yes an invitation shows only who invites, the two cities, moving day and until when it counts; no tasks, boxes or children. (A)
- **Screens:** SCR-005
- **Server calls:** getInvitationByLink

## RUL-031

The names of the two parents in a move are different; small and capital letters count as the same. (A)
- **Screens:** SCR-019, SCR-004, SCR-005
- **Server calls:** changeMyName, joinMove

## RUL-032

A name has 1 to 30 letters. Each parent can change only their own, as often as they like. (A)
- **Figures:** 1 letter at least; 30 letters at most
- **Example:** A name with 30 letters can be saved. A 31st letter is not taken, and an empty name cannot be saved.
- **Screens:** SCR-019, SCR-004, SCR-005
- **Server calls:** changeMyName, joinMove, makeMove

## RUL-033

A move needs the name of the parent, the old city and the new city; moving day can stay open. (A)
- **Screens:** SCR-004
- **Server calls:** getInvitationByLink, changeMove, makeMove

## RUL-034

A move stays after moving day with everything in it, until the last parent leaves or deletes the account. Nothing ends by itself. (A)
- **Screens:** SCR-016, SCR-006
- **Server calls:** getMove, leaveMove, deleteAccount, listTasks

## RUL-035

A task needs a few words, up to 120 letters, and a task the parents write needs a date. Who does it can stay open. (A)
- **Figures:** 120 letters
- **Example:** A task with 120 letters and a date can be saved, also when nobody does it. A 121st letter is not taken, and a task without words or a new one without a date cannot be saved.
- **Screens:** SCR-008
- **Server calls:** addTask, changeTask

## RUL-036

A task can get only a date from today on. (A)
- **Exceptions:** A date that has passed stays until somebody changes it.
- **Screens:** SCR-008
- **Server calls:** addTask, changeTask

## RUL-037

When both change the same task at the same moment, what is saved last counts, and the task shows whose change it was. (A)
- **Screens:** SCR-007, SCR-008
- **Server calls:** changeTask, changeChild

## RUL-038

"This week" holds the open tasks with a date within the next 7 days that are neither late nor under "Do this now". (A)
- **Figures:** 7 days
- **Example:** Today is 10 May. A task for 17 May still stands under "This week". A task for 18 May stands under "Later".
- **Formula:** today + 7 = 17
- **Screens:** SCR-006
- **Server calls:** listTasks

## RUL-039

8 weeks before moving day 6 usual tasks are due: give notice for the old flat, book a van or movers, ask for free days at work, clear out the cellar, measure the new rooms, collect all papers in one folder. (A)
- **Exceptions:** While moving day is not known there are no dates.
- **Figures:** 8 weeks before moving day; 6 usual tasks
- **Example:** Moving day is 14 June 2027. The 6 tasks that are due 8 weeks before lie 56 days earlier, on 19 April.
- **Formula:** weeks * 7 = 56
- **Screens:** SCR-006
- **Server calls:** getEarliestReadyTask, makeMove

## RUL-040

4 weeks before moving day 6 usual tasks are due: cancel the electricity, move the internet, have the mail sent on and tell everybody the new address, get boxes and tape, give away what stays behind, find somebody to mind the children. (A)
- **Exceptions:** While moving day is not known there are no dates.
- **Figures:** 4 weeks before moving day; 6 usual tasks
- **Example:** Moving day is 14 June 2027. The 6 tasks that are due 4 weeks before lie 28 days earlier, on 17 May.
- **Formula:** weeks * 7 = 28
- **Screens:** SCR-006
- **Server calls:** makeMove

## RUL-041

1 week before moving day 6 usual tasks are due: pack what is opened first, use up what is in the freezer, take the furniture apart, keep a parking space free, ask the movers for the time, pack a bag for the first night. (A)
- **Exceptions:** While moving day is not known there are no dates.
- **Figures:** 1 week before moving day; 6 usual tasks
- **Example:** Moving day is 14 June. The 6 tasks that are due 1 week before have the date 7 June.
- **Formula:** moving_day - 1 * 7 = 7
- **Screens:** SCR-006
- **Server calls:** makeMove

## RUL-042

6 usual tasks belong to moving day and after: on the day read the meters in both flats, hand over the old keys, look for damage in the new flat; 1 week later find out who has to know that you live in the new city now, and tell them, put the name on the door, return the empty boxes. (A)
- **Exceptions:** While moving day is not known there are no dates.
- **Figures:** 6 usual tasks; 1 week after moving day
- **Example:** Moving day is 14 June. 3 tasks have the date 14 June itself. The 3 tasks for 1 week later have the date 21 June.
- **Formula:** moving_day + 1 * 7 = 21
- **Screens:** SCR-006
- **Server calls:** makeMove

## RUL-043

When both change moving day at the same moment, the day saved last counts, and each task moves by the days between the first day and the last one. (A)
- **Screens:** SCR-009, SCR-006
- **Server calls:** changeMove

## RUL-044

Only a task with a date can be marked as booked. (A)
- **Screens:** SCR-007
- **Server calls:** getTask, setTaskBooked

## RUL-045

Moving day can be any day from today up to 24 months ahead. (A)
- **Figures:** 24 months ahead
- **Example:** Today is 5 May 2027. Moving day can be 5 May 2027 and at the latest 5 May 2029. It can be neither 4 May 2027 nor 6 May 2029.
- **Screens:** SCR-009, SCR-004
- **Server calls:** previewMovingDay, changeMove, makeMove

## RUL-046

The days of an invitation count from the first touch on "Share the link". (A)
- **Screens:** SCR-017
- **Server calls:** shareInvitation

## RUL-047

An invitation can be made only while the place of the other parent is empty. (A)
- **Screens:** SCR-017, SCR-016
- **Server calls:** getMyInvitation, shareInvitation, makeInvitation

## RUL-048

When both touch "I take it" at the same moment, the first touch counts. (A)
- **Screens:** SCR-007
- **Server calls:** takeTask

## RUL-049

A task that is opened again keeps its date, its parent and the mark "Booked". (A)
- **Screens:** SCR-007, SCR-006
- **Server calls:** openTaskAgain

## RUL-050

Boxes get the numbers 1, 2, 3 and so on in the order of saving. A number is never given a second time in the same move. (A)
- **Figures:** 1 first number; 2; 3 and so
- **Example:** Boxes 1, 2 and 3 were saved, then box 3 was deleted. The next box gets the number 4, and 3 stays unused.
- **Formula:** max(number) + 1 = 4
- **Screens:** SCR-010, SCR-011, SCR-012
- **Server calls:** listBoxes, addBox, changeBox, deleteBox

## RUL-051

A box needs a room; the words, up to 100 letters, can stay empty. (A)
- **Figures:** 100 letters
- **Example:** A box with a room and no words can be saved, and so can one with 100 letters. One with 101 letters cannot, and neither can one without a room.
- **Screens:** SCR-012
- **Server calls:** addBox, changeBox

## RUL-052

The app offers 8 rooms: kitchen, living room, bedroom, child's room, bathroom, hall, study, cellar. A room the parents type themselves is offered from the next box on. (A)
- **Figures:** 8 rooms
- **Example:** At the first box 8 rooms are offered. A parent types "Attic" and saves. From the next box on 9 rooms are offered.
- **Formula:** 8 + typed_rooms = 9
- **Screens:** SCR-012
- **Server calls:** listBoxes, addBox, changeBox

## RUL-053

When both change the same box at the same moment, what is saved last counts. (A)
- **Screens:** SCR-011, SCR-012
- **Server calls:** changeBox

## RUL-054

When a child is taken out, its open tasks are deleted at once; its done tasks stay in the list with the name. (A)
- **Screens:** SCR-015, SCR-014, SCR-006
- **Server calls:** takeChildOut

## RUL-055

Of a child the app keeps only a first name of up to 30 letters. (A)
- **Figures:** 30 letters
- **Example:** A first name with 30 letters can be saved. A 31st letter is not taken. Nothing else about the child is asked.
- **Screens:** SCR-015
- **Server calls:** listChildren, addChild, changeChild

## RUL-056

A child gets its 6 usual tasks 1 time, when it is added. A deleted one does not come back. (A)
- **Figures:** 6 usual tasks; 1 time for each child
- **Example:** Mia is added and gets 6 usual tasks. A parent deletes 2 of them. 4 are left, and no later change brings the 2 back.
- **Formula:** 6 - deleted = 4
- **Screens:** SCR-014, SCR-015
- **Server calls:** deleteTask, addChild

## RUL-057

Leaving the old school, doctor and clubs is due 6 weeks before moving day; the new school 8 weeks before, the new doctor and clubs 2 weeks after. (A)
- **Exceptions:** While moving day is not known there are no dates.
- **Figures:** 6 weeks before moving day; 8 weeks before moving day; 2 weeks after moving day
- **Example:** Moving day is 14 June 2027. Leaving the old school, doctor and clubs is due 42 days before, on 3 May. The new school is due 56 days before, on 19 April, the new doctor and clubs 14 days after, on 28 June.
- **Formula:** weeks * 7 = 42
- **Screens:** SCR-014, SCR-006
- **Server calls:** addChild

## RUL-058

Packed boxes with the mark "Open first" stand above all other packed boxes, the lowest number on top. (A)
- **Screens:** SCR-010
- **Server calls:** listBoxes, setBoxOpenFirst

## RUL-059

An unpacked box keeps its room, words and mark, and either parent can put it back as packed at any time. (A)
- **Screens:** SCR-010, SCR-011
- **Server calls:** listBoxes, markBoxUnpacked, markBoxStillPacked

## RUL-060

From the yes on, a removed person can no longer see or change anything in the move. (A)
- **Screens:** SCR-016, SCR-003
- **Server calls:** removeOtherParent

## RUL-061

Messages about the other parent come for 6 things only: a task given to me, a task I gave given back, a task I ticked off opened again, moving day changed, my invitation answered, the other parent gone by leaving the move or deleting the account. The sixth always comes, whatever the switch says. (A)
- **Figures:** 6 things
- **Example:** The 6th kind of message, that the other parent has left the move, comes even with the switch off. There is no 7th kind: when the other parent changes a city or deletes a task, no message comes.
- **Screens:** SCR-007, SCR-006, SCR-017, SCR-018
- **Server calls:** changeMyMessages, joinMove, turnInvitationDown, changeMove, leaveMove, deleteAccount, addTask, changeTask, openTaskAgain

## RUL-062

The first task given starts a wait of 10 minutes; then 1 message goes out with every task given in that time that is still open and still belongs to this parent. When none is left, no message comes. (A)
- **Figures:** 10 minutes; 1 message
- **Example:** Anna gives Jonas the first task at 18:02 and two more by 18:09. At 18:12 he gets 1 message with all three. A task given at 18:13 starts a new wait.
- **Formula:** doer_since + 10 = 12
- **Screens:** SCR-007, SCR-006
- **Server calls:** addTask, changeTask

## RUL-063

Reminders for tasks with the same date stand in 1 message for each parent. (A)
- **Figures:** 1 message
- **Example:** Jonas has three tasks for 14 May and one for 15 May. He gets 1 message for each date, so 2 messages and not 4.
- **Formula:** count(dates) = 2
- **Screens:** SCR-007, SCR-006

## RUL-064

Between 21 and 8 o'clock no message about the other parent's changes comes; it comes at 8 o'clock if it is still true then. (A)
- **Exceptions:** The message to somebody who was removed comes at once.
- **Figures:** 21 o'clock; 8 o'clock
- **Example:** A message that is due at 20:59 goes out at once. One that is due at 21:00 waits until 8:00. One that is due at 7:59 waits as well; one that is due at 8:00 goes out at once.
- **Screens:** SCR-018
- **Server calls:** joinMove, turnInvitationDown, changeMove, leaveMove, deleteAccount, addTask, changeTask, openTaskAgain

## RUL-065

All 3 switches are on at the beginning. A switch counts for all phones of the parent. (A)
- **Figures:** 3 switches
- **Example:** At the beginning 3 switches are on. Anna switches "Late tasks" off on one phone. Now 2 are on, on all her phones.
- **Formula:** 3 - switched_off = 2
- **Screens:** SCR-018
- **Server calls:** verifyCode, getMe, changeMyMessages

## RUL-066

The phone asks 1 time whether messages may come: when one has made or joined a move. (A)
- **Figures:** 1 time
- **Example:** Anna has 2 phones. Each one asks 1 time whether messages may come, so she is asked 2 times in all. After a no, that phone does not ask a second time.
- **Formula:** phones * 1 = 2
- **Screens:** SCR-006, SCR-018
- **Server calls:** registerDevice

## RUL-067

When a move is deleted, its open invitation ends at the same moment. (A)
- **Screens:** SCR-016, SCR-020, SCR-005, SCR-017
- **Server calls:** getInvitationByLink, joinMove, leaveMove, deleteAccount

## RUL-068

Leaving the move and deleting the account each ask 1 time before anything happens; signing out does not ask. (A)
- **Figures:** 1 question
- **Example:** Leaving the move asks 1 time and then happens; a second question does not come. For deleting the account the page "Delete my account" is this 1 question. Signing out asks 0 times.
- **Screens:** SCR-016, SCR-018, SCR-020
- **Server calls:** signOut, leaveMove, deleteAccount

## RUL-069

Signing out counts only for this phone; other phones of the same parent stay signed in. (A)
- **Screens:** SCR-018
- **Server calls:** refreshSession, signOut

## RUL-070

Name, email address and switches of a deleted account are deleted at once. (A)
- **Screens:** SCR-020
- **Server calls:** deleteAccount

## RUL-071

The email goes to the help address of Box by Box. Until you name it, the place for it stays empty and marked as missing. (O: this counts until it is answered)
- **Screens:** SCR-018, SCR-002

## RUL-072

How soon we answer is not promised anywhere in the app until you tell us. (O: this counts until it is answered)
- **Screens:** SCR-018, SCR-002

## RUL-073

The app fills in only its own version and the kind of phone; no name, task, box or child from the plan. (A)
- **Screens:** SCR-018, SCR-002

## RUL-901

The server checks every change again at the moment it arrives, by its own clock: whether the invitation still counts, the place, the name or the last free place in the plan is still free, and whether the task still exists. Who comes first has it. When something no longer holds, nothing is changed and the page says what holds now. A yes counts only for what the question showed: when somebody has joined the own move meanwhile, the app asks again with the text that is true now. (D: What a page shows can be minutes old, and two people work on the same plan.)
- **Exceptions:** When both delete the same task, it is simply gone for both, without a notice.
- **Screens:** SCR-004, SCR-005, SCR-007, SCR-008, SCR-019
- **Server calls:** changeMyName, getInvitationByLink, joinMove, turnInvitationDown, changeMove, removeOtherParent, leaveMove, deleteAccount, makeMove, addTask, changeTask, markTaskDone, openTaskAgain, takeTask, setTaskBooked, deleteTask, addChild, changeChild, takeChildOut, addBox, changeBox, setBoxOpenFirst, markBoxUnpacked, markBoxStillPacked, deleteBox, shareInvitation, makeInvitation, takeInvitationBack

## RUL-902

A parent who touches "Make our plan" while already in a move, because it was made or joined on another phone, gets no second one: the app says "You already have a plan" and stands in its Tasks. When a parent changes the move on one phone, every other phone of this parent shows the new one as soon as it is connected and deletes what it had loaded of the old one. A change that belongs to the old move is never written into the new one. (D: One can be signed in on several phones but be in only one move.)
- **Screens:** SCR-003, SCR-004, SCR-006
- **Server calls:** getMe, joinMove, getMove, changeMove, removeOtherParent, leaveMove, makeMove, listTasks, getTask, getTaskChoices, addTask, changeTask, markTaskDone, openTaskAgain, takeTask, setTaskBooked, deleteTask, listChildren, getChild, addChild, changeChild, takeChildOut, listBoxes, getBox, addBox, changeBox, setBoxOpenFirst, markBoxUnpacked, markBoxStillPacked, deleteBox, getMyInvitation, shareInvitation, makeInvitation, takeInvitationBack

## RUL-903

Where the app opens: not signed in, at Welcome; signed in without a move, at No move yet; in a move, at Tasks. A touch on an invitation link opens Invitation for whoever is signed in, with or without a move. (S)
- **Exceptions:** While a sign-in code still counts, the app opens at the page with the code. A touch on a message opens what the message is about.
- **Screens:** SCR-001, SCR-002, SCR-003, SCR-005, SCR-006
- **Server calls:** verifyCode

## RUL-904

The app remembers an invitation link on the phone where it was touched or pasted, also through signing in, signing out and closing the app; a newer link takes the place of the older one. Whether it still counts is checked only when Invitation opens. The app forgets the link after "Join this move", after a confirmed no, and after it has said that the invitation no longer works or that one is already in this move. Without internet Invitation says "No internet. The invitation opens when you are connected.", and the link stays remembered. (D: Without an end the page would speak of a waiting invitation for ever.)
- **Screens:** SCR-001, SCR-003, SCR-005
- **Server calls:** getInvitationByLink

## RUL-905

On a phone without the app the invitation link opens a small page in the browser: "You are invited to a move in Box by Box. First get the app, then touch this link again." It leads to the shop of that phone; on a computer it names both shops. The page, and the preview that other apps show of the link, name no person, no city and no day. Opening it changes nothing in the invitation. (A)

## RUL-906

In an email address small and capital letters and spaces before or after it make no difference: it is the same parent. There is no separate way for new and for known addresses: a code goes to every address that can be right, and no page says whether the address was already known. (D: A phone likes to write the first letter as a capital, and then the plan would seem lost; and a stranger must not find out who uses the app.)
- **Screens:** SCR-001, SCR-002
- **Server calls:** requestCode, verifyCode

## RUL-907

A parent has one name, and every place shows it as it is now: tasks, done tasks, who changed something last, Our move, and an invitation this parent has sent. Changing it needs no yes, sends no message, and no earlier name is kept. (A)
- **Exceptions:** Whoever has left the move stands there as "left our move".
- **Screens:** SCR-005, SCR-006, SCR-007, SCR-008, SCR-016, SCR-018
- **Server calls:** changeMyName, getInvitationByLink, getMove, listTasks, getTask, getTaskChoices, getChild, listBoxes, getBox, getMyInvitation

## RUL-908

When something needed is missing, a touch on the button saves nothing: below the field stands what is missing, and everything typed stays. Only spaces count as empty; spaces before and after are dropped. A field takes no more letters than allowed: a name 30, the words of a task 120, "Anything else?" 500, a city 60. The cities are free words; the app does not check whether they exist or are different. (D: For "Anything else?" and the cities no line names a limit, and each page would otherwise treat a missing field in its own way.)
- **Figures:** 30; 120; 500; 60
- **Example:** The last letters that are taken: the 30th of a name, the 120th of the words of a task, the 500th of "Anything else?", the 60th of a city. The 31st, the 121st, the 501st and the 61st are not. A name of 1 letter can be saved, one of 3 spaces cannot, because only spaces count as empty.
- **Screens:** SCR-004, SCR-005, SCR-008, SCR-019
- **Server calls:** changeMyName, changeMove, makeMove, addTask, changeTask, addChild, changeChild

## RUL-909

The same touch counts once, however often it reaches the server. A repeated "Make our plan" gives the same move, a repeated "Save task" the same task, a repeated "Save box" the same box with the same number, and a repeated "Make a new invitation" the same link. A repeated "Save child" makes no second child and does not ask about the name. A repeated answer to an invitation counts as one answer. The number of a box stands on the page only when the server has given it. When no answer comes back, the app says that it does not know yet whether it was saved or done, and keeps what was typed. It does not send the change again by itself. As soon as the phone is connected, it asks the server and shows what holds there. A second touch shows what the first one already did. A code whose "Come in" was already counted still lets this same phone in when only the answer got lost. (D: In a cellar with weak internet people touch again, and then one box would have two numbers and the wrong one on its lid.)
- **Screens:** SCR-006, SCR-007, SCR-008, SCR-009, SCR-010, SCR-011, SCR-012, SCR-017, SCR-014, SCR-015, SCR-016, SCR-018, SCR-020, SCR-001, SCR-002, SCR-004, SCR-005, SCR-019
- **Server calls:** requestCode, verifyCode, joinMove, turnInvitationDown, changeMove, removeOtherParent, leaveMove, deleteAccount, makeMove, listTasks, addTask, changeTask, markTaskDone, openTaskAgain, takeTask, setTaskBooked, deleteTask, listChildren, addChild, changeChild, takeChildOut, listBoxes, addBox, changeBox, shareInvitation, makeInvitation, takeInvitationBack

## RUL-910

A touch on "Done", "Open again", "Booked", "Open first", "Unpacked" or "Still packed" tells the server what shall hold from now on, never "the opposite of now". When it already holds, nothing changes and no message goes out. So when both touch the same at the same moment, it holds once, and the name and time of the first one stand there: when both touch "Done", the task is crossed off once. When the two want different things, the last touch counts, and its name stands there. This is also so when one sets the mark "Open first" and the other takes it off. (D: If a touch only turned the mark over, two parents who both want it would take it away from each other.)
- **Screens:** SCR-006, SCR-007, SCR-010, SCR-011, SCR-014
- **Server calls:** markTaskDone, openTaskAgain, setTaskBooked, setBoxOpenFirst, markBoxUnpacked, markBoxStillPacked

## RUL-911

When a page with fields is saved, only what this parent changed on it is written; everything else stays as it is on the server by then. So one parent can change the words and the other one the date at the same moment, and both stay. Only when both changed the same field does the one saved last count. (D: Otherwise an old page would silently put back a date, a city or a room that the other one has just corrected.)
- **Exceptions:** For moving day the page first shows the other parent's new day before one can save.
- **Screens:** SCR-008, SCR-009, SCR-012
- **Server calls:** changeMove, changeTask, changeBox

## RUL-912

What one parent has deleted does not come back through a page the other one still has open. A touch or a saving for it changes nothing; the page says "This task is no longer there." or "This box is no longer in the list." and leads to the list. (A)
- **Screens:** SCR-006, SCR-007, SCR-008, SCR-010, SCR-011, SCR-012, SCR-014
- **Server calls:** getTask, changeTask, markTaskDone, openTaskAgain, takeTask, setTaskBooked, deleteTask, getChild, getBox, changeBox, setBoxOpenFirst, markBoxUnpacked, markBoxStillPacked, deleteBox

## RUL-913

A task keeps the mark "Booked" when a parent gives it another date by hand. The mark goes only when a parent takes it away. (A)
- **Screens:** SCR-007, SCR-008
- **Server calls:** changeTask, setTaskBooked

## RUL-914

When somebody joins at the same moment as the invitation is taken back, what arrives first counts. When the joining was first, nothing is taken back and no new link is made: the page shows who is in the move now. When the taking back was first, the link no longer works for the one who touches "Join this move". (D: The sender must see at once when the wrong person got in after all, so that this person can be removed.)
- **Screens:** SCR-017
- **Server calls:** getInvitationByLink, joinMove, turnInvitationDown, getMyInvitation, shareInvitation, makeInvitation, takeInvitationBack

## RUL-915

After a touch that takes a row out of its place ("Done", "Unpacked"), the next rows move up only after a second, and until then a further touch at this spot does nothing. (D: There is no question whether one is sure, so a double touch would also cross off the next task, and nobody would notice.)
- **Screens:** SCR-006, SCR-010, SCR-014
- **Server calls:** markTaskDone

## RUL-916

Whether a message goes out is checked at the moment of sending: the parent is still in the move, the switch for it is on, the task is still open and still in the right hands, the change still holds. If not, it is dropped and not sent later. It goes to every phone on which this parent is signed in, and never to the one who made the change. (D: Between the change and the sending can lie 10 minutes or a whole night.)
- **Exceptions:** The message that the other parent is gone and the message to somebody who was removed do not depend on a switch.
- **Server calls:** registerDevice

## RUL-917

A touch on a message opens what holds now, not what held when it was sent: one task opens the task, several tasks open Tasks, moving day and the other parent being gone open Our move, an answered invitation opens the page of the invitation. When the task is gone, the page of the task says so. Whoever is no longer in the move lands at No move yet, whoever is signed out at Welcome. (D: Several tasks can stand in one message, and no line says where such a message leads.)
- **Screens:** SCR-001, SCR-003, SCR-006, SCR-007, SCR-016, SCR-017

## RUL-918

What the messages say: the reminder names the task and its date. The one about late tasks names the task, says "Either of you can do it." and is the same for both, without the name of the one who has it. The one about a change says what has changed and who did it; for a task given back that nobody has now also "It needs a name again." With more than 3 tasks, 3 are named and then "and 4 more". Reminder and late tasks are always two separate messages. (D: The lines say what one should learn, but a message has little room, and the name of a deleted account is already gone.)
- **Exceptions:** When the other parent has left or deleted the account, there stands "The other parent" in place of the name.
- **Figures:** 3; 3; 4
- **Example:** 7 tasks have become late on the same day. The message names 3 of them and then says "and 4 more". With 3 tasks all three are named and nothing follows.
- **Formula:** tasks - 3 = 4

## RUL-919

For each date of a task there is 1 reminder, to whoever has the task at that moment. When the task changes hands afterwards, no second one comes. When the date changes, by hand or because moving day changed, the reminder comes 2 days before the new date, also when one had already come for the old date. (A)
- **Exceptions:** No reminder for a task that is done, deleted or without a date.
- **Figures:** 1; 2
- **Example:** The reminder for 14 May came on 12 May. On 13 May a parent gives the task the date 20 May. A new reminder comes on 18 May at 9 o'clock.
- **Formula:** due_on - 2 = 18
- **Server calls:** changeTask

## RUL-920

The yes to removing counts only for the person whose name the question showed. When this person has left meanwhile, the app says "Jonas is no longer in your move." and removes nobody, also when somebody else has joined by then. When one removes and the other one leaves at the same moment, what arrives first counts, and only the message for that goes out. (D: Nobody may be removed by a yes that was meant for somebody else.)
- **Screens:** SCR-016
- **Server calls:** removeOtherParent

## RUL-921

A yes to leaving the move or to deleting the account counts only for what the question showed: this move and the people who were in it then. When the server sees that this has changed meanwhile (the other parent has left, somebody has just joined, or the parent is in another move by now), nothing happens and the question comes again with the text that is true now. So when both leave or delete at the same moment, the first one goes, and the second one is asked again as the last parent. (D: Nobody may delete the whole plan with a yes that was given to another question.)
- **Exceptions:** When the parent is no longer in the move at all, because of a removal or a yes on another phone, leaving does not ask again; No move yet stands there.
- **Screens:** SCR-016, SCR-020
- **Server calls:** joinMove, leaveMove, deleteAccount

## RUL-922

From the yes on, whoever was removed, has left the move or has deleted the account can no longer see or change anything in it, on any phone. The server gives them nothing of the move any more and refuses every change that such a phone still sends. A phone that is connected closes every page of the move within 5 seconds and deletes everything of the plan it had loaded. After a removal and after leaving it shows No move yet, after deleting the account Welcome. A phone without internet can still show what it loaded last; as soon as it is connected, the same happens there. (A)
- **Screens:** SCR-001, SCR-003
- **Server calls:** refreshSession, getMe, joinMove, getMove, previewMovingDay, changeMove, removeOtherParent, leaveMove, deleteAccount, listTasks, getTask, getTaskChoices, addTask, changeTask, markTaskDone, openTaskAgain, takeTask, setTaskBooked, deleteTask, listChildren, getChild, addChild, changeChild, takeChildOut, listBoxes, getBox, addBox, changeBox, setBoxOpenFirst, markBoxUnpacked, markBoxStillPacked, deleteBox, getMyInvitation, shareInvitation, makeInvitation, takeInvitationBack

## RUL-923

Signing out deletes everything of the plan that was loaded on this phone, and no message goes to this phone any more. In the plan nothing changes: the tasks stay with this parent, and the other parent is not told. Signing in with the same address and a new code shows everything again; messages that went out meanwhile are not sent later. Whoever signs in on this phone next sees only their own move. (A)
- **Exceptions:** Other phones where the same parent is signed in still get the messages.
- **Screens:** SCR-001, SCR-018
- **Server calls:** signOut, registerDevice

## RUL-924

Whether a message goes to a parent is decided at the moment it is sent, by the switch as it stands then. What would have come while the switch was off is not sent later. The switches belong to the parent, not to the move: they stay as they are when the parent leaves and joins another move. When the same parent touches one switch on two phones, what is saved last counts. (D: Messages can wait 10 minutes or until 8 o'clock, so it must be clear which moment counts.)
- **Exceptions:** The message that the other parent has left the move or deleted the account comes whatever the switch says.
- **Screens:** SCR-018
- **Server calls:** getMe, changeMyMessages

## RUL-925

Messages about the plan come only to the phone, never by email, and nobody can choose hours for them. The only email the app sends to a parent is the one with the sign-in code. (A)

## RUL-926

"Write to us" works in the same way from Me and from the page with the code, where it is called "Still nothing? Write to us" and works without being signed in. It stays usable without internet, because the email app sends the email later by itself. The app does not say that the email was sent, and it keeps nothing of it. (A)
- **Screens:** SCR-018
