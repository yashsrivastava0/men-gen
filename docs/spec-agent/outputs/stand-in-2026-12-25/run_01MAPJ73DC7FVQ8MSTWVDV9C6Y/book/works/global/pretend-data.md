# Pretend data

There is no server yet. `pretend-data.json` holds the records; this is how to make more.

| Thing | How to make more | What empty means |
| --- | --- | --- |
| BakeryDetails | There is only ever one record: load the typical, the full or the broken one alone, each as a different state of the same bakery. | Address, phone number, money and hours are missing: the app says that the address follows and no order can be sent. |
| Bread | Give it a short everyday name, its ingredients as a baker would type them, a price in cents, its baking days and the most per morning. | No bread is on offer: the customer has nothing to choose and the owner can save the first bread. |
| ClosedPeriod | Choose first and last day that overlap no other closing still in force, and set cancelled_count to the number of orders listed. | No closed days are entered; every morning follows the opening hours. |
| HelperAccess | Add a name and a number that is not the owner's; fill person and active_since only after a first sign-in. | The owner sees that no helper has been added and can add one. |
| MorningBread | Make one record for each bread and morning, list the rows of the not cancelled orders, add their counts to ordered_count and set free_count to most minus ordered_count. | No record for the morning means no bread can be ordered for it and the Baking list is empty. |
| Notice | Make one for each order that lost bread in one report or closing; set still_to_call to yes only while it is not reached and nobody has called. | Nobody has to be told: no line about calls stands on top of the lists. |
| Order | Pick a customer and a morning on which they have no other running order, give it one to three rows with different breads, and set total to the sum of the line totals. | My orders has no order yet; Bread for tomorrow shows every bread at none. |
| OrderLine | Copy name and price from a bread into the row, keep sliced_count at most count, and set line_total to count times price. | There are no rows without an order; a new order starts with every bread at none. |
| Person | Give each a different 555-01 number and a name of 2 to 40 characters, keep exactly one owner and at most five helpers, and set missed_count to the number of orders in missed_orders. | Only the owner's number is set up; there are no customers and no helpers yet. |
