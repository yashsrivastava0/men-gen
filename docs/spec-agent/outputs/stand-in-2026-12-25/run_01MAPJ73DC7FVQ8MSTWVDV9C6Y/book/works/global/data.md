# Data and states

Money is a whole number in the smallest unit. A moment carries its time zone.

## ENT-001 Order (Order)

- **Means:** One customer's order of breads for one morning. (A)
- **Whose:** A customer reads only their own orders, and changes or cancels one while it is ordered. Owner and helper read the orders of the mornings on their lists and tick them off or take the tick back; they never change the breads by hand. A helper reads nothing any more once the access has ended.
- **How many:** about 20 to 80 for one morning
- **Screens:** SCR-001, SCR-002, SCR-003, SCR-004, SCR-005, SCR-007, SCR-008, SCR-011, SCR-014, SCR-015, SCR-016, SCR-019, SCR-023, SCR-024, SCR-025, SCR-026, SCR-029

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | ordered / being_baked / collected / not_collected / cancelled / failed |  | server |  |  | (D: It follows from the changes of the thing.) |
| `customer` | reference of Person | who ordered; the record of the person stays after the account is deleted, without name and number | yes | for one person and one morning at most 1 order that is ordered, being_baked, collected or not_collected |  | the server, when the order is sent for the first time |  | the person Anna | (A) |
| `bag_name` | text | the name written on the bag; missing once the account is deleted, then “Deleted account” stands there | no | 2 to 40 characters, counted after spaces at the beginning and the end are dropped; allowed are letters of every language, spaces, hyphens, dots and apostrophes, and all of them count |  | the server, when the order is sent; again when the customer saves a new name while the order is still ordered; emptied when the account is deleted | the customer, the owner and the helper | Anna | (A) |
| `morning` | date | the morning on which the bread is collected, as a day at the bakery | yes | the next open morning at the moment of sending |  | the server, when the order is sent for the first time; it never changes after that |  | 2027-03-13 | (A) |
| `first_sent_at` | moment | when the order reached the server for the first time; the latest ones lose their loaves first when some are missing | yes | before 8 in the evening on the day before the morning, by the time at the bakery |  | the server, when the first sending arrives; a later change does not touch it |  | 2027-03-12T17:42:10Z | (A) |
| `last_changed_at` | moment | when a changed order reached the server last; missing as long as it was never changed | no | after first_sent_at and before 8 in the evening on the day before the morning |  | the server, each time the customer sends the order again; struck loaves do not count as a change |  | 2027-03-12T18:05:00Z | (A) |
| `breads` | reference of OrderLine (many) | the breads in the order, one row for each kind of bread | yes | at least 1 row, each bread at most once, together at least 1 piece when sent |  | the customer, when sending the order; sending again replaces the rows, but a row with missing loaves stays |  | 2 rye loaves and 4 rolls | (A) |
| `total` | money | what the customer pays at the counter: every piece that is still in the order at its saved price | yes | smallest unit; 0 or more; 0 only when nothing is left | sum(breads.count * breads.price) | the server, when the order is sent and each time loaves are struck or come back |  | 1200 | (A) |
| `currency` | text | the money in which this order is paid, as the three-letter code | yes | exactly 3 capital letters, the code of a known money |  | the server, each time the order is sent |  | EUR | (D: Copied from the bakery details, because an order keeps the money it was sent with when the owner changes it later; the three-letter code is our choice, since it also settles the number of decimals.) |
| `send_key` | id | the mark the phone gives to one touch on Send order; with it the phone can ask whether exactly this sending has arrived | yes |  |  | the customer's phone, new for each order or change it sends; the same one when the same sending is tried again | only the app of this customer and the server | c1f0a7d2-5b1e-4c0e-9a44-2f1c7f0f8a11 | (D: After a broken connection the app has to know whether this very order or change arrived, and a second try must not count twice.) |
| `collected_at` | moment | when the bread was handed over and paid; missing while it is not ticked off | no | on the day of the morning, from midnight to midnight at the bakery |  | the server, with the moment Collected was touched, also when the touch arrives later; of two ticks one after the other the one touched first counts; emptied by a Take back that was touched later |  | 2027-03-13T07:20:00Z | (A) |
| `collected_by` | reference of Person | who handed it over: the owner or a helper; of two ticks one after the other the one touched first counts, not the one that arrived first | no |  |  | the server, together with collected_at; emptied by Take back | owner and helper | the helper Jonas | (A) |
| `last_counter_touch_at` | moment | when Collected or Take back was touched last for this order, on any phone; missing as long as neither was. It decides whether the order is ticked off when touches arrive late or in another order | no | on the day of the morning, from midnight to midnight at the bakery |  | the server, when a touch arrives: it puts the touches in the order in which they were made, and the last one holds. A touch that is sent again carries the same moment and changes nothing | only the server | 2027-03-13T07:25:00Z | (D: Take back empties collected_at; without this moment an older Collected that arrives later would tick the order off again.) |
| `bread_missing_since` | moment | when loaves were struck from this order for the first time because a bread failed or was taken off; missing when nothing was struck | no |  |  | the server, when owner or helper touches Tell them now and this order loses a loaf; it is never emptied |  | 2027-03-13T03:10:00Z | (A) |
| `cancelled_by` | choice | who cancelled the order; missing while it is not cancelled | no | customer / bakery |  | the server, when the order becomes cancelled: customer for Cancel order and for a deleted account, bakery for a closed day |  | bakery | (A) |
| `cancelled_at` | moment | when the order was cancelled; missing while it is not cancelled | no |  |  | the server, when the order becomes cancelled |  | 2027-03-12T16:00:00Z | (A) |
| `cancelled_for` | reference of ClosedPeriod | the closing of the bakery that cancelled this order; missing in every other case | no |  |  | the server, when the owner closes the day |  | the closing from 13 to 14 March | (D: The order has to say that the bakery is closed only as long as it is, and the closing counts the orders cancelled for it.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `ordered` | Ordered | The order has arrived and takes its loaves away from the others. The customer can change it, which keeps first_sent_at and sends Order confirmed again, or cancel it until 8 in the evening before the morning; a customer who has become a helper no longer can. Nobody can tick it off yet. | start | (A) |
| `being_baked` | Being baked | Ordering has closed and the order waits for the customer. The customer can no longer change or cancel it. Owner or helper can tick it off on the day of the morning; a failed bread or a closed day can still change it. |  | (A) |
| `collected` | Collected | The bread was handed over and paid. A failed bread or a closed day no longer touches it, and nobody has to call about it. Until midnight of the same day the tick can be taken back, and of several touches the last one holds. After midnight only a touch made before it can still arrive and count. |  | (A) |
| `not_collected` | Not collected | It is after 12 noon and nobody has collected the bread, so it may have been sold. Nobody owes anything. Until midnight it can still be ticked off. After midnight only a touch made before it can still arrive and count. |  | (S) |
| `cancelled` | Cancelled | The order no longer counts: its loaves are free and nothing is to be paid. It stands under Earlier and can no longer be changed; a new order is a new record. Only a Collected that was touched without internet before the bakery closed the day still turns it into collected. |  | (A) |
| `failed` | Failed | No loaf is left in the order, so there is nothing to hand over and nothing to pay. It can no longer be changed; as long as the morning can be ordered, the customer can send a new order, which is a new record. Only a Collected that was touched without internet before the report still turns it into collected. |  | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-001.move.1 | (new) | ordered | customer | SCR-003.send_order | The number ordered on My breads goes up at once. The Baking list and the Morning list show it as soon as they show this morning. | MSG-005 | (A) |
| ENT-001.move.2 | ordered | being_baked | server | time: 8 in the evening on the day before the morning, by the time at the bakery | The customer reads that the bread is being baked and can no longer change it. Owner and helper see the final numbers; they get one message for the whole morning, not one for each order. |  | (S) |
| ENT-001.move.3 | ordered | cancelled | customer | SCR-007.cancel_order | It is gone from the Baking list, and its loaves can be ordered by others at once. The bakery gets no message. |  | (A) |
| ENT-001.move.4 | ordered | cancelled | owner | SCR-025: Close these days | The customer reads that the bakery is closed and has cancelled the order. It is gone from the Baking list, and Closed days counts it. | MSG-004 | (A) |
| ENT-001.move.5 | ordered | cancelled | customer | SCR-012: Delete for good | It is gone from the lists, and its loaves are free. No message goes out. It works only with internet. |  | (A) |
| ENT-001.move.6 | ordered | failed | owner | SCR-018: Tell them now | The last bread in the order was taken off or removed. The customer reads that nothing is left and that another bread can still be ordered. The order leaves the numbers on My breads. | MSG-009 | (A) |
| ENT-001.move.7 | being_baked | collected | owner or helper | SCR-015: Collected | The customer reads Collected. On the Morning list the order moves to those handed over, on the other phone within 10 seconds. |  | (A) |
| ENT-001.move.8 | being_baked | collected | owner or helper | SCR-016: Collected | The customer reads Collected. On the Morning list the order moves to those handed over, on the other phone within 10 seconds. |  | (A) |
| ENT-001.move.9 | being_baked | not_collected | server | time: 12 noon on the day of the morning, by the time at the bakery | The customer reads that the bread may have been sold. On the Morning list the order stands on top under Not collected, and the owner finds it in the list of those who did not come. |  | (S) |
| ENT-001.move.10 | being_baked | failed | owner or helper | SCR-018: Tell them now | The last bread in the order is reported as missing. The customer reads that nothing is left and that they need not come. On the Morning list there is nothing to hand over. | MSG-003 | (A) |
| ENT-001.move.11 | being_baked | cancelled | owner | SCR-025: Close these days | The customer reads that the bakery is closed and has cancelled the order. It is gone from the Baking list and stands on the Morning list under nothing to hand over. | MSG-004 | (A) |
| ENT-001.move.12 | collected | being_baked | owner or helper | SCR-016: Take back | Before 12 noon: the order waits again on the Morning list, and the customer no longer reads Collected. An older Collected that arrives later changes nothing. |  | (A) |
| ENT-001.move.13 | collected | not_collected | owner or helper | SCR-016: Take back | From 12 noon until midnight, also when it was touched before 12 noon but arrives after: the order stands under Not collected, and the customer reads that the bread may have been sold. An older Collected that arrives later changes nothing. |  | (A) |
| ENT-001.move.14 | not_collected | collected | owner or helper | SCR-015: Collected | Until midnight: the customer reads Collected, and the order moves to those handed over and leaves the list of those who did not come. |  | (A) |
| ENT-001.move.15 | not_collected | collected | owner or helper | SCR-016: Collected | Until midnight: the customer reads Collected, and the order moves to those handed over and leaves the list of those who did not come. |  | (A) |
| ENT-001.move.16 | cancelled | collected | server | outside: a Collected touched without internet before the owner closed the day reaches the server, and no later Take back | The customer reads Collected, with all the breads and the total from the moment of the touch. Nobody has to call this customer any more. A message that has gone out stays sent. |  | (A) |
| ENT-001.move.17 | failed | collected | server | outside: a Collected touched without internet before the bread was reported reaches the server, and no later Take back | The customer reads Collected, with the breads and the total from the moment of the touch. The number of missing loaves falls. Nobody has to call this customer any more. |  | (A) |

## ENT-002 OrderLine (Bread in an order)

- **Means:** One kind of bread inside one order, with its number, its name and its price as they were when the order was sent. (A)
- **Whose:** Readable by whoever may read the order. The customer writes it by sending the order; only the server strikes loaves from it.
- **How many:** about 1 to 5 in one order
- **Screens:** SCR-001, SCR-002, SCR-003, SCR-007, SCR-011, SCR-014, SCR-015, SCR-016, SCR-017, SCR-018, SCR-019, SCR-022

| Field | Type | Means | Required | Limits | Formula | Written by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  | (D: Every record needs one.) |
| `order` | reference of Order | the order this row belongs to | yes |  |  | the server, when the order is sent | Anna's order for 13 March | (A) |
| `bread` | reference of Bread | which bread; both lists count by it, also after the bread got another name | yes |  |  | the customer, when sending the order | Rye loaf | (A) |
| `bread_name` | text | the name of the bread when the order was sent | yes | 1 to 40 characters |  | the server, each time the order is sent | Rye loaf | (A) |
| `count` | whole number | how many pieces of this bread are still in the order, sliced and whole together, without the missing ones | yes | pieces; when sent at least 1 and not more than are free plus the customer's own; 0 only when all pieces of the row are missing |  | the customer, when sending the order; the server lowers it when loaves are struck | 2 | (A) |
| `sliced_count` | whole number | how many of the pieces in count are sliced; the rest is whole | yes | pieces; 0 to count; 0 for a bread that cannot be sliced, except in orders sent before the owner changed that |  | the customer, on Check my order when sending; the server lowers it when sliced loaves are struck, which happens only after all whole ones of the row are gone | 1 | (A) |
| `price` | money | the price for one piece when the order was sent | yes | smallest unit; more than 0 |  | the server, each time the order is sent | 420 | (A) |
| `line_total` | money | the price for all pieces of this row that are still in the order | yes | smallest unit; 0 or more | count * price | the server, when the order is sent and each time loaves are struck or come back | 840 | (A) |
| `missing_count` | whole number | how many pieces were struck from this row because the bread failed or was taken off; they stand crossed out on the order | yes | pieces; 0 or more; 0 at the start |  | the server, when owner or helper touches Tell them now; it stays when the customer changes the order and falls only when a Collected touched earlier without internet arrives | 1 | (A) |
| `missing_sliced_count` | whole number | how many of the missing pieces were sliced | yes | pieces; 0 to missing_count |  | the server, together with missing_count: it strikes the whole loaves of the row first, and sliced ones only when no whole one is left | 0 | (D: Struck loaves can come back after a late tick, and then sliced and whole must be right again; it cannot be worked out later, because the order may have been changed in between.) |

## ENT-003 Bread (Bread)

- **Means:** One kind of bread or roll that the bakery offers. (A)
- **Whose:** Everybody reads the breads on offer, also without signing in. Only the owner adds, changes and removes them.
- **How many:** about 10 to 30 breads
- **Screens:** SCR-001, SCR-002, SCR-003, SCR-014, SCR-016, SCR-018, SCR-020, SCR-021, SCR-022

| Field | Type | Means | Required | Limits | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | on_offer / removed | server |  |  | (D: It follows from the changes of the thing.) |
| `name` | text | what the bread is called | yes | 1 to 40 characters | the owner, with Save bread |  | Rye loaf | (D: No rule names a longest length; 40 characters still fit in a row with large letters.) |
| `picture` | picture | a photo of the bread; when it is missing, the first letter of the name stands in its place | no | 1 picture, at most 10 MB | the owner, with Take or choose a picture and then Save bread |  | rye-loaf.jpg | (D: No rule names a size; 10 MB takes every usual phone photo, and the server makes it smaller.) |
| `contents` | text | what is in the bread, as the owner typed it | yes | 1 to 500 characters | the owner, with Save bread |  | Rye flour, water, sourdough, salt | (D: No rule names a longest length; 500 characters hold a long list of contents.) |
| `allergens` | text | what somebody could be allergic to, as the owner typed it; when it is missing, customers read that the bakery has written nothing and that they should ask | no | at most 300 characters; an empty text is stored as missing | the owner, with Save bread |  | Contains gluten from rye | (D: It is a field of its own because it stands in a line of its own; the length is our choice.) |
| `price` | money | the price for one piece, sliced or whole | yes | smallest unit; more than 0 | the owner, with Save bread |  | 420 | (A) |
| `baking_days` | choice (many) | the days of the week on which it is baked | yes | monday / tuesday / wednesday / thursday / friday / saturday / sunday; 1 to 7 days, each at most once | the owner, with Save bread |  | tuesday, saturday | (A) |
| `most_per_morning` | whole number | how many pieces of it can be baked for one morning | yes | pieces; 1 to 999 | the owner, with Save bread |  | 20 | (D: The smallest number stands in a rule; 999 is our upper end, so that a slip of the finger is noticed.) |
| `can_be_sliced` | yes no | whether customers can choose sliced for this bread | yes |  | the owner, with Save bread |  | yes | (A) |
| `on_offer_since` | moment | when the bread was saved for the first time | yes |  | the server, at the first Save bread | the owner | 2027-02-01T09:00:00Z | (A) |
| `removed_at` | moment | when the owner removed it; missing while it is on offer | no |  | the server, when the bread is removed | the owner | 2027-04-02T10:15:00Z | (A) |
| `next_morning` | date | the next morning on which this bread is baked and the bakery is open; missing when there is none within 12 months or the bread is removed | no | never a closed day; at most 12 months ahead | the server, worked out anew when the baking days, the hours or the closed days change and when ordering closes |  | 2027-03-16 | (D: Customers read this day wherever a bread is not baked tomorrow, so it is worked out in one place; looking 12 months ahead matches how far the owner can close days.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `on_offer` | On offer | Customers can order it for its baking days. The owner can change it, take it off for one morning or remove it. | start | (A) |
| `removed` | Removed | Nobody can order it, and customers no longer find it. Sent orders keep its name and price, and what is already being baked is still handed over. It does not come back; the owner adds it as a new bread. | final | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-003.move.1 | (new) | on_offer | owner | SCR-022: Save bread | Customers see it with picture, contents and price. The helper sees it once it is ordered. No message goes out. |  | (A) |
| ENT-003.move.2 | on_offer | removed | owner | SCR-021: Remove bread | Nobody had ordered it for the morning that can be ordered. Customers no longer find it. |  | (A) |
| ENT-003.move.3 | on_offer | removed | owner | SCR-018: Tell them now | Somebody had ordered it. Customers no longer find it, and whoever had it reads on My order that it is missing. Whoever has nothing left in the order gets MSG-009 instead. | MSG-002 | (A) |

## ENT-004 MorningBread (Bread for one morning)

- **Means:** One bread on one morning: how many are ordered, how many are still free and how many are missing. There is exactly one record for one bread and one morning. (A)
- **Whose:** Owner and helper read all of it. Customers read only the state, and how many are free when 5 or fewer are left. The owner takes it off or offers it again; owner and helper report missing loaves; the server writes the numbers.
- **How many:** about 10 to 30 for each morning
- **Screens:** SCR-001, SCR-002, SCR-003, SCR-007, SCR-011, SCR-014, SCR-017, SCR-018, SCR-019, SCR-020, SCR-021, SCR-022, SCR-026

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | can_be_ordered / sold_out / taken_off / being_baked / failed |  | server |  |  | (D: It follows from the changes of the thing.) |
| `bread` | reference of Bread | which bread | yes |  |  | the server, when the record is created |  | Rye loaf | (A) |
| `morning` | date | which morning, as a day at the bakery | yes | one record for each bread and morning |  | the server, when the record is created |  | 2027-03-13 | (A) |
| `order_lines` | reference of OrderLine (many) | the rows of this bread in all orders for this morning, without the cancelled orders; collected, not collected and failed orders are in it | no |  |  | the server, when an order is sent, changed or cancelled | owner and helper | Anna's 2 rye loaves, Paul's 1 rye loaf | (D: The three numbers below are sums over exactly these rows, so it is said once which rows count.) |
| `ordered_count` | whole number | how many pieces are ordered and still to be handed over or already handed over, without the missing ones; the large number on the Baking list | yes | pieces; 0 or more | sum(order_lines.count) | the server, each time an order is sent, changed or cancelled or loaves are struck or come back | owner and helper | 9 | (A) |
| `ordered_sliced_count` | whole number | how many of the pieces in ordered_count are sliced; the rest is whole | yes | pieces; 0 to ordered_count | sum(order_lines.sliced_count) | the server, together with ordered_count | owner and helper | 4 | (A) |
| `most` | whole number | the most pieces of this bread for this morning | yes | pieces; 1 to 999 |  | the server, when the record is created and each time the owner saves a new most while this morning can still be ordered | owner and helper | 20 | (S) |
| `free_count` | whole number | how many pieces can still be ordered | yes | pieces; 0 or more; it counts only while the state is can_be_ordered | max(most - ordered_count, 0) | the server, together with ordered_count and most | owner and helper always; customers only when it is 5 or less | 5 | (A) |
| `missing_count` | whole number | how many pieces are missing because the bread failed or was taken off | yes | pieces; 0 or more; one report never strikes more than still wait to be collected | sum(order_lines.missing_count) | the server, when owner or helper touches Tell them now; nobody can take it back, it falls only when a Collected touched earlier without internet arrives | owner and helper | 3 | (A) |
| `reported_by` | reference of Person | who took the bread off or reported missing loaves last; missing when nobody did | no |  |  | the server, when Tell them now or Take off for tomorrow is touched | owner and helper | the helper Jonas | (A) |
| `reported_at` | moment | when it was taken off or missing loaves were reported last; missing when nobody did | no | taking off: before 8 in the evening on the day before; reporting: from then until 12 noon of the morning |  | the server, together with reported_by | owner and helper | 2027-03-13T03:10:00Z | (A) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `can_be_ordered` | Can be ordered | Customers can order it for this morning as long as pieces are free. When the owner has taken this day of the week away from the bread or from the bakery, only customers who already have it can keep it, up to the number they sent. The server removes the record when the day is closed, or when ordering closes and nobody has ordered the bread, because then nothing is baked. | start | (D: The package has no state for a bread nobody ordered; such a record says nothing after ordering has closed, so it goes.) |
| `sold_out` | Sold out | No piece is free. Nobody can add one; whoever has it in a sent order can take it away or go back up to their own number. |  | (A) |
| `taken_off` | Taken off | It is not baked for this morning, and all orders have lost it. Nobody can order it. The owner can offer it again until ordering closes, unless the bread itself was removed; after that it stays taken off. |  | (A) |
| `being_baked` | Being baked | Ordering has closed and at least one piece is ordered. The number no longer rises. Owner or helper can report missing loaves until 12 noon of the morning; when only some are missing, it stays in this state with a smaller number. |  | (A) |
| `failed` | Failed | All pieces that still waited are missing. Nothing is baked or handed over any more, and nothing can be offered again for this morning. A late tick can still correct the numbers, not the state. | final | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-004.move.1 | (new) | can_be_ordered | server | time: when ordering for the morning before it closes at 8 in the evening, for every bread baked on that day of the week | Customers see the bread for the new morning with Plus and Minus. |  | (A) |
| ENT-004.move.2 | (new) | can_be_ordered | owner | SCR-022: Save bread | A new bread, or one that now also has this day of the week, appears for the open morning. No message goes out. |  | (A) |
| ENT-004.move.3 | (new) | can_be_ordered | owner | SCR-024: Open again | The morning can be ordered again when its ordering has not closed yet. Customers see its breads. |  | (A) |
| ENT-004.move.4 | (new) | can_be_ordered | owner | SCR-026: Save details | A day of the week that had no hours now has some, or all four details are there for the first time. Customers can order for its next morning. |  | (A) |
| ENT-004.move.5 | can_be_ordered | sold_out | customer | SCR-003.send_order | The last free piece is ordered. Customers read that it is sold out, and Plus is grey. Owner and helper see the full number. |  | (A) |
| ENT-004.move.6 | can_be_ordered | sold_out | owner | SCR-022: Save bread | The owner lowers the most to what is ordered or below. Customers read that it is sold out; sent orders stay as they are. |  | (A) |
| ENT-004.move.7 | sold_out | can_be_ordered | customer | SCR-003.send_order | A changed order gives pieces back. Customers can add the bread again and read how many are left when it is 5 or fewer. |  | (A) |
| ENT-004.move.8 | sold_out | can_be_ordered | customer | SCR-007.cancel_order | A cancelled order gives its pieces back. Customers can add the bread again. |  | (A) |
| ENT-004.move.9 | sold_out | can_be_ordered | customer | SCR-012: Delete for good | The order of a deleted account gives its pieces back. Customers can add the bread again. |  | (A) |
| ENT-004.move.10 | sold_out | can_be_ordered | owner | SCR-022: Save bread | The owner raises the most above what is ordered. Customers can add the bread again; no message goes out. |  | (A) |
| ENT-004.move.11 | can_be_ordered | taken_off | owner | SCR-021: Take off for tomorrow | Nobody had ordered it. Customers read that it is not baked for this morning. |  | (A) |
| ENT-004.move.12 | can_be_ordered | taken_off | owner | SCR-018: Tell them now | Customers read that it is not baked for this morning. Whoever had ordered it loses the pieces; whoever has nothing left gets MSG-009 instead. | MSG-002 | (A) |
| ENT-004.move.13 | can_be_ordered | taken_off | owner | SCR-021: Remove bread | Nobody had ordered it. Customers no longer find the bread at all. |  | (D: A removed bread must not stay orderable for the open morning; taken off is the state that says so.) |
| ENT-004.move.14 | sold_out | taken_off | owner | SCR-018: Tell them now | Customers read that it is not baked for this morning. Whoever had ordered it loses the pieces; whoever has nothing left gets MSG-009 instead. | MSG-002 | (A) |
| ENT-004.move.15 | taken_off | can_be_ordered | owner | SCR-021: Offer again for tomorrow | Customers can order it again. Whoever lost it gets nothing back and orders anew; no message goes out. |  | (A) |
| ENT-004.move.16 | can_be_ordered | being_baked | server | time: 8 in the evening on the day before the morning, when at least 1 piece is ordered | Owner and helper see the final number on the Baking list. Customers read on their order that it is being baked. |  | (S) |
| ENT-004.move.17 | sold_out | being_baked | server | time: 8 in the evening on the day before the morning | Owner and helper see the final number on the Baking list. Customers read on their order that it is being baked. |  | (S) |
| ENT-004.move.18 | being_baked | failed | owner or helper | SCR-018: Tell them now | All pieces that still wait are reported as missing. On both lists it stands with who reported it. Customers read on My order that it is missing; whoever has another bread left gets MSG-002 instead. | MSG-003 | (A) |

## ENT-005 Person (Person)

- **Means:** One person with one phone number who uses the app as a customer, a helper or the owner. (A)
- **Whose:** Everybody reads and changes their own name, number and message switches. Owner and helper also read name and number of customers at their orders and notices. No customer sees anything of another customer. Only the server writes the role.
- **How many:** about 100 to 500 people
- **Screens:** SCR-003, SCR-004, SCR-005, SCR-006, SCR-008, SCR-009, SCR-010, SCR-011, SCR-012, SCR-014, SCR-023, SCR-027, SCR-028

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | active / leaving / deleted |  | server |  |  | (D: It follows from the changes of the thing.) |
| `name` | text | the name the person gave; it goes on the bag. Missing after the account is deleted | no | 2 to 40 characters, counted after spaces at the beginning and the end are dropped; allowed are letters of every language, spaces, hyphens, dots and apostrophes, and all of them count |  | the person, with Save name or Save, only with internet; the server drops spaces at the beginning and the end; for a new helper the server first takes the name the owner typed; emptied when the account is deleted | the person, the owner and the helper | Anna | (A) |
| `phone_number` | phone number | the number confirmed last by code; the person signs in with it, and it stands wherever their number is shown, also at orders sent before. Missing after the account is deleted | no | with the country in front, at most 15 digits; one number belongs to at most 1 person |  | the server, when the right code is confirmed, only with internet; the older number is not kept; emptied when the account is deleted | the person, the owner and the helper | +15555550123 | (A) |
| `role` | choice | whether the person is a customer, a helper or the owner; it decides what the server gives them | yes | customer / helper / owner; exactly 1 owner, at most 5 helpers |  | the server, at sign-in: owner for the number set for the bakery, helper for a number with a helper access that has not ended, else customer; back to customer when the access ends | the person and the owner | customer | (A) |
| `joined_at` | moment | since when the person is there: the first saved name, for a helper the first sign-in | yes |  |  | the server, when the record is created | the person and the owner | 2027-02-10T16:30:00Z | (A) |
| `order_confirmed_on` | yes no | whether the message Order confirmed is switched on; for a helper it still counts for an order sent as a customer, until that morning is over | yes |  |  | the person, on Messages to my phone, only with internet; yes at the start; it is kept unchanged while they are a helper | the person | yes | (A) |
| `order_changes_on` | yes no | whether the message Changes to my order is switched on; when it is off, the customer has to be called. For a helper it still counts for an order sent as a customer, until that morning is over | yes |  |  | the person, on Messages to my phone, only with internet; yes at the start; it is kept unchanged while they are a helper | the person; owner and helper only see that somebody has to be called | yes | (A) |
| `baking_list_ready_on` | yes no | whether the message Baking list is ready is switched on; it counts only for owner and helper | yes |  |  | the owner or the helper, on Messages to my phone, only with internet; yes at the start, and the server sets it to yes whenever a helper access begins | the person | yes | (A) |
| `signed_in_since` | moment | since when the person is signed in on a phone; missing when signed in on none | no |  |  | the server: set at sign-in; emptied by Sign out, by Delete for good and when the number changes sides between customer and helper | the server; owner and helper only see that somebody has to be called | 2027-03-01T18:00:00Z | (A) |
| `signed_in_phone` | id | the mark of the one phone that is signed in; every other phone gets nothing more | no | at most 1 phone |  | the server, at sign-in; a sign-in on another phone replaces it; emptied together with signed_in_since | only the server | 7d0e2f8c-93a1-4b6f-8c55-0a4b1f6d2e90 | (D: Without it the server cannot tell the new phone from the lost one.) |
| `message_address` | text | the address under which messages reach the app on this phone | no | at most 4096 characters |  | the app, at sign-in and whenever the phone gives it a new one; emptied together with signed_in_since | only the server | a long mark given by the phone's maker | (U) |
| `phone_lets_messages_through` | yes no | whether the phone allows this app to show messages; missing until the app has reported it | no |  |  | the app, at every opening; the last report counts | the person; owner and helper only see that somebody has to be called | no | (A) |
| `delete_at` | moment | when the account of somebody who is leaving will be deleted; missing in every other state | no | 12 noon at the bakery on the morning of the order that is being baked |  | the server, when Delete for good is touched while an order is being baked; a second touch changes nothing; emptied when the person signs in again |  | 2027-03-13T11:00:00Z | (A) |
| `deleted_at` | moment | when the account was deleted; missing before that | no |  |  | the server, when the account is deleted | only the server | 2027-03-13T11:00:00Z | (A) |
| `missed_count` | whole number | how many orders of the last 90 days this customer did not collect; orders in which a bread was missing are left out. From 2 on the customer stands on the list Not collected | yes | orders; 0 or more; only customers whose account is active | count(missed_orders) | the server, whenever an order becomes not_collected or stops being it, and every midnight | the owner | 2 | (D: The list Not collected needs one number for each customer; missed_orders are the orders that read not_collected, are at most 90 days old and have no bread_missing_since.) |
| `missed_orders` | reference of Order (many) | the orders of this person that read Not collected, whose morning lies at most 90 days back and in which no bread was missing | no | 0 or more; each order at most once; empty as soon as the account is deleted |  | the server, whenever an order becomes Not collected or stops being it, and every midnight, when orders grow older than 90 days | the owner | the orders for 1 February and 1 March | (D: missed_count is the count of exactly these orders, so it is said once, in one field, which orders count.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `active` | Active | The person can sign in, and as a customer order, read their orders and get messages. A helper reads both lists as long as the access lasts. | start | (A) |
| `leaving` | Leaving | The person is signed out and gets no messages. Name and number stay until 12 noon of the morning that is being baked, so that the bag finds its person. Signing in before that keeps the account. |  | (A) |
| `deleted` | Deleted | Name and number are gone, and “Deleted account” stands where the name was. The record stays only so that old orders still count. The same number starts as a new person. | final | (A) |

| Move | From | To | Who | By | Others see | Origin |
| --- | --- | --- | --- | --- | --- | --- |
| ENT-005.move.1 | (new) | active | customer or owner | SCR-006.save_name | Nothing: the bakery sees a new customer only with the first order. It works only with internet, and a second touch makes no second person. | (A) |
| ENT-005.move.2 | (new) | active | helper | SCR-005.confirm_sign_in | The owner sees under Helpers since when the helper is signed in. Customers see nothing. It works only with internet. | (A) |
| ENT-005.move.3 | active | leaving | customer or helper | SCR-012: Delete for good | An order is being baked. Owner and helper still see name and number at it. An order that could still be changed is cancelled; a helper loses the lists at once. It works only with internet, and a second touch changes nothing. | (A) |
| ENT-005.move.4 | active | deleted | customer or helper | SCR-012: Delete for good | No order is being baked. “Deleted account” stands where the name was, without a number. An order that could still be changed is cancelled. It works only with internet, and a second touch changes nothing. | (A) |
| ENT-005.move.5 | leaving | active | customer | SCR-005.confirm_sign_in | Name and number stay at the orders. Orders that were cancelled stay cancelled, and a former helper is a customer without the lists. It works only with internet. | (A) |
| ENT-005.move.6 | leaving | deleted | server | time: 12 noon on the morning that is being baked, right after its order was marked Not collected | “Deleted account” stands where the name was, without a number and without Call customer. The order can still be ticked off until midnight. | (A) |

## ENT-006 HelperAccess (Helper access)

- **Means:** One permission the owner gave to one phone number to use the bakery's lists as a helper. (A)
- **Whose:** The owner reads all of them, adds one and takes one away. The helper reads nothing of it except that the own access is there or has ended. Customers see nothing.
- **How many:** 1 helper now, a handful over the years
- **Screens:** SCR-004, SCR-009, SCR-012, SCR-014, SCR-018, SCR-020, SCR-021, SCR-022, SCR-023, SCR-027, SCR-028, SCR-030

| Field | Type | Means | Required | Limits | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | added / active / ended | server |  |  | (D: It follows from the changes of the thing.) |
| `name` | text | the name of the helper; missing after the helper has deleted the account, then “Former helper, has left” stands there | no | 2 to 40 letters | the owner, with Add helper; while the access is active the server follows a name the helper saves, which works only with internet; emptied when the helper deletes the account | the owner | Jonas | (D: These lines name no length; 2 to 40 letters fit in one row with large letters.) |
| `phone_number` | phone number | the number that opens the lists; missing after the helper has deleted the account | no | with the country in front, at most 15 digits; at most 1 access that has not ended for one number, and never the number of the owner | the owner, with Add helper; while the access is active the server follows a new number the helper has confirmed; emptied when the helper deletes the account | the owner | +15555550123 | (A) |
| `person` | reference of Person | the person who signed in with this access; missing until the first sign-in | no |  | the server, when the helper signs in for the first time with this access | the owner | the person Jonas | (D: The ticks and notices point to the person, so the access has to say which person was the helper.) |
| `added_at` | moment | when the owner added the helper; the text message goes out once at this moment | yes |  | the server, when the owner has said yes to name and number | the owner | 2027-03-01T09:00:00Z | (A) |
| `active_since` | moment | when the helper signed in for the first time with this access; missing as long as they have not, then the owner reads “has not signed in yet” | no | not before added_at | the server, at that sign-in; signing out or a new phone does not change it, and it never runs out by itself | the owner | 2027-03-01T17:20:00Z | (A) |
| `ended_at` | moment | when the access ended; missing before that | no | not before added_at | the server, when the owner says yes to Take away access or the helper touches Delete for good; both work only with internet, and a second touch does not move this moment; a Collected or Take back touched before it still counts, one touched later is dropped | the owner | 2027-06-30T12:00:00Z | (A) |
| `ended_by` | choice | who ended it: the owner took it away, or the helper deleted the account; missing before that | no | owner / helper | the server, together with ended_at | the owner | owner | (A) |
| `end_shown_at` | moment | when the former helper has seen the screen Access ended; missing until then | no | only for an access that was active once; not before ended_at | the server, when the app has shown Access ended | only the app of the former helper and the server | 2027-06-30T15:45:00Z | (D: The screen comes exactly once after each end, also after a later sign-in or on another phone, so the server has to remember it.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `added` | Added | The number may open the lists, but nobody has signed in with it yet. It waits without an end. Whoever was signed in as a customer with this number is signed out at the next touch. The owner can take it away. It counts among the at most 5 helpers. | start | (A) |
| `active` | Active | The helper reads both lists, ticks off orders, reports failed bread, calls customers and gets the message that the baking list is final, with the number of pieces and orders, but none about single orders. An order they sent as a customer stays as it was sent, and messages about it still come until that morning is over. The owner can take the access away at any time. It counts among the at most 5 helpers. |  | (A) |
| `ended` | Ended | The server gives this helper no list, no name and no number any more. What they ticked off and whom they told stays. Whoever still has an account is a customer again and signs in once more, because the number has changed sides. It does not count among the 5; adding the same number again makes a new record. | final | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-006.move.1 | (new) | added | owner | SCR-028: Add helper | The owner reads under Helpers that the helper has not signed in yet. The helper gets a text message with a link. Whoever was a customer with this number is signed out at the next touch. | MSG-008 | (A) |
| ENT-006.move.2 | added | active | helper | outside: the right code for this number is confirmed at sign-in | The owner reads under Helpers since when the helper is signed in. Customers see nothing of it. It works only with internet. |  | (A) |
| ENT-006.move.3 | added | ended | owner | SCR-027: Take away access | The owner finds it at the bottom of Helpers with the day. Whoever has the number is simply a customer and does not see Access ended. No message goes out. It works only with internet, and a second touch changes nothing. |  | (A) |
| ENT-006.move.4 | active | ended | owner | SCR-027: Take away access | The helper sees no list any more and reads once that the access has ended. The owner finds it at the bottom of Helpers with name and day. The helper's phone is signed out, because the number is a customer's number again. No message goes out. It works only with internet, and a second touch changes nothing. |  | (A) |
| ENT-006.move.5 | active | ended | helper | SCR-012: Delete for good | The owner finds it at the bottom of Helpers as a former helper who has left, without name and number. The lists close at once, also when bread of their own is still being baked. It works only with internet, and a second touch changes nothing. |  | (A) |

## ENT-007 Notice (Notice to a customer)

- **Means:** One customer who has to know that one order lost bread, either through one report about one bread or through one closing. (A)
- **Whose:** Owner and helper read the notices about a failed or taken-off bread and mark them as called. Notices about a closed day only the owner reads and marks. The customer never reads a notice, only the change on My order.
- **How many:** a few in most weeks, up to 80 on a closed day
- **Screens:** SCR-007, SCR-011, SCR-016, SCR-017, SCR-018, SCR-019, SCR-024, SCR-025, SCR-029

| Field | Type | Means | Required | Limits | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  |  | (D: Every record needs one.) |
| `state` | choice | the state it is in | yes | on_its_way / told / not_reached / called | server |  |  | (D: It follows from the changes of the thing.) |
| `customer` | reference of Person | the customer who has to know | yes |  | the server, when the notice is created |  | the person Anna | (A) |
| `order` | reference of Order | the order that lost bread | yes | 1 notice for each order and each report, also when the same touch arrives twice | the server, when the notice is created |  | Anna's order for 13 March | (A) |
| `what_happened` | choice | why the order lost bread; a bread that was removed for good counts as taken off | yes | bread_failed / bread_taken_off / day_closed | the server, when the notice is created |  | bread_failed | (A) |
| `bread` | reference of Bread | the bread that is missing; missing for a closed day, because the whole order is cancelled | no |  | the server, when the notice is created |  | Rye loaf | (A) |
| `bread_name` | text | the name of this bread as it stands in the order; missing for a closed day | no | 1 to 40 characters | the server, when the notice is created |  | Rye loaf | (D: Copied from the order, so that message and list keep saying the same when the owner renames the bread; the length is our choice.) |
| `missing_count` | whole number | how many pieces this report struck from this order; missing for a closed day | no | pieces; at least 1, at most what the order still had of this bread | the server, when Tell them now is touched |  | 1 | (A) |
| `missing_sliced_count` | whole number | how many of the pieces in missing_count were sliced; missing for a closed day | no | pieces; 0 to missing_count | the server, together with missing_count: it strikes the whole loaves first, and sliced ones only when no whole one is left |  | 0 | (D: When a late tick brings loaves back, exactly this report has to be undone, sliced and whole apart.) |
| `closed_period` | reference of ClosedPeriod | the closing that cancelled the order; missing when a bread is the reason | no |  | the server, when the owner closes the days | the owner | the closing from 13 to 14 March | (D: Who was told opened from one closing shows only the notices of that closing.) |
| `told_by` | reference of Person | who touched Tell them now or closed the days | yes |  | the server, when the notice is created | owner and helper; for a closed day the owner | the helper Jonas | (S) |
| `told_at` | moment | when Tell them now or Close these days was touched | yes |  | the server, when the notice is created | owner and helper; for a closed day the owner | 2027-03-13T03:10:00Z | (A) |
| `message_sent_at` | moment | when the message left for the phone; missing when no message could be sent, and then somebody has to call at once | no | the 10 minutes until not_reached run from here | the server, when it hands the message over; it goes out once and is not repeated |  | 2027-03-13T03:10:01Z | (A) |
| `arrived_at` | moment | when the app on the customer's phone reported that the message arrived; missing as long as it has not | no | not before message_sent_at | the server, when the report comes; that the customer opens My order does not count, nor does a phone that is signed out |  | 2027-03-13T03:10:04Z | (A) |
| `called_by` | reference of Person | who called the customer and marked it; missing as long as nobody has | no |  | the server, when owner or helper touches Mark as called; a call alone sets nothing |  | the owner Marie | (A) |
| `called_at` | moment | when it was marked as called; missing as long as nobody has | no |  | the server, together with called_by; it cannot be taken back |  | 2027-03-13T05:30:00Z | (A) |
| `last_day` | date | the last day this notice is about; at its end Who was told can no longer be opened | yes |  | the server, when the notice is created: the morning of the order for a bread, the last closed day for a closing |  | 2027-03-13 | (A) |
| `still_to_call` | yes no | whether somebody still has to call because of this notice; the line on top of the lists counts each customer with at least one yes once | yes |  | the server: yes while the notice is not_reached, the order is not collected, the account is not deleted and last_day is not over; else no. It is yes again when Collected is taken back |  | yes | (D: Four screens need the same answer, and it depends on the order and the account too, so it is worked out in one place.) |

| State | Word people read | Means | Place | Origin |
| --- | --- | --- | --- | --- |
| `on_its_way` | On its way | The message has left for the phone and has not been reported yet. Nobody has to call for now. | start | (A) |
| `told` | Told | The phone has reported that the message arrived. Nothing more has to be done; the number can still be called. | final | (A) |
| `not_reached` | Not reached | The customer has to be called. Owner or helper can call and then touch Mark as called. When the order is ticked off as collected, the account is deleted or last_day is over, nobody has to call any more, although the state stays; when Collected is taken back, somebody has to call again. |  | (A) |
| `called` | Called | Somebody has called and marked it, which cannot be taken back. The number can still be called. A message that arrives later changes nothing. | final | (A) |

| Move | From | To | Who | By | Others see | Message | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ENT-007.move.1 | (new) | on_its_way | owner or helper | SCR-018: Tell them now | Some bread is left in the order. Owner and helper see the customer in Who was told as still on the way. The customer reads on My order what is missing. | MSG-002 | (S) |
| ENT-007.move.2 | (new) | on_its_way | owner or helper | SCR-018: Tell them now | Nothing is left in the order and ordering for that morning has closed. The customer reads that they need not come. Owner and helper see the customer in Who was told as still on the way. | MSG-003 | (S) |
| ENT-007.move.3 | (new) | on_its_way | owner | SCR-018: Tell them now | A bread was taken off or removed, nothing is left in the order and that morning can still be ordered. The customer reads that another bread can be ordered. Owner and helper see the customer in Who was told as still on the way. | MSG-009 | (A) |
| ENT-007.move.4 | (new) | on_its_way | owner | SCR-025: Close these days | The customer reads on My order that the bakery is closed and has cancelled it. Only the owner sees the customer in Who was told; the helper sees nothing of it. | MSG-004 | (A) |
| ENT-007.move.5 | on_its_way | told | customer | outside: the app on the customer's phone reports that the message arrived | Owner and helper see the customer under They know with the time. |  | (A) |
| ENT-007.move.6 | on_its_way | not_reached | server | time: 10 minutes after message_sent_at, when the phone has reported nothing | The customer moves to the top of Who was told, and the line on Baking list, Morning list and My breads counts one more. For a closed day only the owner sees it. |  | (A) |
| ENT-007.move.7 | on_its_way | not_reached | server | time: at once, when no message can come: Changes to my order is off, the customer is signed in on no phone or is leaving, or the phone holds messages back | No message leaves. The customer stands on top of Who was told at once, and the line on the lists counts one more. Who will be told already said that this customer has to be called. The same holds for a customer who has become a helper and had switched the message off. |  | (A) |
| ENT-007.move.8 | not_reached | told | customer | outside: the app on the customer's phone reports the message after all | The customer moves to They know with the time, and the line on the lists counts one less. |  | (A) |
| ENT-007.move.9 | not_reached | called | owner or helper | SCR-019: Mark as called | Owner and helper see who called and when, and the line on the lists counts one less. Every notice in the customer's row is marked with it. The customer sees nothing of it. |  | (A) |

## ENT-008 ClosedPeriod (Closed day)

- **Means:** One stretch of days on which the bakery is closed, from the first to the last day. (A)
- **Whose:** Everybody reads the days and the few words, also without signing in. Only the owner adds a stretch and opens it again.
- **How many:** about 10 to 40 days a year
- **Screens:** SCR-001, SCR-007, SCR-011, SCR-018, SCR-019, SCR-020, SCR-021, SCR-022, SCR-023, SCR-024, SCR-025

| Field | Type | Means | Required | Limits | Formula | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  |  | server |  |  | (D: Every record needs one.) |
| `first_day` | date | the first closed day | yes | today until 12 noon, else tomorrow at the earliest; at most 12 months ahead |  | the owner, with Close these days |  | 2027-03-13 | (A) |
| `last_day` | date | the last closed day; the same as first_day for one day | yes | not before first_day; at most 12 months ahead; no day from first to last may lie in another stretch that was not opened again |  | the owner, with Close these days |  | 2027-03-14 | (A) |
| `reason_text` | text | a few words why, which customers read and which stand behind the message about the closed day; it may be missing | no | at most 100 characters |  | the owner, with Close these days |  | We are at a family party. | (D: No rule names a length; 100 characters are a few words and still fit in a message on the phone.) |
| `closed_at` | moment | when the owner closed these days | yes |  |  | the server, when the owner says yes; an order stays collected when its last touch before this moment was Collected, also when that touch arrives later | the owner | 2027-03-10T14:00:00Z | (A) |
| `cancelled_orders` | reference of Order (many) | the orders that were cancelled because of this closing | no | 0 or more |  | the server, when the owner says yes: every order for these days that still waits at that moment; an order goes from the list when a Collected touched before the closing arrives later and no later Take back comes with it | the owner | the orders of Anna and Paul for 13 March | (D: The number shown is the count of exactly these orders, also after the days are opened again.) |
| `cancelled_count` | whole number | how many orders were cancelled for it | yes | orders; 0 or more | count(cancelled_orders) | the server, together with cancelled_orders | the owner | 7 | (A) |
| `opened_again_at` | moment | when the owner opened these days again; missing while they are closed | no | not before closed_at |  | the server, when the owner touches Open again | the owner | 2027-03-11T08:00:00Z | (D: The record stays, because cancelled orders and notices point to it; only a stretch without this moment closes the bakery.) |

## ENT-009 BakeryDetails (Bakery details)

- **Means:** The details of the bakery; there is exactly one record in the whole app. (A)
- **Whose:** Everybody reads it, also without signing in. Only the owner changes it, all fields together with Save details.
- **How many:** one for the whole app
- **Screens:** SCR-001, SCR-003, SCR-007, SCR-009, SCR-013, SCR-014, SCR-015, SCR-016, SCR-018, SCR-020, SCR-021, SCR-022, SCR-023, SCR-026

| Field | Type | Means | Required | Limits | Written by | Seen by | Example | Origin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | id | number of the record | yes |  | server |  |  | (D: Every record needs one.) |
| `address` | text | where the bread is collected | no | at most 200 characters | the owner, with Save details; once ordering is possible it can be changed but not emptied |  | 12 Example Street, Exampletown | (O: until answered, Empty. The breads can be looked at, but no order can be sent, and customers read that ordering starts as soon as the bakery is ready. The bakery says that no address is written there yet.) |
| `phone_number` | phone number | the number that Call the bakery uses | no | with the country in front, at most 15 digits | the owner, with Save details; once ordering is possible it can be changed but not emptied |  | +15555550199 | (O: until answered, Empty. Call the bakery is there but grey, and a touch says that the bakery has not written down a number yet. No order can be sent.) |
| `currency` | text | the money of all prices on offer, as the three-letter code | no | exactly 3 capital letters, the code of a known money | the owner, by choosing from a list, with Save details; once ordering is possible it can be changed but not emptied; sent orders keep the money they had |  | EUR | (O: until answered, Empty. Prices stand there as amounts without a money, and no order can be sent.) |
| `currency_decimals` | whole number | how many decimals this money has; every amount in the app is a whole number in the smallest unit and is shown with these decimals | no | decimals; 0 to 4 | the server, worked out from currency when the details are saved |  | 2 | (O: until answered, 2 decimals are shown as long as no money is chosen.) |
| `monday_opens` | time | when the shop opens on Monday; missing when it is closed | no | only together with the closing time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 07:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `monday_closes` | time | when the shop closes on Monday; missing when it is closed | no | later than the opening time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 18:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `tuesday_opens` | time | when the shop opens on Tuesday; missing when it is closed | no | only together with the closing time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 07:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `tuesday_closes` | time | when the shop closes on Tuesday; missing when it is closed | no | later than the opening time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 18:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `wednesday_opens` | time | when the shop opens on Wednesday; missing when it is closed | no | only together with the closing time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 07:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `wednesday_closes` | time | when the shop closes on Wednesday; missing when it is closed | no | later than the opening time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 18:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `thursday_opens` | time | when the shop opens on Thursday; missing when it is closed | no | only together with the closing time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 07:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `thursday_closes` | time | when the shop closes on Thursday; missing when it is closed | no | later than the opening time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 18:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `friday_opens` | time | when the shop opens on Friday; missing when it is closed | no | only together with the closing time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 07:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `friday_closes` | time | when the shop closes on Friday; missing when it is closed | no | later than the opening time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 18:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `saturday_opens` | time | when the shop opens on Saturday; missing when it is closed | no | only together with the closing time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 07:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `saturday_closes` | time | when the shop closes on Saturday; missing when it is closed. When it is before 12 noon, customers read this time in place of noon | no | later than the opening time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 11:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `sunday_opens` | time | when the shop opens on Sunday; missing when it is closed | no | only together with the closing time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 07:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `sunday_closes` | time | when the shop closes on Sunday; missing when it is closed | no | later than the opening time of the same day | the owner, with Save details; at least 1 day keeps its hours once ordering is possible |  | 11:00 | (O: until answered, Not known yet; until then the day counts as closed.) |
| `ready_from` | time | from when in the morning ordered bread can be collected, the same on every day; it may stay empty for good | no | before 12 noon | the owner, with Save details; it can be emptied again |  | 07:00 | (O: until answered, Empty. Every order says “in the morning, until 12 noon”.) |
| `time_zone` | text | the time zone in which 8 in the evening, noon, midnight and every day of the bakery are meant | no | a name from the list of time zones of the world, at most 64 characters; never emptied once it is set | the server, taken from the owner's phone at the first Save details; the owner corrects it by choosing another one, which does not touch orders that are already being baked |  | Europe/Paris | (O: until answered, Empty until the first Save details; before that no order exists that needs it.) |
| `changed_at` | moment | when the details were saved last; missing until the first time | no |  | the server, with every Save details | the owner | 2027-02-01T08:30:00Z | (O: until answered, when the details were changed last) |
| `ready_for_orders_since` | moment | when address, phone number, money and the hours of at least 1 day were all there for the first time; as long as it is missing, no order can be sent | no |  | the server, at the Save details that completes them; it is never emptied, because from then on none of the four can be emptied |  | 2027-02-01T08:30:00Z | (D: Every screen with breads and the server ask the same question, and after this moment other rules hold for emptying a field.) |
