# Shared state: what the phone remembers between screens

## `me` (SHD-01) (S)

- **Means:** The parent who is signed in on this phone, whether this parent is in a move, and whether this parent started it. It decides which screens open.
- **Kept:** on this phone also when the app is closed, until signing out
- **Written by:** SCR-002, SCR-004, SCR-005, SCR-016, SCR-018, SCR-019, SCR-020
- **Read by:** SCR-003, SCR-004, SCR-005, SCR-006, SCR-007, SCR-008, SCR-009, SCR-010, SCR-011, SCR-012, SCR-013, SCR-014, SCR-015, SCR-016, SCR-017, SCR-018, SCR-019, SCR-020
- **Emptied when:** signing out on SCR-018 or SCR-005; the account was deleted on SCR-020 or on another phone; the server no longer accepts the sign-in
- **Loads again after:** after the app is opened or the internet is back: all of me; after “Come in”: all of me, before the next screen is chosen; after “Make our plan” or “Join this move”: move_id, is_starter and name; last_move_city becomes empty; after leaving the move or being removed: move_id becomes empty and last_move_city is set, on every phone of this parent; after the move was changed on another phone of this parent: all of me, then loaded_plan; after “Save my name”: name

| Field | Type | Means |
| --- | --- | --- |
| `id` | id | who is signed in |
| `name` | text | the own name as the other parent sees it, 1 to 30 letters; empty until one was given |
| `move_id` | id | the one move this parent is in; empty means: in no move, SCR-003 is the place to be |
| `is_starter` | yes_no | yes when this parent is the starter of the move; only then “Remove the other parent” is there on SCR-016 |
| `last_move_city` | text | the new city of the move one has left or was removed from, for the line on SCR-003; empty as soon as one starts or joins a move |
| `email` | email | The own email address, as getMe.email gave it last; missing until getMe has answered for the first time after coming in. |
| `reminders_on` | yes_no | Whether reminders before the date of a task come, as the server gave it last; missing until getMe has answered for the first time after coming in. |
| `late_tasks_on` | yes_no | Whether messages about late tasks come, as the server gave it last; missing until getMe has answered for the first time after coming in. |
| `other_parent_on` | yes_no | Whether messages about what the other parent has changed come, as the server gave it last; missing until getMe has answered for the first time after coming in. |

## `sign_in_code` (SHD-02) (D: A wrong clock stays wrong whatever becomes of the code, so the difference stays in every case and not only when the address changes.)

- **Means:** The address a sign-in code was sent to from this phone, and how long that code counts. The digits are never kept on the phone. One field is different: clock_ahead_seconds belongs to the phone, not to the code or the address, so nothing that empties the rest empties it.
- **Kept:** on this phone also when the app is closed, until the code is used or has run out; clock_ahead_seconds as long as the app is installed
- **Written by:** SCR-001, SCR-002
- **Read by:** SCR-001, SCR-002
- **Emptied when:** “Come in” worked: everything but clock_ahead_seconds; the app is opened and works_until is over: everything but email and clock_ahead_seconds; the email stays for the field on SCR-001 until the app is closed again; a code for another address is asked for: the new one takes the place of id, email, sent_at, works_until and new_code_from; clock_ahead_seconds stays; no code goes out for another address because 5 went out within the hour: id, sent_at and works_until are emptied, email and new_code_from are those of the new address; clock_ahead_seconds stays
- **Loads again after:** after “Send me the code” or “Send a new code”: id, sent_at, works_until and new_code_from from the answer of the server; clock_ahead_seconds is worked out anew, and only this replaces it

| Field | Type | Means |
| --- | --- | --- |
| `id` | id | which code was sent last |
| `email` | email | the address the code went to, without spaces before and after |
| `sent_at` | moment | when the code was sent |
| `works_until` | moment | until when the code counts; until then the app opens at SCR-002 |
| `new_code_from` | moment | from when on “Send a new code” works again |
| `clock_ahead_seconds` | whole_number | By how many seconds the clock of this phone is ahead of the clock of the server; below 0 when it is behind; missing counts as 0. The phone takes it off its own time before it compares that time with works_until and new_code_from, so both waits are right also with a wrong clock. |

## `invitation_link` (SHD-03) (A)

- **Means:** The invitation link that was touched or pasted on this phone and is not answered yet. Whether it still counts is asked only when SCR-005 opens.
- **Kept:** on this phone also when the app is closed, through signing in and signing out, until it is answered or no longer works
- **Written by:** SCR-005
- **Read by:** SCR-002, SCR-003, SCR-005
- **Emptied when:** “Join this move” worked; “No, not our move” was confirmed; SCR-005 has said that the invitation no longer works; SCR-005 has said that one is already in this move; a newer link is touched or pasted: it takes the place of the older one
- **Loads again after:** after SCR-005 opens or the internet is back while it is open: the invitation of this link, from the server

| Field | Type | Means |
| --- | --- | --- |
| `link_key` | text | the key out of the link; with it the server finds the invitation |

## `loaded_plan` (SHD-04) (S)

- **Means:** The copy for reading without internet, with the time it was loaded. It holds the last state of our move that came from the server: the move, both parents, tasks, boxes, children and the invitation. Every page of the move shows it at once and brings it up to date; without internet it is all there is to read. Nothing is written into it before the server has said yes. With the yes the app itself writes what the touch was for, without waiting for the next loading: a task done or open, taken, booked or not; a box unpacked or packed, “Open first” or not, each with me.name as who and the clock of this phone as when; after “Save task” the task as typed, after “Delete task” no task any more; after “Save box” the whole box as sent, a new one packed and with id and number from the answer; after “Save child” the child, which stands in tasks_loaded_for only when its tasks were loaded. The group of a saved task and who changed it last, and who saved a new box and when, stay empty until the next loading. The next answer that loads the thing takes the place of what the app wrote, also with another name. What the app writes itself leaves loaded_at as it was.
- **Kept:** on this phone also when the app is closed, until signing out or until one is no longer in this move
- **Written by:** SCR-004, SCR-005, SCR-006, SCR-007, SCR-008, SCR-009, SCR-010, SCR-011, SCR-012, SCR-013, SCR-014, SCR-015, SCR-016, SCR-017, SCR-019, SCR-020
- **Read by:** SCR-005, SCR-006, SCR-007, SCR-008, SCR-009, SCR-010, SCR-011, SCR-012, SCR-013, SCR-014, SCR-015, SCR-016, SCR-017, SCR-020
- **Emptied when:** signing out; leaving the move; being removed: within 5 seconds when the phone is connected, else as soon as it is; the server answers a page of the move with not_in_move: at once, also before getMe has told where one belongs now; joining another move: the new one takes its place in one step; the account was deleted; move_id in it is not the move_id of me
- **Loads again after:** after the app is opened, comes to the front again or the internet is back, and every 5 minutes: the whole plan; after the move was changed on another phone of this parent while a page of the move is open: the whole new plan; the copy of the old one is deleted, SCR-006 opens and arrival_note says why; after the move was changed on another phone of this parent while SCR-005 is open: the whole new plan, unseen; the copy of the old one is deleted, but SCR-005 stays and SCR-006 does not open by itself. Was it the move of this invitation, SCR-005 says “You are already in this move.” and SCR-006 opens later without a sentence. Was it another move, arrival_note says “You are in another move now.” when one gets to SCR-006; after the other parent has changed something while the app is open: what has changed, at the latest after 5 seconds and without a touch; after “Done”, “Open again”, “I take it”, “Booked”, “Save task” or “Delete task”: the task, and with it the lists and counts on SCR-006, SCR-013 and SCR-014; after “Save changes” on SCR-009: the move and all tasks, because dates and groups change; after “Save child” or “Take child out”: the children and all tasks; after “Save box”, “Delete box”, “Open first”, “Unpacked” or “Still packed”: the box, and with it the list and the rooms on offer; after “Share the link”, “Take the invitation back” or “Make a new invitation”: the invitation; after the other parent has joined, left or been removed: the parents, the invitation and all tasks; after “Save my name”: the parents

| Field | Type | Means |
| --- | --- | --- |
| `move_id` | id | to which move this copy belongs; when me names another one, the copy is deleted |
| `loaded_at` | moment | when the plan was last brought up to date from the server; stands on top without internet |
| `move` | reference | cities, moving day, who changed it last and who started the move |
| `parents` | reference (many) | the one or two parents in the move, only id and name; never the email address of the other one |
| `tasks` | reference (many) | all open and done tasks, each with the advice of its ready-made task |
| `boxes` | reference (many) | all packed and unpacked boxes; the rooms the parents typed themselves come out of them |
| `children` | reference (many) | the children who are coming along |
| `invitation` | reference | the last invitation of this move with its state; empty when there never was one |
| `tasks_loaded_for` | id (many) | The children whose tasks are in this copy, also when a child has 0 tasks. When a child stands here and loaded_plan.tasks has no task for it, there is nothing to do for it. When it does not stand here, its tasks were not loaded yet, and the page may not say that there is nothing to do. |

## `task_draft` (SHD-05) (A)

- **Means:** What was typed on SCR-008 and not saved yet: at most one draft for “Add task”, one for “Add task for this child” of each child, and one for each task that is being changed. It comes back only when the form is opened in the same way. It belongs to this parent and this move, and nobody else sees it. Whoever goes back with something typed is asked “Throw away what you wrote?”: “Yes, throw it away” empties this draft, a no stays on the page. Every other way out asks nothing and keeps the draft: the bottom row, a message that opens its page over the form, closing the app, and going back after “Your plan is full: 300 tasks. Delete one, then save again.”
- **Kept:** on this phone also when the app is closed, until the task is saved, what was typed is thrown away, or the parent is no longer in this move
- **Written by:** SCR-002, SCR-008
- **Read by:** SCR-008
- **Emptied when:** “Save task” worked: only this draft; “Throw away what you wrote?” was answered with “Yes, throw it away”: only this draft; the draft would come back, but a task with its save_key and the same words is already in the plan, because the app was closed before the answer to “Save task”: only this draft; the draft of a change would come back, but its save_key already stands in change_keys of the task and nothing was corrected since the first touch, because the app was closed before the answer to “Save task”: only this draft; the task of this draft was deleted, by either parent; the child of “Add task for this child” was taken out: this draft becomes the one for “Add task” when that one is empty, else it is deleted; signing out on SCR-018 or SCR-005; leaving the move on SCR-016, joining another one on SCR-005 or being removed; the account was deleted; “Come in” on SCR-002 brings somebody else, or the same parent in another move: before the next page opens
- **Loads again after:** after the draft comes back: children and parents out of loaded_plan; who is gone becomes “no child” or “nobody yet”, and a date that has passed becomes empty

| Field | Type | Means |
| --- | --- | --- |
| `task_id` | id | the task that is being changed; empty means: a new task |
| `opened_child_id` | id | the child_id the form was opened with from SCR-014; empty when it was opened with “Add task” or “Change task”. The child chosen in the form stands in child_id. |
| `parent_id` | id | who typed it; the draft comes back only for this parent |
| `move_id` | id | for which move it was typed; it is never written into another one |
| `title` | text | the words of the task, up to 120 letters |
| `note` | text | “Anything else?”, up to 500 letters |
| `due_on` | date | the chosen date; empty when none is chosen |
| `doer_id` | id | the parent who does it; empty means “nobody yet” |
| `child_id` | id | the child it is for; empty means “no child” |
| `changed_fields` | text (many) | names of the fields this parent touched; when a task is changed, only these are written |
| `save_key` | id | the mark of this try: made at the first touch on “Save task” and kept until the server has said yes or no, also when something is corrected meanwhile and when the draft comes back after the app was closed. For a new task the server keeps it as save_key of the task, for a change it adds it to change_keys |
| `corrected_fields` | text (many) | names of the fields corrected since the first touch with this save_key; empty before that touch and after a yes or no. After the yes to a corrected repeat of a change only these are compared with what is saved, so what the other parent changed meanwhile stays |

## `box_draft` (SHD-06) (A)

- **Means:** What was typed on SCR-012 and not saved yet: at most one draft for a new box and one for each box that is being changed. It belongs to this parent and this move. Whoever goes back with something typed is asked “Throw away what you wrote?”: a yes empties this draft, a no stays on the page. Every other way out asks nothing and keeps the draft: the bottom row, a message that opens its page over the form, closing the app, going back while a try has no answer yet, and going back after “Your list is full: 300 boxes. Delete one, then save again.”
- **Kept:** on this phone also when the app is closed, until the box is saved, what was typed is thrown away, or the parent is no longer in this move
- **Written by:** SCR-002, SCR-012
- **Read by:** SCR-012
- **Emptied when:** “Save box” worked: only this draft; “Throw away what you wrote?” was answered with yes: only this draft; the draft would come back, but a box with its save_key and the same words is already in the plan, because the app was closed before the answer to “Save box”: only this draft; the draft of a change would come back, but its save_key already stands in change_keys of the box and nothing was corrected since the first touch, because the app was closed before the answer to “Save box”: only this draft; the box of this draft was deleted, by either parent; signing out on SCR-018 or SCR-005; leaving the move on SCR-016, joining another one on SCR-005 or being removed; the account was deleted; “Come in” on SCR-002 brings somebody else, or the same parent in another move: before the next page opens
- **Loads again after:** after the draft comes back: the rooms on offer out of loaded_plan; a typed room that is no longer on offer stays as a typed room

| Field | Type | Means |
| --- | --- | --- |
| `box_id` | id | the box that is being changed; empty means: a new box |
| `parent_id` | id | who typed it; the draft comes back only for this parent |
| `move_id` | id | for which move it was typed; it is never written into another one |
| `room` | choice | one of the 8 given rooms, or an own room |
| `own_room_name` | text | the typed room, 1 to 30 letters; empty when a given room is chosen |
| `contents` | text | the words about what is in the box |
| `open_first` | yes_no | whether the box gets the mark “Open first” |
| `changed_fields` | text (many) | names of the fields this parent touched; when a box is changed, only these are written |
| `save_key` | id | the mark of this try: made at the first touch on “Save box” and kept until the server has said yes or no, also when something is corrected meanwhile and when the draft comes back after the app was closed. For a new box the server keeps it as save_key of the box, for a change it adds it to change_keys |
| `corrected_fields` | text (many) | names of the fields corrected since the first touch with this save_key; empty before that touch and after a yes or no. After the yes to a corrected repeat of a change only these are compared with what is saved, so what the other parent changed meanwhile stays |

## `arrival_note` (SHD-07) (D: The sentence arises on one screen and has to stand on another, and it must not come back at the next opening; “Please sign in again.” and “You are in another move now.” are written by the app itself, whatever screen is open.)

- **Means:** The one sentence a screen says when it opens in place of another one, or right after a no, and has to say why. Only the screen named in for_screen shows it. A deleted task, box or child does not use it: there the page of the thing stays, says so itself and leads to its list. Whoever is no longer in the move does not use it either: SCR-003 takes that line from last_move_city in me.
- **Kept:** until the screen that shows it is left, at the longest until the app is closed
- **Written by:** SCR-001, SCR-002, SCR-004, SCR-005
- **Read by:** SCR-001, SCR-002, SCR-003, SCR-006, SCR-013, SCR-014
- **Emptied when:** the screen that showed it is left; the app is closed; a newer sentence takes its place; another screen than the one in for_screen opens

| Field | Type | Means |
| --- | --- | --- |
| `for_screen` | text | the number of the only screen that shows the sentence, for example SCR-003 |
| `text` | text | The sentence itself, ready to show. For SCR-003 after a confirmed no: “You have said no. The other parent sees that in the app.” For SCR-006 when a plan is already there: “You already have a plan”. For SCR-006 when the move was changed on another phone: “You are in another move now.” For SCR-001 or SCR-002 when an invitation link was touched signed out: “Come in first. Then your invitation opens.” For SCR-001 when the code has run out: “The code has run out. Ask for a new one.” For SCR-001 when the sign-in no longer holds: “Please sign in again.” |

## `this_phone` (SHD-08) (A)

- **Means:** What belongs to this phone and not to the parent: by which id the server knows it, and whether it has already asked if messages may come. The id goes along only with “Come in”, which ties the sign-in to this phone. Nothing of it goes along with “Sign out”: the server ends the sign-in and takes the message address of this phone out in one step. SCR-006 is the only place that asks about messages, at its first opening in a move, because “Make our plan”, “Join this move” and “Come in” all end there.
- **Kept:** on this phone as long as the app is installed, also after signing out
- **Written by:** SCR-001, SCR-006
- **Read by:** SCR-002, SCR-006, SCR-018
- **Emptied when:** the app is taken off the phone; signing out and deleting the account do not empty it
- **Loads again after:** after SCR-018 opens or the app comes to the front again there: whether the phone lets messages through, asked from the phone itself and never stored

| Field | Type | Means |
| --- | --- | --- |
| `id` | id | made at the first opening of the app; goes along with “Come in” as phone_id and with nothing else, also not with “Sign out” |
| `messages_asked` | yes_no | yes as soon as this phone has asked whether messages may come, whatever the answer was |

## `help_address` (SHD-09) (O: until answered, The email goes to the help address of Box by Box. Until you name it, the place for it stays empty and marked as missing.)

- **Means:** The one place for the email address behind “Write to us” on SCR-002 and SCR-018. Nobody has named it yet. Until then it is empty, and both screens show the prepared email with “Help address missing” where the address belongs, with nothing to send and nothing to copy.
- **Kept:** fixed in the app itself, the same for everybody, also signed out and without internet
- **Read by:** SCR-002, SCR-018

| Field | Type | Means |
| --- | --- | --- |
| `email` | email | the address “Write to us” writes to and that one touch copies; empty until the user names it |

## `move_draft` (SHD-10) (D: A screen needs it and it had no name.)

- **Means:** What the phone keeps about one saving of "Change our move" (SCR-009) besides what stands in the fields: which fields were changed, and the mark of the try. It belongs to this parent and this move. It is emptied when the server has said yes, when one leaves the page, signs out, or is no longer in this move.
- **Kept:** until the app is closed
- **Written by:** SCR-009
- **Read by:** SCR-009
- **Emptied when:** signing out

| Field | Type | Means |
| --- | --- | --- |
| `send_id` | id | The mark of this try, which goes to changeMove as send_id; missing before the first touch. |
| `changed_fields` | text (many) | The names of the fields this parent has changed on the page: old_city, new_city, moving_day. Only these go to changeMove and are written. moving_day stands here also after "Day not known yet". |
