# Names

Written exactly like this in code. Nobody adds a name alone.

| Name | Kind | Belongs to | Means |
| --- | --- | --- | --- |
| `Parent` | thing | ENT-001 | One person who signs in with one email address and plans a move. |
| `Parent.id` | field | ENT-001 | number of the record |
| `Parent.state` | field | ENT-001 | the state it is in |
| `Parent.name` | field | ENT-001 | The name the other parent sees everywhere: at tasks, in Our move and in an invitation. |
| `Parent.email` | field | ENT-001 | The address the sign-in codes go to; it tells who is coming in. |
| `Parent.move` | field | ENT-001 | The move this parent is in now. The two parents of a move are the parents whose move is this one. |
| `Parent.joined_move_at` | field | ENT-001 | Since when this parent has been in the present move. |
| `Parent.last_move_city` | field | ENT-001 | The new city of the move this parent left or was removed from, for the line "You are no longer in the move to Leipzig". |
| `Parent.reminders_on` | field | ENT-001 | Whether reminders before the date of a task come. |
| `Parent.late_tasks_on` | field | ENT-001 | Whether messages about late tasks come. |
| `Parent.other_parent_on` | field | ENT-001 | Whether messages about what the other parent has changed come. |
| `Parent.time_zone` | field | ENT-001 | The time zone by which 9 o'clock, 8 o'clock and 21 o'clock are meant for this parent. |
| `Parent.message_phones` | field | ENT-001 | The message addresses of all phones on which this parent is signed in and which let messages through, one for each phone. |
| `Parent.without_a_move` | state | ENT-001 | The parent is signed up but in no move. They can start a move, join one, change the name and delete the account. No messages about tasks come. |
| `Parent.in_a_move` | state | ENT-001 | The parent sees and changes everything in the move and gets its messages. Joining another move changes only which move it is; the state stays the same. |
| `Parent.deleted` | state | ENT-001 | Name, email address and switches are gone. Nobody can come in with this record, and the same address starts as somebody new. Only the empty record stays, so that "left our move" can stand where it is named. |
| `Move` | thing | ENT-002 | One move of one family from the old city to the new one, shared by at most two parents. |
| `Move.id` | field | ENT-002 | number of the record |
| `Move.state` | field | ENT-002 | the state it is in |
| `Move.old_city` | field | ENT-002 | The city the family leaves. |
| `Move.new_city` | field | ENT-002 | The city the family moves to. |
| `Move.moving_day` | field | ENT-002 | The day of the move; missing while it is not known. |
| `Move.last_moving_day` | field | ENT-002 | The last known moving day. It stays when moving day is taken out, and all distances are counted from it. |
| `Move.moving_day_changed_by` | field | ENT-002 | Who set, changed or took out moving day last. |
| `Move.moving_day_changed_at` | field | ENT-002 | When moving day was set, changed or taken out last. |
| `Move.parents` | field | ENT-002 | The parents who are in this move now. |
| `Move.starter` | field | ENT-002 | The parent who counts as the one who started the move and can remove the other one. |
| `Move.children` | field | ENT-002 | The children coming along. |
| `Move.active` | state | ENT-002 | The parents in it can change the cities and the day, write tasks and boxes, and add children. It stays so after moving day and also with one parent alone. |
| `Move.deleted` | state | ENT-002 | Nobody can open it or bring it back. Its tasks, boxes and children are gone with it, its open invitation has ended, and no message goes out for it any more. |
| `Task` | thing | ENT-003 | One thing that has to be done for one move, from the ready-made list or written by a parent. |
| `Task.id` | field | ENT-003 | number of the record |
| `Task.state` | field | ENT-003 | the state it is in |
| `Task.move` | field | ENT-003 | The move the task belongs to. |
| `Task.title` | field | ENT-003 | What is to do, in a few words. |
| `Task.note` | field | ENT-003 | A few words more on what to think of. |
| `Task.due_on` | field | ENT-003 | The date of the task. Under "Do this now" it is the day the task came there. |
| `Task.distance_days` | field | ENT-003 | How many days the task lies from moving day: below 0 before it, 0 on the day, above 0 after it. |
| `Task.counted_date` | field | ENT-003 | The date that follows from moving day and the distance of the task, also when it lies in the past. |
| `Task.doer` | field | ENT-003 | The parent who does the task; missing when nobody has it. |
| `Task.doer_since` | field | ENT-003 | When the present doer got the task. |
| `Task.given_by` | field | ENT-003 | The parent who gave the task to the present doer; missing when the doer took it alone, wrote it for themselves, or nobody has it. |
| `Task.given_message_at` | field | ENT-003 | When the message about this given task goes out; missing when it has gone out or none is due. |
| `Task.child` | field | ENT-003 | The child the task is for, if there is one. |
| `Task.former_child_name` | field | ENT-003 | The name of a child that was taken out, shown at its done tasks as a word that opens no page. |
| `Task.ready_task` | field | ENT-003 | The line of the ready-made list this task was made from; missing when a parent wrote it. |
| `Task.created_at` | field | ENT-003 | When the task was made. |
| `Task.booked` | field | ENT-003 | The mark "Booked": the date is fixed with somebody and does not move with moving day. |
| `Task.do_now_since` | field | ENT-003 | The day the task came under "Do this now"; missing when it does not belong there. |
| `Task.late_after` | field | ENT-003 | The last day on which the task is not late yet. From the next day on it is late, when it is still open. |
| `Task.remind_on` | field | ENT-003 | The day on which the reminder goes out at 9 o'clock; missing when none is due any more. |
| `Task.late_told_for` | field | ENT-003 | The value of late_after for which the message about the late task has already gone out. |
| `Task.done_by` | field | ENT-003 | Who ticked the task off. |
| `Task.done_at` | field | ENT-003 | When the task was ticked off. |
| `Task.changed_by` | field | ENT-003 | Who changed the task last. |
| `Task.changed_at` | field | ENT-003 | When the task was changed last. |
| `Task.changed_how` | field | ENT-003 | Whether the last change was made at the task itself or came with moving day. |
| `Task.save_key` | field | ENT-003 | The mark the phone gave to the "Save task" that made this task; the same mark never makes a second one. |
| `Task.change_keys` | field | ENT-003 | The marks the phones gave to the changes of this task that have counted; a change with a mark that stands here is not written a second time. |
| `Task.open` | state | ENT-003 | The task still has to be done. Either parent can change it, give it, take it, book it, tick it off or delete it. Reminders and the message about late tasks run when it has a date. |
| `Task.done` | state | ENT-003 | The task is crossed off and keeps its date, also when moving day changes. No reminder and no message about late tasks comes. Either parent can open it again or delete it. |
| `Task.deleted` | state | ENT-003 | The task is gone for both and cannot come back, also one from the ready-made list. Whoever touches an old message about it, or saves a page that was still open, reads "This task is no longer there.", and nothing changes. |
| `ReadyTask` | thing | ENT-004 | One line of the ready-made list from which the server makes the usual tasks of a move or of a child. |
| `ReadyTask.id` | field | ENT-004 | number of the record |
| `ReadyTask.position` | field | ENT-004 | Its place in the usual order. |
| `ReadyTask.title` | field | ENT-004 | What is to do, in a few words. |
| `ReadyTask.advice` | field | ENT-004 | One or two sentences on what to think of. |
| `ReadyTask.weeks_from_moving_day` | field | ENT-004 | How many weeks from moving day it is due: below 0 before, 0 on the day, above 0 after. |
| `ReadyTask.given_to` | field | ENT-004 | Whether every move gets it once or each child gets it once. |
| `ReadyTask.child_part` | field | ENT-004 | For a child: whether it is about leaving something in the old city or finding something in the new one. |
| `Box` | thing | ENT-005 | One moving box with its number and the room it goes to. |
| `Box.id` | field | ENT-005 | number of the record |
| `Box.state` | field | ENT-005 | the state it is in |
| `Box.move` | field | ENT-005 | The move the box belongs to. |
| `Box.number` | field | ENT-005 | The number that is written on the box. |
| `Box.room` | field | ENT-005 | The room the box goes to in the new flat: one of the 8 given ones, or a room the parents typed. |
| `Box.own_room_name` | field | ENT-005 | The name of a room the parents typed themselves. |
| `Box.own_room_added_at` | field | ENT-005 | When this typed room came into the move for the first time. |
| `Box.contents` | field | ENT-005 | A few words about what is in the box. |
| `Box.open_first` | field | ENT-005 | The mark "Open first". Packed boxes with it stand above all others. |
| `Box.saved_by` | field | ENT-005 | The parent who wrote the box down. |
| `Box.saved_at` | field | ENT-005 | When the box was written down. |
| `Box.unpacked_by` | field | ENT-005 | The parent who unpacked the box; missing while it is packed. |
| `Box.unpacked_at` | field | ENT-005 | When the box was unpacked; missing while it is packed. |
| `Box.save_key` | field | ENT-005 | The mark the phone gave to the "Save box" that made this box; the same mark never makes a second one. |
| `Box.change_keys` | field | ENT-005 | The marks the phones gave to the changes of this box that have counted; a change with a mark that stands here is not written a second time. |
| `Box.packed` | state | ENT-005 | The box counts among those still to unpack. Either parent can change it, mark it, unpack it or delete it. |
| `Box.unpacked` | state | ENT-005 | The box stands only under "Show unpacked boxes" and no longer counts among those still to unpack. Room, words and mark are kept, and either parent can put it back as packed. |
| `Box.deleted` | state | ENT-005 | The box is gone for both and does not come back. A touch or a saving from a page that was still open changes nothing and reads "This box is no longer in the list." Its number stays kept, so that it is never given again. |
| `Child` | thing | ENT-006 | One child who comes along in one move. |
| `Child.id` | field | ENT-006 | number of the record |
| `Child.state` | field | ENT-006 | the state it is in |
| `Child.move` | field | ENT-006 | The move the child comes along in. |
| `Child.first_name` | field | ENT-006 | The first name of the child. The app keeps nothing else about a child. |
| `Child.tasks` | field | ENT-006 | The tasks for this child. |
| `Child.added_by` | field | ENT-006 | The parent who added the child. |
| `Child.added_at` | field | ENT-006 | When the child was added. |
| `Child.save_key` | field | ENT-006 | A mark the phone makes for one filled-in page, so that the same "Save child" never makes two children. |
| `Child.coming_along` | state | ENT-006 | The child stands under Children, and tasks can be written for it. Either parent can change the name or take the child out. |
| `Child.taken_out` | state | ENT-006 | The child is gone from Children and cannot be chosen, changed or brought back, also not through a page that was still open. Its open tasks are deleted. Adding the same name again makes a new child. |
| `Invitation` | thing | ENT-007 | One link with which one parent invites the other one into a move. |
| `Invitation.id` | field | ENT-007 | number of the record |
| `Invitation.state` | field | ENT-007 | the state it is in |
| `Invitation.move` | field | ENT-007 | The move the invitation is for. |
| `Invitation.sent_by` | field | ENT-007 | The parent who sent the invitation. |
| `Invitation.shared_at` | field | ENT-007 | When "Share the link" was touched for the first time; missing while the page says "Not shared yet". |
| `Invitation.counts_until` | field | ENT-007 | The last day on which the invitation can be answered, as it stands on the page; missing until it is shared. |
| `Invitation.ends_at` | field | ENT-007 | The exact end: midnight at the end of counts_until, by the clock of the phone it was shared from; missing until it is shared. |
| `Invitation.link_key` | field | ENT-007 | The secret last part of the link. The whole link is the web address of the app followed by this part. |
| `Invitation.answered_by` | field | ENT-007 | Who joined with the link or said no; missing without an answer. |
| `Invitation.answered_at` | field | ENT-007 | When the answer came; missing without an answer. |
| `Invitation.sent` | state | ENT-007 | The invitation is open. Its link can be shared, also again, answered or taken back, and opening it changes nothing. While shared_at is missing it was not shared yet, and its days have not begun. |
| `Invitation.accepted` | state | ENT-007 | The other parent has joined. The link no longer works. When a place becomes empty later, a new invitation is needed. |
| `Invitation.turned_down` | state | ENT-007 | Somebody with the link has said no. The link no longer works, and the one who sent it can make a new one. |
| `Invitation.taken_back` | state | ENT-007 | The one who sent it no longer wants it to count, or its move is gone. Nobody can join with the link. |
| `Invitation.run_out` | state | ENT-007 | Its days are over without an answer. Nobody can join with the link, and the parent in the move can make a new one. |
| `SignInCode` | thing | ENT-008 | One code of six digits, sent to one email address so that its owner can come in. |
| `SignInCode.id` | field | ENT-008 | number of the record |
| `SignInCode.state` | field | ENT-008 | the state it is in |
| `SignInCode.email` | field | ENT-008 | The address the code was sent to. |
| `SignInCode.digits` | field | ENT-008 | The six digits of the code. |
| `SignInCode.sent_at` | field | ENT-008 | When the code was sent. |
| `SignInCode.works_until` | field | ENT-008 | The last moment at which the code works. |
| `SignInCode.new_code_from` | field | ENT-008 | From when on another code can be asked for with this address. |
| `SignInCode.wrong_tries` | field | ENT-008 | How often a wrong code was typed while this one counted. |
| `SignInCode.used_on_phone` | field | ENT-008 | A mark of the phone that came in with this code; missing while it was not used. |
| `SignInCode.sent` | state | ENT-008 | The code works 1 time for its address until its time is over. |
| `SignInCode.used` | state | ENT-008 | The code has let its owner in and does not work a second time. Only the same phone still comes in with it when the answer got lost. The phone stays signed in. |
| `SignInCode.run_out` | state | ENT-008 | Nobody comes in with the code any more, also not with the right digits. A new one has to be asked for. |
| `welcome` | route | SCR-001 | /welcome |
| `code_enter` | route | SCR-002 | /code |
| `no_move` | route | SCR-003 | /no-move |
| `move_new` | route | SCR-004 | /move/new |
| `invitation_answer` | route | SCR-005 | /invitation |
| `invitation_answer.link_key` | param | SCR-005 | The key out of the invitation link. It comes only with a link from outside and is written into invitation_link at once; inside the app the page is opened without it. |
| `task_list` | route | SCR-006 | /tasks |
| `task_show` | route | SCR-007 | /tasks/:task_id |
| `task_show.task_id` | param | SCR-007 | the task one looks at |
| `task_write` | route | SCR-008 | /tasks/write |
| `task_write.task_id` | param | SCR-008 | The task that is changed, handed over by “Change task” on SCR-007. Missing means: a new task. |
| `task_write.child_id` | param | SCR-008 | The child that is already chosen when the form opens for a new task, handed over by “Add task for this child” on SCR-014. It can be changed in the form. It counts only when task_id is missing. |
| `move_change` | route | SCR-009 | /move/change |
| `box_list` | route | SCR-010 | /boxes |
| `box_show` | route | SCR-011 | /boxes/:box_id |
| `box_show.box_id` | param | SCR-011 | The box one looks at. It is the id, not the number written on the box. |
| `box_show.just_saved` | param | SCR-011 | Yes when this box was saved as a new one a moment ago: only then "Write this on the box." stands with the number. Missing in every other case, also after changing a box and when it is opened from the list. |
| `box_write` | route | SCR-012 | /boxes/write |
| `box_write.box_id` | param | SCR-012 | The box that is changed, handed over by “Change box” on SCR-011. Missing, as with “Add box” and “Next box”, means: a new box. |
| `box_write.room_from_box_id` | param | SCR-012 | The box whose room is already chosen when the empty page for a new box opens: room and own_room_name of this box in loaded_plan.boxes. It never comes together with box_id, which means changing a box. When this box is no longer there, no room is chosen. |
| `child_list` | route | SCR-013 | /children |
| `child_show` | route | SCR-014 | /children/:child_id |
| `child_show.child_id` | param | SCR-014 | the child whose tasks one looks at |
| `child_write` | route | SCR-015 | /children/write |
| `child_write.child_id` | param | SCR-015 | The child whose name is changed or who is taken out, handed over by “Change child” on SCR-014. Missing means: a new child. |
| `move_show` | route | SCR-016 | /move |
| `invitation_send` | route | SCR-017 | /move/invitation |
| `me_show` | route | SCR-018 | /me |
| `me_name` | route | SCR-019 | /me/name |
| `me_delete` | route | SCR-020 | /me/delete |
| `me` | shared | SHD-01 | The parent who is signed in on this phone, whether this parent is in a move, and whether this parent started it. It decides which screens open. |
| `me.id` | shared field | SHD-01 | who is signed in |
| `me.name` | shared field | SHD-01 | the own name as the other parent sees it, 1 to 30 letters; empty until one was given |
| `me.move_id` | shared field | SHD-01 | the one move this parent is in; empty means: in no move, SCR-003 is the place to be |
| `me.is_starter` | shared field | SHD-01 | yes when this parent is the starter of the move; only then “Remove the other parent” is there on SCR-016 |
| `me.last_move_city` | shared field | SHD-01 | the new city of the move one has left or was removed from, for the line on SCR-003; empty as soon as one starts or joins a move |
| `me.email` | shared field | SHD-01 | The own email address, as getMe.email gave it last; missing until getMe has answered for the first time after coming in. |
| `me.reminders_on` | shared field | SHD-01 | Whether reminders before the date of a task come, as the server gave it last; missing until getMe has answered for the first time after coming in. |
| `me.late_tasks_on` | shared field | SHD-01 | Whether messages about late tasks come, as the server gave it last; missing until getMe has answered for the first time after coming in. |
| `me.other_parent_on` | shared field | SHD-01 | Whether messages about what the other parent has changed come, as the server gave it last; missing until getMe has answered for the first time after coming in. |
| `sign_in_code` | shared | SHD-02 | The address a sign-in code was sent to from this phone, and how long that code counts. The digits are never kept on the phone. One field is different: clock_ahead_seconds belongs to the phone, not to the code or the address, so nothing that empties the rest empties it. |
| `sign_in_code.id` | shared field | SHD-02 | which code was sent last |
| `sign_in_code.email` | shared field | SHD-02 | the address the code went to, without spaces before and after |
| `sign_in_code.sent_at` | shared field | SHD-02 | when the code was sent |
| `sign_in_code.works_until` | shared field | SHD-02 | until when the code counts; until then the app opens at SCR-002 |
| `sign_in_code.new_code_from` | shared field | SHD-02 | from when on “Send a new code” works again |
| `sign_in_code.clock_ahead_seconds` | shared field | SHD-02 | By how many seconds the clock of this phone is ahead of the clock of the server; below 0 when it is behind; missing counts as 0. The phone takes it off its own time before it compares that time with works_until and new_code_from, so both waits are right also with a wrong clock. |
| `invitation_link` | shared | SHD-03 | The invitation link that was touched or pasted on this phone and is not answered yet. Whether it still counts is asked only when SCR-005 opens. |
| `invitation_link.link_key` | shared field | SHD-03 | the key out of the link; with it the server finds the invitation |
| `loaded_plan` | shared | SHD-04 | The copy for reading without internet, with the time it was loaded. It holds the last state of our move that came from the server: the move, both parents, tasks, boxes, children and the invitation. Every page of the move shows it at once and brings it up to date; without internet it is all there is to read. Nothing is written into it before the server has said yes. With the yes the app itself writes what the touch was for, without waiting for the next loading: a task done or open, taken, booked or not; a box unpacked or packed, “Open first” or not, each with me.name as who and the clock of this phone as when; after “Save task” the task as typed, after “Delete task” no task any more; after “Save box” the whole box as sent, a new one packed and with id and number from the answer; after “Save child” the child, which stands in tasks_loaded_for only when its tasks were loaded. The group of a saved task and who changed it last, and who saved a new box and when, stay empty until the next loading. The next answer that loads the thing takes the place of what the app wrote, also with another name. What the app writes itself leaves loaded_at as it was. |
| `loaded_plan.move_id` | shared field | SHD-04 | to which move this copy belongs; when me names another one, the copy is deleted |
| `loaded_plan.loaded_at` | shared field | SHD-04 | when the plan was last brought up to date from the server; stands on top without internet |
| `loaded_plan.move` | shared field | SHD-04 | cities, moving day, who changed it last and who started the move |
| `loaded_plan.parents` | shared field | SHD-04 | the one or two parents in the move, only id and name; never the email address of the other one |
| `loaded_plan.tasks` | shared field | SHD-04 | all open and done tasks, each with the advice of its ready-made task |
| `loaded_plan.boxes` | shared field | SHD-04 | all packed and unpacked boxes; the rooms the parents typed themselves come out of them |
| `loaded_plan.children` | shared field | SHD-04 | the children who are coming along |
| `loaded_plan.invitation` | shared field | SHD-04 | the last invitation of this move with its state; empty when there never was one |
| `loaded_plan.tasks_loaded_for` | shared field | SHD-04 | The children whose tasks are in this copy, also when a child has 0 tasks. When a child stands here and loaded_plan.tasks has no task for it, there is nothing to do for it. When it does not stand here, its tasks were not loaded yet, and the page may not say that there is nothing to do. |
| `task_draft` | shared | SHD-05 | What was typed on SCR-008 and not saved yet: at most one draft for “Add task”, one for “Add task for this child” of each child, and one for each task that is being changed. It comes back only when the form is opened in the same way. It belongs to this parent and this move, and nobody else sees it. Whoever goes back with something typed is asked “Throw away what you wrote?”: “Yes, throw it away” empties this draft, a no stays on the page. Every other way out asks nothing and keeps the draft: the bottom row, a message that opens its page over the form, closing the app, and going back after “Your plan is full: 300 tasks. Delete one, then save again.” |
| `task_draft.task_id` | shared field | SHD-05 | the task that is being changed; empty means: a new task |
| `task_draft.opened_child_id` | shared field | SHD-05 | the child_id the form was opened with from SCR-014; empty when it was opened with “Add task” or “Change task”. The child chosen in the form stands in child_id. |
| `task_draft.parent_id` | shared field | SHD-05 | who typed it; the draft comes back only for this parent |
| `task_draft.move_id` | shared field | SHD-05 | for which move it was typed; it is never written into another one |
| `task_draft.title` | shared field | SHD-05 | the words of the task, up to 120 letters |
| `task_draft.note` | shared field | SHD-05 | “Anything else?”, up to 500 letters |
| `task_draft.due_on` | shared field | SHD-05 | the chosen date; empty when none is chosen |
| `task_draft.doer_id` | shared field | SHD-05 | the parent who does it; empty means “nobody yet” |
| `task_draft.child_id` | shared field | SHD-05 | the child it is for; empty means “no child” |
| `task_draft.changed_fields` | shared field | SHD-05 | names of the fields this parent touched; when a task is changed, only these are written |
| `task_draft.save_key` | shared field | SHD-05 | the mark of this try: made at the first touch on “Save task” and kept until the server has said yes or no, also when something is corrected meanwhile and when the draft comes back after the app was closed. For a new task the server keeps it as save_key of the task, for a change it adds it to change_keys |
| `task_draft.corrected_fields` | shared field | SHD-05 | names of the fields corrected since the first touch with this save_key; empty before that touch and after a yes or no. After the yes to a corrected repeat of a change only these are compared with what is saved, so what the other parent changed meanwhile stays |
| `box_draft` | shared | SHD-06 | What was typed on SCR-012 and not saved yet: at most one draft for a new box and one for each box that is being changed. It belongs to this parent and this move. Whoever goes back with something typed is asked “Throw away what you wrote?”: a yes empties this draft, a no stays on the page. Every other way out asks nothing and keeps the draft: the bottom row, a message that opens its page over the form, closing the app, going back while a try has no answer yet, and going back after “Your list is full: 300 boxes. Delete one, then save again.” |
| `box_draft.box_id` | shared field | SHD-06 | the box that is being changed; empty means: a new box |
| `box_draft.parent_id` | shared field | SHD-06 | who typed it; the draft comes back only for this parent |
| `box_draft.move_id` | shared field | SHD-06 | for which move it was typed; it is never written into another one |
| `box_draft.room` | shared field | SHD-06 | one of the 8 given rooms, or an own room |
| `box_draft.own_room_name` | shared field | SHD-06 | the typed room, 1 to 30 letters; empty when a given room is chosen |
| `box_draft.contents` | shared field | SHD-06 | the words about what is in the box |
| `box_draft.open_first` | shared field | SHD-06 | whether the box gets the mark “Open first” |
| `box_draft.changed_fields` | shared field | SHD-06 | names of the fields this parent touched; when a box is changed, only these are written |
| `box_draft.save_key` | shared field | SHD-06 | the mark of this try: made at the first touch on “Save box” and kept until the server has said yes or no, also when something is corrected meanwhile and when the draft comes back after the app was closed. For a new box the server keeps it as save_key of the box, for a change it adds it to change_keys |
| `box_draft.corrected_fields` | shared field | SHD-06 | names of the fields corrected since the first touch with this save_key; empty before that touch and after a yes or no. After the yes to a corrected repeat of a change only these are compared with what is saved, so what the other parent changed meanwhile stays |
| `arrival_note` | shared | SHD-07 | The one sentence a screen says when it opens in place of another one, or right after a no, and has to say why. Only the screen named in for_screen shows it. A deleted task, box or child does not use it: there the page of the thing stays, says so itself and leads to its list. Whoever is no longer in the move does not use it either: SCR-003 takes that line from last_move_city in me. |
| `arrival_note.for_screen` | shared field | SHD-07 | the number of the only screen that shows the sentence, for example SCR-003 |
| `arrival_note.text` | shared field | SHD-07 | The sentence itself, ready to show. For SCR-003 after a confirmed no: “You have said no. The other parent sees that in the app.” For SCR-006 when a plan is already there: “You already have a plan”. For SCR-006 when the move was changed on another phone: “You are in another move now.” For SCR-001 or SCR-002 when an invitation link was touched signed out: “Come in first. Then your invitation opens.” For SCR-001 when the code has run out: “The code has run out. Ask for a new one.” For SCR-001 when the sign-in no longer holds: “Please sign in again.” |
| `this_phone` | shared | SHD-08 | What belongs to this phone and not to the parent: by which id the server knows it, and whether it has already asked if messages may come. The id goes along only with “Come in”, which ties the sign-in to this phone. Nothing of it goes along with “Sign out”: the server ends the sign-in and takes the message address of this phone out in one step. SCR-006 is the only place that asks about messages, at its first opening in a move, because “Make our plan”, “Join this move” and “Come in” all end there. |
| `this_phone.id` | shared field | SHD-08 | made at the first opening of the app; goes along with “Come in” as phone_id and with nothing else, also not with “Sign out” |
| `this_phone.messages_asked` | shared field | SHD-08 | yes as soon as this phone has asked whether messages may come, whatever the answer was |
| `help_address` | shared | SHD-09 | The one place for the email address behind “Write to us” on SCR-002 and SCR-018. Nobody has named it yet. Until then it is empty, and both screens show the prepared email with “Help address missing” where the address belongs, with nothing to send and nothing to copy. |
| `help_address.email` | shared field | SHD-09 | the address “Write to us” writes to and that one touch copies; empty until the user names it |
| `move_draft` | shared | SHD-10 | What the phone keeps about one saving of "Change our move" (SCR-009) besides what stands in the fields: which fields were changed, and the mark of the try. It belongs to this parent and this move. It is emptied when the server has said yes, when one leaves the page, signs out, or is no longer in this move. |
| `move_draft.send_id` | shared field | SHD-10 | The mark of this try, which goes to changeMove as send_id; missing before the first touch. |
| `move_draft.changed_fields` | shared field | SHD-10 | The names of the fields this parent has changed on the page: old_city, new_city, moving_day. Only these go to changeMove and are written. moving_day stands here also after "Day not known yet". |
| `requestCode` | operation | OP-01 | A new sign-in code goes by email to the address, the code before it no longer works, and the phone learns how long the new one counts. |
| `not_valid` | error | OP-01 | a value is missing or wrong; the answer says which |
| `too_many_tries` | error | OP-01 | too many tries in a short time; the answer says how long to wait |
| `verifyCode` | operation | OP-02 | Whoever types the right code is signed in on this phone; an address that comes in for the first time becomes a new parent without a move. |
| `wrong_sign_in` | error | OP-02 | the code or the password is wrong or too old |
| `code_over` | error | OP-02 | the code is older than 15 minutes, was typed wrong 5 times (also when this was the 5th), was used on another phone, or a newer one was sent; the page says "This code no longer works." and "Send a new code" is the main action |
| `refreshSession` | operation | OP-03 | This phone gets a new access_token and stays signed in, without the parent noticing anything. |
| `account_deleted` | error | OP-03 | The account this refresh_token belonged to was deleted, on this or on another phone. The server still knows the token, but its parent has the state deleted. The answer names nobody. The phone deletes everything it had loaded of the plan and all that was typed and not saved, and shows Welcome. A token the server does not know, or one that is too old, stays wrong_sign_in. |
| `signOut` | operation | OP-04 | This phone is signed out and gets no more messages; the plan and other phones of the same parent stay as they are. |
| `signed_out` | error | OP-04 | the person is not signed in any more |
| `getMe` | operation | OP-05 | Gives the parent who is signed in: name, email address, the move they are in, the city of the move they were last in, and the three switches. |
| `changeMyName` | operation | OP-06 | The parent has this name everywhere: at tasks, in Our move and in an open invitation; no message goes out. |
| `name_taken` | error | OP-06 | the other parent in the same move has this name, small and capital letters counting as the same; the page says "The other parent is already called that. Which other name fits?" and what was typed stays |
| `changeMyMessages` | operation | OP-07 | One of the three kinds of messages is on or off for this parent on all phones, at once. |
| `registerDevice` | operation | OP-08 | The server knows the time zone of this phone and where messages for it go, or that this phone lets none through. |
| `getInvitationByLink` | operation | OP-09 | Gives what an invitation link stands for: who invites, to which move and until when, or that it is one's own or leads to the move one is in; opening it changes nothing. |
| `invitation_over` | error | OP-09 | the invitation has run out, was used, turned down or taken back, its move is gone, or there never was such a link; the page says "This invitation no longer works. Ask for a new link." and the phone forgets the link |
| `joinMove` | operation | OP-10 | The caller is in the move of the invitation under this name; an old move is left, or deleted when nobody else is in it. |
| `changed_meanwhile` | error | OP-10 | somebody else changed it after it was loaded |
| `not_allowed` | error | OP-10 | this person may not do this |
| `turnInvitationDown` | operation | OP-11 | The invitation is over for everybody, and the parent who sent it gets a message; for the caller nothing else changes. |
| `getMove` | operation | OP-12 | Gives the caller's move: both cities, moving day and the days until then, who is in it, which children come along, and whether the other place is empty, asked for or taken. |
| `not_in_move` | error | OP-12 | the caller is not in the move this page belongs to any more: removed, left, or in another move by now; nothing is changed, the app deletes what it had loaded of that move, calls getMe and shows No move yet or the new move |
| `previewMovingDay` | operation | OP-13 | Counts what would happen to the tasks with the chosen moving day, or with none, and gives the booked tasks that stay; nothing is changed. |
| `changeMove` | operation | OP-14 | Moving day and cities are as saved for both parents, and every open task that is not booked has its date counted from the new day. |
| `removeOtherParent` | operation | OP-15 | The named parent is out of the move, their open tasks belong to nobody, and the place is empty again. |
| `parent_gone` | error | OP-15 | the parent named in the question is no longer in the move; nobody is removed, the page says "Jonas is no longer in your move." with the name from the question, and loads getMove |
| `leaveMove` | operation | OP-16 | The caller is in no move any more; the plan stays whole with the other parent, or is deleted with everything in it when the caller was the last one. |
| `deleteAccount` | operation | OP-17 | Name, email address and switches of the caller are gone and all their phones are signed out; the plan stays with the other parent, or is deleted when the caller was the last one. |
| `getEarliestReadyTask` | operation | OP-18 | Gives how many weeks before moving day the first usual tasks are due, so that New move can say at once when some are already in the past. |
| `makeMove` | operation | OP-19 | The move is there with the 24 usual tasks, the caller is in it as its starter, and the name is kept. |
| `already_in_move` | error | OP-19 | the caller is in a move already, made or joined on another phone; no second one is made, the page says "You already have a plan" and Tasks of that move opens |
| `listTasks` | operation | OP-20 | Gives how far the move is and all tasks that are not deleted, in the groups and the order both phones show, with the numbers for the closed lines. |
| `getTask` | operation | OP-21 | Gives everything about one task: words, date, who does it, for which child, whether it is booked, late or done, and who changed it last. |
| `not_found` | error | OP-21 | it does not exist any more |
| `getTaskChoices` | operation | OP-22 | Gives who can do a task and which child it can be for, as it is at this moment. |
| `addTask` | operation | OP-23 | A new open task is in the plan of both parents; when it is given to the other parent, the wait for the message begins. |
| `tasks_full` | error | OP-23 | the move holds 300 tasks already, done ones included; the page says "Your plan is full: 300 tasks. Delete one, then save again." and what was typed stays on the phone |
| `doer_gone` | error | OP-23 | the chosen parent is no longer in the move; nothing is saved yet, the page says so, chooses "nobody yet" and one can save again |
| `child_gone` | error | OP-23 | the chosen child was taken out of the plan; nothing is saved yet, the page says "Mia was taken out of the plan.", chooses "no child" and one can save again |
| `changeTask` | operation | OP-24 | Words, date, doer or child of a task are changed for both parents; only the fields this parent changed on the page are written, and the mark "Booked" stays. |
| `markTaskDone` | operation | OP-25 | The task is crossed off for both parents, with the caller's name and the time; its date stays. |
| `openTaskAgain` | operation | OP-26 | A done task is open again with its date, its parent and the mark "Booked"; the parent who had ticked it off gets a message when it was the other one. |
| `takeTask` | operation | OP-27 | The caller does the task from now on, also when the other parent had it. |
| `setTaskBooked` | operation | OP-28 | The date of the task is marked as fixed and no longer moves with moving day, or the mark is taken away. |
| `date_missing` | error | OP-28 | the task has no date or stands under "Do this now"; the page says "Choose the day first, under Change task." |
| `deleteTask` | operation | OP-29 | The task is gone for both parents and does not come back, also one from the ready-made list. |
| `listChildren` | operation | OP-30 | Gives the children coming along, each with the next open task and how many are still open. |
| `getChild` | operation | OP-31 | Gives one child with the first name, all its tasks in their groups and how many are still open. |
| `addChild` | operation | OP-32 | The child is in the plan of both parents and has its 6 usual tasks at once. |
| `child_name_exists` | error | OP-32 | a child with this name comes along already, small and capital letters counting as the same; nothing is saved yet, the page asks "Mia is already there. Add a second Mia?" |
| `children_full` | error | OP-32 | the move has 8 children already; the page says "A plan holds up to 8 children." and the name typed stays |
| `changeChild` | operation | OP-33 | The child has the new first name everywhere at once, also at its done tasks. |
| `takeChildOut` | operation | OP-34 | The child is gone from the plan of both parents and does not come back; its open tasks are deleted, its done ones stay in the list with the name. |
| `listBoxes` | operation | OP-35 | Gives all boxes of the caller's move that are not deleted, ready in the order of the page, with how many are still packed and which rooms can be offered. |
| `getBox` | operation | OP-36 | Gives everything about one box: number, room, words, mark, who wrote it down and who unpacked it. |
| `addBox` | operation | OP-37 | A new packed box is in the move, with the next number, and both parents see it. |
| `boxes_full` | error | OP-37 | the move holds 300 boxes already, unpacked ones included; the page says "Your list is full: 300 boxes. Delete one, then save again." and what was typed stays |
| `changeBox` | operation | OP-38 | Room, words or mark of a box are changed for both parents; only the fields this parent changed on the page are written, and the number stays. |
| `setBoxOpenFirst` | operation | OP-39 | A packed box has the mark "Open first", or no longer has it, for both parents. |
| `markBoxUnpacked` | operation | OP-40 | The box is unpacked, with the caller's name and the time, and no longer counts among the packed ones for either parent. |
| `markBoxStillPacked` | operation | OP-41 | An unpacked box is among the packed ones again, with its old room, words and mark; who unpacked it and when is emptied. |
| `deleteBox` | operation | OP-42 | The box is gone for both parents and does not come back; its number is never given again. |
| `getMyInvitation` | operation | OP-43 | Gives how the newest invitation of the caller's move stands, its link while it is open, who is in the other place, and what the other parent will read. |
| `shareInvitation` | operation | OP-44 | Gives the link of the open invitation for the phone's own choice for sending; makes the invitation when there was none yet, and with the first touch its 7 days begin. |
| `place_taken` | error | OP-44 | the other parent has joined meanwhile; no link is given and the page says who is in the move |
| `makeInvitation` | operation | OP-45 | A new invitation with a new link is there, ready to share; its days have not begun, and older links stay without effect. |
| `takeInvitationBack` | operation | OP-46 | The open invitation is taken back, and its link no longer works for anybody. |
| `PlaceBar` | component | CMP-01 | Leads with one touch to one of the four places of the app and shows in which one is. |
| `PageHead` | component | CMP-02 | Says what page or thing one is looking at, as the heading that is read first, and leads one step back. |
| `NoInternetLine` | component | CMP-03 | Says on top of every page that there is no internet and how old is what one is reading. |
| `ArrivalNote` | component | CMP-04 | Says why one stands on this page now, when one did not come here by one's own touch or something just ended. |
| `WayToMovingDay` | component | CMP-05 | Tells at every look how close moving day is, without anybody having to count. |
| `NextTask` | component | CMP-06 | Puts the one task that comes next in front of all others and lets one cross it off with one touch. |
| `TaskRow` | component | CMP-07 | Shows one task among others with its day and who has it, and opens it when touched. |
| `TickPlace` | component | CMP-08 | Crosses off a task or ticks a box as unpacked, with one touch and without a question. |
| `BoxRow` | component | CMP-09 | Lets one find a box by its number among all others, see at once whether it is opened first, and tick it when it is empty. |
| `BoxNumber` | component | CMP-10 | Shows the number of a box so large that one can read it from the phone on the floor while writing it on the carton. |
| `ChildRow` | component | CMP-11 | Says for one child what comes next and how much is still open, without opening the child. |
| `GroupHeading` | component | CMP-12 | Says what the rows below it have in common, so that no row has to repeat it. |
| `FoldLine` | component | CMP-13 | Keeps rows out of sight that would only disturb now, and opens and shuts them with the same touch. |
| `WhoHasIt` | component | CMP-14 | Leaves no doubt which of the two does a task, or that nobody has it yet. |
| `FactLine` | component | CMP-15 | Says one thing one looks up on a page in one short sentence, with the same words everywhere, also when it is not known. |
| `ChangedBy` | component | CMP-16 | Proves who did what and when, so that the two do not have to ask each other. |
| `InvitationWords` | component | CMP-17 | Says who invites to which move, in exactly the same words for the one who sends and the one who opens it. |
| `MainButton` | component | CMP-18 | Does the one thing this page is there for. |
| `SecondButton` | component | CMP-19 | Offers what one can also do here, without taking the eye from the main thing. |
| `FootPlace` | component | CMP-20 | Keeps the button one needs under the thumb and settles who gives way at the foot of the screen. |
| `MarkSwitch` | component | CMP-21 | Sets a mark on a task or a box that both parents then see, and takes it away with a second touch. |
| `MessageSwitch` | component | CMP-22 | Turns one kind of message to my phone on or off and says beforehand what it brings. |
| `WriteField` | component | CMP-23 | Takes what one types, says what is asked for and tells below it what is missing or does not fit. |
| `ChoicePlaces` | component | CMP-24 | Lets one choose exactly one of a few answers with one touch, without typing and with all of them in sight. |
| `DayChooser` | component | CMP-25 | Lets one set a day in the phone's calendar or leave it open, and shows it written out. |
| `WhatMoves` | component | CMP-26 | Shows before saving what another moving day does to the plan, so that both go on trusting the dates. |
| `QuestionSheet` | component | CMP-27 | Asks once before something is lost or ends for somebody, and takes one of two answers without leaving the page. |
| `NoticeLine` | component | CMP-28 | Says in one line what holds now, when a touch did not do what one expected or something on this page needs to be known. |
| `EmptyPlace` | component | CMP-29 | Stands where entries would be and says whether something still has to begin here or everything is done. |
| `WaitingPlace` | component | CMP-30 | Holds the place of the content until it is there, and offers a second try when it does not come. |
| `SCR-001.send_code` | action | SCR-001 | Send me the code |
| `SCR-002.come_in` | action | SCR-002 | Come in |
| `SCR-002.send_new_code` | action | SCR-002 | Send a new code |
| `SCR-002.write_to_us` | action | SCR-002 | Still nothing? Write to us |
| `SCR-002.copy_address` | action | SCR-002 | Copy the address |
| `SCR-003.start_move` | action | SCR-003 | Start our move |
| `SCR-003.have_invitation` | action | SCR-003 | I have an invitation |
| `SCR-003.me` | action | SCR-003 | Me |
| `SCR-004.make_plan` | action | SCR-004 | Make our plan |
| `SCR-004.day_not_known` | action | SCR-004 | Day not known yet |
| `SCR-004.throw_away` | action | SCR-004 | Yes, throw it away |
| `SCR-004.keep_it` | action | SCR-004 | No, keep it |
| `SCR-005.join` | action | SCR-005 | Join this move |
| `SCR-005.turn_down` | action | SCR-005 | No, not our move |
| `SCR-005.to_tasks` | action | SCR-005 | To our tasks |
| `SCR-005.sign_out` | action | SCR-005 | Sign out |
| `SCR-005.paste` | action | SCR-005 | Paste |
| `SCR-006.done` | action | SCR-006 | Done |
| `SCR-006.look_at_task` | action | SCR-006 | Look at task |
| `SCR-006.add_task` | action | SCR-006 | Add task |
| `SCR-006.change_moving_day` | action | SCR-006 | Change moving day |
| `SCR-006.later` | action | SCR-006 | Later |
| `SCR-006.show_done` | action | SCR-006 | Show done tasks |
| `SCR-006.hide_done` | action | SCR-006 | Hide done tasks |
| `SCR-007.done` | action | SCR-007 | Done |
| `SCR-007.open_again` | action | SCR-007 | Open again |
| `SCR-007.take_it` | action | SCR-007 | I take it |
| `SCR-007.book` | action | SCR-007 | Booked |
| `SCR-007.unbook` | action | SCR-007 | Booked |
| `SCR-007.change_task` | action | SCR-007 | Change task |
| `SCR-007.to_tasks` | action | SCR-007 | Go to Tasks |
| `SCR-008.save_new` | action | SCR-008 | Save task |
| `SCR-008.save_change` | action | SCR-008 | Save task |
| `SCR-008.delete_task` | action | SCR-008 | Delete task |
| `SCR-008.to_tasks` | action | SCR-008 | Go to Tasks |
| `SCR-009.save_changes` | action | SCR-009 | Save changes |
| `SCR-009.day_unknown` | action | SCR-009 | Day not known yet |
| `SCR-010.look_at_box` | action | SCR-010 | Look at box |
| `SCR-010.unpacked` | action | SCR-010 | Unpacked |
| `SCR-010.add_box` | action | SCR-010 | Add box |
| `SCR-010.show_unpacked` | action | SCR-010 | Show unpacked boxes |
| `SCR-010.hide_unpacked` | action | SCR-010 | Hide unpacked boxes |
| `SCR-011.unpack` | action | SCR-011 | Unpacked |
| `SCR-011.still_packed` | action | SCR-011 | Still packed |
| `SCR-011.set_open_first` | action | SCR-011 | Open first |
| `SCR-011.take_mark_off` | action | SCR-011 | Open first |
| `SCR-011.next_box` | action | SCR-011 | Next box |
| `SCR-011.change_box` | action | SCR-011 | Change box |
| `SCR-011.to_boxes` | action | SCR-011 | Go to Boxes |
| `SCR-012.save_new` | action | SCR-012 | Save box |
| `SCR-012.save_change` | action | SCR-012 | Save box |
| `SCR-012.delete_box` | action | SCR-012 | Delete box |
| `SCR-012.throw_away` | action | SCR-012 | Yes, throw it away |
| `SCR-012.to_boxes` | action | SCR-012 | Go to Boxes |
| `SCR-013.add_child` | action | SCR-013 | Add child |
| `SCR-013.look_at_child` | action | SCR-013 | Look at child |
| `SCR-014.done` | action | SCR-014 | Done |
| `SCR-014.look_at_task` | action | SCR-014 | Look at task |
| `SCR-014.add_task` | action | SCR-014 | Add task for this child |
| `SCR-014.change_child` | action | SCR-014 | Change child |
| `SCR-014.to_children` | action | SCR-014 | Go to Children |
| `SCR-015.save_new` | action | SCR-015 | Save child |
| `SCR-015.add_second` | action | SCR-015 | Yes, add a second one |
| `SCR-015.show_existing` | action | SCR-015 | No, show {existing_child_name} |
| `SCR-015.save_change` | action | SCR-015 | Save child |
| `SCR-015.take_out` | action | SCR-015 | Take child out |
| `SCR-015.to_children` | action | SCR-015 | Go to Children |
| `SCR-016.invite` | action | SCR-016 | Invite the other parent |
| `SCR-016.change_move` | action | SCR-016 | Change day or cities |
| `SCR-016.me` | action | SCR-016 | Me |
| `SCR-016.remove_other` | action | SCR-016 | Remove the other parent |
| `SCR-016.leave_shared` | action | SCR-016 | Leave our move |
| `SCR-016.leave_last` | action | SCR-016 | Leave our move |
| `SCR-017.share_link` | action | SCR-017 | Share the link |
| `SCR-017.take_back` | action | SCR-017 | Take the invitation back |
| `SCR-017.make_new` | action | SCR-017 | Make a new invitation |
| `SCR-018.set_reminders` | action | SCR-018 | Reminders |
| `SCR-018.set_late_tasks` | action | SCR-018 | Late tasks |
| `SCR-018.set_other_parent` | action | SCR-018 | Changes by the other parent |
| `SCR-018.change_name` | action | SCR-018 | Change my name |
| `SCR-018.open_phone_settings` | action | SCR-018 | Open phone settings |
| `SCR-018.write_to_us` | action | SCR-018 | Write to us |
| `SCR-018.copy_address` | action | SCR-018 | Copy our address |
| `SCR-018.sign_out` | action | SCR-018 | Sign out |
| `SCR-018.delete_account` | action | SCR-018 | Delete my account |
| `SCR-019.save_name` | action | SCR-019 | Save my name |
| `SCR-020.delete_for_good` | action | SCR-020 | Delete for good |
| `SCR-020.keep_account` | action | SCR-020 | Keep my account |
