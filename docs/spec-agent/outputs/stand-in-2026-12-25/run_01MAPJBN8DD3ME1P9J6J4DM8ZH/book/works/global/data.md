# Data and states

Money is a whole number in the smallest unit. A moment carries its time zone.

## ENT-001 Parent (Parent)

- **Means:** One person who signs in with one email address and plans a move. (A)
- **Whose:** A parent reads and changes only their own record. The other parent in the same move reads only the name. Whoever opens an invitation that still counts reads only the name of the one who sent it.
- **How many:** two for each move
- **Screens:** SCR-001, SCR-002, SCR-003, SCR-004, SCR-005, SCR-009, SCR-016, SCR-018, SCR-019, SCR-020

| Field | Type | Means | Required | Limits | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | without_a_move / in_a_move / deleted | server |  |  | (D: It follows from the changes of the thing.) |
| `name` | text | The name the other parent sees everywhere: at tasks, in Our move and in an invitation. | no | 1 to 30 letters, spaces before and after dropped; different from the name of the other parent in the same move, small and capital letters count as the same | the parent, when making or joining the first move, and later with "Save my name"; the server empties it when the account is deleted |  | Anna | (A) |
| `email` | email | The address the sign-in codes go to; it tells who is coming in. | no | longest 254 characters; stored in small letters without spaces before or after; one parent for each address | the server, when the parent comes in for the first time with the right code; emptied when the account is deleted | only this parent | anna@example.com | (A) |
| `move` | reference of Move | The move this parent is in now. The two parents of a move are the parents whose move is this one. | no | at most 1 move for a parent, at most 2 parents for a move | the server, when this parent touches "Make our plan" or "Join this move"; emptied when the parent leaves, is removed or deletes the account |  | the move from Cologne to Leipzig | (S) |
| `joined_move_at` | moment | Since when this parent has been in the present move. | no |  | the server, together with move; emptied together with it | nobody; only the server uses it | 2027-04-02T18:20:00+02:00 | (D: Somebody who left and came back must stand as "left our move" at everything older than this moment, and without it the server could not tell the old from the new.) |
| `last_move_city` | text | The new city of the move this parent left or was removed from, for the line "You are no longer in the move to Leipzig". | no | longest 60 letters | the server, when the parent leaves or is removed; emptied when the parent starts or joins a move or deletes the account | only this parent | Leipzig | (A) |
| `reminders_on` | yes no | Whether reminders before the date of a task come. | no | yes at the beginning | the parent, by the switch on Me; the server sets yes when the parent comes in for the first time and empties it when the account is deleted | only this parent | yes | (A) |
| `late_tasks_on` | yes no | Whether messages about late tasks come. | no | yes at the beginning | the parent, by the switch on Me; the server sets yes when the parent comes in for the first time and empties it when the account is deleted | only this parent | yes | (A) |
| `other_parent_on` | yes no | Whether messages about what the other parent has changed come. | no | yes at the beginning | the parent, by the switch on Me; the server sets yes when the parent comes in for the first time and empties it when the account is deleted | only this parent | no | (A) |
| `time_zone` | text | The time zone by which 9 o'clock, 8 o'clock and 21 o'clock are meant for this parent. | no | longest 64 characters; the usual name of a time zone | the server, from the phone of this parent each time the app is opened with internet; the phone opened last counts; emptied when the account is deleted | nobody; only the server uses it | Europe/Berlin | (D: Messages go out by the clock of the parent's own phone, and with several phones one of them has to decide, so that each message goes out once.) |
| `message_phones` | text (many) | The message addresses of all phones on which this parent is signed in and which let messages through, one for each phone. | no | each longest 500 characters; each only once, and only at the parent who is signed in on that phone now | the server, when a phone signs in or is opened and allows messages; one is taken out when that phone signs out or no longer allows them, or when somebody else signs in on it; all go when the account is deleted | nobody; only the server uses it | address of Anna's phone, address of Anna's tablet | (D: A message goes to every phone of the parent, and the server cannot reach a phone without the address the phone gives it.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `without_a_move` | without a move | The parent is signed up but in no move. They can start a move, join one, change the name and delete the account. No messages about tasks come. | start | (A) |
| `in_a_move` | in a move | The parent sees and changes everything in the move and gets its messages. Joining another move changes only which move it is; the state stays the same. |  | (A) |
| `deleted` | deleted | Name, email address and switches are gone. Nobody can come in with this record, and the same address starts as somebody new. Only the empty record stays, so that "left our move" can stand where it is named. | final | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-001.move.1 | (new) | without_a_move | parent | SCR-002.come_in | Nobody sees anything of it. |  | (A) |
| ENT-001.move.2 | without_a_move | in_a_move | parent | SCR-004.make_plan | Nobody sees anything yet; the other parent sees the name only through an invitation and after joining. |  | (A) |
| ENT-001.move.3 | without_a_move | in_a_move | parent | SCR-005.join | The parent already in the move sees the name in Our move and can choose it at tasks. | MSG-012 | (S) |
| ENT-001.move.4 | in_a_move | without_a_move | parent | SCR-016.leave_shared | The other parent, if there is one, sees "left our move" in place of the name, and the open tasks of this parent belong to nobody. | MSG-014 | (A) |
| ENT-001.move.5 | in_a_move | without_a_move | the parent who counts as the starter | SCR-016.remove_other | The one who removes sees "left our move" in place of the name. The removed one sees No move yet and can no longer open the plan. | MSG-001 | (A) |
| ENT-001.move.6 | without_a_move | deleted | parent | SCR-020.delete_for_good | Nobody is in a move with this parent. Where the name still stood in a former move, "left our move" stands already. |  | (A) |
| ENT-001.move.7 | in_a_move | deleted | parent | SCR-020.delete_for_good | The other parent, if there is one, sees "left our move" in place of the name, and the open tasks of this parent belong to nobody. | MSG-014 | (A) |

## ENT-002 Move (Move)

- **Means:** One move of one family from the old city to the new one, shared by at most two parents. (A)
- **Whose:** The parents in the move read and change it. Whoever holds an invitation that still counts reads only the two cities and moving day. Only the parent who counts as the starter may remove the other one. Nobody else sees anything.
- **How many:** one for each family at a time
- **Screens:** SCR-003, SCR-004, SCR-006, SCR-009, SCR-016, SCR-017, SCR-018, SCR-020

| Field | Type | Means | Required | Limits | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | active / deleted | server |  |  | (D: It follows from the changes of the thing.) |
| `old_city` | text | The city the family leaves. | yes | 1 to 60 letters, spaces before and after dropped | a parent, with "Make our plan", and later either parent with "Save changes" |  | Cologne | (A) |
| `new_city` | text | The city the family moves to. | yes | 1 to 60 letters, spaces before and after dropped | a parent, with "Make our plan", and later either parent with "Save changes" |  | Leipzig | (A) |
| `moving_day` | date | The day of the move; missing while it is not known. | no | when it is set: today at the earliest, 24 months ahead at the latest; a day that has passed stays | a parent, with "Make our plan" or "Save changes"; emptied by "Day not known yet" and saving |  | 2027-06-14 | (A) |
| `last_moving_day` | date | The last known moving day. It stays when moving day is taken out, and all distances are counted from it. | no |  | the server, each time a moving day is saved, with the same day; it is never emptied | nobody as an own line; the server counts with it | 2027-06-14 | (A) |
| `moving_day_changed_by` | reference of Parent | Who set, changed or took out moving day last. | no |  | the server, when a parent saves another day or takes it out |  | Sofia | (D: The page and the message both say who has changed the day, for example "Sofia has just changed moving day to 14 June.") |
| `moving_day_changed_at` | moment | When moving day was set, changed or taken out last. | no |  | the server, together with moving_day_changed_by |  | 2027-05-04T18:20:00+02:00 | (D: It belongs to the name: it says when, and it shows whether the change is older than the present stay of that parent in the move.) |
| `parents` | reference of Parent (many) | The parents who are in this move now. | yes | 1 or 2 | the server; it is read from the move that stands at each parent and is not stored a second time |  | Anna, Jonas | (S) |
| `starter` | reference of Parent | The parent who counts as the one who started the move and can remove the other one. | yes | always one of the parents in this move | the server, with "Make our plan"; when this parent leaves or deletes the account, it becomes the one who stays |  | Anna | (A) |
| `children` | reference of Child (many) | The children coming along. | no | 0 to 8 | the server, when a child is saved or taken out; it is read from the children of this move and is not stored a second time |  | Mia, Ben | (A) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `active` | active | The parents in it can change the cities and the day, write tasks and boxes, and add children. It stays so after moving day and also with one parent alone. | start | (A) |
| `deleted` | deleted | Nobody can open it or bring it back. Its tasks, boxes and children are gone with it, its open invitation has ended, and no message goes out for it any more. | final | (A) |

| Move | From | To | Who | By | Others see | Origin |
| --- | --- | --- | --- | --- | --- | --- |
| ENT-002.move.1 | (new) | active | parent | SCR-004.make_plan | Nobody else sees it before joining. | (A) |
| ENT-002.move.2 | active | deleted | the last parent in the move | SCR-016.leave_shared | Nobody is left in it. Whoever opens its invitation reads that it no longer works. | (A) |
| ENT-002.move.3 | active | deleted | the last parent in the move | SCR-020.delete_for_good | Nobody is left in it. Whoever opens its invitation reads that it no longer works. | (A) |
| ENT-002.move.4 | active | deleted | the last parent in the move | SCR-005.join | Nobody is left in the old move. Whoever opens its invitation reads that it no longer works. | (A) |

## ENT-003 Task (Task)

- **Means:** One thing that has to be done for one move, from the ready-made list or written by a parent. (A)
- **Whose:** Both parents in the move read, change, tick off, open again and delete every task, no matter who has it. Nobody outside the move sees it.
- **How many:** 40 to 80 for a family
- **Screens:** SCR-003, SCR-004, SCR-006, SCR-007, SCR-008, SCR-009, SCR-013, SCR-014, SCR-015, SCR-016, SCR-017

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | open / done / deleted |  | server |  |  | (D: It follows from the changes of the thing.) |
| `move` | reference of Move | The move the task belongs to. | yes | at most 300 tasks in a move; deleted ones do not count; a child is added only when there is room for all 6 of its tasks |  | the server, when the task is made; it never changes |  | the move from Cologne to Leipzig | (A) |
| `title` | text | What is to do, in a few words. | yes | 1 to 120 letters, spaces before and after dropped |  | the server, from the ready-made list; or a parent, with "Save task" |  | Book a van or movers | (A) |
| `note` | text | A few words more on what to think of. | no | longest 500 letters, spaces before and after dropped |  | the server, from the ready-made list; or a parent, with "Save task" |  | Ask for the price with and without carrying. | (A) |
| `due_on` | date | The date of the task. Under "Do this now" it is the day the task came there. | no | today at the earliest when a parent gives it; a date that has passed stays; a task a parent writes must have one | counted_date | a parent, with "Save task"; the server, when the plan is made, a child is added or moving day changes, unless the task is booked or done: it writes counted_date, or do_now_since when that is there; it empties the date at usual tasks that are not booked when moving day is taken out |  | 2027-05-17 | (S) |
| `distance_days` | whole number | How many days the task lies from moving day: below 0 before it, 0 on the day, above 0 after it. | no | days; any whole number, also below 0 | due_on - move.last_moving_day | the server: at a usual task first the weeks of the ready-made list times 7; anew whenever a parent gives the task a date, takes "Booked" away or opens it again, but not from a date that only came from "Do this now"; at a task a parent wrote before there was any moving day, when the first day is set | nobody as an own line; the server counts with it | -28 | (A) |
| `counted_date` | date | The date that follows from moving day and the distance of the task, also when it lies in the past. | no |  | move.last_moving_day + distance_days | the server, whenever it works out a date for a task that is open and not booked, or counts its distance anew; emptied at usual tasks when moving day is taken out |  | 2027-04-19 | (A) |
| `doer` | reference of Parent | The parent who does the task; missing when nobody has it. | no | at most 1, and only a parent who is in the move at that moment |  | a parent, with "Save task" or "I take it"; the server empties it at open tasks when that parent leaves, is removed or deletes the account |  | Jonas | (A) |
| `doer_since` | moment | When the present doer got the task. | no |  |  | the server, each time doer changes; emptied together with it | not shown on any page; the server uses it | 2027-05-04T18:02:00+02:00 | (A) |
| `given_by` | reference of Parent | The parent who gave the task to the present doer; missing when the doer took it alone, wrote it for themselves, or nobody has it. | no | never the same parent as doer |  | the server, when a parent chooses the other one as the doer and saves; emptied when the task is given back, taken by somebody else, or the giver is gone from the move |  | Anna | (A) |
| `given_message_at` | moment | When the message about this given task goes out; missing when it has gone out or none is due. | no | minutes | doer_since + 10 | the server, when the task is given: the moment that already waits for this doer, else the one the formula gives, and 8 o'clock when that falls between 21 and 8; emptied when the message has gone out or the task is no longer theirs | not shown on any page; the server uses it | 2027-05-04T18:12:00+02:00 | (A) |
| `child` | reference of Child | The child the task is for, if there is one. | no | at most 1, and only a child that is still coming along |  | the server, when it makes the 6 usual tasks of a child; a parent, with "Save task"; the server empties it at done tasks when the child is taken out |  | Mia | (A) |
| `former_child_name` | text | The name of a child that was taken out, shown at its done tasks as a word that opens no page. | no | longest 30 letters |  | the server, when the child is taken out and the task is done; emptied when the task is opened again |  | Mia | (A) |
| `ready_task` | reference of ReadyTask | The line of the ready-made list this task was made from; missing when a parent wrote it. | no |  |  | the server, when it makes the usual tasks; it never changes |  | Book a van or movers | (A) |
| `created_at` | moment | When the task was made. | yes |  |  | the server, when the task is made; it never changes | not shown on any page; the lists are sorted by it | 2027-04-02T18:21:00+02:00 | (D: With the same date, tasks the parents wrote stand in the order in which they were written.) |
| `booked` | yes no | The mark "Booked": the date is fixed with somebody and does not move with moving day. | yes | yes only when due_on is there |  | either parent, with "Booked", to set it and to take it away; no at the beginning |  | yes | (S) |
| `do_now_since` | date | The day the task came under "Do this now"; missing when it does not belong there. | no |  |  | the server, with the present day, when a date it works out already lies in the past and the task is not there yet; it stays when the task is done; emptied when a parent gives the task a date, when the newly counted date is today or later, or when a usual task loses its date |  | 2027-05-01 | (S) |
| `late_after` | date | The last day on which the task is not late yet. From the next day on it is late, when it is still open. | no |  | max(due_on, do_now_since + 7) | the server, whenever due_on or do_now_since changes; emptied when the task loses its date |  | 2027-05-08 | (A) |
| `remind_on` | date | The day on which the reminder goes out at 9 o'clock; missing when none is due any more. | no |  | due_on - 2 | the server, each time due_on changes and that morning still lies ahead; emptied when the reminder has gone out or the task has no date | not shown on any page; the server uses it | 2027-05-15 | (A) |
| `late_told_for` | date | The value of late_after for which the message about the late task has already gone out. | no |  |  | the server, when the message has gone out | not shown on any page; the server uses it | 2027-05-08 | (A) |
| `done_by` | reference of Parent | Who ticked the task off. | no |  |  | the server, with the first touch on "Done"; emptied by "Open again" |  | Jonas | (A) |
| `done_at` | moment | When the task was ticked off. | no |  |  | the server, together with done_by |  | 2027-05-10T19:05:00+02:00 | (A) |
| `changed_by` | reference of Parent | Who changed the task last. | no |  |  | the server, with every change by a parent, also ticking off, opening again and booking; when moving day gives the task another date, the parent who changed moving day |  | Anna | (A) |
| `changed_at` | moment | When the task was changed last. | no |  |  | the server, together with changed_by |  | 2027-05-04T18:20:00+02:00 | (A) |
| `changed_how` | choice | Whether the last change was made at the task itself or came with moving day. | no | at_the_task / with_moving_day |  | the server, together with changed_by |  | with_moving_day | (D: The line at the task gives the reason: "New date with moving day, Anna, Tuesday 18:20".) |
| `save_key` | id | The mark the phone gave to the "Save task" that made this task; the same mark never makes a second one. | no | longest 36 characters; each only once |  | the server, from the mark the phone sends with the first "Save task"; it never changes | not shown on any page; the phone compares it with the mark of its draft | 7f3c1f0e-52a7-4f0e-9d51-0c8b7a1e2d44 | (A) |
| `change_keys` | id (many) | The marks the phones gave to the changes of this task that have counted; a change with a mark that stands here is not written a second time. | no | each longest 36 characters; each only once |  | the server, from the mark the phone sends with a "Save task" that changes the task; it adds one with every such change that counts and takes none away | not shown on any page; the phone compares them with the mark of its draft | c52e9a10-3b7d-4e66-8f0a-91d4b7e2a6c3 | (A) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `open` | open | The task still has to be done. Either parent can change it, give it, take it, book it, tick it off or delete it. Reminders and the message about late tasks run when it has a date. | start | (A) |
| `done` | done | The task is crossed off and keeps its date, also when moving day changes. No reminder and no message about late tasks comes. Either parent can open it again or delete it. |  | (A) |
| `deleted` | deleted | The task is gone for both and cannot come back, also one from the ready-made list. Whoever touches an old message about it, or saves a page that was still open, reads "This task is no longer there.", and nothing changes. | final | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-003.move.1 | (new) | open | parent | SCR-004.make_plan | The other parent finds the 24 usual tasks in Tasks after joining. |  | (A) |
| ENT-003.move.2 | (new) | open | parent | SCR-015.save_new | The other parent sees the 6 usual tasks of the child in Tasks and at the child. |  | (A) |
| ENT-003.move.3 | (new) | open | parent | SCR-008.save_new | The other parent sees the task in Tasks with its date and who does it. | MSG-007 | (A) |
| ENT-003.move.4 | open | done | parent | SCR-006.done | The other parent sees the task crossed off, with the name and the day. |  | (S) |
| ENT-003.move.5 | open | done | parent | SCR-007.done | The other parent sees the task crossed off, with the name and the day. |  | (S) |
| ENT-003.move.6 | open | done | parent | SCR-014.done | The other parent sees the task crossed off, with the name and the day. |  | (S) |
| ENT-003.move.7 | done | open | parent | SCR-007.open_again | The other parent sees the task among the open ones again, with its date, its doer and the mark "Booked" as before. | MSG-009 | (A) |
| ENT-003.move.8 | open | deleted | parent | SCR-008.delete_task | The task is gone from Tasks for both. When both delete it at the same moment, nobody gets a notice. |  | (A) |
| ENT-003.move.9 | done | deleted | parent | SCR-008.delete_task | The task is gone from the done tasks for both. |  | (A) |
| ENT-003.move.10 | open | deleted | parent | SCR-015.take_out | The open tasks of this child are gone for both; its done ones stay with the name. |  | (A) |
| ENT-003.move.11 | open | deleted | the last parent in the move | SCR-016.leave_shared | Nobody is left who could see it; the task is deleted with the whole move. |  | (A) |
| ENT-003.move.13 | open | deleted | the last parent in the move | SCR-005.join | Nobody is left who could see it; the task is deleted with the whole move. |  | (A) |
| ENT-003.move.14 | done | deleted | the last parent in the move | SCR-016.leave_shared | Nobody is left who could see it; the task is deleted with the whole move. |  | (A) |
| ENT-003.move.16 | done | deleted | the last parent in the move | SCR-005.join | Nobody is left who could see it; the task is deleted with the whole move. |  | (A) |
| ENT-003.move.17 | open | deleted | the last parent in the move | outside: the last parent of the move deletes the account | Nobody is left who could see it; the task is deleted with the whole move. |  | (A) |
| ENT-003.move.18 | done | deleted | the last parent in the move | outside: the last parent of the move deletes the account | Nobody is left who could see it; the task is deleted with the whole move. |  | (A) |

## ENT-004 ReadyTask (Ready-made task)

- **Means:** One line of the ready-made list from which the server makes the usual tasks of a move or of a child. (A)
- **Whose:** Nobody reads or changes this list in the app itself; parents see only the tasks made from it. The builders keep it in one place on the server.
- **How many:** 30 in all, the same for every family
- **Screens:** SCR-003, SCR-004, SCR-006, SCR-009, SCR-013, SCR-014, SCR-015, SCR-016

| Field | Type | Means | Required | Limits | Written by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  | (D: Every record needs one.) |
| `position` | whole number | Its place in the usual order. | yes | 1 to 30, each only once | the builders, in the list on the server | 2 | (D: Tasks with the same date and tasks without a date stand in the order of the ready-made list, on both phones alike.) |
| `title` | text | What is to do, in a few words. | yes | 1 to 120 letters | the builders, in the list on the server | Book a van or movers | (A) |
| `advice` | text | One or two sentences on what to think of. | yes | 1 to 300 letters | the builders, in the list on the server | Look into your contract. It can ask for more time than this date. | (A) |
| `weeks_from_moving_day` | whole number | How many weeks from moving day it is due: below 0 before, 0 on the day, above 0 after. | yes | weeks; -8 to 2 | the builders, in the list on the server | -8 | (A) |
| `given_to` | choice | Whether every move gets it once or each child gets it once. | yes | every_move / each_child; 24 lines for every_move, 6 lines for each_child | the builders, in the list on the server | every_move | (A) |
| `child_part` | choice | For a child: whether it is about leaving something in the old city or finding something in the new one. | no | leave_in_old_city / find_in_new_city; 3 lines of each; there only when given_to is each_child | the builders, in the list on the server | find_in_new_city | (A) |

## ENT-005 Box (Box)

- **Means:** One moving box with its number and the room it goes to. (A)
- **Whose:** Both parents in the move read, change, mark, unpack and delete every box, no matter who wrote it down. Nobody outside the move sees it.
- **How many:** 30 to 100 for a family
- **Screens:** SCR-010, SCR-011, SCR-012

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | packed / unpacked / deleted |  | server |  |  | (D: It follows from the changes of the thing.) |
| `move` | reference of Move | The move the box belongs to. | yes | at most 300 boxes in a move; deleted ones do not count |  | the server, with the first "Save box"; it never changes |  | the move from Cologne to Leipzig | (A) |
| `number` | whole number | The number that is written on the box. | yes | 1 or more; each only once in the same move, also after the box was deleted | max(number) + 1 | the server, with the first "Save box"; it never changes |  | 13 | (A) |
| `room` | choice | The room the box goes to in the new flat: one of the 8 given ones, or a room the parents typed. | yes | kitchen / living_room / bedroom / childs_room / bathroom / hall / study / cellar / own_room; exactly 1 |  | a parent, with "Save box" |  | kitchen | (A) |
| `own_room_name` | text | The name of a room the parents typed themselves. | no | 1 to 30 letters; there only when room is own_room |  | a parent, with "Save box"; emptied when a given room is chosen |  | Attic | (A) |
| `own_room_added_at` | moment | When this typed room came into the move for the first time. | no |  |  | the server, with "Save box": now for a new room, else the moment the other boxes of this room carry; emptied together with own_room_name | not shown on any page; the list of rooms is sorted by it | 2027-05-20T19:40:00+02:00 | (D: Typed rooms stand in the order in which they were added, and this order must hold also when the first box of the room goes somewhere else or is deleted.) |
| `contents` | text | A few words about what is in the box. | no | longest 100 letters |  | a parent, with "Save box" |  | Plates, coffee maker, two pans | (A) |
| `open_first` | yes no | The mark "Open first". Packed boxes with it stand above all others. | yes |  |  | either parent, with "Open first" on the page of the box or while writing it, to set it and to take it away; no at the beginning |  | yes | (A) |
| `saved_by` | reference of Parent | The parent who wrote the box down. | yes |  |  | the server, with the first "Save box"; it never changes |  | Anna | (A) |
| `saved_at` | moment | When the box was written down. | yes |  |  | the server, with the first "Save box"; it never changes |  | 2027-05-20T19:42:00+02:00 | (A) |
| `unpacked_by` | reference of Parent | The parent who unpacked the box; missing while it is packed. | no |  |  | the server, with the first touch on "Unpacked"; emptied by "Still packed" |  | Jonas | (A) |
| `unpacked_at` | moment | When the box was unpacked; missing while it is packed. | no |  |  | the server, together with unpacked_by |  | 2027-06-15T11:10:00+02:00 | (A) |
| `save_key` | id | The mark the phone gave to the "Save box" that made this box; the same mark never makes a second one. | yes | longest 36 characters; each only once |  | the server, from the mark the phone sends with the first "Save box"; it never changes | not shown on any page; the phone compares it with the mark of its draft | 7f3c1f0e-52a7-4f0e-9d51-0c8b7a1e2d44 | (A) |
| `change_keys` | id (many) | The marks the phones gave to the changes of this box that have counted; a change with a mark that stands here is not written a second time. | no | each longest 36 characters; each only once |  | the server, from the mark the phone sends with a "Save box" that changes the box; it adds one with every such change that counts and takes none away | not shown on any page; the phone compares them with the mark of its draft | c52e9a10-3b7d-4e66-8f0a-91d4b7e2a6c3 | (A) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `packed` | packed | The box counts among those still to unpack. Either parent can change it, mark it, unpack it or delete it. | start | (A) |
| `unpacked` | unpacked | The box stands only under "Show unpacked boxes" and no longer counts among those still to unpack. Room, words and mark are kept, and either parent can put it back as packed. |  | (A) |
| `deleted` | deleted | The box is gone for both and does not come back. A touch or a saving from a page that was still open changes nothing and reads "This box is no longer in the list." Its number stays kept, so that it is never given again. | final | (A) |

| Move | From | To | Who | By | Others see | Origin |
| --- | --- | --- | --- | --- | --- | --- |
| ENT-005.move.1 | (new) | packed | parent | SCR-012.save_new | The other parent sees the box among the packed boxes of its room, with its number. | (A) |
| ENT-005.move.2 | packed | unpacked | parent | SCR-010.unpacked | The other parent finds the box only under "Show unpacked boxes", with the name and the time. | (A) |
| ENT-005.move.3 | packed | unpacked | parent | SCR-011.unpack | The other parent finds the box only under "Show unpacked boxes", with the name and the time. | (A) |
| ENT-005.move.4 | unpacked | packed | parent | SCR-011.still_packed | The other parent sees the box among the packed ones again, with room, words and mark as before. | (A) |
| ENT-005.move.5 | packed | deleted | parent | SCR-012.delete_box | The box is gone from Boxes for both; its number stays unused. | (A) |
| ENT-005.move.6 | unpacked | deleted | parent | SCR-012.delete_box | The box is gone from the unpacked boxes for both; its number stays unused. | (A) |
| ENT-005.move.9 | packed | deleted | the last parent in the move | SCR-016.leave_shared | Nobody is left who could see it; the box is deleted with the whole move. | (A) |
| ENT-005.move.10 | packed | deleted | the last parent in the move | SCR-005.join | Nobody is left who could see it; the box is deleted with the whole move. | (A) |
| ENT-005.move.11 | packed | deleted | the last parent in the move | outside: the last parent of the move deletes the account | Nobody is left who could see it; the box is deleted with the whole move. | (A) |
| ENT-005.move.12 | unpacked | deleted | the last parent in the move | SCR-016.leave_shared | Nobody is left who could see it; the box is deleted with the whole move. | (A) |
| ENT-005.move.13 | unpacked | deleted | the last parent in the move | SCR-005.join | Nobody is left who could see it; the box is deleted with the whole move. | (A) |
| ENT-005.move.14 | unpacked | deleted | the last parent in the move | outside: the last parent of the move deletes the account | Nobody is left who could see it; the box is deleted with the whole move. | (A) |

## ENT-006 Child (Child)

- **Means:** One child who comes along in one move. (A)
- **Whose:** Both parents in the move read the child, change the name and take the child out. Nobody outside the move sees it, also not somebody with an invitation.
- **How many:** one to three in a family
- **Screens:** SCR-004, SCR-006, SCR-010, SCR-011, SCR-012, SCR-013, SCR-014, SCR-015

| Field | Type | Means | Required | Limits | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | coming_along / taken_out | server |  |  | (D: It follows from the changes of the thing.) |
| `move` | reference of Move | The move the child comes along in. | yes | at most 8 children in a move; those taken out do not count | the server, with the first "Save child" |  | the move from Cologne to Leipzig | (A) |
| `first_name` | text | The first name of the child. The app keeps nothing else about a child. | yes | 1 to 30 letters | a parent, with "Save child" |  | Mia | (A) |
| `tasks` | reference of Task (many) | The tasks for this child. | no | 6 usual ones when the child is added, later 0 or more; they count among the 300 tasks of the move | the server; it is read from the tasks that name this child and is not stored a second time |  | leave the old school, find the new doctor | (A) |
| `added_by` | reference of Parent | The parent who added the child. | yes |  | the server, with the first "Save child"; it never changes |  | Anna | (A) |
| `added_at` | moment | When the child was added. | yes |  | the server, with the first "Save child"; it never changes |  | 2027-04-03T20:15:00+02:00 | (A) |
| `save_key` | id | A mark the phone makes for one filled-in page, so that the same "Save child" never makes two children. | yes | longest 36 characters; each only once | the phone, when a parent opens the page to add a child, and a new one after the yes to a second child with the same name; the server keeps it with the child | nobody; only the phone and the server use it | 7f3c1f0e-52a7-4f0e-9d51-0c8b7a1e2d44 | (D: Only with it can the server tell a repeated touch, which makes nothing and asks nothing, from a second child with the same name, for which it asks.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `coming_along` | coming along | The child stands under Children, and tasks can be written for it. Either parent can change the name or take the child out. | start | (A) |
| `taken_out` | taken out | The child is gone from Children and cannot be chosen, changed or brought back, also not through a page that was still open. Its open tasks are deleted. Adding the same name again makes a new child. | final | (A) |

| Move | From | To | Who | By | Others see | Origin |
| --- | --- | --- | --- | --- | --- | --- |
| ENT-006.move.1 | (new) | coming_along | parent | SCR-015.save_new | The other parent sees the child under Children and its 6 usual tasks in Tasks. | (A) |
| ENT-006.move.2 | coming_along | taken_out | parent | SCR-015.take_out | The child is gone from Children for both, and its open tasks are gone from Tasks. Its done tasks stay with the name. | (A) |
| ENT-006.move.3 | coming_along | taken_out | the server | outside: the move is deleted, because its last parent left it, joined another one or deleted the account | Nobody is left in the move who could see it. The done tasks go with the move, too. | (D: A child is written down only for one move, and taken out is the only end the package gives it.) |

## ENT-007 Invitation (Invitation)

- **Means:** One link with which one parent invites the other one into a move. (A)
- **Whose:** The parent who sent it reads it, shares it and takes it back. Whoever is signed in and holds the link reads, while it counts, only who invites, the two cities, moving day and until when it counts, and answers it. Nobody else sees it.
- **How many:** one for each move, seldom more than three
- **Screens:** SCR-003, SCR-005, SCR-007, SCR-008, SCR-016, SCR-017

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | sent / accepted / turned_down / taken_back / run_out |  | server |  |  | (D: It follows from the changes of the thing.) |
| `move` | reference of Move | The move the invitation is for. | yes | at most 1 invitation in the state sent for a move, and only while the place of the other parent is empty |  | the server, when the invitation is made; it never changes |  | the move from Cologne to Leipzig | (A) |
| `sent_by` | reference of Parent | The parent who sent the invitation. | yes |  |  | the server, when the invitation is made; it never changes |  | Anna | (A) |
| `shared_at` | moment | When "Share the link" was touched for the first time; missing while the page says "Not shared yet". | no |  |  | the server, with the first "Share the link", also when the sending is broken off; sharing again does not change it |  | 2027-05-05T20:30:00+02:00 | (A) |
| `counts_until` | date | The last day on which the invitation can be answered, as it stands on the page; missing until it is shared. | no |  | shared_at + 7 | the server, together with shared_at |  | 2027-05-12 | (A) |
| `ends_at` | moment | The exact end: midnight at the end of counts_until, by the clock of the phone it was shared from; missing until it is shared. | no |  |  | the server, together with shared_at | not shown on any page; the server checks with it whether an answer came in time | 2027-05-13T00:00:00+02:00 | (A) |
| `link_key` | text | The secret last part of the link. The whole link is the web address of the app followed by this part. | yes | exactly 22 letters and digits, made by chance; each only once |  | the server, when the invitation is made; it never changes | only the parent who sent it and whoever was given the link | q7Xb2LrT9vKe4MzP1sHd8W | (A) |
| `answered_by` | reference of Parent | Who joined with the link or said no; missing without an answer. | no |  |  | the server, with "Join this move" or the confirmed "No, not our move" |  | Jonas | (A) |
| `answered_at` | moment | When the answer came; missing without an answer. | no | before ends_at |  | the server, together with answered_by |  | 2027-05-06T08:05:00+02:00 | (A) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `sent` | sent | The invitation is open. Its link can be shared, also again, answered or taken back, and opening it changes nothing. While shared_at is missing it was not shared yet, and its days have not begun. | start | (A) |
| `accepted` | accepted | The other parent has joined. The link no longer works. When a place becomes empty later, a new invitation is needed. | final | (A) |
| `turned_down` | turned down | Somebody with the link has said no. The link no longer works, and the one who sent it can make a new one. | final | (A) |
| `taken_back` | taken back | The one who sent it no longer wants it to count, or its move is gone. Nobody can join with the link. | final | (A) |
| `run_out` | run out | Its days are over without an answer. Nobody can join with the link, and the parent in the move can make a new one. | final | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-007.move.1 | (new) | sent | parent | SCR-017.share_link | The other parent sees it only after opening the link. |  | (A) |
| ENT-007.move.2 | (new) | sent | parent | SCR-017.make_new | Nobody else sees anything, because the new link was not shared yet. |  | (A) |
| ENT-007.move.3 | sent | accepted | the other parent | SCR-005.join | Both see both names in Our move. | MSG-012 | (A) |
| ENT-007.move.4 | sent | turned_down | the other parent | SCR-005.turn_down | The one who sent it sees on the page of the invitation that it was turned down. | MSG-013 | (A) |
| ENT-007.move.5 | sent | taken_back | the parent who sent it | SCR-017.take_back | Whoever opens the link reads that it no longer works. |  | (A) |
| ENT-007.move.6 | sent | taken_back | the server | outside: the move is deleted, because its last parent left it, joined another one or deleted the account | Whoever opens the link reads that it no longer works. |  | (D: The rule says that it ends but not in which state; for whoever holds the link it is the same as an invitation that was taken back.) |
| ENT-007.move.7 | sent | run_out | the server | time: midnight at the end of the 7th day after the first touch on "Share the link", by the clock of the phone it was shared from | The one who sent it sees on the page of the invitation that it has run out. Whoever opens the link reads that it no longer works. |  | (A) |

## ENT-008 SignInCode (Sign-in code)

- **Means:** One code of six digits, sent to one email address so that its owner can come in. (A)
- **Whose:** Nobody reads it in the app; it stands only in the email. Only somebody who types it for this address can use it. The other parent never sees anything of it.
- **How many:** one that counts for each address, a handful in a whole move
- **Screens:** SCR-001, SCR-002, SCR-003

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | sent / used / run_out |  | server |  |  | (D: It follows from the changes of the thing.) |
| `email` | email | The address the code was sent to. | yes | longest 254 characters; stored in small letters without spaces before or after |  | the parent, with "Send me the code"; "Send a new code" takes the same address | only whoever typed it, on the page with the code | anna@example.com | (A) |
| `digits` | text | The six digits of the code. | yes | exactly 6 digits, zeros in front included |  | the server, by chance, when the code is sent | nobody in the app; it stands only in the email | 482913 | (A) |
| `sent_at` | moment | When the code was sent. | yes |  |  | the server, when the email goes out |  | 2027-04-02T18:02:00+02:00 | (A) |
| `works_until` | moment | The last moment at which the code works. | yes |  | sent_at + 15 minutes | the server, when the code is sent |  | 2027-04-02T18:17:00+02:00 | (D: The app opens at the page with the code as long as it counts, so the phone and the server need the same moment.) |
| `new_code_from` | moment | From when on another code can be asked for with this address. | yes |  | max(sent_at + 30 seconds, fifth_last_sent_at + 60 minutes) | the server, when the code is sent |  | 2027-04-02T18:02:30+02:00 | (D: The page shows the seconds left, and after 5 codes the time from which there are codes again. fifth_last_sent_at is the sending of the fifth code counted back from this one, this one included; with fewer than 5 codes in the last hour it is left out.) |
| `wrong_tries` | whole number | How often a wrong code was typed while this one counted. | yes | tries; 0 to 5; with 5 the code runs out |  | the server, 0 at the beginning and 1 more with each wrong code at "Come in" | nobody as an own line; only the server counts with it | 1 | (A) |
| `used_on_phone` | id | A mark of the phone that came in with this code; missing while it was not used. | no | longest 36 characters |  | the server, with the "Come in" that counts, from the mark the phone sends along | nobody; only the phone and the server use it | b1d0a6c2-8e35-4c1b-a7f4-3f2e9d607c18 | (D: When only the answer got lost, the used code must still let this same phone in, and no other one.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `sent` | sent | The code works 1 time for its address until its time is over. | start | (A) |
| `used` | used | The code has let its owner in and does not work a second time. Only the same phone still comes in with it when the answer got lost. The phone stays signed in. | final | (A) |
| `run_out` | run out | Nobody comes in with the code any more, also not with the right digits. A new one has to be asked for. | final | (A) |

| Move | From | To | Who | By | Others see | Origin |
| --- | --- | --- | --- | --- | --- | --- |
| ENT-008.move.1 | (new) | sent | parent | SCR-001.send_code | The other parent sees nothing of it. An email with the code goes to the address. | (A) |
| ENT-008.move.2 | (new) | sent | parent | SCR-002.send_new_code | The other parent sees nothing of it. An email with the code goes to the address. | (A) |
| ENT-008.move.3 | sent | used | parent | SCR-002.come_in | The other parent sees nothing of it. | (A) |
| ENT-008.move.4 | sent | run_out | the server | time: 15 minutes after the code was sent | The other parent sees nothing of it. | (A) |
| ENT-008.move.5 | sent | run_out | parent | SCR-002.come_in | The other parent sees nothing of it. | (A) |
| ENT-008.move.6 | sent | run_out | parent | SCR-002.send_new_code | The other parent sees nothing of it. | (A) |
| ENT-008.move.7 | sent | run_out | parent | SCR-001.send_code | The other parent sees nothing of it. | (A) |
