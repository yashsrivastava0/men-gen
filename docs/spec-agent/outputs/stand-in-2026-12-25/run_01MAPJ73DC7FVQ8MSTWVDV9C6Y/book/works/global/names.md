# Names

Written exactly like this in code. Nobody adds a name alone.

| Name | Kind | Belongs to | Means |
| --- | --- | --- | --- |
| `Order` | thing | ENT-001 | One customer's order of breads for one morning. |
| `Order.id` | field | ENT-001 | number of the record |
| `Order.state` | field | ENT-001 | the state it is in |
| `Order.customer` | field | ENT-001 | who ordered; the record of the person stays after the account is deleted, without name and number |
| `Order.bag_name` | field | ENT-001 | the name written on the bag; missing once the account is deleted, then “Deleted account” stands there |
| `Order.morning` | field | ENT-001 | the morning on which the bread is collected, as a day at the bakery |
| `Order.first_sent_at` | field | ENT-001 | when the order reached the server for the first time; the latest ones lose their loaves first when some are missing |
| `Order.last_changed_at` | field | ENT-001 | when a changed order reached the server last; missing as long as it was never changed |
| `Order.breads` | field | ENT-001 | the breads in the order, one row for each kind of bread |
| `Order.total` | field | ENT-001 | what the customer pays at the counter: every piece that is still in the order at its saved price |
| `Order.currency` | field | ENT-001 | the money in which this order is paid, as the three-letter code |
| `Order.send_key` | field | ENT-001 | the mark the phone gives to one touch on Send order; with it the phone can ask whether exactly this sending has arrived |
| `Order.collected_at` | field | ENT-001 | when the bread was handed over and paid; missing while it is not ticked off |
| `Order.collected_by` | field | ENT-001 | who handed it over: the owner or a helper; of two ticks one after the other the one touched first counts, not the one that arrived first |
| `Order.last_counter_touch_at` | field | ENT-001 | when Collected or Take back was touched last for this order, on any phone; missing as long as neither was. It decides whether the order is ticked off when touches arrive late or in another order |
| `Order.bread_missing_since` | field | ENT-001 | when loaves were struck from this order for the first time because a bread failed or was taken off; missing when nothing was struck |
| `Order.cancelled_by` | field | ENT-001 | who cancelled the order; missing while it is not cancelled |
| `Order.cancelled_at` | field | ENT-001 | when the order was cancelled; missing while it is not cancelled |
| `Order.cancelled_for` | field | ENT-001 | the closing of the bakery that cancelled this order; missing in every other case |
| `Order.ordered` | state | ENT-001 | The order has arrived and takes its loaves away from the others. The customer can change it, which keeps first_sent_at and sends Order confirmed again, or cancel it until 8 in the evening before the morning; a customer who has become a helper no longer can. Nobody can tick it off yet. |
| `Order.being_baked` | state | ENT-001 | Ordering has closed and the order waits for the customer. The customer can no longer change or cancel it. Owner or helper can tick it off on the day of the morning; a failed bread or a closed day can still change it. |
| `Order.collected` | state | ENT-001 | The bread was handed over and paid. A failed bread or a closed day no longer touches it, and nobody has to call about it. Until midnight of the same day the tick can be taken back, and of several touches the last one holds. After midnight only a touch made before it can still arrive and count. |
| `Order.not_collected` | state | ENT-001 | It is after 12 noon and nobody has collected the bread, so it may have been sold. Nobody owes anything. Until midnight it can still be ticked off. After midnight only a touch made before it can still arrive and count. |
| `Order.cancelled` | state | ENT-001 | The order no longer counts: its loaves are free and nothing is to be paid. It stands under Earlier and can no longer be changed; a new order is a new record. Only a Collected that was touched without internet before the bakery closed the day still turns it into collected. |
| `Order.failed` | state | ENT-001 | No loaf is left in the order, so there is nothing to hand over and nothing to pay. It can no longer be changed; as long as the morning can be ordered, the customer can send a new order, which is a new record. Only a Collected that was touched without internet before the report still turns it into collected. |
| `OrderLine` | thing | ENT-002 | One kind of bread inside one order, with its number, its name and its price as they were when the order was sent. |
| `OrderLine.id` | field | ENT-002 | number of the record |
| `OrderLine.order` | field | ENT-002 | the order this row belongs to |
| `OrderLine.bread` | field | ENT-002 | which bread; both lists count by it, also after the bread got another name |
| `OrderLine.bread_name` | field | ENT-002 | the name of the bread when the order was sent |
| `OrderLine.count` | field | ENT-002 | how many pieces of this bread are still in the order, sliced and whole together, without the missing ones |
| `OrderLine.sliced_count` | field | ENT-002 | how many of the pieces in count are sliced; the rest is whole |
| `OrderLine.price` | field | ENT-002 | the price for one piece when the order was sent |
| `OrderLine.line_total` | field | ENT-002 | the price for all pieces of this row that are still in the order |
| `OrderLine.missing_count` | field | ENT-002 | how many pieces were struck from this row because the bread failed or was taken off; they stand crossed out on the order |
| `OrderLine.missing_sliced_count` | field | ENT-002 | how many of the missing pieces were sliced |
| `Bread` | thing | ENT-003 | One kind of bread or roll that the bakery offers. |
| `Bread.id` | field | ENT-003 | number of the record |
| `Bread.state` | field | ENT-003 | the state it is in |
| `Bread.name` | field | ENT-003 | what the bread is called |
| `Bread.picture` | field | ENT-003 | a photo of the bread; when it is missing, the first letter of the name stands in its place |
| `Bread.contents` | field | ENT-003 | what is in the bread, as the owner typed it |
| `Bread.allergens` | field | ENT-003 | what somebody could be allergic to, as the owner typed it; when it is missing, customers read that the bakery has written nothing and that they should ask |
| `Bread.price` | field | ENT-003 | the price for one piece, sliced or whole |
| `Bread.baking_days` | field | ENT-003 | the days of the week on which it is baked |
| `Bread.most_per_morning` | field | ENT-003 | how many pieces of it can be baked for one morning |
| `Bread.can_be_sliced` | field | ENT-003 | whether customers can choose sliced for this bread |
| `Bread.on_offer_since` | field | ENT-003 | when the bread was saved for the first time |
| `Bread.removed_at` | field | ENT-003 | when the owner removed it; missing while it is on offer |
| `Bread.next_morning` | field | ENT-003 | the next morning on which this bread is baked and the bakery is open; missing when there is none within 12 months or the bread is removed |
| `Bread.on_offer` | state | ENT-003 | Customers can order it for its baking days. The owner can change it, take it off for one morning or remove it. |
| `Bread.removed` | state | ENT-003 | Nobody can order it, and customers no longer find it. Sent orders keep its name and price, and what is already being baked is still handed over. It does not come back; the owner adds it as a new bread. |
| `MorningBread` | thing | ENT-004 | One bread on one morning: how many are ordered, how many are still free and how many are missing. There is exactly one record for one bread and one morning. |
| `MorningBread.id` | field | ENT-004 | number of the record |
| `MorningBread.state` | field | ENT-004 | the state it is in |
| `MorningBread.bread` | field | ENT-004 | which bread |
| `MorningBread.morning` | field | ENT-004 | which morning, as a day at the bakery |
| `MorningBread.order_lines` | field | ENT-004 | the rows of this bread in all orders for this morning, without the cancelled orders; collected, not collected and failed orders are in it |
| `MorningBread.ordered_count` | field | ENT-004 | how many pieces are ordered and still to be handed over or already handed over, without the missing ones; the large number on the Baking list |
| `MorningBread.ordered_sliced_count` | field | ENT-004 | how many of the pieces in ordered_count are sliced; the rest is whole |
| `MorningBread.most` | field | ENT-004 | the most pieces of this bread for this morning |
| `MorningBread.free_count` | field | ENT-004 | how many pieces can still be ordered |
| `MorningBread.missing_count` | field | ENT-004 | how many pieces are missing because the bread failed or was taken off |
| `MorningBread.reported_by` | field | ENT-004 | who took the bread off or reported missing loaves last; missing when nobody did |
| `MorningBread.reported_at` | field | ENT-004 | when it was taken off or missing loaves were reported last; missing when nobody did |
| `MorningBread.can_be_ordered` | state | ENT-004 | Customers can order it for this morning as long as pieces are free. When the owner has taken this day of the week away from the bread or from the bakery, only customers who already have it can keep it, up to the number they sent. The server removes the record when the day is closed, or when ordering closes and nobody has ordered the bread, because then nothing is baked. |
| `MorningBread.sold_out` | state | ENT-004 | No piece is free. Nobody can add one; whoever has it in a sent order can take it away or go back up to their own number. |
| `MorningBread.taken_off` | state | ENT-004 | It is not baked for this morning, and all orders have lost it. Nobody can order it. The owner can offer it again until ordering closes, unless the bread itself was removed; after that it stays taken off. |
| `MorningBread.being_baked` | state | ENT-004 | Ordering has closed and at least one piece is ordered. The number no longer rises. Owner or helper can report missing loaves until 12 noon of the morning; when only some are missing, it stays in this state with a smaller number. |
| `MorningBread.failed` | state | ENT-004 | All pieces that still waited are missing. Nothing is baked or handed over any more, and nothing can be offered again for this morning. A late tick can still correct the numbers, not the state. |
| `Person` | thing | ENT-005 | One person with one phone number who uses the app as a customer, a helper or the owner. |
| `Person.id` | field | ENT-005 | number of the record |
| `Person.state` | field | ENT-005 | the state it is in |
| `Person.name` | field | ENT-005 | the name the person gave; it goes on the bag. Missing after the account is deleted |
| `Person.phone_number` | field | ENT-005 | the number confirmed last by code; the person signs in with it, and it stands wherever their number is shown, also at orders sent before. Missing after the account is deleted |
| `Person.role` | field | ENT-005 | whether the person is a customer, a helper or the owner; it decides what the server gives them |
| `Person.joined_at` | field | ENT-005 | since when the person is there: the first saved name, for a helper the first sign-in |
| `Person.order_confirmed_on` | field | ENT-005 | whether the message Order confirmed is switched on; for a helper it still counts for an order sent as a customer, until that morning is over |
| `Person.order_changes_on` | field | ENT-005 | whether the message Changes to my order is switched on; when it is off, the customer has to be called. For a helper it still counts for an order sent as a customer, until that morning is over |
| `Person.baking_list_ready_on` | field | ENT-005 | whether the message Baking list is ready is switched on; it counts only for owner and helper |
| `Person.signed_in_since` | field | ENT-005 | since when the person is signed in on a phone; missing when signed in on none |
| `Person.signed_in_phone` | field | ENT-005 | the mark of the one phone that is signed in; every other phone gets nothing more |
| `Person.message_address` | field | ENT-005 | the address under which messages reach the app on this phone |
| `Person.phone_lets_messages_through` | field | ENT-005 | whether the phone allows this app to show messages; missing until the app has reported it |
| `Person.delete_at` | field | ENT-005 | when the account of somebody who is leaving will be deleted; missing in every other state |
| `Person.deleted_at` | field | ENT-005 | when the account was deleted; missing before that |
| `Person.missed_count` | field | ENT-005 | how many orders of the last 90 days this customer did not collect; orders in which a bread was missing are left out. From 2 on the customer stands on the list Not collected |
| `Person.missed_orders` | field | ENT-005 | the orders of this person that read Not collected, whose morning lies at most 90 days back and in which no bread was missing |
| `Person.active` | state | ENT-005 | The person can sign in, and as a customer order, read their orders and get messages. A helper reads both lists as long as the access lasts. |
| `Person.leaving` | state | ENT-005 | The person is signed out and gets no messages. Name and number stay until 12 noon of the morning that is being baked, so that the bag finds its person. Signing in before that keeps the account. |
| `Person.deleted` | state | ENT-005 | Name and number are gone, and “Deleted account” stands where the name was. The record stays only so that old orders still count. The same number starts as a new person. |
| `HelperAccess` | thing | ENT-006 | One permission the owner gave to one phone number to use the bakery's lists as a helper. |
| `HelperAccess.id` | field | ENT-006 | number of the record |
| `HelperAccess.state` | field | ENT-006 | the state it is in |
| `HelperAccess.name` | field | ENT-006 | the name of the helper; missing after the helper has deleted the account, then “Former helper, has left” stands there |
| `HelperAccess.phone_number` | field | ENT-006 | the number that opens the lists; missing after the helper has deleted the account |
| `HelperAccess.person` | field | ENT-006 | the person who signed in with this access; missing until the first sign-in |
| `HelperAccess.added_at` | field | ENT-006 | when the owner added the helper; the text message goes out once at this moment |
| `HelperAccess.active_since` | field | ENT-006 | when the helper signed in for the first time with this access; missing as long as they have not, then the owner reads “has not signed in yet” |
| `HelperAccess.ended_at` | field | ENT-006 | when the access ended; missing before that |
| `HelperAccess.ended_by` | field | ENT-006 | who ended it: the owner took it away, or the helper deleted the account; missing before that |
| `HelperAccess.end_shown_at` | field | ENT-006 | when the former helper has seen the screen Access ended; missing until then |
| `HelperAccess.added` | state | ENT-006 | The number may open the lists, but nobody has signed in with it yet. It waits without an end. Whoever was signed in as a customer with this number is signed out at the next touch. The owner can take it away. It counts among the at most 5 helpers. |
| `HelperAccess.active` | state | ENT-006 | The helper reads both lists, ticks off orders, reports failed bread, calls customers and gets the message that the baking list is final, with the number of pieces and orders, but none about single orders. An order they sent as a customer stays as it was sent, and messages about it still come until that morning is over. The owner can take the access away at any time. It counts among the at most 5 helpers. |
| `HelperAccess.ended` | state | ENT-006 | The server gives this helper no list, no name and no number any more. What they ticked off and whom they told stays. Whoever still has an account is a customer again and signs in once more, because the number has changed sides. It does not count among the 5; adding the same number again makes a new record. |
| `Notice` | thing | ENT-007 | One customer who has to know that one order lost bread, either through one report about one bread or through one closing. |
| `Notice.id` | field | ENT-007 | number of the record |
| `Notice.state` | field | ENT-007 | the state it is in |
| `Notice.customer` | field | ENT-007 | the customer who has to know |
| `Notice.order` | field | ENT-007 | the order that lost bread |
| `Notice.what_happened` | field | ENT-007 | why the order lost bread; a bread that was removed for good counts as taken off |
| `Notice.bread` | field | ENT-007 | the bread that is missing; missing for a closed day, because the whole order is cancelled |
| `Notice.bread_name` | field | ENT-007 | the name of this bread as it stands in the order; missing for a closed day |
| `Notice.missing_count` | field | ENT-007 | how many pieces this report struck from this order; missing for a closed day |
| `Notice.missing_sliced_count` | field | ENT-007 | how many of the pieces in missing_count were sliced; missing for a closed day |
| `Notice.closed_period` | field | ENT-007 | the closing that cancelled the order; missing when a bread is the reason |
| `Notice.told_by` | field | ENT-007 | who touched Tell them now or closed the days |
| `Notice.told_at` | field | ENT-007 | when Tell them now or Close these days was touched |
| `Notice.message_sent_at` | field | ENT-007 | when the message left for the phone; missing when no message could be sent, and then somebody has to call at once |
| `Notice.arrived_at` | field | ENT-007 | when the app on the customer's phone reported that the message arrived; missing as long as it has not |
| `Notice.called_by` | field | ENT-007 | who called the customer and marked it; missing as long as nobody has |
| `Notice.called_at` | field | ENT-007 | when it was marked as called; missing as long as nobody has |
| `Notice.last_day` | field | ENT-007 | the last day this notice is about; at its end Who was told can no longer be opened |
| `Notice.still_to_call` | field | ENT-007 | whether somebody still has to call because of this notice; the line on top of the lists counts each customer with at least one yes once |
| `Notice.on_its_way` | state | ENT-007 | The message has left for the phone and has not been reported yet. Nobody has to call for now. |
| `Notice.told` | state | ENT-007 | The phone has reported that the message arrived. Nothing more has to be done; the number can still be called. |
| `Notice.not_reached` | state | ENT-007 | The customer has to be called. Owner or helper can call and then touch Mark as called. When the order is ticked off as collected, the account is deleted or last_day is over, nobody has to call any more, although the state stays; when Collected is taken back, somebody has to call again. |
| `Notice.called` | state | ENT-007 | Somebody has called and marked it, which cannot be taken back. The number can still be called. A message that arrives later changes nothing. |
| `ClosedPeriod` | thing | ENT-008 | One stretch of days on which the bakery is closed, from the first to the last day. |
| `ClosedPeriod.id` | field | ENT-008 | number of the record |
| `ClosedPeriod.first_day` | field | ENT-008 | the first closed day |
| `ClosedPeriod.last_day` | field | ENT-008 | the last closed day; the same as first_day for one day |
| `ClosedPeriod.reason_text` | field | ENT-008 | a few words why, which customers read and which stand behind the message about the closed day; it may be missing |
| `ClosedPeriod.closed_at` | field | ENT-008 | when the owner closed these days |
| `ClosedPeriod.cancelled_orders` | field | ENT-008 | the orders that were cancelled because of this closing |
| `ClosedPeriod.cancelled_count` | field | ENT-008 | how many orders were cancelled for it |
| `ClosedPeriod.opened_again_at` | field | ENT-008 | when the owner opened these days again; missing while they are closed |
| `BakeryDetails` | thing | ENT-009 | The details of the bakery; there is exactly one record in the whole app. |
| `BakeryDetails.id` | field | ENT-009 | number of the record |
| `BakeryDetails.address` | field | ENT-009 | where the bread is collected |
| `BakeryDetails.phone_number` | field | ENT-009 | the number that Call the bakery uses |
| `BakeryDetails.currency` | field | ENT-009 | the money of all prices on offer, as the three-letter code |
| `BakeryDetails.currency_decimals` | field | ENT-009 | how many decimals this money has; every amount in the app is a whole number in the smallest unit and is shown with these decimals |
| `BakeryDetails.monday_opens` | field | ENT-009 | when the shop opens on Monday; missing when it is closed |
| `BakeryDetails.monday_closes` | field | ENT-009 | when the shop closes on Monday; missing when it is closed |
| `BakeryDetails.tuesday_opens` | field | ENT-009 | when the shop opens on Tuesday; missing when it is closed |
| `BakeryDetails.tuesday_closes` | field | ENT-009 | when the shop closes on Tuesday; missing when it is closed |
| `BakeryDetails.wednesday_opens` | field | ENT-009 | when the shop opens on Wednesday; missing when it is closed |
| `BakeryDetails.wednesday_closes` | field | ENT-009 | when the shop closes on Wednesday; missing when it is closed |
| `BakeryDetails.thursday_opens` | field | ENT-009 | when the shop opens on Thursday; missing when it is closed |
| `BakeryDetails.thursday_closes` | field | ENT-009 | when the shop closes on Thursday; missing when it is closed |
| `BakeryDetails.friday_opens` | field | ENT-009 | when the shop opens on Friday; missing when it is closed |
| `BakeryDetails.friday_closes` | field | ENT-009 | when the shop closes on Friday; missing when it is closed |
| `BakeryDetails.saturday_opens` | field | ENT-009 | when the shop opens on Saturday; missing when it is closed |
| `BakeryDetails.saturday_closes` | field | ENT-009 | when the shop closes on Saturday; missing when it is closed. When it is before 12 noon, customers read this time in place of noon |
| `BakeryDetails.sunday_opens` | field | ENT-009 | when the shop opens on Sunday; missing when it is closed |
| `BakeryDetails.sunday_closes` | field | ENT-009 | when the shop closes on Sunday; missing when it is closed |
| `BakeryDetails.ready_from` | field | ENT-009 | from when in the morning ordered bread can be collected, the same on every day; it may stay empty for good |
| `BakeryDetails.time_zone` | field | ENT-009 | the time zone in which 8 in the evening, noon, midnight and every day of the bakery are meant |
| `BakeryDetails.changed_at` | field | ENT-009 | when the details were saved last; missing until the first time |
| `BakeryDetails.ready_for_orders_since` | field | ENT-009 | when address, phone number, money and the hours of at least 1 day were all there for the first time; as long as it is missing, no order can be sent |
| `bread_for_tomorrow` | route | SCR-001 | /breads |
| `one_bread` | route | SCR-002 | /breads/:bread_id |
| `one_bread.bread_id` | param | SCR-002 | The bread one wants to read about. |
| `check_my_order` | route | SCR-003 | /check-my-order |
| `my_phone_number` | route | SCR-004 | /phone-number |
| `type_the_code` | route | SCR-005 | /phone-number/code |
| `name_on_the_bag` | route | SCR-006 | /name-on-the-bag |
| `my_order` | route | SCR-007 | /orders/:order_id |
| `my_order.order_id` | param | SCR-007 | The customer's own order that is shown. |
| `my_orders` | route | SCR-008 | /orders |
| `me` | route | SCR-009 | /me |
| `my_name_and_phone_number` | route | SCR-010 | /me/name-and-phone-number |
| `messages_to_my_phone` | route | SCR-011 | /me/messages |
| `delete_my_account` | route | SCR-012 | /me/delete-account |
| `the_bakery` | route | SCR-013 | /bakery |
| `baking_list` | route | SCR-014 | /baking-list |
| `morning_list` | route | SCR-015 | /morning-list |
| `order_of_a_customer` | route | SCR-016 | /customer-orders/:order_id |
| `order_of_a_customer.order_id` | param | SCR-016 | The order of the customer who stands at the counter or is looked up. |
| `bread_failed` | route | SCR-017 | /bread-failed |
| `bread_failed.came_from` | param | SCR-017 | The route name of the screen where “A bread failed” was touched: baking_list or morning_list. SCR-017 writes it into missing_report. Without it baking_list counts. |
| `who_will_be_told` | route | SCR-018 | /who-will-be-told |
| `who_was_told` | route | SCR-019 | /who-was-told |
| `who_was_told.bread_id` | param | SCR-019 | Shows only who was told about this bread. Empty for everybody who still has to be called, and for a closing. |
| `who_was_told.morning` | param | SCR-019 | The morning for which this bread is missing. Always comes together with bread_id when the list is about one bread. |
| `who_was_told.closed_period_id` | param | SCR-019 | Shows only who was told about this closing. Only the owner; never together with morning. |
| `who_was_told.came_from` | param | SCR-019 | The route name of the screen that “Done” and back open: baking_list, morning_list, my_breads, bread_in_my_bakery (with bread_id) or closed_days. After SCR-018 it is came_from of missing_report. Without it baking_list counts. |
| `my_breads` | route | SCR-020 | /my-breads |
| `bread_in_my_bakery` | route | SCR-021 | /my-breads/:bread_id |
| `bread_in_my_bakery.bread_id` | param | SCR-021 | The bread the owner wants to see or change. |
| `change_bread` | route | SCR-022 | /change-bread |
| `change_bread.bread_id` | param | SCR-022 | The bread that is changed. Empty for a new bread. |
| `my_bakery` | route | SCR-023 | /my-bakery |
| `closed_days` | route | SCR-024 | /my-bakery/closed-days |
| `add_closed_days` | route | SCR-025 | /my-bakery/closed-days/add |
| `bakery_details` | route | SCR-026 | /my-bakery/details |
| `helpers` | route | SCR-027 | /my-bakery/helpers |
| `add_helper` | route | SCR-028 | /my-bakery/helpers/add |
| `not_collected` | route | SCR-029 | /not-collected |
| `access_ended` | route | SCR-030 | /access-ended |
| `me` | shared | SHD-01 | The person who is signed in on this phone. Empty when nobody is. It decides about rights, about the bottom row, and where the app opens: owner and helper on SCR-014, everybody else on SCR-001, and a customer or owner without a saved name on SCR-006 first. The server checks the rights again at every call. |
| `me.id` | shared field | SHD-01 | The person. Empty between the right code and the first saved name, because a person exists only once a name is saved. |
| `me.name` | shared field | SHD-01 | The name that stands on the bag. Empty until it is saved. |
| `me.role` | shared field | SHD-01 | customer, helper or owner. It alone decides which screens open and which bottom row stands there. |
| `me.phone_number` | shared field | SHD-01 | The number confirmed last, with the country in front. |
| `chosen_breads` | shared | SHD-02 | The breads somebody has chosen for a new order and not sent yet. They are kept for nobody at the bakery. SCR-001, SCR-002 and SCR-003 work on chosen_breads only while order_change is empty. |
| `chosen_breads.morning` | shared field | SHD-02 | The morning the breads are chosen for. |
| `chosen_breads.breads` | shared field | SHD-02 | One row for each chosen bread, in the words of an order line: bread, count, sliced_count, and price as the customer saw it last. Only whole pieces. |
| `chosen_breads.send_key` | shared field | SHD-02 | The send_id of this try, called send_key as in Order. Made at the first touch on Send order and used again for the same try. A new one is made only after the server said no. |
| `chosen_breads.tried_at` | shared field | SHD-02 | When Send order was touched, as long as no answer has come. While it is filled, the app asks the server about this send_key before anything can be changed. |
| `order_change` | shared | SHD-03 | The changed numbers of an order that was already sent. Until the change is sent, the sent order counts. While order_change is filled, SCR-001, SCR-002 and SCR-003 work on it and not on chosen_breads, and SCR-001 shows the morning of this order. |
| `order_change.order_id` | shared field | SHD-03 | The sent order that is being changed. When it is empty, no change is going on. |
| `order_change.morning` | shared field | SHD-03 | The morning of this order. SCR-001 shows it during the change. |
| `order_change.breads` | shared field | SHD-03 | One row for each bread with the changed numbers, in the words of an order line: bread, count, sliced_count, and price as the customer saw it last. |
| `order_change.started_at` | shared field | SHD-03 | When the change began. If the order was cancelled or lost loaves after this moment, the server does not take the change. |
| `order_change.send_key` | shared field | SHD-03 | The send_id of this try, called send_key as in Order. Made at the first touch on Send order; a new one only after the server said no. |
| `order_change.tried_at` | shared field | SHD-03 | When Send order was touched, as long as no answer has come. |
| `code_request` | shared | SHD-04 | The phone number that waits for its code, and why it is asked for. Without a reason it is an ordinary sign-in. |
| `code_request.phone_number` | shared field | SHD-04 | The number the code went to, with the country in front. |
| `code_request.reason` | shared field | SHD-04 | sign_in or change_number. Only “Change number” on SCR-010 writes change_number; empty means sign_in. |
| `code_request.next_code_at` | shared field | SHD-04 | From when on a new code can be sent to this number, as the server says it. |
| `code_request.typed_name` | shared field | SHD-04 | A name typed on SCR-010 before “Change number” and not saved. It stands in the field again afterwards and counts only with Save. |
| `missing_report` | shared | SHD-05 | A bread that is reported as missing and whose customers were not told yet: a failed bread, or one the owner takes off or removes. |
| `missing_report.kind` | shared field | SHD-05 | failed, taken_off or removed. The last two come only from the owner on SCR-021. |
| `missing_report.bread_id` | shared field | SHD-05 | The bread that is missing. |
| `missing_report.morning` | shared field | SHD-05 | The morning for which it is missing. |
| `missing_report.missing_count` | shared field | SHD-05 | How many loaves are missing. Empty for taken_off and removed: then it is all that are ordered. |
| `missing_report.came_from` | shared field | SHD-05 | The route name SCR-019 goes back to: baking_list or morning_list from SCR-017, bread_in_my_bakery for a bread taken off, my_breads for a removed one. |
| `missing_report.send_key` | shared field | SHD-05 | The send_id of this try. Made at the first touch on Tell them now; a new one when the list has changed and it has to be touched again. |
| `waiting_ticks` | shared | SHD-06 | Every touch on “Collected” and “Take back” that the server has not confirmed yet. It is a list in the order of touching; the fields are those of one row. The Morning list and the order show the last touch as if it already counted. |
| `waiting_ticks.order_id` | shared field | SHD-06 | The order that was ticked. |
| `waiting_ticks.tick` | shared field | SHD-06 | collected or taken_back. |
| `waiting_ticks.touched_at` | shared field | SHD-06 | When it was touched, by the time at the bakery. The tick counts from this moment; the server compares it with last_counter_touch_at of the order, and the later touch holds. |
| `waiting_ticks.send_key` | shared field | SHD-06 | The send_id of this touch. It stays the same each time the tick is sent again. |
| `breads_copy` | shared | SHD-07 | The breads and the details of the bakery as this phone loaded them last, for reading without internet. It holds only what everybody may see. |
| `breads_copy.breads` | shared field | SHD-07 | The breads on offer with name, picture, contents, allergens and price. |
| `breads_copy.morning` | shared field | SHD-07 | The morning that could be ordered when it was loaded. |
| `breads_copy.morning_breads` | shared field | SHD-07 | How each bread stands for this morning: can be ordered, sold out or taken off, and what is still free. |
| `breads_copy.breads_loaded_at` | shared field | SHD-07 | When breads and morning_breads were loaded. |
| `breads_copy.bakery_details` | shared field | SHD-07 | Address, phone number, money, hours and the hour from which bread is ready. |
| `breads_copy.bakery_details_loaded_at` | shared field | SHD-07 | When the details were loaded. |
| `orders_copy` | shared | SHD-08 | The customer's own orders as this phone loaded them last, for reading without internet. |
| `orders_copy.orders` | shared field | SHD-08 | The customer's own orders with their lines, coming ones and earlier ones. |
| `orders_copy.orders_loaded_at` | shared field | SHD-08 | When they were loaded. |
| `orders_copy.each_order_loaded_at` | shared field | SHD-08 | When each single order was loaded last, by the clock of the server: one moment for each order in orders, kept in the row of that order. It is the server_time of the answer that brought the order; when an answer has none, it is the time of the phone plus bakery_clock.seconds_ahead. My order shows it without internet. orders_loaded_at stays the moment of the whole list. |
| `orders_copy.cancel_tried_at` | shared field | SHD-08 | When the yes to cancelling an order was touched, by the time at the bakery, as long as the server has not said what became of it: one moment for each such order, kept with the id of the order, also when the order itself is not in orders yet. Missing for every other order. While it is there, the screens say of this order that it is not known yet whether it is cancelled. It is emptied when cancelOrder has answered, or when getMyOrder, asked after the touch, has said how the order stands. A list that listMyOrders loads meanwhile keeps it. |
| `lists_copy` | shared | SHD-09 | What the owner or the helper loaded last, for reading and calling without internet: Baking list, Morning list with its orders, who still has to be called, and for the owner My breads. The helper gets neither My breads nor anybody who was told about a closed day. |
| `lists_copy.baking_list` | shared field | SHD-09 | The rows of the Baking list, one for each bread of the morning. |
| `lists_copy.baking_list_loaded_at` | shared field | SHD-09 | When the Baking list was loaded. |
| `lists_copy.morning_list` | shared field | SHD-09 | The orders on the Morning list with name, number, lines and total. SCR-016 reads the same rows without internet. |
| `lists_copy.morning_list_loaded_at` | shared field | SHD-09 | When the Morning list was loaded. |
| `lists_copy.still_to_call` | shared field | SHD-09 | Everybody who still has to be called, with name and number. The line on top of SCR-014, SCR-015 and SCR-020 counts each customer in it once. |
| `lists_copy.still_to_call_loaded_at` | shared field | SHD-09 | When still_to_call was loaded. |
| `lists_copy.my_breads` | shared field | SHD-09 | The owner's breads and how they stand for the next morning. Always empty for a helper. |
| `lists_copy.my_breads_loaded_at` | shared field | SHD-09 | When my_breads was loaded. |
| `bakery_clock` | shared | SHD-10 | The time at the bakery, so that every screen closes, opens and names days at the same moment, also on a phone whose clock is wrong. |
| `bakery_clock.seconds_ahead` | shared field | SHD-10 | How many seconds the clock of the server is ahead of the clock of this phone; below 0 when it is behind. |
| `bakery_clock.time_zone` | shared field | SHD-10 | The time zone of the bakery, the same word as in BakeryDetails. |
| `arrival_note` | shared | SHD-11 | One sentence that the next screen says once on top, when a screen could not open or something ended, such as “The bakery no longer has this bread.” Every “opens and says so” goes this way. |
| `arrival_note.for_screen` | shared field | SHD-11 | The route name of the screen that says the sentence, such as bread_for_tomorrow. Every other screen leaves it alone. |
| `arrival_note.text` | shared field | SHD-11 | The whole sentence, ready to read. |
| `asked_for_messages` | shared | SHD-12 | Whether this phone was already asked if messages may come. A customer is asked on SCR-007 after the first sent order, owner and helper on SCR-014 at the first Baking list. It happens 1 time, whatever the answer was. |
| `asked_for_messages.asked_at` | shared field | SHD-12 | When the phone was asked. Empty as long as it was not. |
| `this_phone` | shared | SHD-13 | What the app knows about the phone it is on, whoever is signed in. It is made at the first opening and kept until the app is removed, also after signing out. |
| `this_phone.signed_in_phone` | shared field | SHD-13 | The mark of this phone. It goes into verifyCode and refreshSession as signed_in_phone. It is there also when nobody is signed in, it stays the same whoever signs in, and it says nothing about a person. |
| `session` | shared | SHD-14 | The sign-in of this phone at the server. It lies in the protected storage of the phone and is kept when the app is closed. Empty when nobody is signed in; it is emptied together with me. No screen shows anything of it. |
| `session.access_token` | shared field | SHD-14 | It goes with every call that needs a sign-in, as verifyCode or refreshSession brought it last. |
| `session.refresh_token` | shared field | SHD-14 | It goes into refreshSession. Each answer brings a new one, which takes the place of the old one together with access_token and valid_until. |
| `session.valid_until` | shared field | SHD-14 | Until when access_token works, by the clock of this phone. Shortly before it the app calls refreshSession. When it has passed, nobody is signed out; the app calls refreshSession first. |
| `checkOrder` | operation | OP-01 | One gets for a morning and some chosen breads what Check my order shows: names, today's prices, what can still be had of each, the total, and the order already sent for this morning. Nothing is stored and no loaf is kept. |
| `not_valid` | error | OP-01 | a value is missing or wrong; the answer says which |
| `sendOrder` | operation | OP-02 | A new order for this morning is stored as ordered, takes its loaves away from the others, a bread whose last loaf went with it is sold out, and Order confirmed goes to the customer's phone. |
| `ordering_closed` | error | OP-02 | It reached the bakery at 8 in the evening or later. Nothing is ordered. The screen says so at once and asks whether the breads are wanted for next_morning. |
| `not_enough_left` | error | OP-02 | At least one bread cannot be had in this number: sold out, taken off, removed or not baked that day. Nothing is taken, not even the other breads. The screen names bread and value that came with it, loads checkOrder for all rows and the new total, and Send order has to be touched again. |
| `price_changed` | error | OP-02 | The price of at least one bread is no longer the one the customer has seen. Nothing is taken. The screen names bread and value that came with it, loads checkOrder for all rows and the new total, and Send order has to be touched again. |
| `not_sliced_any_more` | error | OP-02 | A bread is ordered sliced but now comes only whole. Nothing is taken. The screen names bread and value that came with it, loads checkOrder for all rows and the new total, and Send order has to be touched again. |
| `name_missing` | error | OP-02 | The person has not saved a name yet, so nothing can stand on the bag. Nothing is taken; Name on the bag opens, and the breads stay chosen. |
| `bakery_closed` | error | OP-02 | The owner has closed this day in the meantime. Nothing is ordered. The screen says that the bakery is closed on that day and asks whether the breads are wanted for next_open_morning. |
| `not_this_morning` | error | OP-02 | An earlier morning can be ordered first, for example because the owner has opened a closed day again. Nothing is ordered. The screen names earlier_morning and asks whether the breads are wanted for it. |
| `bakery_not_ready` | error | OP-02 | Address, phone number, money or hours of the bakery are still missing. Nothing is ordered. The customer reads that ordering starts as soon as the bakery is ready. |
| `already_exists` | error | OP-02 | the same thing exists already |
| `not_allowed` | error | OP-02 | this person may not do this |
| `signed_out` | error | OP-02 | the person is not signed in any more |
| `changeOrder` | operation | OP-03 | The breads of a sent order are replaced by the new ones at today's prices, the order keeps the time of its first sending, loaves it gives back can be ordered by others, so a sold-out bread is there again, a bread whose last loaf it takes is sold out, and Order confirmed goes out once more. |
| `changed_meanwhile` | error | OP-03 | somebody else changed it after it was loaded |
| `not_found` | error | OP-03 | it does not exist any more |
| `getSending` | operation | OP-04 | One learns whether exactly this touch on Send order has reached the bakery and was taken. |
| `cancelOrder` | operation | OP-05 | The order is cancelled by the customer, its loaves are free for others, so a sold-out bread is there again, and nothing is to be paid. |
| `getMyOrder` | operation | OP-06 | The customer gets one of their orders with everything My order shows, and what can still be done with it. |
| `listMyOrders` | operation | OP-07 | The customer gets their orders of the last 12 months, the coming ones and the earlier ones, each with what My order needs to open without internet. |
| `getMessageSettings` | operation | OP-08 | One gets which messages are switched on for oneself: two switches for a customer, one for the owner and the helper. |
| `saveMessageSettings` | operation | OP-09 | One kind of message is switched on or off for the caller from this moment on, on every phone they sign in on later. |
| `getBakingList` | operation | OP-10 | Owner and helper get how much of each bread to bake for the morning that counts now, and how many customers still have to be called. |
| `listMorningOrders` | operation | OP-11 | Owner and helper get all orders of the morning that counts now, already in their groups, with everything needed to hand them over without internet. |
| `getCustomerOrder` | operation | OP-12 | Owner and helper get one order of a customer with everything the bag and the counter need, and whether it can be ticked off or taken back now. |
| `collectOrder` | operation | OP-13 | The whole order counts as handed over and paid from the moment of the touch, with the name of the person who touched first. |
| `too_early` | error | OP-13 | The morning of this order has not come yet. Nothing is ticked off; Collected can be used on the day itself. |
| `too_late` | error | OP-13 | The touch was made after midnight, when the day of this order was over. Nothing changes, the tick is dropped, and the screen shows the order as it stands. |
| `nothing_to_hand_over` | error | OP-13 | The order was cancelled or nothing was left of it before the touch was made. Nothing changes; the order moves to “Nothing to hand over” with its reason. |
| `takeBackOrder` | operation | OP-14 | The tick is taken away: before 12 noon the order waits again, from 12 noon on it is not collected. |
| `listWaitingBreads` | operation | OP-15 | Owner and helper get all ordered breads of the morning on the lists, with how many of each still wait, are collected or are already reported as missing. |
| `listMissedCustomers` | operation | OP-16 | The owner gets the customers who did not collect 2 orders or more within the last 90 days, the one with the most first. |
| `listBreads` | operation | OP-17 | One gets the morning that can be ordered now, until when, and every bread on offer with its price, its state for that morning and the caller's own sent number. |
| `order_not_open` | error | OP-17 | the bakery has cancelled this order, or nothing is left of it; My order opens and shows how it stands |
| `getBread` | operation | OP-18 | One gets everything a customer may know about one bread, and whether and how often this person can have it for the morning in question. |
| `previewMissingBread` | operation | OP-19 | One gets who would lose how many loaves, what is left of each order and the exact message texts; nothing is struck or sent yet. |
| `morning_over` | error | OP-19 | it is 12 noon or later on this morning; the orders of this morning are over |
| `tellCustomers` | operation | OP-20 | The missing loaves are struck from the orders, the totals fall, the bread is failed, taken off or removed, and everybody on the list gets the message once. |
| `already_reported` | error | OP-20 | the other phone has reported this bread since the list was loaded; nothing is struck or sent, and the answer says who it was, how many and when |
| `nothing_waits` | error | OP-20 | kind failed, and no loaf of this bread waits any more, because all are collected or already struck; nobody is told |
| `listMyBreads` | operation | OP-21 | The owner gets every bread on offer with how many are ordered of how many for the morning that can be ordered now, and how many customers still have to be called. |
| `getMyBread` | operation | OP-22 | The owner gets everything about one bread, how it stands for the morning that can be ordered now, and which of the two buttons for that morning works. |
| `takeBreadOff` | operation | OP-23 | A bread that nobody has ordered is not baked for the named morning, and nobody can order it for then any more. |
| `has_orders` | error | OP-23 | somebody has ordered this bread for a morning whose ordering is still open, perhaps just now; nothing has changed, Who will be told opens |
| `not_baked` | error | OP-23 | the bread is not baked on the morning on the button, because the day is closed or was taken away from the bread; nothing has changed |
| `offerBreadAgain` | operation | OP-24 | A bread that was taken off can be ordered again at once for the named morning; loaves struck before do not come back, and no message goes out. |
| `removeBread` | operation | OP-25 | A bread without waiting orders is removed for good: customers no longer find it, and what is already being baked is still handed over. |
| `saveBread` | operation | OP-26 | A new bread is on offer, or a bread on offer has its new values; both count for all customers at once, and orders already sent stay as they are. |
| `picture_not_usable` | error | OP-26 | the uploaded picture is no longer there or cannot be read; nothing is saved, the owner chooses it again or saves without it |
| `uploadFile` | operation | OP-27 | The chosen picture lies at the server and has an id; no bread changes before Save bread. |
| `requestCode` | operation | OP-28 | A message with a new 6-digit code goes to this number, and any code sent before no longer counts; one learns how long it is until the next one can be sent. |
| `too_many_tries` | error | OP-28 | too many tries in a short time; the answer says how long to wait |
| `verifyCode` | operation | OP-29 | The person is signed in on this phone and on no other; one learns the role and the name, so that the right screen opens. |
| `wrong_sign_in` | error | OP-29 | the code or the password is wrong or too old |
| `code_too_old` | error | OP-29 | the code is older than 10 minutes, a newer one was sent, or another phone has used it; Send a new code helps |
| `refreshSession` | operation | OP-30 | The phone gets a new access_token before the old one runs out, so nobody is ever signed out just because time has passed. |
| `signOut` | operation | OP-31 | This phone is signed out and gets no more messages; orders stay as they were sent, and a helper access stays active. |
| `getMe` | operation | OP-32 | One gets the own name, number and role, the own orders that still wait, and whether Access ended still has to be shown. |
| `signed_in_elsewhere` | error | OP-32 | the same number has signed in on another phone; the app says so once, forgets name, orders and lists, and shows the breads |
| `became_helper` | error | OP-32 | the owner has added this number as a helper since the sign-in; the field for the number opens with “You can now see the lists of the bakery. Please sign in once more.” |
| `saveMyName` | operation | OP-33 | The name is kept and counts at once for orders that can still be changed; with the first saved name the person exists. |
| `changeMyNumber` | operation | OP-34 | The new number counts from now on for signing in and at all orders; the old one is forgotten and free, and this phone stays signed in. |
| `number_taken` | error | OP-34 | the code is right, but the number belongs to another customer, a helper or the owner; the old number stays, and the person can type another one. Whose it is, is not said |
| `registerDevice` | operation | OP-35 | The server knows under which address messages reach this phone and whether the phone lets them through. |
| `deleteAccount` | operation | OP-36 | The account is deleted and the phone signed out; orders that can still be changed are cancelled. While an order is being baked, name and number stay until 12 noon of that morning. |
| `getMyBakery` | operation | OP-37 | The owner gets the address, the next closed days and the names of the helpers for the overview of the bakery. |
| `listHelpers` | operation | OP-38 | The owner gets every helper access with name, number, state and its day, and whether one more helper can be added. |
| `checkNewHelper` | operation | OP-39 | The owner learns before the question whether this name and number can be added and whether the number belongs to a customer; nothing is stored or sent. |
| `own_number` | error | OP-39 | the owner has typed their own number |
| `too_many_helpers` | error | OP-39 | 5 accesses are added or active; one has to be taken away first |
| `addHelper` | operation | OP-40 | The number may open the lists from now on, and one text message goes to it; a customer with this number is signed out at the next touch, and their sent order stays. |
| `endHelperAccess` | operation | OP-41 | From this moment the helper gets no list, no name and no number any more; what they ticked off and whom they told stays, and nobody gets a message. |
| `markAccessEndShown` | operation | OP-42 | The server keeps that this person has seen Access ended, so the screen never comes again for this end; the person stays signed in as a customer. |
| `listNotices` | operation | OP-43 | One gets the customers who had to be told about one bread, about one closing, or about everything that still needs a call, one row for each customer and already in the three groups. |
| `last_day_over` | error | OP-43 | The last day this is about is over, so the list can no longer be opened. Nobody has to call any more. The app goes back and says so once. |
| `markAsCalled` | operation | OP-44 | The notices of one row that still needed a call are marked as called, with the name of the caller and the time, and nobody has to call this customer about them any more. |
| `no_call_needed` | error | OP-44 | No notice of the row needs a call any more: the message arrived after all, the order was handed over, or the account was deleted. Nothing is marked; the list loads anew and shows the row under “They know” with the reason. |
| `reportMessageArrived` | operation | OP-45 | The app on the customer's phone reports that the message about this notice has arrived, and the customer counts as told. |
| `listClosedPeriods` | operation | OP-46 | The owner gets every closing whose last day is not over, with the number of cancelled orders and how many of these customers know it, and between which days a new one can lie. |
| `checkClosing` | operation | OP-47 | The owner gets what closing the chosen days would do now: how many orders still wait, how many are already collected, and whether bread is already being baked. Nothing is closed. |
| `already_closed` | error | OP-47 | A chosen day is closed already, or first and last day reach across a closing. The screen says “These days are already closed. Choose days before or after them.” |
| `today_over` | error | OP-47 | Today is chosen and it is 12 noon or later at the bakery. Today can no longer be closed; the owner chooses from tomorrow on. |
| `closeDays` | operation | OP-48 | The days are closed at once: nobody can order for them, every order that still waits is cancelled, its loaves are free, and each of these customers gets one notice and one message. |
| `orders_waiting` | error | OP-48 | Orders wait for these days and cancel_confirmed is no, for example because the first one arrived a moment ago. Nothing is closed. The screen names the number that came with it and asks for yes or no; yes sends again with cancel_confirmed. |
| `already_baking` | error | OP-48 | Ordering for a chosen day is over and baking_confirmed is no, for example because it has just become 8 in the evening. Nothing is closed. The screen asks whether to close all the same; yes sends again with baking_confirmed. |
| `openAgain` | operation | OP-49 | The days that are left of this closing are open again and their breads can be ordered while the ordering time runs; cancelled orders stay cancelled. |
| `ordering_over` | error | OP-49 | Ordering for a morning of this closing is over and ordering_over_confirmed is no. Nothing is opened. The screen names the morning, says that the cancelled orders do not come back and nobody can order anew, and asks; yes sends again with ordering_over_confirmed. |
| `getBakeryDetails` | operation | OP-50 | One gets the details of the bakery as they were saved last, and worked out for today: whether it is open, the next open day and until when bread waits. |
| `getMyPickup` | operation | OP-51 | One gets the caller's own order that matters on The bakery: the one for this morning, else the next one that is still coming. |
| `saveBakeryDetails` | operation | OP-52 | All details are saved together and count for everybody from now on, days that now have hours can be ordered, and the answer names what is still missing and which old details were kept. |
| `day_has_orders` | error | OP-52 | A day of the week loses its hours, sent orders still wait for its next morning, and orders_stay_confirmed is no. Nothing is saved. The screen names day and number from waiting_mornings and asks; after yes it sends again with orders_stay_confirmed, after no the hours can be corrected. |
| `prices_keep_numbers` | error | OP-52 | The money changes, breads already have prices, and prices_keep_confirmed is no. Nothing is saved. The screen says that the prices keep their numbers and asks; yes sends again with prices_keep_confirmed, no brings the old money back into the field. |
| `PlaceBar` | component | CMP-01 | Brings one with one touch to each main place and shows in which of them one is. |
| `PageTop` | component | CMP-02 | Says where one is and for which morning, and leads back. |
| `HowItStands` | component | CMP-03 | Says as the largest thing on the page how it stands with the order, the bread or the bakery, and what one has to do. |
| `BreadToOrder` | component | CMP-04 | Shows a customer one bread with its price and lets them say how many they want. |
| `BreadOnOffer` | component | CMP-05 | Shows the owner how one bread stands for the next morning, as customers see it and with the number ordered. |
| `BreadPicture` | component | CMP-06 | Lets one recognise a bread at a glance. |
| `HowMany` | component | CMP-07 | Raises or lowers a number by one and shows it large. |
| `OrderStrip` | component | CMP-08 | Keeps in sight how much is chosen and what it costs, and leads on to the check. |
| `AboutBread` | component | CMP-09 | Says what is in a bread and when it is baked, and says openly what the bakery has not said. |
| `BagContents` | component | CMP-10 | Shows line by line what is in one order and at the end what it costs. |
| `EitherOr` | component | CMP-11 | Lets one choose between exactly two things and always shows both words. |
| `MyOrderRow` | component | CMP-12 | Shows a customer one of their orders, so that they see at once what comes next. |
| `BagRow` | component | CMP-13 | Lets the helper find the bag of the person in front of them and tick it off with one touch. |
| `BakeRow` | component | CMP-14 | Tells the baker how many of one bread to bake. |
| `FailedBread` | component | CMP-15 | Lets the bakery say of one bread that it failed and how many are missing. |
| `ToldRow` | component | CMP-16 | Shows for one customer what they lose and whether they know it, and what is left to do. |
| `StillToCall` | component | CMP-17 | Makes sure the bakery does not forget a customer who does not know the bad news. |
| `LastLoaded` | component | CMP-18 | Says that what one sees may be old, from when it is, and lets one load again. |
| `Notice` | component | CMP-19 | Tells one something about this page that changes what one does next, and stays as long as it is true. |
| `TouchAnswer` | component | CMP-20 | Says what came of the last touch when it did not do what one expected. |
| `MainButton` | component | CMP-21 | Does the one thing the page is for and stands only once on it. |
| `SideButton` | component | CMP-22 | Offers what else one can do here without competing with the main button. |
| `CallButton` | component | CMP-23 | Brings one with one touch to a call with the bakery or with a customer. |
| `QuestionSheet` | component | CMP-24 | Asks before something happens that cannot simply be undone, and does nothing without a clear answer. |
| `TextEntry` | component | CMP-25 | Takes in what one types and says at the same spot what is wrong with it. |
| `OpeningHours` | component | CMP-26 | Shows for each day of the week when the bakery is open, and lets the owner set it there. |
| `ClosingCalendar` | component | CMP-27 | Lets the owner choose the closed days by touching the first and the last one, and shows which are closed already. |
| `GroupHeading` | component | CMP-28 | Separates the entries of a list by what they mean, so that one can skip a whole group. |
| `LeadRow` | component | CMP-29 | Leads from Me or My bakery to one of its pages and already says the most important thing from there. |
| `EmptyPlace` | component | CMP-30 | Says in place of a list why nothing stands there and what one can do about it. |
| `CountryChoice` | component | CMP-31 | Shows code and name of the country in front of a number and lets one pick another from about 240 by its first letters. States: known, code alone, empty, touched, locked while sending, list open, no country with these letters. |
| `TimeLeftClock` | component | CMP-32 | A round clock that shows by the clock of the bakery how long something is still possible: the hands at now, the piece up to the last hour filled, only the hours that count written. A screen reader passes over it, the sentence beside it says the same. |
| `SCR-001.order_for_day` | action | SCR-001 | Order for {day} |
| `SCR-001.plus` | action | SCR-001 | Plus |
| `SCR-001.minus` | action | SCR-001 | Minus |
| `SCR-001.open_bread` | action | SCR-001 | {name} |
| `SCR-001.sign_in` | action | SCR-001 | Sign in |
| `SCR-001.try_again` | action | SCR-001 | Try again |
| `SCR-001.cancel_yes` | action | SCR-001 | Yes, cancel the order |
| `SCR-001.cancel_no` | action | SCR-001 | No, keep the order |
| `SCR-002.add_to_my_order` | action | SCR-002 | Add to my order |
| `SCR-003.send_order` | action | SCR-003 | Send order |
| `SCR-003.send_in_place` | action | SCR-003 | Send order |
| `SCR-003.send_change` | action | SCR-003 | Send order |
| `SCR-003.sign_in_to_order` | action | SCR-003 | Sign in to order |
| `SCR-003.yes_next_morning` | action | SCR-003 | Yes, for {next_day} |
| `SCR-003.no_next_morning` | action | SCR-003 | No |
| `SCR-004.send_code` | action | SCR-004 | Send code |
| `SCR-005.confirm_sign_in` | action | SCR-005 | Confirm |
| `SCR-005.confirm_new_number` | action | SCR-005 | Confirm |
| `SCR-005.send_new_code` | action | SCR-005 | Send a new code |
| `SCR-006.save_name` | action | SCR-006 | Save name |
| `SCR-006.go_back` | action | SCR-006 | Back |
| `SCR-007.change_order` | action | SCR-007 | Change order |
| `SCR-007.cancel_order` | action | SCR-007 | Cancel order |
| `SCR-007.order_bread` | action | SCR-007 | Order bread |
| `SCR-007.call_bakery` | action | SCR-007 | Call the bakery |
| `SCR-007.where_to_collect` | action | SCR-007 | Where to collect |
