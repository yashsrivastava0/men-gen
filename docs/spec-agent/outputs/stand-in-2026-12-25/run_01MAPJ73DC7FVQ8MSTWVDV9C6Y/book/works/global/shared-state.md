# Shared state: what the phone remembers between screens

## `me` (SHD-01) (A)

- **Means:** The person who is signed in on this phone. Empty when nobody is. It decides about rights, about the bottom row, and where the app opens: owner and helper on SCR-014, everybody else on SCR-001, and a customer or owner without a saved name on SCR-006 first. The server checks the rights again at every call.
- **Kept:** On this phone also when the app is closed, without any time limit, until signing out.
- **Written by:** SCR-005, SCR-006, SCR-009, SCR-010, SCR-012, SCR-023, SCR-030
- **Read by:** SCR-001, SCR-002, SCR-003, SCR-004, SCR-005, SCR-006, SCR-007, SCR-008, SCR-009, SCR-010, SCR-011, SCR-012, SCR-013, SCR-014, SCR-015, SCR-016, SCR-017, SCR-018, SCR-019, SCR-020, SCR-021, SCR-022, SCR-023, SCR-024, SCR-025, SCR-026, SCR-027, SCR-028, SCR-029, SCR-030
- **Emptied when:** “Sign out” on SCR-009 or SCR-023; going back from SCR-006 without a saved name; “Delete for good” on SCR-012; the server says that the same number has signed in on another phone; the server says that the number has changed sides between customer and helper; the server says that the helper's access has ended
- **Loads again after:** after Confirm on SCR-005: me is loaded, then the screen that fits opens; after Save name on SCR-006 or Save on SCR-010: me, and orders_copy because an order that can still be changed takes the new name; after the app comes back to the front: me, to see whether this phone is still signed in and in which role

| Field | Type | Means |
| --- | --- | --- |
| `id` | id | The person. Empty between the right code and the first saved name, because a person exists only once a name is saved. |
| `name` | text | The name that stands on the bag. Empty until it is saved. |
| `role` | choice | customer, helper or owner. It alone decides which screens open and which bottom row stands there. |
| `phone_number` | phone_number | The number confirmed last, with the country in front. |

## `chosen_breads` (SHD-02) (A)

- **Means:** The breads somebody has chosen for a new order and not sent yet. They are kept for nobody at the bakery. SCR-001, SCR-002 and SCR-003 work on chosen_breads only while order_change is empty.
- **Kept:** On this phone also when the app is closed, and while signing in.
- **Written by:** SCR-001, SCR-002, SCR-003
- **Read by:** SCR-001, SCR-002, SCR-003, SCR-005, SCR-006
- **Emptied when:** the server says that the order has arrived; every number is back at none; the customer says no to having the breads on the next morning; the owner or a helper signs in; signing out, deleting the account, or the same number signs in on another phone
- **Loads again after:** after SCR-001 opens or the app comes back to the front: prices and what is still free; the chosen numbers stay; after ordering has closed or the day was closed, on SCR-001: morning becomes the next one that can be ordered, and what is not baked or sold out then is marked; after ordering has closed or the day was closed, on SCR-003: morning changes only after the customer says yes; after the server says no to Send order: prices, what is still free and the total; the rest of the choice stays

| Field | Type | Means |
| --- | --- | --- |
| `morning` | date | The morning the breads are chosen for. |
| `breads` | list (many) | One row for each chosen bread, in the words of an order line: bread, count, sliced_count, and price as the customer saw it last. Only whole pieces. |
| `send_key` | id | The send_id of this try, called send_key as in Order. Made at the first touch on Send order and used again for the same try. A new one is made only after the server said no. |
| `tried_at` | moment | When Send order was touched, as long as no answer has come. While it is filled, the app asks the server about this send_key before anything can be changed. |

## `order_change` (SHD-03) (D: A change lives much shorter than a new choice and can stand beside it for another morning, so the two must not share one place.)

- **Means:** The changed numbers of an order that was already sent. Until the change is sent, the sent order counts. While order_change is filled, SCR-001, SCR-002 and SCR-003 work on it and not on chosen_breads, and SCR-001 shows the morning of this order.
- **Kept:** Until the app is closed or was out of sight for more than 10 minutes.
- **Written by:** SCR-001, SCR-002, SCR-003, SCR-007, SCR-008
- **Read by:** SCR-001, SCR-002, SCR-003, SCR-007
- **Emptied when:** the server says that the change has arrived; ordering for this morning closes; the app was closed or out of sight for more than 10 minutes; the order was cancelled, failed or lost loaves in the meantime; “Order bread” is touched on SCR-007 or SCR-008 while the change is for another morning than the next one that can be ordered; signing out
- **Loads again after:** after Change order on SCR-007: it goes on with order_change when that already holds this order, otherwise it is filled with what is left of the order at the bakery; after Plus or Minus on SCR-001, or Add to my order on SCR-002, when an order was already sent for the morning shown: order_change is filled with that order first; after the change was dropped: the order as it stands at the bakery

| Field | Type | Means |
| --- | --- | --- |
| `order_id` | reference | The sent order that is being changed. When it is empty, no change is going on. |
| `morning` | date | The morning of this order. SCR-001 shows it during the change. |
| `breads` | list (many) | One row for each bread with the changed numbers, in the words of an order line: bread, count, sliced_count, and price as the customer saw it last. |
| `started_at` | moment | When the change began. If the order was cancelled or lost loaves after this moment, the server does not take the change. |
| `send_key` | id | The send_id of this try, called send_key as in Order. Made at the first touch on Send order; a new one only after the server said no. |
| `tried_at` | moment | When Send order was touched, as long as no answer has come. |

## `code_request` (SHD-04) (A)

- **Means:** The phone number that waits for its code, and why it is asked for. Without a reason it is an ordinary sign-in.
- **Kept:** On this phone also when the app is closed, because people leave the app to read the code, until the code was used or no longer counts.
- **Written by:** SCR-004, SCR-005, SCR-010
- **Read by:** SCR-004, SCR-005, SCR-010
- **Emptied when:** the right code was confirmed; typed_name alone stays until SCR-010 is saved or left; the server says that the code no longer counts; SCR-004 is left by going back; typed_name alone stays until SCR-010 is saved or left; signing out
- **Loads again after:** after Send code or Send a new code: next_code_at; after Confirm without an answer: the app asks the server again with the same number and the same code

| Field | Type | Means |
| --- | --- | --- |
| `phone_number` | phone_number | The number the code went to, with the country in front. |
| `reason` | choice | sign_in or change_number. Only “Change number” on SCR-010 writes change_number; empty means sign_in. |
| `next_code_at` | moment | From when on a new code can be sent to this number, as the server says it. |
| `typed_name` | text | A name typed on SCR-010 before “Change number” and not saved. It stands in the field again afterwards and counts only with Save. |

## `missing_report` (SHD-05) (A)

- **Means:** A bread that is reported as missing and whose customers were not told yet: a failed bread, or one the owner takes off or removes.
- **Kept:** Until the app is closed.
- **Written by:** SCR-017, SCR-018, SCR-021
- **Read by:** SCR-017, SCR-018
- **Emptied when:** the server says that “Tell them now” has arrived; going back from SCR-017, or from SCR-018 to SCR-021; 12 noon of the morning it is about; signing out or the end of the helper's access
- **Loads again after:** after an order is sent, changed, cancelled or collected while SCR-018 is open: the list of those who will be told, and Tell them now has to be touched again; after Tell them now: lists_copy, and SCR-019 opens with bread_id, morning and came_from

| Field | Type | Means |
| --- | --- | --- |
| `kind` | choice | failed, taken_off or removed. The last two come only from the owner on SCR-021. |
| `bread_id` | reference | The bread that is missing. |
| `morning` | date | The morning for which it is missing. |
| `missing_count` | whole_number | How many loaves are missing. Empty for taken_off and removed: then it is all that are ordered. |
| `came_from` | choice | The route name SCR-019 goes back to: baking_list or morning_list from SCR-017, bread_in_my_bakery for a bread taken off, my_breads for a removed one. |
| `send_key` | id | The send_id of this try. Made at the first touch on Tell them now; a new one when the list has changed and it has to be touched again. |

## `waiting_ticks` (SHD-06) (D: Signing out leaves nothing on the phone, so ticks that still wait would be lost if signing out did not send them first.)

- **Means:** Every touch on “Collected” and “Take back” that the server has not confirmed yet. It is a list in the order of touching; the fields are those of one row. The Morning list and the order show the last touch as if it already counted.
- **Kept:** On this phone also when the app is closed, until the server has confirmed each touch.
- **Written by:** SCR-015, SCR-016
- **Read by:** SCR-009, SCR-015, SCR-016, SCR-023
- **Emptied when:** the server has confirmed the touch; only this row goes; “Sign out”, after the ticks were sent; without internet SCR-009 or SCR-023 stays open and says that ticks still wait; the access has ended or the number signed in on another phone, after the ticks touched before that were sent; later ones are dropped
- **Loads again after:** after the connection is back: the ticks are sent in the order of touching, then Morning list and the open order load again; after the server says that a touch from the other phone holds: this order, with who ticked it and when

| Field | Type | Means |
| --- | --- | --- |
| `order_id` | reference | The order that was ticked. |
| `tick` | choice | collected or taken_back. |
| `touched_at` | moment | When it was touched, by the time at the bakery. The tick counts from this moment; the server compares it with last_counter_touch_at of the order, and the later touch holds. |
| `send_key` | id | The send_id of this touch. It stays the same each time the tick is sent again. |

## `breads_copy` (SHD-07) (A)

- **Means:** The breads and the details of the bakery as this phone loaded them last, for reading without internet. It holds only what everybody may see.
- **Kept:** On this phone also when the app is closed, and after signing out.
- **Written by:** SCR-001, SCR-002, SCR-007, SCR-013
- **Read by:** SCR-001, SCR-002, SCR-003, SCR-007, SCR-008, SCR-013
- **Emptied when:** the next loading takes its place; the app is removed from the phone
- **Loads again after:** after a screen with breads opens or the app comes back to the front: breads and morning_breads; after an order was sent, changed or cancelled: morning_breads; after ordering has closed: morning and morning_breads for the next morning that can be ordered; after SCR-007 or SCR-013 opens: bakery_details

| Field | Type | Means |
| --- | --- | --- |
| `breads` | list (many) | The breads on offer with name, picture, contents, allergens and price. |
| `morning` | date | The morning that could be ordered when it was loaded. |
| `morning_breads` | list (many) | How each bread stands for this morning: can be ordered, sold out or taken off, and what is still free. |
| `breads_loaded_at` | moment | When breads and morning_breads were loaded. |
| `bakery_details` | reference | Address, phone number, money, hours and the hour from which bread is ready. |
| `bakery_details_loaded_at` | moment | When the details were loaded. |

## `orders_copy` (SHD-08) (A)

- **Means:** The customer's own orders as this phone loaded them last, for reading without internet.
- **Kept:** On this phone also when the app is closed, until signing out.
- **Written by:** SCR-001, SCR-003, SCR-007, SCR-008
- **Read by:** SCR-001, SCR-002, SCR-007, SCR-008
- **Emptied when:** signing out; deleting the account; the same number signs in on another phone; the number changes sides between customer and helper
- **Loads again after:** after an order was sent, changed or cancelled: this order and the list of orders; after a message about an order was touched: this order; while SCR-007 is open: this order, within 10 seconds

| Field | Type | Means |
| --- | --- | --- |
| `orders` | list (many) | The customer's own orders with their lines, coming ones and earlier ones. |
| `orders_loaded_at` | moment | When they were loaded. |
| `each_order_loaded_at` | moment (many) | When each single order was loaded last, by the clock of the server: one moment for each order in orders, kept in the row of that order. It is the server_time of the answer that brought the order; when an answer has none, it is the time of the phone plus bakery_clock.seconds_ahead. My order shows it without internet. orders_loaded_at stays the moment of the whole list. |
| `cancel_tried_at` | moment (many) | When the yes to cancelling an order was touched, by the time at the bakery, as long as the server has not said what became of it: one moment for each such order, kept with the id of the order, also when the order itself is not in orders yet. Missing for every other order. While it is there, the screens say of this order that it is not known yet whether it is cancelled. It is emptied when cancelOrder has answered, or when getMyOrder, asked after the touch, has said how the order stands. A list that listMyOrders loads meanwhile keeps it. |

## `lists_copy` (SHD-09) (D: Calling has to work without internet, so the numbers of those who still have to be called are kept with the two lists.)

- **Means:** What the owner or the helper loaded last, for reading and calling without internet: Baking list, Morning list with its orders, who still has to be called, and for the owner My breads. The helper gets neither My breads nor anybody who was told about a closed day.
- **Kept:** On this phone also when the app is closed, until signing out.
- **Written by:** SCR-014, SCR-015, SCR-016, SCR-019, SCR-020, SCR-021
- **Read by:** SCR-014, SCR-015, SCR-016, SCR-019, SCR-020, SCR-021
- **Emptied when:** signing out; the server says that the access has ended, before anything else is shown; the same number signs in on another phone
- **Loads again after:** while SCR-014, SCR-015 or SCR-016 is open: what stands on it, within 10 seconds; after 12 noon and after midnight: baking_list and morning_list, because they show other orders then; after Tell them now, Close these days or Mark as called: still_to_call, baking_list and morning_list; after Save bread, Take off, Offer again or Remove bread: my_breads

| Field | Type | Means |
| --- | --- | --- |
| `baking_list` | list (many) | The rows of the Baking list, one for each bread of the morning. |
| `baking_list_loaded_at` | moment | When the Baking list was loaded. |
| `morning_list` | list (many) | The orders on the Morning list with name, number, lines and total. SCR-016 reads the same rows without internet. |
| `morning_list_loaded_at` | moment | When the Morning list was loaded. |
| `still_to_call` | list (many) | Everybody who still has to be called, with name and number. The line on top of SCR-014, SCR-015 and SCR-020 counts each customer in it once. |
| `still_to_call_loaded_at` | moment | When still_to_call was loaded. |
| `my_breads` | list (many) | The owner's breads and how they stand for the next morning. Always empty for a helper. |
| `my_breads_loaded_at` | moment | When my_breads was loaded. |

## `bakery_clock` (SHD-10) (D: The time at the bakery counts for everything, and ticks made without internet need the right moment too.)

- **Means:** The time at the bakery, so that every screen closes, opens and names days at the same moment, also on a phone whose clock is wrong.
- **Kept:** On this phone also when the app is closed.
- **Written by:** SCR-001, SCR-003, SCR-007, SCR-008, SCR-013, SCR-014, SCR-015, SCR-016, SCR-020, SCR-026
- **Read by:** SCR-001, SCR-002, SCR-003, SCR-004, SCR-005, SCR-007, SCR-008, SCR-013, SCR-014, SCR-015, SCR-016, SCR-017, SCR-018, SCR-019, SCR-020, SCR-021, SCR-024, SCR-025
- **Emptied when:** the app is removed from the phone
- **Loads again after:** after every answer of the server: seconds_ahead; after Save details on SCR-026: time_zone

| Field | Type | Means |
| --- | --- | --- |
| `seconds_ahead` | whole_number | How many seconds the clock of the server is ahead of the clock of this phone; below 0 when it is behind. |
| `time_zone` | text | The time zone of the bakery, the same word as in BakeryDetails. |

## `arrival_note` (SHD-11) (D: One screen finds out what is wrong and another one has to say it, so the sentence needs one agreed way.)

- **Means:** One sentence that the next screen says once on top, when a screen could not open or something ended, such as “The bakery no longer has this bread.” Every “opens and says so” goes this way.
- **Kept:** Until the screen it is for has shown it and is left, or until the app is closed. The sentence about another phone waits until it was shown.
- **Written by:** SCR-002, SCR-003, SCR-007, SCR-016, SCR-017, SCR-019, SCR-021, SCR-022, SCR-028
- **Read by:** SCR-001, SCR-004, SCR-007, SCR-008, SCR-014, SCR-015, SCR-020, SCR-021, SCR-024, SCR-027
- **Emptied when:** the screen it is for was left; another sentence takes its place; signing out; a sentence about why somebody was signed out is written after that

| Field | Type | Means |
| --- | --- | --- |
| `for_screen` | text | The route name of the screen that says the sentence, such as bread_for_tomorrow. Every other screen leaves it alone. |
| `text` | text | The whole sentence, ready to read. |

## `asked_for_messages` (SHD-12) (A)

- **Means:** Whether this phone was already asked if messages may come. A customer is asked on SCR-007 after the first sent order, owner and helper on SCR-014 at the first Baking list. It happens 1 time, whatever the answer was.
- **Kept:** On this phone also when the app is closed, and after signing out.
- **Written by:** SCR-007, SCR-014
- **Read by:** SCR-007, SCR-014
- **Emptied when:** the app is removed from the phone
- **Loads again after:** after the answer: the server hears whether this phone lets messages through, and hears it again at every opening of the app

| Field | Type | Means |
| --- | --- | --- |
| `asked_at` | moment | When the phone was asked. Empty as long as it was not. |

## `this_phone` (SHD-13) (A)

- **Means:** What the app knows about the phone it is on, whoever is signed in. It is made at the first opening and kept until the app is removed, also after signing out.
- **Kept:** On this phone also when the app is closed, and after signing out, until the app is removed. It is made once and never anew at a later start.
- **Read by:** SCR-005
- **Emptied when:** the app is removed from the phone

| Field | Type | Means |
| --- | --- | --- |
| `signed_in_phone` | id | The mark of this phone. It goes into verifyCode and refreshSession as signed_in_phone. It is there also when nobody is signed in, it stays the same whoever signs in, and it says nothing about a person. |

## `session` (SHD-14) (A)

- **Means:** The sign-in of this phone at the server. It lies in the protected storage of the phone and is kept when the app is closed. Empty when nobody is signed in; it is emptied together with me. No screen shows anything of it.
- **Kept:** On this phone also when the app is closed, without any time limit, as long as me is filled. When valid_until has passed, it stays too, and refreshSession renews it.
- **Emptied when:** signing out, together with me: “Sign out” on SCR-009 or SCR-023, going back from SCR-006 without a saved name, or “Delete for good” on SCR-012; the server says that the sign-in has ended, together with me: the same number has signed in on another phone, the number has changed sides between customer and helper, or the helper's access has ended

| Field | Type | Means |
| --- | --- | --- |
| `access_token` | text | It goes with every call that needs a sign-in, as verifyCode or refreshSession brought it last. |
| `refresh_token` | text | It goes into refreshSession. Each answer brings a new one, which takes the place of the old one together with access_token and valid_until. |
| `valid_until` | moment | Until when access_token works, by the clock of this phone. Shortly before it the app calls refreshSession. When it has passed, nobody is signed out; the app calls refreshSession first. |
