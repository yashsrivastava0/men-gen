# Messages

## MSG-001 (A)

- **When:** at once, when the parent who started the move removes the other one
- **To:** ROL-001; the parent who was removed
- **Channel:** push
- **Text:** “You are no longer in the move to {city}. You can start a move of your own.” (key `message.msg_001`)
- **Opens:** SCR-003
- **If messages are refused:** The next time the app is opened, No move yet shows the line that they are no longer in the move to {city}.

## MSG-002 (A)

- **When:** in the morning, the set number of days before the date of an open task that a parent has
- **To:** ROL-001; the parent who has the task
- **Channel:** push
- **Text:** “Coming up soon: {task}. This one is yours.” (key `message.msg_002`)
- **Opens:** SCR-007
- **With:** task_id=Task.id
- **Switch:** Reminders
- **If messages are refused:** The task stays in Tasks with its date and the parent's name.

## MSG-003 (A)

- **When:** at the same time as other reminders, when nobody has the task
- **To:** ROL-001; both parents, when nobody has the task
- **Channel:** push
- **Text:** “Coming up soon, and nobody has it yet: {task}.” (key `message.msg_003`)
- **Opens:** SCR-007
- **With:** task_id=Task.id
- **Switch:** Reminders
- **If messages are refused:** The task stays in Tasks with its date and no name at it.

## MSG-004 (A)

- **When:** in place of single reminders, when several tasks have the same date
- **To:** ROL-001; the parent who has the tasks, or both parents when nobody has them
- **Channel:** push
- **Text:** “Several tasks are coming up soon. The first one: {task}.” (key `message.msg_004`)
- **Opens:** SCR-006
- **Switch:** Reminders
- **If messages are refused:** The tasks stay in Tasks with their dates.

## MSG-005 (S)

- **When:** at 9 o'clock on the morning after the date of a task has passed and it is not done; for a task under "Do this now" on the morning after its 7 days are over
- **To:** ROL-001; both parents
- **Channel:** push
- **Text:** “Late and not done yet: {task}. Either of you can do it.” (key `message.msg_005`)
- **Opens:** SCR-007
- **With:** task_id=Task.id
- **Switch:** Late tasks
- **If messages are refused:** The task stays open in Tasks, where both parents see it with its date.

## MSG-006 (A)

- **When:** in place of single messages, when several tasks have become late on the same day
- **To:** ROL-001; both parents
- **Channel:** push
- **Text:** “Several tasks are late now. The first one: {task}. Either of you can do them.” (key `message.msg_006`)
- **Opens:** SCR-006
- **Switch:** Late tasks
- **If messages are refused:** The tasks stay open in Tasks, where both parents see them with their dates.

## MSG-007 (A)

- **When:** 10 minutes after the other parent has given one a task, when it is the only one and still open and one's own; not when a task is only given back
- **To:** ROL-001; the parent who now has the task
- **Channel:** push
- **Text:** “{name} has given you a task: {task}.” (key `message.msg_007`)
- **Opens:** SCR-007
- **With:** task_id=Task.id
- **Switch:** Changes by the other parent
- **If messages are refused:** The task stands in Tasks with the parent's own name at it.

## MSG-008 (A)

- **When:** 10 minutes after the other parent has given one the first of several tasks, when more than one is still open and one's own
- **To:** ROL-001; the parent who now has the tasks
- **Channel:** push
- **Text:** “{name} has given you several tasks. The first one: {task}.” (key `message.msg_008`)
- **Opens:** SCR-006
- **Switch:** Changes by the other parent
- **If messages are refused:** The tasks stand in Tasks with the parent's own name at them.

## MSG-009 (A)

- **When:** when the other parent opens a task again that one has ticked off
- **To:** ROL-001; the parent who had ticked the task off
- **Channel:** push
- **Text:** “{name} has opened a task again that you ticked off: {task}.” (key `message.msg_009`)
- **Opens:** SCR-007
- **With:** task_id=Task.id
- **Switch:** Changes by the other parent
- **If messages are refused:** The task is back among the open ones in Tasks.

## MSG-010 (A)

- **When:** when the other parent has set or changed moving day
- **To:** ROL-001; the parent in the move who did not set the day
- **Channel:** push
- **Text:** “Moving day is now {date}, set by {name}. Tasks not booked yet have new dates.” (key `message.msg_010`)
- **Opens:** SCR-006
- **Switch:** Changes by the other parent
- **If messages are refused:** Tasks and Our move show the new moving day and the new dates.

## MSG-011 (A)

- **When:** when the other parent has taken moving day out
- **To:** ROL-001; the parent in the move who did not take the day out
- **Channel:** push
- **Text:** “Moving day is open again, says {name}. Usual tasks that are not booked have no dates for now.” (key `message.msg_011`)
- **Opens:** SCR-006
- **Switch:** Changes by the other parent
- **If messages are refused:** Tasks and Our move show that moving day is not known yet; usual tasks that are not booked stand without a date.

## MSG-012 (A)

- **When:** when the other parent has joined with the link
- **To:** ROL-001; the parent who sent the invitation
- **Channel:** push
- **Text:** “{name} has joined your move. You both see the same plan now.” (key `message.msg_012`)
- **Opens:** SCR-017
- **Switch:** Changes by the other parent
- **If messages are refused:** Our move shows the other parent's name the next time it is opened.

## MSG-013 (A)

- **When:** when the invitation was turned down
- **To:** ROL-001; the parent who sent the invitation
- **Channel:** push
- **Text:** “Your invitation was turned down. Did the link go to the right person?” (key `message.msg_013`)
- **Opens:** SCR-017
- **Switch:** Changes by the other parent
- **If messages are refused:** The page Invite the other parent shows that the invitation was turned down and offers a new one.

## MSG-014 (A)

- **When:** at once, between 21 and 8 o'clock only at 8 o'clock, when a parent has left the move or deleted the account and the other one is still in it
- **To:** ROL-001; the parent who stays in the move
- **Channel:** push
- **Text:** “{name} has left your move. The plan is still here; the open tasks {name} had now belong to nobody.” (key `message.msg_014`)
- **Opens:** SCR-006
- **If messages are refused:** Tasks shows those open tasks with no name, and Our move shows the other place as empty.

## MSG-015 (A)

- **When:** when the other parent gives back a task one gave them, by choosing "nobody yet" or one's own name; in place of the message about a task given
- **To:** ROL-001; the parent who had given the task
- **Channel:** push
- **Text:** “{name} cannot take this task: {task}. It needs a name again.” (key `message.msg_015`)
- **Opens:** SCR-007
- **With:** task_id=Task.id
- **Switch:** Changes by the other parent
- **If messages are refused:** The task shows in Tasks with the name the other parent chose for it, or with none.
