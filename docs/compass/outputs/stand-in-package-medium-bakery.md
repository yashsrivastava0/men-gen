# Morning Bread: the complete package

> **STAND-IN.** The real prompts and the real code of Compass; the answers of the model, the reader and the person were written by coding assistants, no live model call. Invented idea, no real people. Made on 2026-12-24 with prompt 14 finished. The same as data: `stand-in-package-medium-bakery.json`.

Every line says where it comes from: U = the person said it (part 14), usual = apps of this kind do it, guess = Compass decided and the person can change it, open = only the person can say it. A line without a mark has the mark of its heading.

F = feature, S = screen, R = rule, P = path, M = message, T = thing the app keeps, W = kind of person, L = please look up, C = please check.

## 1. The app

|  | What | From |
| --- | --- | --- |
| **Name** | Morning Bread | guess |
| **One sentence** | People order bread from one bakery for the next morning. | U01 |
| **The problem** | In the evening the owner does not know how much bread will be wanted, and in the morning the customer does not know whether the loaf they want is still there. | guess: a bakery that starts the dough at 9 has to know the number before that |
| **What it must achieve** | The owner bakes what was ordered, and nobody comes for a loaf that is not there. | guess: it is what both sides get out of ordering the evening before |
| **How one sees that it works** | How many of the ordered loaves are collected before 12 noon, week by week. It works when at least 9 out of 10 are collected. | guess: both numbers are in the app anyway, from the ticks on the morning list |
| **Where it starts** | One bakery, one shop. The address is not known yet: until the owner writes it down, the app says that the address follows. All hours follow the time at the bakery, which is taken from the owner's phone and can be corrected. | open: only the owner knows the address |
| **Languages** | English. | guess: the talk was in English |
| **Money** | The customer pays the bakery for the bread in the morning, when they get it. | U06 |
| **Devices** | Phones, held upright, both common kinds. | usual |
| **How many apps** | One app for everybody. The phone number somebody signs in with decides whether they see the side of the customer, of the helper or of the owner. | guess: there are only two people in the bakery, and a second app would have to be looked after as well |
| **Size** | 33 features, 30 screens: medium |  |


## 2. The niche

|  | What | From |
| --- | --- | --- |
| **Who** | Customers of one bakery who want bread for the next morning, old people among them. | U01, U12 |
| **Their situation** | In the evening at home, on the sofa, shortly before 8, they decide what is on the table tomorrow. In the morning they stand in the shop with a bag in one hand. The owner has flour on the hands when looking at the list at 9 in the evening. | guess: ordering ends at 8 in the evening and bread is collected in the morning |
| **What goes wrong today** | Who comes late in the morning may find their bread gone, and the owner bakes by feeling: too much of one bread, too little of another. | guess: it follows from ordering bread the evening before |

What follows from it, and would fall away in an ordinary app:

1. Ordering for tomorrow is closed at 8 in the evening, because the dough is started at 9: F25, F06, F09 (U05)
2. Nobody pays in advance: the customer pays when they get the bread: F15, F10 (U06)
3. Ordered bread that nobody collected is sold from 12 noon on, and that is the end of it: F13, F26 (U07)
4. Each bread has a most that can be baked, so a bread can be sold out before it exists: F31, F04 (U08)
5. When a bread fails, the app knows by name who set their mind on it, tells them, and shows whom one still has to call: F08, F27, F30 (guess: the loaf is in the oven for one certain person who sets out in the morning)
6. The helper has the lists too and may tell customers that a bread failed: F19, F08, F09, F10 (U03, U09)
7. Big letters, because old customers use it too: F04, F05, F07 (U12)


## 3. The people

**W4 Customer** · U01, U12

|  | What | From |
| --- | --- | --- |
| **Who** | People who buy bread at this bakery, among them many old customers. | U12 |
| **Wants** | Wants to be sure in the evening that their bread is there tomorrow, without calling. Wants big letters. | guess: order in the evening, collect in the morning |
| **Signs in with** | Phone number, a code from a message, and a name; on a new phone only number and code. | usual |
| **May see** | All breads with prices, the details of the bakery, and their own orders. | usual |
| **May change** | Their own order until ordering closes, their name, number and messages, and their account. | usual |
| **Never sees** | Names, numbers and orders of other customers, the two lists, and who often does not collect. | usual |
| **First screen** | S01 |  |

**W1 helper** · U02

|  | What | From |
| --- | --- | --- |
| **Who** | The one helper of the bakery, who needs the lists too. Hands out the bags in the early morning, often alone, with flour on the hands and people waiting. | guess: the owner may be asleep then |
| **Wants** | Wants to find the right bag quickly and to know what to say when a bread is missing. | usual |
| **Signs in with** | The phone number the owner has added, and a code; the same on a new phone. | usual |
| **May see** | Baking list, Morning list, and name, number and total of each order. | usual |
| **May change** | Ticks off orders and takes ticks back, reports failed bread, marks calls, changes their own name and number. | usual |
| **Never sees** | My breads, My bakery, the other helpers, and the list of customers who often do not come. | usual |
| **First screen** | S14 |  |

**W5 Owner** · U01, U05

|  | What | From |
| --- | --- | --- |
| **Who** | The baker who owns the bakery and starts the dough late in the evening. | U01, U05 |
| **Wants** | Wants to know in the evening exactly what to bake, and to sleep while the helper hands it out. | usual |
| **Signs in with** | The phone number set up for the bakery, and a code; the same on a new phone. | usual |
| **May see** | Everything about breads, orders, customers and helpers. | usual |
| **May change** | Breads, prices, the most of each bread, closed days, hours, helpers, and the ticks on orders. | usual |
| **Never sees** | What customers have chosen but not sent, and the codes with which others sign in. | usual |
| **First screen** | S14 |  |


## 4. All features of the first version

### Getting in

**F01 Look before signing in** · Customer · S01, S02 · usual
Anybody who opens the app sees the breads and prices; only sending an order asks who they are. Why: Whoever has to sign in first gives up before seeing a single bread (guess: old customers give up early). Starts: Bread for tomorrow, by itself at the first opening. Sees: The breads for tomorrow with their prices. Does: Chooses breads with Plus and Minus. Step by step: Open bread → Add to my order → Plus → Order for tomorrow. Then: The chosen breads stand on Check my order; nothing is ordered until the order is sent. The other side: Nobody is concerned: the bakery does not see who only looks. Rules: R26, R31. Remembers: T3. Needs: F05. Leads to: F02, F04. What if: somebody chooses breads and is not signed in: The breads are not lost. Check my order opens, and in place of Send order stands Sign in to order; the owner has not entered a single bread: The screen says that the bakery is still filling its shelf. Nothing can be chosen yet (guess: the app is there before the breads are); somebody opens My orders without being signed in: It says that their orders stand here after signing in, and that Sign in is under Me (guess: an empty screen would look broken). Not part of it: No questions, no sign-in and no permission for messages at the first opening. Done when: On a fresh phone a tester reads names and prices of all breads without typing anything.

**F02 Sign in to order** · Customer · S03, S04, S05, S06 · usual
A customer signs in with their phone number and a code, so that the order has a name. Why: Without a name nobody at the counter knows whose bag it is (guess: bags wait under names). Starts: Check my order, Sign in to order; Bread for tomorrow, Sign in; Me, Sign in. Sees: One field: first the number, then the code. Does: Types phone number, code and the name for the bag. Step by step: Sign in to order → Send code → Confirm → Save name → Send order. Then: The phone stays signed in until the person signs out, and the chosen breads are still there. The other side: The bakery is not told; it sees name and number only with the first order. Rules: R22, R25, R26, R27, R28, R29, R30, R31, R33, R62. Messages: M1. Remembers: T5. Needs: F01. Leads to: F03, F04, F23. What if: the code does not arrive: The app offers Send a new code after a short wait. Going back shows the number, so that a typing mistake is found; ordering closes while somebody signs in: They are signed in, but nothing was ordered. The breads stay chosen for the next morning, and what is not baked or sold out then is marked (guess: signing in can last longer than the evening); somebody types a number that is not theirs: The code goes to the stranger, not to them. Without the code nobody gets in and nothing is stored. Not part of it: No password, no e-mail address, and no waiting until the bakery lets somebody in (guess: the number is enough here). Done when: A tester signs in from Check my order; afterwards the same breads stand there with Send order.

**F23 Come back on a new phone** · Customer, helper, Owner · S04, S05, S08 · usual
Somebody who signs in on another phone with the same number finds their name and orders again. Why: A broken phone must not mean that nobody knows about tomorrow's bread (guess: phones break, bread is still ordered). Starts: Bread for tomorrow, Sign in; Me, Sign in. Sees: Their orders; owner and helper see the Baking list. Does: Types the same phone number and the new code. Step by step: Sign in → Send code → Confirm. Then: The old phone is signed out and shows only the breads, like for anybody (guess: a lost phone must not show the lists). The other side: Nobody else notices; the order keeps its name and waits as before. Rules: R22, R26, R27, R28, R29, R30. Messages: M1. Remembers: T1, T5. Needs: F02. Leads to: F07, F09. What if: the phone number is new as well: With the old phone at hand they change the number there first. Otherwise they start as somebody new, and the old order still waits under their name (guess: number and phone often change together); the owner or the helper has lost the phone: Signing in on another phone closes the lists on the lost one. Nobody has to call anybody for that (guess: customers' numbers are on that phone); somebody has two phone numbers and types the other one: The app takes them for somebody new and asks for a name. Going back, they type the number they ordered with. Not part of it: Nothing has to be saved or carried over by hand from the old phone. Done when: A tester signs in on a second phone with the same number and finds the order for tomorrow there.

**F24 The owner's way in** · Owner · S04, S05, S14 · guess: the first person in the app must be the one who puts the breads in
The owner signs in with the phone number set up for the bakery and lands on the Baking list (usual). Why: Without it anybody could call themselves the owner and change prices. Starts: Bread for tomorrow, Sign in (usual). Sees: The Baking list, with My breads and My bakery below (usual). Does: Types the bakery's number and the code (usual). Step by step: Sign in → Send code → Confirm → Save name (usual). Then: From then on the app always opens on the Baking list, until the owner signs out (usual). The other side: Nobody is told; customers and the helper see no sign of who the owner is (usual). Rules: R22, R26, R27, R28, R29, R30, R32. Messages: M1. Remembers: T5. Needs: F02. Leads to: F17, F36, F09, F19. What if: somebody else types the owner's number: The code goes to the owner's phone, so the stranger does not get in. The owner can ignore the message (usual); the owner gets another phone number: While still signed in, the owner changes it under My name and phone number. The bakery then belongs to the new number; the owner wants to look at the app like a customer: After Sign out the breads stand there as customers see them. Signing in leads back to the lists; the owner's number has not been given yet: Whoever builds the app enters it before the start. Until it is known, nobody can get in as the owner (open: only the person knows this number). Not part of it: No second owner and no other door: no password, no secret page (usual). Done when: A tester signs in with the bakery's number and sees the Baking list; any other number sees the breads (usual).

### My profile

**F03 My name and phone number** · Customer, helper, Owner · S04, S05, S06, S09, S10, S23 · usual
The customer writes the name for the bag and the number for calls, and changes both later. Why: With a wrong number the bakery cannot say that a bread has failed. Starts: Me or My bakery, My name and phone number. Sees: Name and phone number as the bakery sees them. Does: Types another name or number. Step by step: My name and phone number → Change number → Send code → Confirm → Save. Then: The new number counts for signing in and for calls; the old one no longer opens anything. The other side: The bakery gets no message; the lists simply show the new name and number. Rules: R22, R26, R27, R28, R29, R32, R33, R34, R35. Messages: M1. Remembers: T5. Needs: F02. Leads to: F10, F30. What if: somebody stops halfway through changing the number: The old number stays until the code for the new one is confirmed. Nothing is lost; the new number is already taken: The app says that this number belongs to somebody else. The old one stays; the name is changed while the bread is being baked: The bag for the next morning keeps the old name. The app says so when saving (guess: the bag is already written). Not part of it: No picture of the person, no address, no birthday, no e-mail. Done when: A tester changes the name, sends an order and finds the new name on the Morning list.

### What the app is for

**F04 Order bread for tomorrow** · Customer · S01, S02, S03 · U02, U01
People order bread for the next morning (U01). Why: Without it people come in the morning and their bread is gone (guess: the owner bakes only once, at night). Starts: Bread for tomorrow, Plus at a bread (usual). Sees: For which morning it is, and the total (usual). Does: Chooses breads and how many of each (usual). Step by step: Plus → Order for tomorrow → Choose sliced or whole → Send order (usual). Then: The order stands under My orders, and its loaves are no longer free for others (usual). The other side: They do not have to say yes; My breads counts it at once, both lists as soon as they show that morning (usual). Rules: R01, R03, R05, R07, R26, R31, R36, R37, R38, R39, R40, R50, R52, R53, R57, R63, R67, R69, R71, R72. Remembers: T1, T2, T4. Needs: F05, F02, F17. Leads to: F06, F07, F14, F09, F10. What if: the last loaf was ordered by somebody else in the meantime: Check my order marks the bread that is gone. The rest stays, and Send order has to be touched again (usual); the connection breaks while the order is being sent: The app says that nothing was ordered, and keeps the breads. Touching Send order again never makes two orders (usual); somebody orders a second time for the same morning: Their numbers already stand at the breads. Sending again changes the order they have (usual); somebody needs forty rolls for a party: They can order as many as are left. For more they have to call the bakery (guess: the most of each bread is limit enough). Not part of it: No choosing of another morning, no order that comes back every week, no bringing to the door (usual). Done when: Between noon and 8 in the evening a tester sends an order; the Baking list on another phone counts it (usual).

**F05 List of breads** · Customer · S01, S02 · usual
The customer sees every bread with its picture, what is in it and what it costs. Why: Nobody orders a bread without knowing what is in it. Starts: Bread for tomorrow, by itself. Sees: Picture, name and price of each bread. Does: Touches a bread to read more. Step by step: Open bread → Add to my order. Then: Nothing is ordered by looking; Add to my order puts one of it into the row. The other side: Nobody is concerned: the bakery does not see who looks at what. Rules: R03, R26, R50, R55, R67. Remembers: T3. Needs: F17. Leads to: F04. What if: the owner has not added a picture: The first letter of the name stands large in place of the picture. Everything else is there; the owner has not said what somebody could be allergic to: One bread says so and tells them to ask the bakery. The app never guesses what is in it (guess: it can be dangerous for some people); the owner changes a bread while somebody is reading: The new price or text stands there at the next look. What was chosen stays chosen. Not part of it: No stars, no comments, no search, no favourites. Done when: A tester opens every bread and reads name, price and contents as the owner has typed them.

**F06 Change or cancel an order** · Customer · S07 · usual
The customer corrects or cancels the order for tomorrow until ordering closes. Why: Bread nobody wants any more would be baked, and nobody would come for it. Starts: My order, Change order or Cancel order. Sees: The order, and until when it can change. Does: Changes numbers with Plus and Minus, or cancels. Step by step: Open order → Change order → Plus → Order for tomorrow → Send order. Then: The new order takes the place of the old one; a cancelled one does not come back, one orders anew. The other side: Owner and helper get no message; My breads counts anew at once, the lists as soon as they show that morning. Rules: R01, R04, R05, R07, R26, R38, R39, R40, R57. Remembers: T1, T2. Needs: F04, F07. Leads to: F09. What if: ordering closes while somebody is still changing: The change is dropped. My order opens as it was sent, and says that ordering has just closed; somebody takes away the last bread: Order for tomorrow asks whether to cancel the order. Yes cancels it, no brings back the numbers as they were sent; somebody starts to change and then leaves the app: The changed numbers are dropped, and the order counts as it was sent. The breads show its numbers again (guess: nobody should lose bread by looking); somebody cancels the last loaf of a bread: It is free for others at once. Whoever changes their mind again gets it only if it is still there; a bread in their order is sold out by now: They can take it away, or go back up to the number they had. Others get it only when the changed order is sent (guess: it is still their bread until they give it back). Not part of it: No change after ordering has closed, not by the bakery either, and no reason has to be given. Done when: A tester changes two loaves to one; My order and the Baking list show one, and one new total.

**F07 My orders** · Customer · S07, S08 · usual
The customer sees what is ordered for the next morning and what they had before. Why: In the morning many no longer know what they ordered or whether it arrived (guess: evening orders are forgotten by morning). Starts: My orders, by itself. Sees: The next order on top, with morning and state. Does: Touches an order to read it. Step by step: Open order. Then: Nothing changes by looking. The other side: Nobody else is concerned; every customer sees only their own orders. Rules: R26, R41. Remembers: T1. Needs: F04, F02. Leads to: F06, F26, F29. What if: one order waits today and another one is sent for tomorrow: “Collect today” stands on the first one, on top. The order for the next morning stands below it as Ordered; a bread from an earlier order is no longer offered: It keeps the name and price it had then, and says that the bakery no longer has it; a couple uses one phone number: The orders stand on the phone that signed in last, and messages come only there. Whoever wants both phones uses two numbers and two orders (guess: a number belongs to one phone at a time). Not part of it: No ordering the same again every week, no bills to save. Done when: A tester sends an order and finds it on top; once handed over it stands under Earlier.

**F25 Ordering closes at 8 in the evening** · Customer, helper, Owner · S01, S03, S07, S14, S26 · U05
When it is too late in the evening, ordering for tomorrow is closed. Why: The dough is started soon afterwards; later orders would have no bread (guess: the dough follows an hour later). Starts: by itself, every evening (usual). Sees: Until when one can order, on Bread for tomorrow (usual). Does: Nothing (usual). Then: Orders read Being baked, nobody changes them, and the breads are offered for the morning after (usual). The other side: Owner and helper see on the Baking list that the numbers are final (usual). Rules: R01, R03, R26, R40, R52, R56, R65, R72, R74. Remembers: T1, T4, T9. Needs: F04. Leads to: F09, F33. What if: somebody touches Send order in the very last second: What counts is when the order reaches the bakery. If it is too late, the app says at once that nothing was ordered (guess: everybody has the same chance); somebody has chosen breads and goes on after closing: The breads stay chosen and count for the next morning that can be ordered. They go out only when Send order is touched (usual); the phone shows another time, for example on a journey: The time at the bakery counts, not the one on the phone. The owner sees and corrects it under Address, phone and hours (guess: the bread is baked at one place). Not part of it: No exceptions for single customers and no list for latecomers (usual). Done when: A tester with an order for tomorrow finds Change order and Cancel order in grey after closing (usual).

**F26 Where and when to collect** · Customer · S09, S13, S26 · guess: they come to the bakery and collect it, so they must know where and until when
The customer sees the address of the bakery and until when the bread waits for them. Why: Whoever comes too late or to the wrong door goes home without bread. Starts: My order, Where to collect; Me, The bakery (usual). Sees: Until when the bread waits, and the address (usual). Does: Only reads (usual). Step by step: Open order → Where to collect (usual). Then: Nothing changes; the customer goes back to the order (usual). The other side: The bakery does not see who looks; the owner writes these details once (usual). Rules: R10, R26. Remembers: T9. Needs: F36. Leads to: F29. What if: the owner has not entered the address yet: “The bakery has not written its address here yet.” Call the bakery stands below as soon as there is a number (usual); the customer looks after the bread has stopped waiting: The screen says that the bread may be sold by now. A call tells whether some is left (usual); the bakery is closed today: The next day on which the bakery is open stands there in place of the hours of today. Not part of it: No bringing the bread to the door, no choice between several shops, no map inside the app (usual). Done when: A tester opens it from an order and reads the same address the owner has typed (usual).

### Between people

**F08 Tell customers a bread failed** · helper, Owner, Customer · S07, S11, S17, S18, S19 · usual
Owner or helper say which bread failed and how many are missing; whoever gets none hears it. Why: Otherwise people come early in the morning for bread that is not there (guess: they come only for the bread). Starts: Baking list or Morning list, A bread failed. Sees: Which customers get less, before anything is sent. Does: Chooses the bread and how many are missing. Step by step: A bread failed → Show who gets none → Tell them now → Done. Then: The missing loaves are gone from the orders that still wait and from the lists; a sent message stays sent. The other side: The customer gets the message and reads on My order what is left; no answer is needed; Whoever does not want the rest any more calls the bakery. Rules: R13, R15, R16, R26, R42, R43, R44, R58, R59, R73. Messages: M2, M3, M9. Remembers: T2, T4, T7. Needs: F09, F04. Leads to: F27, F30. What if: owner and helper report the same bread: The second one reads who has already told it, how many and when. Only loaves missing on top are told anew; somebody reported the wrong bread and has already sent it: Nothing comes back by itself. Who was told has all numbers, so that these customers can be called; a customer's phone is off or lets no message through: Under Who was told the customer stands as Not reached, and somebody calls; the bread can still be baked again in time: They bake again and tell nobody. Nothing has gone out before Tell them now (guess: the oven sometimes has a second round). Not part of it: No other bread is offered in its place, and nobody types a text of their own. Done when: A tester reports two of five loaves missing; the two latest customers get the message, the others none.

**F27 See who was told** · helper, Owner · S19 · guess: somebody without messages would otherwise come for nothing
Owner and helper see who got the message and who still has to be called (usual). Why: Whoever did not get the message stands in the bakery for nothing. Starts: by itself after Tell them now; wherever Who was told stands (usual). Sees: Who still has to be called (usual). Does: Calls and marks who was called (usual). Step by step: Tell them now → Call customer → Mark as called → Done (usual). Then: The customer moves to those who know it, for owner and helper alike; the line on top counts one less (usual). The other side: The customer does not see this list, and not that somebody has marked the call (usual). Rules: R14, R19, R25, R26, R44, R45, R46, R59, R73. Remembers: T7, T8. Needs: F08, F28. Leads to: F30. What if: the customer does not pick up: The row stays on top until somebody marks it. They can try again later or leave it to the other one (usual); owner and helper call the same list: The mark of the first one shows at once on the other phone, with name and time (usual); the message arrives late after all: The row moves by itself to those who were told. Nobody has to call any more; a message turns out not to have arrived after Done was touched: “2 customers still have to be called” stands on top of Baking list and Morning list. A touch opens Who was told. Not part of it: No answers from customers and no sign whether they have read it (usual). Done when: A tester switches off one of two phones; that customer is first On its way, then under Still to call (usual).

**F28 Tell customers the bakery is closed** · Owner, Customer · S07, S11, S19, S24, S25 · guess: an order for a closed day would lead to a closed door
When the owner closes a day with orders, those customers hear at once that theirs is cancelled (usual). Why: They rely on the bread and would come to a closed door (usual). Starts: by itself after Close these days (usual). Sees: How many customers were told, on Closed days (usual). Does: Nothing more; the message has a fixed text (usual). Step by step: Close these days → Who was told → Call customer (usual). Then: The orders read Cancelled and nothing has to be paid; opening the day again does not bring them back (usual). The other side: The customer gets the message and reads it on My order; they can order for the next open morning (usual). Rules: R19, R26, R44, R45, R46, R58, R59, R68, R69, R73. Messages: M4. Remembers: T1, T7, T8. Needs: F18. Leads to: F27. What if: nobody had ordered for that day: No message goes out, and Who was told does not stand at that day (usual); the owner opens the day again after the message has gone out: They get no second message by themselves. The closing stays in the list, and under Who was told every customer can be called (usual); the day is closed in the middle of the night: Whoever is not reached stands on top of Who was told, and can be called early in the morning. Not part of it: No message to customers who had not ordered for that day (usual). Done when: A tester with an order gets the message when the day is closed; a tester without an order gets none (usual).

**F29 Call the bakery** · Customer · S07, S13 · guess: a call is what old customers know when something is wrong
The customer calls the bakery with one touch from their order. Why: A question at six in the morning cannot wait for an answer in writing. Starts: My order or The bakery, Call the bakery (usual). Sees: The number of the bakery, ready to call (usual). Does: Touches the button and speaks (usual). Step by step: Open order → Call the bakery (usual). Then: Nothing changes in the app; what is agreed on the phone does not change the order (usual). The other side: The phone of the bakery rings; the app does not say who calls or about which order (usual). Rules: R26. Remembers: T9. Needs: F36. What if: the owner has not entered a phone number: The button is grey and says that the bakery has not written down a number yet (usual); the device cannot make calls: The number stands there in large figures, so that it can be typed on another phone; nobody picks up: The bakery decides whether to call back. The app keeps no list of missed calls. Not part of it: No writing to the bakery, no wish to be called back (usual). Done when: A tester touches Call the bakery, and the phone shows the number the owner has entered (usual).

**F30 Call a customer** · helper, Owner · S16, S19, S29 · guess: the number is asked for so that the customer can be reached
Owner or helper call a customer with one touch from the order (usual). Why: Looking for a number on paper takes too long while bread is in the oven. Starts: Order of a customer, Who was told or Not collected, Call customer (usual). Sees: Name and phone number of the customer (usual). Does: Touches the button and speaks (usual). Step by step: Open order → Call customer (usual). Then: The order stays as it is; on Who was told the call can be marked afterwards (usual). The other side: The customer's phone rings and shows the number of the phone that calls, not the name of the app (usual). Rules: R14, R25, R26, R35. Remembers: T7. Needs: F03, F10. Leads to: F27. What if: the customer has deleted the account: There is no number any more and no button. “Deleted account” stands where the name was (usual); the customer has changed the number since ordering: The app shows the number the customer has confirmed last. An older one is not kept (usual); the helper does not want to show their private number: The helper can hide it in the phone's own settings, or type the shown number into the phone of the bakery. Not part of it: No calls through the internet, no recording, no notes about a customer (usual). Done when: A tester opens an order and touches Call customer; the phone shows the customer's number (usual).

### Made for these people

**F09 Baking list for tonight** · helper, Owner · S14 · usual
Owner and helper see all orders added up: how many of each bread, how many of them sliced. Why: Whoever adds up by hand at night bakes too much or forgets a loaf. Starts: Baking list, by itself. Sees: How many of each bread, and whether it is final. Does: Only reads. Then: The list counts by itself; nobody has to tick off or save anything. The other side: Owner and helper see the same numbers at the same time; customers do not see this list. Rules: R02, R04, R14, R18, R26, R64, R73. Remembers: T1, T2, T4. Needs: F04, F25. Leads to: F10, F08. What if: somebody looks before ordering has closed: The list says that it is still open and grows. After closing “Final” stands in its place; a bread has failed in the night: The missing ones stand beside the number, and the total is lower; the owner also bakes for customers without an order: The list holds only ordered bread. What is baked for the shop, the owner adds in their head (guess: it is about bread for the shop as well). Not part of it: No recipes, no amounts of flour, no times for the oven, nothing to print. Done when: A tester sends two orders with three rye loaves in all; the Baking list shows 3.

**F10 Morning list by name** · helper, Owner · S15, S16 · usual
Owner and helper see who gets which bread, pack the bags and tick off what is handed over. Why: Without it bags are mixed up, and nobody knows whose bread is still there. Starts: Morning list, by itself. Sees: The name, the breads and the total. Does: Types a name, ticks off the order. Step by step: Find a name → Open order → Collected. Then: The order moves to those handed over; Take back brings it back on the same day. The other side: The customer reads Collected on My order; owner and helper see each other's ticks at once. Rules: R05, R08, R09, R11, R14, R18, R20, R25, R26, R34, R47, R48, R49, R64, R73. Remembers: T1. Needs: F04, F09. Leads to: F13, F30. What if: the wrong name was ticked off: Take back puts the order back: before noon among those that wait, after noon among Not collected. Then the right name is ticked off; somebody else collects the bread: The name on the bag is enough. The app does not ask who carries it home (guess: neighbours often fetch bread for each other); somebody comes without an order: Find a name shows no order. The helper sees at once that nothing was ordered and sells from the shop; owner and helper tick off the same order: Only the first tick counts. The second one reads who has already handed it over. Not part of it: No orders typed in by the bakery, no paper list, no signature. Done when: A tester types three letters, ticks off the order, and the customer's phone reads Collected.

**F11 Which bread on which day** · Owner, Customer · S01, S02, S20, S21, S22 · usual
The owner sets on which days of the week a bread is baked; other mornings cannot be ordered. Why: Otherwise somebody orders the Saturday bread for a Tuesday and gets nothing. Starts: My breads, Open bread, Change bread. Sees: The seven days, the chosen ones marked. Does: Touches the days on which it is baked. Step by step: Open bread → Change bread → Save bread. Then: The bread can be ordered for its days only, week after week, until the owner changes them. The other side: Customers read on One bread on which days it is baked. No message comes when days change. Rules: R26, R50, R51, R52, R66. Remembers: T3, T4. Needs: F17. Leads to: F04, F09. What if: somebody wants a bread that is not baked tomorrow: It stands in the lower rows with the reason below its name. Plus is grey, and a touch says on which day it is baked next; no bread at all is baked on some weekday: The app offers the next morning on which something is baked. A morning that already has orders stays open for them (guess: an empty list would look like a fault); the only baking day of a bread is a closed day: The bread stays away that week. It can be ordered again for its next day. Not part of it: No single dates: a bread for Christmas gets its days when the time comes. Done when: A tester sets a bread to Saturday only; on a Tuesday it cannot be ordered, on Friday it can.

**F12 Sliced or whole** · Customer · S03, S14, S16, S22 · U02
The customer chooses sliced or whole for the bread they order. Why: Asking everybody at the counter holds up the whole line in the morning (guess: slicing takes time at the counter). Starts: Check my order, Choose sliced or whole (usual). Sees: Each loaf with sliced or whole beside it (usual). Does: Touches sliced or whole at a loaf (usual). Step by step: Order for tomorrow → Choose sliced or whole → Send order (usual). Then: The choice stands on My order and can be changed as long as the order can be changed (usual). The other side: Owner and helper read on both lists how many are sliced, and for whom (usual). Rules: R26, R53, R54. Remembers: T2, T3. Needs: F04, F17. Leads to: F09, F10. What if: rolls or a bread that cannot be sliced: The choice is missing there. The owner says for each bread whether it can be sliced (usual); somebody wants it the other way after ordering has closed: They say it at the counter or call before. The order in the app stays as it was sent (guess: at the counter nobody needs the app); somebody overlooks the choice: Nothing has to be chosen: the loaf stays whole, and Check my order says so before sending (usual). Not part of it: No thickness of the slices and no other wishes for a loaf (usual). Done when: A tester orders two loaves, one sliced; the Baking list shows two loaves, one of them sliced (usual).

**F31 The most of each bread** · Owner, Customer · S01, S03, S20, S21, S22 · U08
Each bread has a most that the owner can bake. Why: Forty rolls ordered at the last minute would be more than the oven holds (guess: one party order can fill the oven). Starts: My breads, Open bread, Change bread (usual). Sees: How many are ordered of how many (usual). Does: Types the most for one morning (usual). Step by step: Open bread → Change bread → Save bread (usual). Then: The number counts for every morning from now on, until the owner changes it (usual). The other side: Customers read “Sold out” at the bread and can choose another one; no message comes (usual). Rules: R06, R07, R26, R36, R37, R51, R55, R66. Remembers: T3, T4. Needs: F17. Leads to: F04, F09. What if: somebody wants more than are left, such as forty rolls: Plus stops at the last free one and says how many are left. For more they can call the bakery (usual); the last loaf goes to somebody else while one is choosing: Check my order says which bread is gone. The rest stays, and nothing is sent without another touch (usual); the bread is sold out and the owner can bake more: The owner raises the most, and the bread can be ordered again at once (usual). Not part of it: No waiting list for a bread that is sold out, and no most for one person (usual). Done when: A tester sets the most to 3 and orders 3; on a second phone the bread is sold out (usual).

### Safety

**F13 Bread that was not collected** · Owner, helper · S07, S15, S16, S29 · usual
Orders nobody came for are marked at noon, and the owner sees which customers do that often. Why: Bread kept too long cannot be sold, and nobody remembers who left it (guess: bread is worth little by the evening). Starts: by itself; the list opens from Morning list, Not collected. Sees: Who often does not come, with how often. Does: Reads it and calls when they want to. Step by step: Not collected → Open order → Call customer. Then: The order reads Not collected, and the bread may be sold in the shop. The other side: The customer reads Not collected on My order; no message comes and nothing has to be answered. Rules: R10, R11, R12, R20, R25, R26, R74. Remembers: T1. Needs: F10, F26. Leads to: F30. What if: the customer comes later on the same day: When bread is left, owner or helper touch Collected. Then the order no longer counts as left behind; somebody forgot to tick off an order: It reads Not collected although the bread is gone. Until the day is over it can still be ticked off; the same customer leaves bread behind again and again: The owner calls and hears why. The app itself does nothing to this customer (guess: the owner knows the reasons better than the app). Not part of it: Nobody is stopped from ordering, and nobody has to pay for bread they left. Done when: A tester leaves an order unticked; after noon it reads Not collected on both phones.

**F32 End a helper's access** · Owner, helper · S27, S30 · guess: the lists hold names and phone numbers of customers
The owner takes away a helper's access; from then on the helper sees no list and no customer (usual). Why: Somebody who no longer works here must not keep names and numbers of customers (usual). Starts: My bakery, Helpers, Take away access (usual). Sees: Which helpers there are (usual). Does: Touches the button at the name, says yes (usual). Step by step: Helpers → Take away access (usual). Then: The helper is out at once; ticks and messages from before stay. Coming back needs Add a helper (usual). The other side: The helper gets no message and reads Access ended at the next touch; they cannot object in the app. Rules: R21, R26, R70. Remembers: T6. Needs: F19. What if: the helper is handing out bread at that moment: What was ticked off before counts. The next touch opens Access ended (usual); the owner took the access away from the wrong one: The question before it names the helper. After a yes the owner adds the same number again under Helpers (usual); the helper's phone has no internet just then: What was loaded last can still be read there. With the first connection the lists vanish from the phone. Not part of it: No break for a while, and no list of what the helper did wrong (usual). Done when: A tester takes the access away; on the helper's phone the next touch shows Access ended and no list (usual).

### Messages

**F14 Order confirmed** · Customer · S07, S11 · usual
The customer gets a message that the order has arrived and for which morning. Why: Whoever is not sure orders twice or calls in the evening (guess: many are not sure of themselves with phones). Starts: by itself after Send order. Sees: For which morning, and which breads. Does: Only reads. Step by step: Send order. Then: The order stands on My order as Ordered; the message stays on the phone to look at. The other side: No message for a single order; My breads counts it at once, both lists as soon as they show that morning. Rules: R26, R57, R58, R60. Messages: M5. Remembers: T1. Needs: F04. Leads to: F07, F34. What if: the customer changes the order and sends it again: The same message comes again with the new breads. The latest one counts; the order did not reach the bakery: No message comes, and the app says that nothing was ordered. The breads stay chosen for another try; messages are switched off or not allowed: My order says the same words at once. The message only comes on top. Not part of it: No e-mail, no receipt, no message when the customer cancels. Done when: A tester sends an order and within moments reads the message with the right morning and breads.

**F33 Baking list is ready** · helper, Owner · S11, S14 · guess: the dough is started one hour later
Owner and helper get a message in the evening that the baking list is final (usual). Why: Whoever starts too early makes dough for a list that still grows. Starts: by itself when ordering closes (usual). Sees: That it is final, for which morning, how many (usual). Does: Touches the message (usual). Then: From now on no customer changes the numbers any more (usual). The other side: Customers get nothing; their order now reads Being baked (usual). Rules: R02, R26, R56, R58, R60, R74. Messages: M6, M7. Remembers: T4. Needs: F09, F25. Leads to: F08, F34. What if: nobody has ordered for that morning: The message says so, and nobody has to look at the list (usual); the bakery is closed the next day: On a closed day no message comes. When only the day of the week was set to closed and orders are there, it comes as always (usual); a day is closed or a bread fails after the message: The list changes at once, without a second message. Not part of it: No message for every new order, and none before ordering closes (usual). Done when: A tester waits until ordering closes; both phones get the message, and touching it opens the Baking list (usual).

**F34 Choose which messages come** · Customer, helper, Owner · S09, S11, S23 · usual
Everybody switches each kind of message to their phone on or off. Why: Whoever gets too many messages switches off all of them, also the important one. Starts: Me or My bakery, Messages to my phone. Sees: Each kind of message with its own switch. Does: Switches one kind on or off. Step by step: Messages to my phone → Order confirmed. Then: That kind no longer comes to the phone; in the app everything still stands where it stood. The other side: Owner and helper see under Who was told that this customer has to be called (guess: somebody has to tell them). Rules: R26, R58, R59, R60. Remembers: T5. Needs: F02, F14, F08. Leads to: F27. What if: the phone itself does not let messages through: A line on top says that the phone holds the messages back, and where in the phone's settings this is changed; a customer switches off Changes to my order: The app says what it means: the bakery has to call them. The switch goes off all the same (guess: that message saves them the way); a customer becomes the helper: The two switches of a customer disappear. Baking list is ready stands there and is on. Not part of it: No reminder in the morning, no advertising, no choice of sounds or quiet hours. Done when: A tester switches Order confirmed off and sends an order; no message comes, My order shows it all the same.

### Money

**F15 What the order costs** · Customer, helper, Owner · S01, S03, S07, S15, S16 · usual
The customer sees the total before sending; the owner and the helper see it on the morning list. Why: With a line at the counter nobody has time to add up prices (guess: mornings are busy). Starts: by itself. Sees: The total, and the price of each bread. Does: Nothing; the total follows Plus and Minus. Step by step: Plus → Order for tomorrow → Send order. Then: The same total stands on My order and at the bakery until the bread is handed over. The other side: Owner and helper read the total and take the money by hand, as they do now. Rules: R08, R09, R16, R17, R26, R54, R61. Remembers: T1, T2, T9. Needs: F17, F04. Leads to: F07, F10. What if: the owner changes a price while somebody is choosing: Check my order shows the new price and says that it has changed. Nothing is sent before the customer has seen it; customer and helper do not agree on the total: Both open the order on their own phone. Each bread stands there with its number and price; somebody takes only a part of the order: They settle it at the counter. Collected ticks off the whole order, the total in the app stays (guess: the app counts no money). Not part of it: No paying in the app, no invoice, no change to give, no list of who still owes money. Done when: A tester orders two kinds of bread, adds up by hand and finds the same total on the Morning list.

### Settings and account

**F16 Delete my account** · Customer, helper · S09, S12 · usual
A customer or a helper leaves for good, and their name and number go with them. Why: Whoever stops buying here does not want to stay on a list. Starts: Me, Delete my account. Sees: What goes, what stays, what happens to tomorrow's bread. Does: Reads it and says yes with one button. Step by step: Delete my account → Delete for good. Then: Name, number and all orders are gone from the app; signing in later starts from nothing. The other side: The bakery gets no message; in old orders “Deleted account” stands where the name was. Rules: R20, R21, R26, R62. Remembers: T5, T6. Needs: F02. Leads to: F01. What if: somebody changes their mind while their bread is still being baked: Signing in again before the account is gone keeps everything. The screen says so before the button is touched (guess: an accident should not cost the account); the helper deletes the account: The lists close for the helper at once. Under Helpers the owner reads that the helper has left; somebody opened the screen by mistake: Nothing has happened yet: only Delete for good deletes. Going back leaves everything as it was. Not part of it: The owner does not find this button. No break or pause for an account (guess: without an owner nobody runs the bakery). Done when: A tester deletes an account; signing in with the same number asks for a name and shows no orders.

**F35 Sign out** · Customer, helper, Owner · S09, S23 · usual
Somebody signs out on this phone; name and orders stay and are there at the next sign-in. Why: On a shared or sold phone the next person would see their orders (guess: families share a phone). Starts: Me, Sign out; for the owner My bakery, Sign out. Sees: The question whether to sign out on this phone. Does: Says yes or no. Step by step: Sign out. Then: The phone shows the breads like to anybody, and no more messages come to it. The other side: The bakery is not told; the bread for tomorrow is baked and waits under the name. Rules: R26, R63, R64. Remembers: T5. Needs: F02. Leads to: F01, F23. What if: there is an order for tomorrow: The question says that the order stays, and that no message comes to this phone if a bread fails; breads were chosen but not sent: The question says that these breads are then forgotten. After no they are still there; the helper signs out: The lists, names and numbers are gone from the phone at once. The owner can still see the helper under Helpers (guess: names of customers are on that phone). Not part of it: Nothing is deleted, and other phones cannot be signed out from here. Done when: A tester signs out and finds no name and no order on the phone; signing in brings both back.

### Behind the scenes

**F17 Change the breads and prices** · Owner · S18, S20, S21, S22 · usual
The owner adds a bread, changes its price, picture or contents, takes it off for tomorrow or removes it. Why: A wrong price or bread in the app leads to quarrels at the counter. Starts: My breads, New bread or Open bread. Sees: Each bread as customers see it, with its state. Does: Types name, contents and price; chooses picture, days and most. Step by step: Open bread → Change bread → Take or choose a picture → Save bread. Then: Customers see the change at once; loaves struck by taking a bread off do not come back. The other side: Customers who lose a loaf for tomorrow get a message and read on My order what is left. Rules: R06, R14, R16, R17, R26, R43, R51, R65, R66, R67, R73. Messages: M2, M3, M9. Remembers: T3, T4, T6, T8, T9. Needs: F24. Leads to: F05, F11, F12, F31, F08. What if: a bread is taken off that somebody has already ordered: Before anything is struck, Who will be told shows the customers. Going back leaves the bread on offer; the bread can be baked after all: Offer again for tomorrow brings it back. Whoever lost a loaf orders it anew (guess: some mornings the flour comes after all); the owner leaves in the middle of typing: The app asks whether to drop the changes. Without a yes everything typed stays; two breads would have the same name: “You already have a bread with this name.” The owner changes the name or goes back. Not part of it: No bread, price or picture stands in the app beforehand; the owner types them all (open: only the owner knows breads and prices); No special offers, no discounts, no price for single customers. Done when: A tester changes a price; the next order shows the new one, an order sent before keeps the old one.

**F18 Closed days** · Owner, Customer · S01, S23, S24, S25 · usual
The owner marks holidays and days off, and nobody can order for those mornings. Why: Otherwise customers order for a holiday and stand in front of a closed door. Starts: My bakery, Closed days. Sees: The coming closed days, the next one first. Does: Chooses first and last day, writes why. Step by step: Closed days → Add closed days → Close these days. Then: The app offers the next open morning instead; Open again does not bring cancelled orders back. The other side: Customers read on Bread for tomorrow that the bakery is closed; whoever had ordered gets a message. Rules: R03, R14, R19, R26, R52, R68, R69, R72. Remembers: T1, T8. Needs: F24. Leads to: F28, F27. What if: there are already orders for that day: The app first says how many orders fall away. Only after a yes are they cancelled and the customers told; the owner falls ill in the night: The day can still be closed after ordering has ended. Orders that still wait are cancelled, what is already collected stays (guess: one person alone can fall ill); the wrong day was closed: Open again frees the day. Customers whose order was cancelled can order anew only while ordering for that morning is open; the bakery rests on the same weekday every week: That is set once under Address, phone and hours. Here stand only holidays and days off (guess: nobody wants to enter every Monday). Not part of it: No half days and no other closing hour for a single day. Done when: A tester closes tomorrow; a customer's phone then offers the morning after, and the old order reads Cancelled.

**F19 Own access for helpers** · Owner, helper · S04, S14, S23, S27, S28 · U02, U03
The helper sees the lists with an access of their own. Why: With the owner's number the helper could also change prices and closed days (guess: one phone number is one person). Starts: My bakery, Helpers (usual). Sees: Each helper with name and phone number (usual). Does: Types the helper's name and phone number (usual). Step by step: Helpers → Add a helper → Add helper (usual). Then: The helper's app opens on the Baking list, and their name stands under Helpers (usual). The other side: The helper gets a message with a link and signs in; whoever does not want to simply does not (guess: the helper already said yes at work). Rules: R13, R14, R21, R22, R23, R24, R26, R70. Messages: M8. Remembers: T5, T6. Needs: F24, F02. Leads to: F09, F10, F32, F08. What if: the owner mistyped the number: A stranger gets the message. The owner takes the access away and adds the right number (usual); the helper never signs in: “Has not signed in yet” stands behind the name. The access waits until the owner takes it away (usual); the number already belongs to a customer: The app says so before adding. They are signed out as a customer and sign in once more; an order they have sent stays (guess: one number is one person); the helper does not have the app yet: The link in the message opens the page of the app in the app shop of the phone (usual). Not part of it: No different rights from helper to helper, no working hours, no wages (guess: one helper, one kind of access). Done when: A tester signs in with an added number and sees both lists, but neither My breads nor My bakery (usual).

**F36 Address, phone and hours** · Owner · S23, S26 · guess: none of it is known yet, and it can change
The owner writes down the address, the phone number, the money and the hours that customers see. Why: Without an address nobody knows where their bread is waiting (usual). Starts: My bakery, Address, phone and hours (usual). Sees: Everything customers read about the bakery (usual). Does: Types address and number, sets hours, checks the time (usual). Step by step: Address, phone and hours → Save details (usual). Then: Customers see it at once, also in orders that were already sent (usual). The other side: Customers read it under The bakery and can call; no message comes when something changes (usual). Rules: R14, R26, R71, R72, R74. Remembers: T9. Needs: F24. Leads to: F26, F29, F18. What if: the bakery moves while orders are waiting: Their orders show the new address at once. The owner calls them from the Morning list, the app tells nobody; the money is changed when breads already have prices: The prices keep their numbers, only the money behind them changes. The app says so before saving (usual); a weekday is set to closed although there are orders for it: Orders that were sent stay, and the bakery is open for them that morning. To cancel them, the owner adds a closed day; the owner saves before everything is filled in: What is there is kept. The screen names what is still missing before customers can order. Not part of it: Nothing is filled in beforehand: address, number, money and hours stay empty until the owner types them (open: only the owner knows these details); When ordering closes and until when bread waits cannot be changed here. Done when: A tester saves a new address, and a customer's phone shows it under The bakery (usual).


## 5. Not included

| What | Kind | Why, in the person's words | Instead | What falls away with it |
| --- | --- | --- | --- | --- |
| N1 The same order every week | later |  | The customer sends an order for each morning. | skipping a single day of a weekly order |
| N2 Stop somebody from ordering | refused | taken off the list by the person (U02) | The owner sees who often does not collect and calls them. | a list of customers who are not allowed to order; a message that somebody may not order |
| N3 Reminder in the morning | later | put off by the person (U02) | The customer looks at the order in My orders. | a switch for this message; a time at which it comes |
| N4 Paying in the app | offered, not picked | the person chose paying in the morning | The customer pays at the counter when they get the bread. | deposits; giving money back |
| N5 Bringing the bread to the door | offered, not picked | the person chose that people collect it | The customer comes to the bakery and collects it. | addresses of customers; a list of doors |
| N6 Ordering several days ahead | offered, not picked | the person speaks only of the next morning | The customer orders for the next open morning only. | a calendar when ordering |
| N7 An order written down for somebody who calls | offered, not picked | nobody asked for it, but old customers may still call | The owner writes such loaves down next to the baking list and leaves room for them in the most of that bread. | orders without a phone number |
| N8 Writing to each other | offered, not picked | a call is quicker while baking | Customer and bakery call each other with one touch. | unread messages; sending pictures |
| N9 Printing the lists | offered, not picked | a phone with flour on it may make somebody ask for paper | The lists stay readable on the phone, also without internet. | a printer |
| N10 Handing the bakery to another owner | offered, not picked | it happens once in years | The people who look after the app set another phone number as the owner's. | two owners at once |


## 6. The main paths

**P1 The owner sets up the bakery** (Owner) · F24, F36, F17, F11, F31, F03 · S04 → S04 → S05 → S05 → S06 → S06 → S14 → S23 → S26 → S26 → S20 → S22 → S22 → S22 → S22 → S20 · guess: without breads nobody can order anything
1. S04: Types the phone number that was set up for the bakery
2. S04: Touches Send code
3. S05: Types the code from the message
4. S05: Touches Confirm
5. S06: Types their own name
6. S06: Touches Save name
7. S14: Reads that there is nothing to bake yet and that breads are added under My breads
8. S23: Touches Address, phone and hours
9. S26: Writes address, phone number and money
10. S26: Touches Save details
11. S20: Touches New bread
12. S22: Writes name, contents and price
13. S22: Chooses the days it is baked
14. S22: Sets the most for one morning
15. S22: Touches Save bread
16. S20: Sees the first bread on offer

What if: the owner stops after the address: The address is kept. At the next opening the Baking list says that breads are still missing (usual); a bread has no price yet: Save bread says what is missing. What was typed stays, and the owner is still on Change a bread (usual); the owner leaves out the hours of the bakery: The breads stand there, but customers can only look. Save details names what is missing, and ordering starts once it is saved (usual).

Done when: The first bread stands under My breads, and on a customer's phone it can be ordered (usual).

**P2 The first order** (Customer) · F01, F05, F04, F12, F15, F02, F03, F14 · S01 → S02 → S01 → S01 → S03 → S03 → S04 → S04 → S05 → S05 → S06 → S06 → S03 → S07 · U01
1. S01: Touches a bread to read about it
2. S02: Touches Add to my order
3. S01: Touches Plus at a second bread
4. S01: Touches Order for tomorrow
5. S03: Sets one loaf to sliced
6. S03: Touches Sign in to order
7. S04: Types their phone number
8. S04: Touches Send code
9. S05: Types the code from the message
10. S05: Touches Confirm
11. S06: Types the name for the bag
12. S06: Touches Save name
13. S03: Touches Send order
14. S07: Reads that the order has arrived, for which morning and what it costs

What if: a chosen bread is sold out while they sign in: Back on Check my order the bread is marked as gone. They send the rest or go back for another bread (usual); the code does not arrive: Send a new code brings another one, and going back shows the typed number. The chosen breads stay (usual).

Done when: My order reads Ordered with morning and total, and the Baking list counts the breads (usual).

**P3 Change tomorrow's order in time** (Customer) · F07, F06, F25 · S08 → S07 → S01 → S01 → S03 → S07 · usual
1. S08: Touches the order for tomorrow
2. S07: Touches Change order
3. S01: Touches Minus at one bread
4. S01: Touches Order for tomorrow
5. S03: Touches Send order
6. S07: Reads the new total

What if: ordering closes before the changed order is sent: The change is not taken. They land on My order, which stands as it was sent before; they leave the app halfway: The order from before still counts. My orders shows it unchanged (guess: nobody should lose bread by looking).

Done when: My order and the Baking list show the new numbers, and there is only one order for that morning.

**P4 Cancel tomorrow's order in time** (Customer) · F07, F06 · S08 → S07 → S07 → S07 · usual
1. S08: Touches the order for tomorrow
2. S07: Touches Cancel order
3. S07: Says yes to the question whether to cancel
4. S07: Reads that the order is cancelled

What if: they touch no at the question: The order stays, and they are still on My order; ordering has closed in the meantime: Cancel order is grey and says why. They can call the bakery from the same screen.

Done when: My order reads Cancelled, and the Baking list no longer counts these breads.

**P5 From the closed list to the dough** (Owner, helper) · F33, F09, F25 · S14 → S14 · U05
1. S14: Opens the message at 8 in the evening and reads how many of each bread to bake
2. S14: Reads how many of them are sliced

What if: the message does not come: The Baking list opens as the first screen of the app and says itself that it is final (usual); nobody has ordered: The message says so, and the Baking list is empty with the same words (usual).

Done when: Owner and helper read the same final numbers for each bread, sliced and whole (usual).

**P6 Collect the bread** (Customer) · F07, F26, F15 · S08 → S07 → S13 → S07 · U04
1. S08: Touches the order for this morning
2. S07: Touches Where to collect
3. S13: Reads the address and until when the bread waits
4. S07: Shows the name and the total at the counter and pays

What if: they come after the bread has stopped waiting: My order reads Not collected. They call the bakery and hear whether some bread is left (usual); the phone has no internet at the counter: My order was loaded before and can still be read. The name alone is enough to get the bag (guess: the bags are sorted by name).

Done when: After paying, the customer's My order reads Collected (usual).

**P7 Hand out the bread** (helper, Owner) · F10, F15 · S15 → S15 → S16 → S16 → S16 · U04, U06
1. S15: Types the first letters of the customer's name
2. S15: Touches the order
3. S16: Reads what goes into the bag and what it costs
4. S16: Touches Collected when the bread is handed over and paid
5. S16: Touches Take back because it was the wrong name

What if: the name is not on the list: Find a name shows nothing. The helper looks on the customer's phone for which morning the order is (guess: people mix up the days); the wrong order was ticked off: Take back puts it among the waiting ones again. Then the right one is ticked off (usual).

Done when: The order has moved down to those handed over, and one bag less is waiting (usual).

**P8 A bread fails in the night** (helper, Owner) · F08, F27, F30 · S14 → S17 → S17 → S17 → S18 → S19 → S19 → S19 · U09
1. S14: Touches A bread failed
2. S17: Chooses the bread
3. S17: Sets how many are missing
4. S17: Touches Show who gets none
5. S18: Touches Tell them now
6. S19: Touches Call customer at somebody who was not reached
7. S19: Touches Mark as called
8. S19: Touches Done

What if: the helper chose the wrong bread: Before Tell them now, going back leads to A bread failed again. Nothing has been sent (usual); a customer does not pick up: The customer stays among those to be called on Who was told. Somebody tries again later (usual); the helper wants to leave right after Tell them now: Who was told says that messages are still on their way. If one does not arrive, both lists say who has to be called (guess: the phone needs time to report a message).

Done when: Every customer who loses a loaf stands as Told or Called; no message is still on its way (usual).

**P9 The customer hears that a bread failed** (Customer) · F08, F29 · S07 → S07 · guess: the other side of the failed bread
1. S07: Opens the message and reads which loaf is missing and what is left to pay
2. S07: Touches Call the bakery

What if: nothing is left in the order: My order reads Failed and says that they need not come. There is nothing to pay (usual); nobody picks up at the bakery: They are back on My order and can try again. The rest of the order waits for them as before (usual).

Done when: My order shows the missing loaf crossed out and a lower total (usual).

**P10 Bread nobody collected** (Owner) · F13, F30 · S15 → S15 → S29 → S29 · U07
1. S15: Sees after 12 noon which orders were not collected
2. S15: Touches Not collected
3. S29: Reads who does that often
4. S29: Touches Call customer

What if: the customer comes shortly after noon: If bread is left, the owner touches Collected on the order. It no longer counts as left behind (usual); the customer has deleted the account: There is no name and no number any more, so nobody can be called (usual).

Done when: The order reads Not collected on both phones, and the owner has seen how often that customer did not come (usual).

**P11 A bread is taken off for tomorrow** (Owner) · F17, F08, F27 · S20 → S21 → S18 → S19 → S19 · usual
1. S20: Touches a bread
2. S21: Touches Take off for tomorrow
3. S18: Touches Tell them now
4. S19: Reads that everybody was told
5. S19: Touches Done

What if: nobody has ordered this bread: It is taken off at once for the day that the button names, and nobody has to be told. Offer again brings it back; the owner goes back before Tell them now: The bread is still on offer, and no order has changed; the owner misses flour after ordering has closed: The button names the day after, because tomorrow's bread is already being baked. For that one there is A bread failed on the Baking list (guess: the owner notices it at the dough).

Done when: Customers read that the bread is taken off, and everybody who had ordered it is Told or Called.

**P12 Closed on a day with orders** (Owner) · F18, F28, F27 · S23 → S24 → S25 → S25 → S24 → S19 · usual
1. S23: Touches Closed days
2. S24: Touches Add closed days
3. S25: Chooses the days
4. S25: Touches Close these days
5. S24: Touches Who was told
6. S19: Touches Call customer at somebody who was not reached

What if: the owner chose the wrong days: Open again frees them, the cancelled orders stay cancelled. The row stays with Who was told, where every customer can be called; nobody has ordered for these days: The days are closed without a question, and there is nobody to call; the day is opened again after ordering for it has closed: The app says before that nobody can order anew. The bakery is open that morning, and the list stays empty (guess: the dough waits for a final list).

Done when: The next open morning stands on Bread for tomorrow, and the orders for the closed days read Cancelled.

**P13 The helper gets access and loses it** (Owner) · F19, F32 · S23 → S27 → S28 → S28 → S27 → S27 · U03
1. S23: Touches Helpers
2. S27: Touches Add a helper
3. S28: Types the helper's name and phone number
4. S28: Touches Add helper
5. S27: Touches Take away access, months later
6. S27: Says yes to the question whether to end it

What if: the number has a typing mistake: The helper gets no message. The owner takes this access away and adds the right number (usual); the owner touches no at the question: Nothing changes, and the helper still sees the lists (usual).

Done when: The helper sees both lists after Add helper, and none of them any more after Take away access (usual).

**P14 The helper comes in for the first time** (helper) · F19, F03, F09 · S04 → S04 → S05 → S05 → S14 · U03
1. S04: Opens the message that the access is ready and types the phone number
2. S04: Touches Send code
3. S05: Types the code from the message
4. S05: Touches Confirm
5. S14: Reads what has to be baked

What if: the helper types another number than the one added: The app takes them for a customer and shows no list. Under Me they sign out and use the right number (usual); the owner has taken the access away in the meantime: After the code there is no list, only the breads as for any customer (usual); the helper does not have the app yet: The link in the message opens the page of the app in the app shop of the phone. After that they sign in with this number (usual).

Done when: The helper stands on the Baking list and sees neither My breads nor My bakery (usual).

**P15 The helper's access has ended** (helper) · F32 · S30 → S30 · guess: somebody who was removed must land somewhere
1. S30: Opens the app and reads that the access has ended
2. S30: Touches Go to the breads

What if: the access ended by mistake: The helper talks to the owner, who adds the same number again. After that the Baking list opens (usual); the phone has no internet when the access ends: What was loaded last can still be read. With the next connection it is gone and Access ended stands there.

Done when: The helper sees the breads like any customer and finds no list anywhere in the app (usual).

**P16 The customer has a new phone** (Customer) · F23, F07 · S01 → S04 → S04 → S05 → S05 → S08 · usual
1. S01: Touches Sign in on the new phone
2. S04: Types the same phone number as before
3. S04: Touches Send code
4. S05: Types the code from the message
5. S05: Touches Confirm
6. S08: Finds the order for tomorrow and the earlier ones

What if: the number has a typing mistake or is another one: The app takes them for somebody new and asks for a name. Going back, they type the number they ordered with; the code does not arrive before the morning: The breads stay open to look at. The order for tomorrow is baked all the same and waits under the name.

Done when: The order for tomorrow stands on My orders of the new phone, and the old phone shows only the breads.

**P17 Fewer messages, then a break** (Customer) · F34, F35 · S09 → S11 → S09 → S01 · usual
1. S09: Touches Messages to my phone
2. S11: Switches Order confirmed off
3. S09: Touches Sign out
4. S01: Sees the breads as somebody who is not signed in

What if: Sign out was touched by mistake: They touch no and are back on Me. Name, orders and switches are as before; there is an order for tomorrow when they sign out: The bread waits at the bakery as ordered. If one fails, the bakery calls, because no message reaches this phone (guess: signed out, no message can find them).

Done when: After the next sign-in Order confirmed is still off, and the earlier orders are there.

**P18 Leave for good** (Customer, helper) · F16 · S09 → S12 → S12 → S01 · usual
1. S09: Touches Delete my account
2. S12: Reads what goes and what stays
3. S12: Touches Delete for good
4. S01: Sees the breads as somebody who is not signed in

What if: they change their mind on the last screen: Nothing is deleted before Delete for good is touched. Going back leads to Me, and everything is as it was; an order is already being baked: The bread is baked and waits until noon under the name. After that the account goes by itself.

Done when: Signing in with the same number asks for a name, and My orders is empty.


## 7. Rules and figures

|  | Rule | From | Counts on |
| --- | --- | --- | --- |
| R01 | Ordering for tomorrow is closed at 8 in the evening. | U05 | F25, F04, F06, S01, S03, S07, S26, S14 |
| R02 | The owner starts the dough at 9 in the evening. | U05 | F09, F33, S14 |
| R03 | At every moment exactly one morning can be ordered: the next open one whose closing hour has not passed. From 8 in the evening on that is the morning after tomorrow. Except: Closed days are skipped. | guess: the baking list stays simple when nobody can order weeks ahead | F04, F25, F18, F05, S01, S03, S02 |
| R04 | Until ordering closes the customer changes or cancels the order for the next morning as often as they like; after that the order is being baked and nobody changes it. Except: Only a failed bread or a closed day still changes an order that is being baked. | guess: the dough is made for exactly these orders | F06, F09, S07, S14 |
| R05 | One customer has one order for one morning. Sending again replaces it. | guess: one bag with one name is easier to hand over | F04, F06, F10, S01, S03, S07, S15 |
| R06 | Each bread has a most that can be baked for one morning. | U08 | F31, F17, S22, S01, S20, S21 |
| R07 | When the most is reached, the bread is sold out for that morning. If two people want the last loaf, the order that is sent first gets it. Loaves of a changed or cancelled order can be ordered by others as soon as the change or the cancellation is sent. Except: Whoever changes an order keeps their own loaves until then, also when the bread is sold out. | guess: first come, first served | F31, F04, F06, S01, S03 |
| R08 | The customer pays in the morning, when they get the bread. | U06 | F15, F10, S07, S15, S16 |
| R09 | The app itself takes no money. The tick Collected means handed over and paid, and it can be taken back until midnight of the same day. Before 12 noon the order then waits again, after 12 noon it becomes Not collected. | guess: a wrong tick happens at a busy counter | F10, F15, S15, S16 |
| R10 | From 12 noon on, bread that was not collected is sold. | U07 | F13, F26, S15, S07, S13, S26 |
| R11 | At 12 noon every order of that morning that is not ticked off becomes Not collected by itself. Nobody owes anything for it. Except: Until midnight it can still be ticked off as collected when the customer comes late and bread is left. | guess: the person said that selling it is the end of it | F13, F10, S15, S16, S07 |
| R12 | The owner sees customers who did not collect 2 orders or more within the last 90 days. Except: An order in which a bread failed is not counted. | guess: once can happen to anybody, twice in three months is a habit | F13, S29 |
| R13 | The helper may tell customers that a bread failed. | U09 | F08, F19, S17, S18 |
| R14 | The helper reads both lists, ticks off orders and calls customers. Breads, prices, closed days, hours, helpers and the list of who does not collect belong to the owner alone. | guess: the answer names only the failed bread on top of the lists | F19, F09, F10, F17, F18, F36, F30, F27, S14, S15, S16, S20, S23, S29, S26, S24, S25, S27, S28, S19 |
| R15 | When fewer loaves come out than were ordered, the orders that were sent last lose their loaves first. The time of the first sending counts; a later change does not move an order back. Except: When all loaves of a bread are missing, everybody who still waits for it loses them. Orders that are Collected lose no loaf and get no message. Whoever cancels and orders anew gets the new time. | guess: who ordered early planned on it | F08, S17, S18 |
| R16 | When a bread fails or is taken off, its missing loaves are struck from the orders and the total falls by their price; the rest of the order stays. When nothing is left, the order is Failed. | guess: the other loaves are already baked for this customer | F08, F15, F17, S07, S15, S16, S18, S21 |
| R17 | The price at the moment of sending counts for that order, also when the owner changes it afterwards. Except: Sending the order again takes the prices of that moment. | guess: nobody should pay another amount than the one they saw | F15, F17, S03, S07, S16, S22 |
| R18 | Until 12 noon the baking list and the morning list show this morning; from 12 noon on they show the next open morning. A morning that already has sent orders counts as open. Except: From 12 noon until midnight two groups of this morning stay on the morning list: Not collected on top, and those handed over this morning below the orders of the next morning. | guess: until noon bread is handed over, after that the next morning counts | F09, F10, S14, S15 |
| R19 | For a closed day nobody can order. Orders that were already sent for it and still wait are cancelled at once and their customers are told. Except: Orders that are Collected are not cancelled and get no message. | guess: nobody bakes on a closed day | F18, F28, F27, S01, S24, S25, S07 |
| R20 | When a customer deletes their account, an order that can still be changed is cancelled and its loaves are free again. With an order that is being baked, the account is deleted at 12 noon of that morning. Earlier orders stay in the numbers, without name and phone number. | guess: the bread is already in the oven and somebody has to be able to hand it over | F16, F10, F13, S12, S15, S16 |
| R21 | When a helper's access ends, the helper sees no list, no name and no phone number from that moment on. What they ticked off and whom they told stays. | guess: the morning list must not change because somebody leaves | F32, F19, F16, S27, S30, S12, S14, S15, S16 |
| R22 | One phone number belongs to one person, and that person is a customer, a helper or the owner. Except: A customer who is added as a helper is signed out as a customer at the next touch and signs in once more. An order that was sent stays on the list and is handed over like any other. | guess: the number decides which side of the app opens | F02, F19, F23, F24, F03, S04, S28, S05, S10 |
| R23 | The bakery has one helper. | U03 | F19, S27 |
| R24 | The owner can add up to 5 helpers, each with a phone number of their own. | guess: somebody may fill in during holidays | F19, S27, S28 |
| R25 | Only the owner and the helper see names and phone numbers of customers. No customer sees anything of another customer. | usual | F10, F13, F30, F27, F02, S15, S16, S19, S29, S04, S06 |
| R26 | No text is smaller than 18 points, it grows with the letter size set on the phone, and every button is at least 48 points high. | guess: the person asked for big letters because of the old customers | F04, F05, F10, F36, F18, F19, F17, F35, F34, F15, F16, F32, F14, F33, F11, F12, F31, F13, F09, F27, F28, F29, F30, F26, F08, F06, F07, F25, F24, F03, F01, F02, F23, S01, S03, S07, S14, S15, S26, S23, S24, S25, S27, S28, S20, S21, S22, S09, S11, S12, S30, S29, S16, S19, S13, S17, S18, S08, S02, S10, S04, S05, S06 |
| R27 | The code has 6 digits and is valid for 10 minutes. | usual | F02, F23, F24, F03, S05 |
| R28 | A new code can be sent 60 seconds after the last one, and at most 5 codes go to one number within 1 hour. | usual | F02, F23, F24, F03, S04, S05 |
| R29 | After 5 wrong tries a code no longer counts, and a new one is needed. | usual | F02, F23, F24, F03, S05 |
| R30 | One phone number is signed in on one phone at a time; signing in on another phone signs the first one out. | guess: a lost phone must not keep showing the lists | F23, F02, F24, S05 |
| R31 | Breads chosen for a new order stay chosen on this phone, also while signing in. When ordering closes, they count for the next morning that can be ordered, and what is not baked or sold out then is marked. Except: Numbers of a change that was not sent are dropped when ordering closes or the customer leaves. | guess: whoever chose breads still wants bread | F01, F02, F04, S01, S03, S04, S05, S06 |
| R32 | Exactly 1 phone number opens the app as the owner: the one set up for the bakery, or the one the owner has changed it to. | guess: the owner decides about prices and names of customers | F24, F03, S04, S05, S10 |
| R33 | A name has 2 to 40 letters. | guess: short enough for a bag, long enough for full names | F03, F02, S06, S10 |
| R34 | A changed name counts at once for an order that can still be changed; an order that is being baked keeps the name it had. | guess: bags are written in the night | F03, F10, S10, S15, S16 |
| R35 | A new phone number counts only when the code sent to it is confirmed, and from then on for every order. | usual | F03, F30, S10, S05, S16 |
| R36 | One customer can order as many of a bread as are still left; there is no smaller limit for one person. | guess: the limit is set for each bread, not for each person | F04, F31, S01, S03 |
| R37 | Chosen breads are not kept for anybody; only an order that was sent takes loaves away from the others. | guess: otherwise somebody blocks bread without buying it | F04, F31, S01, S02, S03 |
| R38 | An order needs at least 1 piece of bread. | usual | F04, F06, S01, S03 |
| R39 | While somebody changes an order, the order that was sent counts until the changed one is sent. When ordering closes or the customer leaves before that, the changed numbers are dropped. | guess: nobody should lose bread by looking | F06, F04, S01, S03, S07 |
| R40 | An order, a change or a cancellation counts only when it has reached the bakery before 8 in the evening by the time at the bakery. | guess: the bread is baked at one place | F25, F04, F06, S03, S07, S26 |
| R41 | My orders shows the orders of the last 12 months. | guess: enough to look something up, not a whole life | F07, S08 |
| R42 | A bread can be reported as failed from 8 in the evening, when ordering closes, until 12 noon of the morning it was ordered for. | guess: before that a bread is taken off, after that it has been sold | F08, S14, S15, S17 |
| R43 | Loaves that were struck from an order do not come back; a sent message cannot be taken back. | guess: customers have already made other plans | F08, F17, S17, S18, S07 |
| R44 | A message is on its way until the phone reports that it has arrived. When it has not arrived 10 minutes after it was sent, the customer counts as not reached. Except: A customer who has switched off Changes to my order counts as not reached at once. | guess: long enough for a slow phone, short enough before the morning | F27, F08, F28, S19 |
| R45 | Who was told can be opened until the end of the last day it is about. | guess: afterwards nobody needs it any more | F27, F28, S19, S17, S24 |
| R46 | The helper sees who was told about a failed bread; who was told about a closed day only the owner sees. | guess: the helper cannot close days | F27, F28, S19, S24 |
| R47 | When two customers of one morning have the same name, the last 3 digits of the phone number stand behind both names. | guess: two Annas on one morning are likely | F10, S15, S16 |
| R48 | An order can be ticked off as collected only on the day it was ordered for. | guess: nobody collects bread before it is baked | F10, S15, S16 |
| R49 | Ticks made without internet are kept on the phone and count from the moment they were touched. Except: When the other one has ticked off the same order first, the first tick stays. | guess: the counter has to go on | F10, S15, S16 |
| R50 | A bread can be ordered only for mornings on the days of the week that the owner has set for it. | usual | F11, F04, F05, S01, S02, S22 |
| R51 | When the owner takes a day away from a bread or lowers its most, orders that were already sent stay as they are. | guess: what was promised is baked | F11, F31, F17, S22, S21, S14 |
| R52 | A morning for which no bread is baked is skipped like a closed day. Except: A morning that already has sent orders stays open for them: it takes no new orders, stands on both lists, and its customers can still change or cancel until ordering closes. | guess: a morning without bread is of no use | F11, F04, F25, F18, S01, S03, S14, S15 |
| R53 | Sliced or whole is chosen for each loaf by itself, and every loaf is whole until somebody chooses sliced. Except: A bread the owner has marked as not to be sliced has no choice. | guess: couples often want one of each | F12, F04, S03, S07, S14, S16 |
| R54 | Sliced bread costs the same as whole bread. | open: only the person knows whether slicing costs something | F12, F15, S03, S07 |
| R55 | When 5 or fewer of a bread are left for a morning, customers see how many. | guess: a small number helps to decide, a large one only disturbs | F31, F05, S01, S02, S03 |
| R56 | The message that the baking list is final comes at 8 in the evening before every open morning, also when nobody has ordered. Except: A morning that already has sent orders counts as open, also when its day of the week was set to closed or has lost its last bread. | guess: the owner wants to know that the list is final, also when it is empty | F33, F25, S14, S11 |
| R57 | Order confirmed comes only when the order has arrived at the bakery, and again each time it is sent anew. | usual | F14, F04, F06, S07, S03 |
| R58 | Every kind of message is switched on until the person switches it off, and the choice moves along to a new phone. | usual | F34, F14, F33, F08, F28, S11 |
| R59 | A customer who has switched off Changes to my order counts as not reached when a bread fails or a day is closed. | guess: whoever gets no message must be called | F34, F08, F27, F28, S11, S18, S19 |
| R60 | The app asks for the phone's permission to show messages 1 time: customers after their first sent order, owner and helper at their first Baking list. | guess: asked at the moment it makes sense | F34, F14, F33, S07, S14, S11 |
| R61 | The total is the number of each bread times its price, added up; nothing else is added. | guess: no other cost was mentioned | F15, S01, S03, S07, S15, S16 |
| R62 | Whoever signs in again before the account is deleted at 12 noon keeps the account and all orders. | guess: an accident should not cost the account | F16, F02, S12, S05 |
| R63 | After signing out no name, no order, no list and no chosen bread of this person is left on the phone. | guess: the next person must find nothing | F35, F04, S09, S23, S01 |
| R64 | Signing out changes no order: what was sent is baked and waits at the bakery. | usual | F35, F09, F10, S09 |
| R65 | Take off for tomorrow and Offer again for tomorrow always count for the morning that can be ordered at that moment, and the button names that day, such as “Take off for Sunday”. | guess: in the evening tomorrow is already being baked | F17, F25, S21, S20 |
| R66 | A bread can be saved only with a name, its contents, a price above 0, at least 1 baking day and a most of at least 1. Except: The picture may be missing; the first letter of the name then stands large in its place, in the row and on One bread. | usual | F17, F11, F31, S22, S01, S02, S20, S21 |
| R67 | A removed bread can no longer be ordered from the next open morning on; what is already being baked is still handed over. | guess: the shop goes on without that bread | F17, F05, F04, S21, S01, S02 |
| R68 | The owner can close any morning up to 12 months ahead, and the morning of today until 12 noon. | guess: illness comes in the night, holidays are planned early | F18, F28, S24, S25 |
| R69 | When a closed day is opened again, it can be ordered at once; orders that were cancelled for it stay cancelled. Except: When ordering for that morning has already closed, opening it again brings no ordering back, and the list stays empty. | guess: the loaves were already given up | F18, F28, F04, S24, S01, S07 |
| R70 | An access that was added waits without an end until the helper signs in or the owner takes it away. | guess: nobody is surprised by a deadline | F19, F32, S27, S04 |
| R71 | No order can be sent before the owner has saved the address, the phone number, the money and the hours of at least 1 day of the week. | usual | F36, F04, S26, S01, S03 |
| R72 | A day of the week that is set to closed or has no hours is skipped in ordering like a closed day. Except: A morning that already has sent orders stays open for them: it takes no new orders, stands on both lists, and its customers can change or cancel until 8 in the evening. The day is closed from the following week on. | guess: one entry for every rest day is enough | F36, F18, F04, F25, S26, S01, S03, S14, S15, S13 |
| R73 | As long as a customer is not reached, a line on top of Baking list, Morning list and My breads says how many still have to be called. Except: For a closed day only the owner sees this line. | guess: otherwise nobody notices it after leaving the list | F27, F08, F28, F09, F10, F17, S14, S15, S20, S19 |
| R74 | All closing hours, messages, noon and midnight follow the time at the bakery. It is taken from the owner's phone when the details are saved for the first time, and the owner can correct it. | guess: the app cannot tell the place from the address | F36, F25, F33, F13, S26, S01, S03, S07, S14, S15 |


## 8. Messages to the phone

|  | When | To | Text | Opens | Switch | From |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | directly after Send code or Send a new code, as a text message (F02, F23, F24, F03) | the one who typed the number | 482 916 is your code for Morning Bread. Please do not pass it on to anybody. | S05 | always comes | usual |
| M2 | directly after Tell them now, when some bread is left in the order (F08, F17) | each one who loses loaves but keeps a part of the order | Sorry, Anna: 1 rye loaf is missing from your order for Saturday. We have the rest for you, and you pay less. Your bakery | S07 | Changes to my order | usual |
| M3 | directly after Tell them now, when nothing is left in the order and ordering for that morning has closed (F08, F17) | each one whose whole order falls away | Sorry, Anna: there is no rye loaf for you on Saturday. Nothing else was in your order, so please do not come for it. Your bakery | S07 | Changes to my order | guess: they need not set out at all |
| M4 | directly after Close these days, to everybody with an order for one of these days (F28) | each one whose order is cancelled by it | Sorry, Anna: the bakery is closed on Saturday. Your order for that morning is cancelled, you pay nothing. Your bakery | S07 | Changes to my order | usual |
| M5 | directly after an order has arrived, also when it was changed and sent again (F14) | the one who sent the order | Thank you, Anna. Your order for Saturday has arrived: 2 rye loaves, 4 rolls. Your bakery | S07 | Order confirmed | usual |
| M6 | in the evening when ordering closes, when there is at least one order for the next morning (F33) | owner and helper | The baking list for Saturday is final: 64 pieces for 23 orders. | S14 | Baking list is ready | usual |
| M7 | in the evening when ordering closes, when there is no order for the next open morning (F33) | owner and helper | Nobody has ordered bread for Saturday. The baking list is empty. | S14 | Baking list is ready | guess: a missing message would look like a fault |
| M8 | directly after the owner touches Add helper, as a text message; its link opens My phone number, or the page of the app in the app shop when the phone does not have it (F19) | the one whose number was added | Hello Jonas, you can now see the lists of the bakery in the app Morning Bread. Sign in with this phone number: [link to the app] | S04 | always comes | usual |
| M9 | directly after Tell them now, when nothing is left in the order and that morning can still be ordered (F08, F17) | each one whose whole order falls away while ordering is open | Sorry, Anna: there is no rye loaf for you on Saturday, and nothing else was in your order. You can still order another bread in the app. Your bakery | S07 | Changes to my order | guess: there is still time for another bread |


## 9. What the app must remember

| Thing | Details | How many | Counts on | From |
| --- | --- | --- | --- | --- |
| T1 Order | who ordered, and the name for the bag, for which morning, when it was sent for the first time: this decides who loses loaves first, a later change does not alter it, when it was changed last, the breads in it, the total, who handed it over and when, whether something is missing in it: set by owner or helper with Tell them now, not taken away again | about 20 to 80 for one morning (guess) | F04, F06, F07, F09, F10, F13, F14, F15, F23, F25, F28, F18 | guess: what is needed to bake, pack and hand over |
| T2 Bread in an order | which bread, with its name when the order was sent, how many, and how many of them sliced, price for one piece when the order was sent, how many are missing because the bread failed or was taken off | about 1 to 5 in one order (guess) | F04, F12, F15, F08, F06, F09 | usual |
| T3 Bread | name, picture, if there is one, what is in it, and what somebody could be allergic to, price for one piece, days of the week on which it is baked, the most for one morning, whether it can be sliced, since when it is on offer, and when it was removed | about 10 to 30 breads (guess) | F17, F01, F05, F11, F12, F31 | guess: what the baker and the customer ask about a bread |
| T4 Bread for one morning | which bread and which morning, how many are ordered, and how many of them sliced, the most for this morning, how many are missing: set by owner or helper with Tell them now, not taken away again, who took it off or reported it, and when | about 10 to 30 for each morning (guess) | F09, F04, F08, F11, F17, F25, F31, F33 | guess: what has to be known to bake and to stop ordering in time |
| T5 Person | name, phone number, whether they are customer, helper or owner, since when they are there, which messages are switched on, whether somebody is signed in on a phone right now: signing in sets it, signing out takes it away | about 100 to 500 people (guess) | F03, F02, F23, F24, F34, F35, F16, F19 | guess: only what is needed for a bag and a call |
| T6 Helper access | name of the helper, phone number of the helper, when the owner added them, since when they are signed in, when the access ended, and who ended it | 1 helper now, a handful over the years (guess) | F17, F19, F32, F16 | guess: enough to know who may see the lists |
| T7 Notice to a customer | which customer and which order, what happened: a bread failed, a bread was taken off, or a closed day, which bread and how many are missing, who told it and when, whether the message arrived, who called, and when | a few in most weeks, up to 80 on a closed day (guess) | F08, F27, F28, F30 | guess: enough to know who still has to be called |
| T8 Closed day | first and last closed day, a few words why, which customers read, when the owner closed them, how many orders were cancelled for it | about 10 to 40 days a year (guess) | F17, F18, F28, F27 | usual |
| T9 Bakery details | address, phone number, the money the prices are in, hours for each day of the week; a day without hours counts as closed, from when ordered bread is ready; it may stay empty, time zone of the bakery: taken from the owner's phone at the first saving, corrected by the owner, when the details were changed last | one for the whole app (guess) | F17, F36, F26, F29, F15, F25 | open: only the owner knows address, number, hours and money; they stay empty until typed |

The life of things: every state, how it comes about, what the others see.

| Thing | State | How it gets there | What the others see | What goes on, what comes next | Message |
| --- | --- | --- | --- | --- | --- |
| T1 | Ordered (usual) | The customer touches Send order, and it reaches the bakery. | The number ordered on My breads goes up at once. The Baking list and the Morning list show it as soon as they show its morning. | The customer can change or cancel it until ordering closes. A message goes out that it has arrived. |  |
| T1 | Being baked (usual) | Ordering for that morning closes. | On the evening before, the customer reads “Your bread is being baked”, on the day itself “Collect today, until 12 noon”. Owner and helper see the final numbers. | The customer can no longer change it. Next it is Collected or Not collected; a failed bread or a closed day can still change it. |  |
| T1 | Collected (usual) | Owner or helper touches Collected when the bread is handed over and paid. | The customer reads Collected. On the Morning list it moves to those handed over. | It is finished: a failed bread or a closed day no longer touches it, and no message goes out for it. On the same day owner or helper can take the tick back: before noon it waits again, after noon it is Not collected. |  |
| T1 | Not collected (usual) | It becomes so by itself when the bread has stopped waiting and nobody has ticked it off, or when a tick is taken back after noon. | The customer reads that the bread may have been sold. The owner sees it in the list of those who did not come. | Nobody owes anything. If the customer still comes that day, owner or helper can touch Collected. |  |
| T1 | Cancelled (usual) | The customer touches Cancel order and says yes, the owner closes that day while the order still waits, or the customer deletes the account in time. | It is gone from the Baking list. The customer reads who cancelled it, they or the bakery. | Its loaves can be ordered by others. When the bakery closed the day, a message goes out. The customer can order anew. |  |
| T1 | Failed (usual) | The last bread in it has failed or was taken off. | The customer reads that nothing is left; after ordering has closed also that they need not come. On the Morning list there is nothing to hand over. | There is nothing to pay. A message goes out. As long as that morning can still be ordered, the customer can send a new order, which reads Ordered. If the customer deletes the account, “Deleted account” stands where the name was, here and in all finished orders. |  |
| T3 | On offer (usual) | The owner touches Save bread on a new bread. | Customers see it with picture, contents and price; the helper sees it once it is ordered. | It can be ordered for its days. The owner can change it, take it off for one morning or remove it. |  |
| T3 | Removed (usual) | The owner touches Remove bread and says yes. | Customers no longer find it. In earlier orders its name and price stay. | Nobody can order it any more. Loaves for a morning that can still be ordered are struck, and a message goes out. It does not come back; the owner adds it as a new bread. |  |
| T4 | Can be ordered (usual) | The morning is the next open one, and the bread is baked on that day of the week. | Customers see it with Plus and Minus. Owner and helper see the ordered number grow. | It becomes Sold out, the owner takes it off, or ordering closes and it is Being baked. |  |
| T4 | Sold out (usual) | The last free loaf is ordered. | Customers read “Sold out” below the name, and Plus is grey. Whoever has it in their sent order can take it away, or go back up to the number they had. | It can be ordered again when a changed or cancelled order that gives loaves back is sent, or when the owner raises the most. Otherwise it is Being baked when ordering closes. |  |
| T4 | Taken off (usual) | The owner touches Take off for tomorrow. | Customers read that it is not baked for this morning. Whoever had ordered it loses the loaves. | A message goes out to those customers. The owner can offer it again; whoever still wants it orders anew. |  |
| T4 | Being baked (usual) | Ordering closes, and at least one is ordered. | Owner and helper see the final number. Customers read Being baked on their order. | Nobody orders or cancels any more. When some are missing it stays Being baked with a smaller number; when all are missing it is Failed. |  |
| T4 | Failed (usual) | Owner or helper reports all loaves as missing and touches Tell them now. | Customers read on My order that it is missing. On the lists it stands with who reported it. | A message goes out to everybody who ordered it. It stays that way for this morning; the next morning begins anew. |  |
| T5 | Active (usual) | They confirm the code and save a name; a helper by signing in. | Owner and helper see name and number at the orders. Other customers see nothing. | They can order, read their orders and get messages until they delete the account. |  |
| T5 | Leaving | They touch Delete for good while their order is being baked. | Owner and helper still see name and number, so that the bag finds its person. | They are signed out and get no messages. At noon of that morning the account is deleted by itself; signing in before that makes it Active again. |  |
| T5 | Deleted (usual) | They touch Delete for good, or noon has come for somebody who is Leaving. | “Deleted account” stands where the name was, without a number and without Call customer. | An order that could still be changed is cancelled and its loaves are free. Earlier orders count on without a name. The same number can start anew, with nothing from before. |  |
| T6 | Added (usual) | The owner types name and phone number and touches Add helper. | The owner sees “has not signed in yet” under Helpers. The helper gets a message. | It waits until the helper signs in or the owner takes it away. A message goes out that the access is ready. Whoever was a customer until now is signed out at the next touch and asked to sign in once more. |  |
| T6 | Active (usual) | The helper signs in with this number, also when they were signed in as a customer before. | The owner sees since when. Customers see nothing of it. | The helper reads both lists, ticks off orders and gets the message about the baking list. The owner can end it at any time. |  |
| T6 | Ended | The owner touches Take away access and says yes, or the helper deletes the account. | The helper sees no list any more. The owner finds it at the bottom of Helpers with the day: with the name when the owner ended it, as “Former helper, has left” without name and number after a deleted account. | What they ticked off and whom they told stays; after a deleted account “Former helper” stands there. Messages about the baking list stop. Who still has an account is a customer again, with their earlier orders. The owner can add the same number again. |  |
| T7 | On its way | Tell them now is touched or a day is closed, and the message leaves for the phone. | Owner and helper see it as still on its way. The customer already reads the change on My order. | It becomes Told when the phone reports the message, and Not reached by itself when that does not happen in time. |  |
| T7 | Told (usual) | The phone reports that the message has arrived. | The customer has the message and reads the change on My order. Owner and helper see the time. | Nothing more has to be done. |  |
| T7 | Not reached | The message has not arrived on the phone in time; with Changes to my order switched off it is so at once. | Owner and helper see it on top of Who was told, and both lists say that somebody has to be called. The customer reads the change only when opening the app. | Somebody calls the customer and touches Mark as called. When the message arrives after all, it becomes Told by itself. |  |
| T7 | Called (usual) | Owner or helper touches Mark as called after the call. | Owner and helper see who called and when. The customer sees nothing of it. | Nobody has to call again. When the customer deletes the account, “Deleted account” stands here without a number, and nobody has to be called. |  |


## 10. Outside services, and without internet

| Service | For | In the preview | Counts on | From |
| --- | --- | --- | --- | --- |
| Codes by text message | Sends the code for signing in and tells a new helper that the access is ready. | No message is sent; the code is shown on the screen where it has to be typed. | F02, F23, F24, F03, F19 | usual |
| Messages to the phone | Brings order confirmed, a failed bread, a closed day and the finished baking list to a phone that is not looking at the app. | The message appears inside the app as a line at the top. | F14, F08, F28, F33, F34 | usual |
| Shared store for breads, orders and pictures | Keeps breads, pictures, orders and names so that customers, helper and owner see the same at the same time. | Example breads and example orders stand on the phone itself and start afresh at every opening. | F04, F05, F07, F09, F10, F17, F31 | usual |

**Without internet:** A button that cannot be used now stays where it is, in grey, and can still be touched. A touch says in one sentence why, for example that ordering for tomorrow closed at 8 in the evening, that there is no internet, or that only the owner can do this. What was loaded last stays readable, with the time it was loaded (guess: old customers should be told why something does not work instead of wondering); The breads, their own orders, the two lists and the bakery's details, as loaded last, can be read; calling works (usual); Collected and Take back are kept on the phone and sent with the next connection (guess: mornings at the counter cannot wait); Sending, changing or cancelling an order, telling customers and changing breads do not work; nothing of it is sent later (guess: two people could want the last loaf).


## 11. The look

**Style:** Shop counter: Friendly and tidy, like bread laid out in rows behind the glass (guess: you left this to us). Not chosen: Chalkboard at the door, Warm roll, Order pad.

**Colours:** Rye crust: but the button dark green, like my shop door. Rye crust: ground #FAF5EC, card #FFFFFF, text #2B2018, quiet text #67574A, buttons and what matters most #134925, text on them #FFFFFF, marks and chosen things #874619, text on those #FFFFFF (U10). Not chosen: Blue apron, Oven at night, Raspberry jam.

**Main screen:** Order list with plus and minus: All breads for tomorrow in short rows; you add loaves right there and see the total below (U11). Not chosen: Breads with big pictures, My bread for tomorrow first.

**An app they like:** WhatsApp, my old customers can use it too, big letters please (U12).

**One thought**: It is like standing at the counter: point at the bread, say how many, done. (guess: they know the counter, not apps)

**Where pictures stand**: A small picture stands in each row and a large one on One bread; without one, the first letter. (guess: people recognise bread by its look)

**Words**: Says “your bread” and “collect”, never “checkout” or “error”; a refusal says why: “Closed for Saturday, these are for Sunday.” (guess: the bakery talks to neighbours)

**Must work for**: Old customers must be able to use it too, with big letters. (U12)

**Must not look like**: A big online shop with offers, stars, moving pictures and a basket sign in the corner. (guess: nobody here is looking for a bargain)


## 12. The screens

At the bottom for Customer: S01 Bread for tomorrow, S08 My orders, S09 Me.

At the bottom for helper: S14 Baking list, S15 Morning list, S09 Me.

At the bottom for Owner: S14 Baking list, S15 Morning list, S20 My breads, S23 My bakery.

### Getting in

**S04 My phone number** · Customer, helper, Owner · opened by a message that the access to the bakery is ready · from S01, S03, S09, S10, M8 · F02, F23, F24, F19, F03 · R22, R25, R26, R28, R31, R32, R70 · usual
For: Why do they want my number, and what happens next? Shows, the most important first: At the top: “Your phone number, so that we know whose bread it is.” (guess: says at once what it is for); One large field for the number, with the country in front already filled in from the phone; Below it: “We send you a message with a code.”; The line: “Only the bakery sees your number.”. One can: Send code: Sends a message with a code to this number and opens the field for the code → S05. Special moments: the number cannot be right: “This number is too short. Please look at it again.” What was typed stays; the owner opens the app as the very first person: The number set up for the bakery is typed here too. Nothing on the screen says that it is the bakery's (guess: the same way in for everybody); somebody comes from Change number: At the top stands “Your new phone number”. The old one counts until the new one is confirmed; a helper whose access has ended signs in again: The number is taken like any customer's. The lists stay closed (guess: they are free to buy bread); a customer was just added as a helper: “You can now see the lists of the bakery. Please sign in once more.” After the code the Baking list opens (guess: the number changes sides only with a new code).

**S05 Type the code** · Customer, helper, Owner · from S04, M1 · F02, F23, F24, F03 · R22, R26, R27, R28, R29, R30, R31, R32, R35, R62 · usual
For: Where is the code, and did I type it right? Shows, the most important first: At the top: “We sent the code to” and the number as it was typed; A large field for the code; when the phone allows it, the code fills itself in; Below: how long until a new code can be sent. One can: Confirm: New: Name on the bag. Unsent order: Check my order. Customer: My orders. Bakery: Baking list. Number changed: back to that screen → S06 or S03 or S08 or S14 or S10; Send a new code: Sends another code to the same number; the one before no longer counts → S05. Special moments: a wrong code: “This code is not right. Please compare it with the message.” The field is empty again; the code is too old or was typed wrong too often: “This code is too old.” Send a new code brings another one; somebody changes to a number that is taken: “This number already belongs to somebody else.” The old number stays, and going back lets them type another one.

**S06 Name on the bag** · Customer, helper, Owner · from S05 · F02, F03 · R25, R26, R31, R33 · usual
For: Which name will stand on my bag? Shows, the most important first: At the top: “What name shall we write on your bag?”; One large, empty field for the name; Below: “Only the bakery sees this name.” (guess: strangers never see it). One can: Save name: With an unsent order back to Check my order, the owner to Baking list, all others to Bread for tomorrow → S03 or S14 or S01. Special moments: the owner signs in for the first time: The question is “What is your name?”, and the line about the bag is missing (guess: the owner has no bag); somebody closes the app before saving a name: This screen comes again at the next opening. Without a name no order can be sent; another customer has the same name: The name is taken as typed. The app says nothing about the other customer (guess: customers must not hear of each other).

### My profile

**S10 My name and phone number** · Customer, helper, Owner · from S05, S09, S23 · F03 · R22, R26, R32, R33, R34, R35 · usual
For: Are my name and my number still right? Shows, the most important first: The name in a large field, with “This stands on your bag” above it; Below it the phone number, as large as the name; At the bottom: “Only the bakery sees your name and number.”. One can: Save: Keeps the name and goes back to Me; the owner goes back to My bakery → S09 or S23; Change number: Opens the field for the new number; a code goes there first → S04. Special moments: the owner or the helper stands here: “Your name” stands above the field, and “Customers do not see it” below (guess: they have no bag); the new number was just confirmed: “Your new number is saved. Please sign in with it from now on.”; the name is changed while the bread is being baked: “Your bread for tomorrow still waits under the old name.” (guess: the bag is already written).

### What the app is for

**S01 Bread for tomorrow** · Customer · main place 1 · opened by first opening · from S02, S06, S07, S08, S09, S12, S23, S30 · F01, F04, F05, F11, F15, F18, F25, F31 · R01, R03, R05, R06, R07, R19, R26, R31, R36, R37, R38, R39, R50, R52, R55, R61, R63, R66, R67, R69, R71, R72, R74 · usual
For: Which breads can I have tomorrow, and what do they cost? Shows, the most important first: At the top, large: the morning it is for, such as “Bread for Saturday”, and until when one can order; One row for each bread: small picture, name, price, and Minus, number, Plus; First, by name, the breads that can be ordered and all breads of their own sent order; below them the others; In the lower rows Minus, number and Plus stay, with the reason below the name: Sold out, Taken off, not baked that day; At the bottom, always in sight: how many pieces, the total and Order for tomorrow. One can: Open bread: Opens this bread with a large picture and its contents → S02; Plus: Adds one, up to what is free plus what they already have; otherwise it is grey and says why → S01; Minus: Takes one away, also from a bread in their order that has sold out; at none it is grey → S01; Order for tomorrow: Names the day, such as “Order for Sunday”; leads to the check. A change without any bread asks whether to cancel → S03 or S07 or S01; Sign in: Stands at the top only for somebody who is not signed in; opens the field for the number → S04. Special moments: no bread has been entered yet: “The bakery is still filling its shelf. Please look again soon.” (guess: the shop has to start somewhere); the bakery is closed tomorrow: “Closed until Monday” and the owner's words stand at the top. The breads are those for the next open morning; ordering for tomorrow has closed: “Ordering for Saturday is closed. These are the breads for Sunday.” Breads chosen for a new order are still chosen; what is not baked or sold out is marked; there is an order for this morning, or Change order was touched: “You have already ordered. Sending again changes your order.” The numbers as they were sent stand in the rows; after a Failed or Cancelled order they start at none; breads are there, but address, phone number, money or hours are missing: “You can already look. Ordering starts as soon as the bakery is ready.” Order for tomorrow is grey and says the same when touched (guess: the owner may need days to set everything up); no bread is left while an order is being changed: “Cancel the order for Saturday?” Yes cancels it and opens My order, no brings back the numbers of the sent order. Without a sent order the button is grey.

**S02 One bread** · Customer · from S01 · F01, F05, F11, F04 · R03, R26, R37, R50, R55, R66, R67 · usual
For: What is in this bread, and do I like it? Shows, the most important first: A large picture, below it name and price; What is in it, and in a line of its own what somebody could be allergic to; On which days it is baked, and whether it can be sliced. One can: Add to my order: Puts one of it into the order and goes back to the list, where the number has changed → S01. Special moments: all loaves for that morning are ordered: “Sold out for Saturday.”; it is not baked on that morning: “Not baked on Saturday. The next time is Tuesday.”; this bread was already chosen: “2 are in your order.” Add to my order makes it one more.

**S03 Check my order** · Customer · from S01, S05, S06 · F04, F12, F15, F02, F25, F31 · R01, R03, R05, R07, R17, R26, R31, R36, R37, R38, R39, R40, R52, R53, R54, R55, R57, R61, R71, R72, R74 · usual
For: Is everything right before I send it? Shows, the most important first: At the top the morning, such as “For Saturday morning”; A bread that can be sliced has a row for each loaf: name, price, and sliced or whole beside it; The total, with “You pay when you collect it”; The name for the bag, once somebody is signed in; Any other bread has one row: “40 rolls”, the price for one and the price for all (guess: forty rolls would be forty rows). One can: Choose sliced or whole: Changes this one loaf from whole to sliced and back → S03; Send order: Sends the order; as soon as it has arrived, My order opens → S07 or S03; Sign in to order: Stands in place of Send order for somebody who is not signed in; leads to the phone number → S04. Special moments: a chosen bread was sold out in the meantime: “The rye loaf is gone, 1 of your 2 is left.” The row is marked, and the total is new; ordering has closed while a new order was being chosen: “Ordering for Saturday has just closed. Do you want these breads for Sunday?” Yes changes only the morning and marks what is missing then; the order goes out with Send order; sending did not work: “Your order did not arrive. Nothing is ordered yet.” The breads stay, and Send order can be touched again; an order is being changed: “This takes the place of your order for Saturday.” The old and the new total stand below each other; ordering has closed while an order was being changed: My order opens as it was sent and says that ordering has just closed. Nobody is asked about Sunday.

**S07 My order** · Customer · opened by a message · from S01, S03, S08, M2, M3, M4, M5, M9 · F06, F07, F14, F15, F08, F28, F29, F25, F13 · R01, R04, R05, R08, R10, R11, R16, R17, R19, R26, R39, R40, R43, R53, R54, R57, R60, R61, R69, R74 · usual
For: Has my order arrived, and what do I have to do? Shows, the most important first: At the top, large: the state of the order and the morning, such as “Ordered for Saturday morning”; Below it what comes next: until when it can be changed, or from when until when it waits; Each bread: how many, name, sliced or whole, price; The total, with “You pay when you collect it”; The name under which the bag waits. One can: Change order: Opens the breads with the numbers of this order; it counts until a new one is sent → S01; Cancel order: Asks “Cancel the order for Saturday?”; after yes it reads Cancelled, after no all stays → S07; Where to collect: Opens address, hours and until when the bread waits → S13; Call the bakery: Opens the phone with the number of the bakery; afterwards one is back here → S07; Order bread: Stands there when nothing is left and that morning can still be ordered; all rows start at none → S01. Special moments: a bread of the order has failed or was taken off: “Sorry, 1 rye loaf is missing.” It is crossed out, the total is lower. When nothing is left after closing: “Failed. Please do not come.”; the bakery has closed that day: “Cancelled. The bakery is closed on Saturday, you pay nothing.”; the evening before, after ordering has closed: “Your bread is being baked.” Call the bakery stands on top of the other buttons; nobody came for the bread: “Not collected. The bread may have been sold. You owe nothing.” Call the bakery stands below (guess: no reproach, they are neighbours); it is the day of collecting: “Collect today, until 12 noon” stands on top, from midnight on. With a ready time: “Your bread waits from 7 until 12 noon”, without one: “in the morning, until 12 noon”; the only bread was taken off while ordering is still open: “Nothing is left of your order. You can still order another bread for Saturday until 8 in the evening.” Order bread stands below (guess: the morning is not lost yet).

**S08 My orders** · Customer · main place 2 · from S05 · F07, F23 · R26, R41 · usual
For: What have I ordered, and what comes next? Shows, the most important first: On top, under “Coming”: orders that are Ordered or Being baked, the next morning first; Below, under “Earlier”: Collected, Not collected, Cancelled and Failed, the newest on top; One row holds the morning, how many pieces, total and state; on the day itself “Collect today, until 12 noon”. One can: Open order: Opens this order with all its breads → S07; Order bread: Leads to the breads that can be ordered now → S01. Special moments: no order yet: “You have not ordered anything yet.” Order bread stands below; somebody is not signed in: “Your orders stand here when you are signed in. Sign in is under Me.” Order bread stands below; only earlier orders are there: “Nothing ordered for the next morning.” Order bread stands above the earlier ones.

**S13 The bakery** · Customer, helper · from S07, S09 · F26, F29 · R10, R26, R72 · usual
For: Where do I get my bread, and until when? Shows, the most important first: At the top, large: “Your bread waits from 7 until 12 noon”; without a ready time “in the morning, until 12 noon”; The address as the owner has written it, in large letters; The hours of the bakery for each day of the week, today marked; The phone number, beside the button for calling. One can: Call the bakery: Opens the phone with the number of the bakery; afterwards one is back here → S13. Special moments: the owner has entered nothing yet: “The bakery has not written its address here yet.”; an order of this morning was not collected: “It is after 12 noon. Your bread may have been sold, please call.”; the bakery is closed today: “Closed today” and the next open day stand above the hours. Whoever has an order for this morning reads that the bakery is open for it.

### Between people

**S17 A bread failed** · helper, Owner · from S14, S15 · F08 · R13, R15, R26, R42, R43, R45 · usual
For: Which bread is missing, and how many? Shows, the most important first: At the top the morning it is about; One row for each ordered bread, by name: how many of it still wait; one touches the bread; At the chosen bread: “How many are missing?”, large, with plus and minus; it starts with all that still wait; At a bread reported before: how many, by whom and when. One can: Show who gets none: Leads to the customers who get none or fewer; nothing is sent yet → S18; Who was told: Opens the list of those who have already been told for this morning → S19. Special moments: no orders at all: “Nobody has ordered bread for this morning. Nobody has to be told.”; ordering for the morning on the list is still open: “Tomorrow's bread is not being baked yet.” The owner also reads that a bread is taken off under My breads (guess: nothing is in the oven yet); all loaves of this bread are already missing: “All of them are reported already.” The number cannot go above the loaves of orders that still wait; some customers have already collected this bread: “5 rye loaves are already collected, 3 still wait.” Only these 3 can be reported as missing (guess: what is paid and carried home cannot be missing).

**S18 Who will be told** · helper, Owner · from S17, S21 · F08, F17 · R13, R15, R16, R26, R43, R59 · usual
For: Who gets the bad news, and is it right? Shows, the most important first: At the top: the bread, the morning, how many are missing and how many customers are told; One row for each of them: name, how many they lose, what is left of the order; The latest order stands on top and loses first; the time of its first sending counts, not of a change; Below, the message word for word as it arrives on the phone; Orders that are already Collected are not on the list. One can: Tell them now: Strikes the loaves, sends the message to everybody on the list and shows who got it → S19. Special moments: the owner comes from Take off for tomorrow: “Rye loaf is taken off for Saturday” stands on top. It goes off when Tell them now is touched; a customer has switched off Changes to my order: “Has to be called” stands in the row, because no message comes to this phone; somebody orders or cancels while the list is open: The list changes, and the new row is marked. Tell them now has to be touched once more (guess: until closing orders still change).

**S19 Who was told** · helper, Owner · from S14, S15, S17, S18, S20, S21, S24 · F27, F30, F28, F08 · R14, R25, R26, R44, R45, R46, R59, R73 · usual
For: Does everybody know, or do I still have to call somebody? Shows, the most important first: At the top what it is about, such as “Rye loaf for Saturday, 5 customers”; First, under “Still to call”, everybody who is Not reached, with name, number and what they lose; Then, under “On its way”, everybody whose message has not arrived yet, with “3 messages are still on their way”; Below, under “They know”: who is Told, with the time, and who is Called, with by whom; In each group the names stand from A to Z; every row has the number and Call customer. One can: Call customer: Opens the phone with the customer's number; afterwards one is back here → S19; Mark as called: Moves the customer down to “They know”, with the name of the caller and the time → S19; Done: Leads back to where one came from: Baking list, Morning list, My breads, Bread in my bakery or Closed days → S14 or S15 or S20 or S21 or S24. Special moments: nobody has to be called: “Everybody has got the message.” It stands there only when nobody is On its way or Not reached; Done is touched while somebody still has to be called: “2 customers do not know it yet. Leave all the same?” (guess: the bakery must not forget anybody); one of the customers has deleted the account: “Deleted account” stands under “They know”, as the only row without a number and without Call customer; Done is touched while messages are still on their way: “3 messages are still on their way.” Done works; if one does not arrive, both lists say so on top (guess: the helper wants to go on working).

### Made for these people

**S14 Baking list** · helper, Owner · main place 1 · opened by a message · from S05, S06, S19, M6, M7 · F09, F25, F33, F12, F24, F19 · R01, R02, R04, R14, R18, R21, R26, R42, R51, R52, R53, R56, R60, R72, R73, R74 · usual
For: How much of each bread do we bake? Shows, the most important first: At the top the morning, with “Final” or “Still open, numbers can change”; One row for each ordered bread, sorted by name: a very large number and the name; In the same row how many of them are sliced and how many whole; How many are missing stands in the row of the bread; when all are missing, it stands at the end; At the bottom: how many pieces for how many orders. One can: A bread failed: Opens the choice of the bread that is missing → S17; Who was told: Stands beside the line on top; opens the list of those who still have to be called → S19. Special moments: the owner is here for the first time and has no breads: “Nothing to bake yet. Add your breads under My breads, address and hours under My bakery.” (guess: the first step has to be clear); there are breads but no orders: “Nobody has ordered for Saturday yet.”; the bakery is closed the next day: “Closed until Monday.” Below stands the list for the next open morning; somebody did not get a message: “2 customers still have to be called” stands on top until all are called. After a closed day only the owner reads it (guess: otherwise nobody notices it after leaving that list); the day of the week was set to closed, but there are orders for it: “Open for the 6 orders already sent, nobody can order any more.” The list counts them as on any other morning (guess: these customers were promised bread).

**S15 Morning list** · helper, Owner · main place 2 · from S19 · F10, F15, F13 · R05, R08, R09, R10, R11, R14, R16, R18, R20, R21, R25, R26, R34, R42, R47, R48, R49, R52, R61, R72, R73, R74 · usual
For: Who is standing in front of me, and which bag is theirs? Shows, the most important first: At the top the morning and how many bags are still waiting, below it a large field for a name; First everybody whose bread still waits, by name from A to Z: Ordered or Being baked; One row holds the name, the breads, sliced or whole, and the total to pay; Below, under “Handed over”: Collected, the latest on top; At the end, under “Nothing to hand over”: Failed and Cancelled, so that one can explain it; From noon until midnight, on top: the orders of this morning that are Not collected (guess: latecomers are served on the same day); In the same hours, below the next morning's orders: “Handed over this morning”, Collected, the latest on top (guess: a wrong tick must be found again). One can: Find a name: Shows only the names with these letters while one is typing → S15; Open order: Opens everything about this order → S16; Collected: Ticks the order off as handed over and paid; it moves down → S15; A bread failed: Opens the choice of the bread that is missing → S17; Not collected: Opens the customers who often do not come; only for the owner → S29; Who was told: Stands beside the line on top; opens the list of those who still have to be called → S19. Special moments: no orders: “Nobody has ordered for this morning.”; all bags are gone: “Everything is handed over.” Only the lower groups stand there; no internet at the counter: Collected works all the same. The tick waits on this phone and goes out with the next connection (guess: mornings at the counter cannot wait for the internet); the list already shows a morning that can still be ordered: “Still open, orders can change until this evening.” Collected is grey until that morning; somebody did not get a message: “2 customers still have to be called” stands on top until all are called. After a closed day only the owner reads it (guess: the helper stands here in the morning).

**S16 Order of a customer** · helper, Owner · from S15, S29 · F10, F15, F12, F30, F13 · R08, R09, R11, R14, R16, R17, R20, R21, R25, R26, R34, R35, R47, R48, R49, R53, R61 · usual
For: What goes into this bag, and what does it cost? Shows, the most important first: At the top, large: the name and the state of the order; Each bread: how many, name, sliced or whole, price; The total to pay, large; The morning, when the order was sent, and the phone number of the customer. One can: Collected: Ticks the order off as handed over and paid; the screen shows who did it and when → S16; Take back: Stands in place of Collected once ticked off; before noon the order waits again, after noon it is Not collected → S16; Call customer: Opens the phone with the customer's number; afterwards one is back here → S16. Special moments: a bread of this order has failed: The missing loaves are crossed out, the total is lower, and it says whether the customer was told; nobody came for the bread in time: “Not collected since noon.” Collected can still be touched when the customer comes today and bread is left; the customer has deleted the account: “Deleted account” stands where the name was, without number and Call customer.

### Safety

**S29 Not collected** · Owner · from S15 · F13, F30 · R12, R14, R25, R26 · usual
For: Who orders and does not come, and how often? Shows, the most important first: At the top, in one sentence, from how many orders on somebody stands here; One row for each customer: name, how often, and the day of the last time; Who does it most often stands on top; with the same number the latest one comes first. One can: Open order: Opens the last order this customer did not collect → S16; Call customer: Opens the phone with the customer's number; afterwards one is back here → S29. Special moments: nobody stands on the list: “Everybody collects their bread.”; somebody on the list has an order for the next morning: “Has ordered for tomorrow” stands in the row (guess: the owner may want to call before baking); a customer on the list deletes the account: The row is gone together with the name and the number.

**S30 Access ended** · helper · opened by opening the app after the owner took the access away · F32 · R21, R26 · usual
For: Why do I no longer see the lists? Shows, the most important first: Large: “Your access to the lists of the bakery has ended.”; Below: since which day, and “If this is a mistake, please talk to the owner.”; “You can order bread with this number like everybody else.” (guess: a helper may stay a customer). One can: Go to the breads: Opens the breads as customers see them; the person stays signed in → S01. Special moments: the access ends while the helper is looking at a list: The list closes at the next touch and this screen stands there. What was touched last is not done any more; the owner has added the same number again: This screen no longer comes. The app opens on the Baking list; the app is opened again later: This screen comes only once. After that the app opens on Bread for tomorrow (guess: once is enough).

### Messages

**S11 Messages to my phone** · Customer, helper, Owner · from S09, S23 · F34, F14, F33, F08, F28 · R26, R56, R58, R59, R60 · usual
For: Which messages may come to my phone? Shows, the most important first: For customers two switches: Order confirmed and Changes to my order; For the owner and the helper one switch: Baking list is ready; Under each switch one sentence says when such a message comes; At the bottom: “The code for signing in always comes.”. One can: Order confirmed: Switches the message on or off that an order has arrived; it counts at once → S11; Changes to my order: Switches messages on or off about failed bread and closed days; it counts at once → S11; Baking list is ready: Switches the evening message on or off for the owner or the helper; it counts at once → S11. Special moments: the phone itself holds messages back: “Your phone does not let our messages through.” Below stands where to change that in the phone's settings; Changes to my order is off: “If a bread fails, the bakery has to call you now.” The line stays while the switch is off (guess: they should know what they give up).

### Settings and account

**S09 Me** · Customer, helper · main place 3 · from S10 · F03, F34, F35, F16, F26 · R26, R63, R64 · usual
For: What does the app know about me, and where do I change it? Shows, the most important first: At the top the name and the phone number of the person; Then in large rows: My name and phone number, Messages to my phone, The bakery; At the bottom, apart from the others: Sign out and Delete my account. One can: My name and phone number: Opens the fields for name and number → S10; Messages to my phone: Opens the switches for messages → S11; The bakery: Opens address, phone and hours of the bakery → S13; Sign out: Asks “Sign out on this phone?”; yes leads to Bread for tomorrow, no stays here → S01 or S09; Delete my account: Opens what goes and what stays; nothing is deleted yet → S12; Sign in: Stands there only for somebody who is not signed in; opens the field for the phone number → S04. Special moments: somebody is not signed in: “You are not signed in.” Only Sign in and The bakery stand there; the helper stands here: “Helper at the bakery” stands under the name; Sign out while an order for tomorrow is waiting: The question adds: “Your order stays. Messages about it will no longer come to this phone.”; Sign out without internet: Signing out works all the same. The phone forgets name, orders and lists at once (guess: a phone given away has to forget at once).

**S12 Delete my account** · Customer, helper · from S09 · F16 · R20, R21, R26, R62 · usual
For: What is lost when I leave, and can I come back? Shows, the most important first: At the top: “Delete your account for good?”; What goes: name, phone number and the list of all orders; What stays: how many loaves were ordered, without a name; What happens to an order for the next morning, if there is one. One can: Delete for good: Deletes the account, signs out and shows the breads as to anybody → S01. Special moments: there is an order that can still be changed: “Your order for tomorrow will be cancelled.”; there is an order that is being baked: “Your bread is already being baked, please collect it. Your account goes afterwards; if you sign in before, it stays.” (guess: the bread is made for them); the helper stands here: “You will no longer see the lists of the bakery. What you ticked off stays.”.

### Behind the scenes

**S20 My breads** · Owner · main place 3 · from S19, S21, S22, S26 · F17, F31, F11 · R06, R14, R26, R65, R66, R73 · usual
For: Which breads do I offer, and what about tomorrow? Shows, the most important first: At the top the morning that can be ordered now; One row for each bread on offer: small picture, name, price, how many are ordered of how many; First the breads for that morning, sorted by name; Sold out or Taken off stands in the row; Below, under “Not on this day”, the breads that are baked on other days of the week. One can: Open bread: Opens this bread with everything about it → S21; New bread: Opens empty fields for a bread that is not on the list yet → S22; Who was told: Stands beside the line on top; opens the list of those who still have to be called → S19. Special moments: no bread yet: “Your shelf is empty. Add your first bread, then people can order.” New bread stands below (guess: the owner has to know the first step); the bakery is closed tomorrow: “Closed” and the days stand at the top; the rows show the next open morning; somebody did not get the message about a bread: “2 customers still have to be called” stands on top, for a bread that was taken off, removed or has failed.

**S21 Bread in my bakery** · Owner · from S19, S20 · F17, F31, F11 · R06, R16, R26, R51, R65, R66, R67 · usual
For: How does this bread stand for tomorrow, and what can I change? Shows, the most important first: Picture, name and price as customers see them; How many are ordered for the next morning, and the most that can be baked; What is in it, on which days it is baked, whether it can be sliced. One can: Change bread: Opens the fields of this bread → S22; Take off for tomorrow: Names the day, “Take off for Sunday”; leads to those who ordered it, without orders it works at once → S18 or S21; Offer again for tomorrow: Stands in its place once taken off, as “Offer again for Sunday”; it can be ordered again at once → S21; Remove bread: Asks first; with orders for the next morning it leads to those customers, otherwise back to the list → S20 or S18; Who was told: Stands there while the bread is taken off; opens the list of the customers who had ordered it → S19. Special moments: the bread is taken off: “Taken off for Saturday” stands at the top, with how many customers were told; all loaves are ordered: “Sold out for Saturday. If you can bake more, raise the most under Change bread.”; Remove bread was touched: “Remove this bread for good? Earlier orders keep its name and price.” (guess: removing cannot be undone); ordering has closed, until noon of the next morning: “The bread for Saturday is already being baked. If it fails, use A bread failed on the Baking list.” (guess: the owner notices missing flour at the dough).

**S22 Change a bread** · Owner · from S20, S21 · F17, F11, F31, F12 · R06, R17, R26, R50, R51, R66 · usual
For: What do customers have to know about this bread? Shows, the most important first: The picture on top, or an empty field for it; Name, price for one piece, and what is in it; Below the contents a line of its own: what somebody could be allergic to (guess: some customers must not eat everything); The seven days of the week, one touches those on which it is baked; The most for one morning, and whether it can be sliced. One can: Take or choose a picture: Opens the camera or the pictures on the phone; the chosen one stands on top → S22; Save bread: Keeps everything and goes back to My breads, where the bread stands now → S20. Special moments: something needed is missing: “Name, contents, price, days and most are still empty.” What is missing is marked; no permission for the camera: “The phone does not allow the camera.” A picture that is already on the phone can still be chosen; the most or the days are cut below what is ordered: “12 are already ordered for Saturday. They stay ordered.” The change counts for later orders (guess: promised bread is baked).

**S23 My bakery** · Owner · main place 4 · from S10, S26 · F18, F19, F36, F34, F35, F03 · R14, R26, R63 · usual
For: Where do I change something about my bakery? Shows, the most important first: First Closed days, with the next closed day beside it; Then Helpers, with their names beside it; Then Address, phone and hours, with the address beside it; Below, under “For me”: Messages to my phone, My name and phone number, Sign out. One can: Closed days: Opens the list of closed days → S24; Helpers: Opens the list of helpers → S27; Address, phone and hours: Opens what customers read about the bakery → S26; Messages to my phone: Opens the switch for the owner's messages → S11; My name and phone number: Opens the owner's own name and number → S10; Sign out: Asks “Sign out on this phone?”; yes leads to the breads as anybody sees them, no stays here → S01 or S23. Special moments: the address is still missing: “Your customers cannot see yet where to collect.” The line stands on top until the address is saved (guess: nobody can collect without an address); no helper and no closed day yet: “No helper” and “Nothing planned” stand beside the two lines.

**S24 Closed days** · Owner · from S19, S23, S25 · F18, F28 · R14, R19, R26, R45, R46, R68, R69 · usual
For: When are we closed, and does everybody know? Shows, the most important first: One row for each closing: first and last day, why, how many orders were cancelled; The next one stands on top; a closing disappears when its last day is over; “Open again, 6 orders were cancelled” stays in the list, with Who was told, until its last day is over (guess: the cancelled customers still have to be called). One can: Add closed days: Opens the choice of days → S25; Open again: Asks first, then the days that are left are open; the row goes only when no order was cancelled → S24; Who was told: Stands only at a closing that cancelled orders; opens the list of these customers → S19. Special moments: nothing there yet: “No closed days planned.” Add closed days stands below; somebody did not get the message: “2 customers still have to be called” stands in the row, beside Who was told; the closing is running right now: “Closed today” stands in the row, on top of all others; Open again is touched after ordering for that morning has closed: “Ordering for Saturday is over. The 6 cancelled orders do not come back, and nobody can order anew. Open all the same?” (guess: the owner should not wait for orders that cannot come).

**S25 Add closed days** · Owner · from S24 · F18, F28 · R14, R19, R26, R68 · usual
For: Which days shall we be closed, and who is hit by it? Shows, the most important first: The days of the month, large; one touches the first and the last closed day; Days that are closed already look different from the others; A field for a few words that customers read, such as “Summer holiday”; Below: how many orders on the chosen days still wait. One can: Close these days: Closes the days; when there are orders, it asks first whether to cancel them → S24 or S25. Special moments: there are orders on the chosen days: “6 orders will be cancelled. These customers get a message now.” Below stand yes and no; ordering for the chosen day has already ended: “The bread for this day is already being baked. Close all the same?” (guess: the dough may be made already); no orders on the chosen days: “Nobody has ordered for these days yet.” The days are closed without a question; today is chosen, and some customers have already come: “4 orders are already collected and stay. The 6 that still wait will be cancelled.” (guess: what is paid and carried home stays).

**S26 Address, phone and hours** · Owner · from S23 · F36, F26, F25 · R01, R10, R14, R26, R40, R71, R72, R74 · usual
For: Is everything right that customers read about my bakery? Shows, the most important first: First the address, in a field with several lines; Then the phone number on which customers reach the bakery; Then the hours: for each day of the week from when to when; a day without hours counts as closed; Then the money in which prices are shown; At the bottom “Time at the bakery: 14:35”, which can be corrected, and, only to read, when ordering closes (guess: a wrong clock would close ordering too early); Below the hours a field “Ordered bread is ready from”; it may stay empty (guess: only the owner knows when the bags are packed). One can: Save details: Keeps everything and names what is missing; back to My bakery, without a bread yet on to My breads → S23 or S20. Special moments: the owner is here for the first time: All fields are empty. “Your customers need this to find you. Until then nobody can order.”; something typed cannot be right: “The phone number is too short. Please look at it again.” The other fields keep what was typed; the owner leaves without saving: “You have changed something. Save it?” After no the old details stay; a day with orders is set to closed: “6 orders for Tuesday stay, you are open for them. To cancel them, add a closed day.” Below stand yes and no (guess: the bread has been promised); something needed is still empty: “Still missing before customers can order: the hours.” Everything else is kept.

**S27 Helpers** · Owner · from S23, S28 · F19, F32 · R14, R21, R23, R24, R26, R70 · usual
For: Who besides me can see the lists? Shows, the most important first: One row for each helper: name, phone number and since when they are signed in; On top who is Active, then who is Added; at the bottom, in small, whose access is Ended; Below: “Helpers see the lists, tick off orders and tell customers when a bread failed.”. One can: Add a helper: Opens the fields for name and number → S28; Take away access: Asks “End the access of Jonas now?”; after yes he stands at the bottom under Ended → S27. Special moments: nobody there yet: “You have no helper yet.” Add a helper stands below; a helper was added but has never signed in: “Has not signed in yet” stands where otherwise the day stands; a helper has deleted the account: “Former helper, has left” and the day stand under Ended, without name and number.

**S28 Add a helper** · Owner · from S27 · F19 · R14, R22, R24, R26 · usual
For: Whom do I let in, and what will they see? Shows, the most important first: Two large fields: name and phone number; “Your helper sees: Baking list, Morning list, names and numbers of customers.”; “Your helper cannot change: breads, prices, closed days, hours.”. One can: Add helper: Gives the access, sends the helper a message and goes back to the list of helpers → S27. Special moments: the number belongs to a customer: “This number belongs to a customer. As your helper this person can no longer order with it. Their order for Saturday stays. Add all the same?”; the owner typed their own number: “This is your own number.” Nobody is added; the number is already on the list: “This person is already your helper.” Nobody is added a second time.


## 13. Open points, please look up

|  | Question | Until somebody decides | Counts on |
| --- | --- | --- | --- |
| C1 | From when in the morning can ordered bread be collected? (When the shop opens / The customer picks a time when ordering / From a fixed hour only for ordered bread) | Every order says: in the morning, until 12 noon. The owner can add the hour under Address, phone and hours. | F26, F10, F36, S13 |
| C2 | Do you also sell half loaves? (No, only whole ones / Yes, of some breads) | Only whole loaves and whole rolls can be ordered. | F04, F09, F31, F17 |
| C3 | In which country is the bakery, and in which money are the prices? (One country, one language / A place with several languages) | Texts are in English. Prices are shown as amounts, and the owner chooses the money under Address, phone and hours. | F05, F15, F36 |
| C4 | Do you already have a written list of your breads with contents and prices? (Yes / No) | The app starts without breads and the owner adds them one by one. | F17 |
| C5 | What are the address and the phone number of the bakery? (The owner writes them down in the app / They are filled in before the start) | The app says that the address follows, and Call the bakery stays grey until a number is there. | F26, F29, F36 |

|  | Question | Where it helps |
| --- | --- | --- |
| L1 | What must stand next to a loaf that is ordered in an app about what is in it and what people can be allergic to? | F05, F17 |
| L2 | Which letter size and button size do older people read and hit well on a phone? | F04, F05, F10 |
| L3 | How do apps for ordering the day before show until when one can still order? | F25, F04 |
| L4 | What do the app shops demand about deleting an account from inside an app? | F16 |
| L5 | How reliably do messages reach a phone, and how does an app find out that one did not arrive? | F27, F08 |
| L6 | How do bakery apps let people choose sliced or whole for each loaf? | F12 |


## 14. The person's own words

|  | Asked | Answer |
| --- | --- | --- |
| U01 | (first message) | I want an app for my bakery so people can order bread for the next morning. |
| U02 | You want people to order bread for the next morning. What belongs in the first version? | In the first version: Look before signing in, Sign in to order, My name and phone number, Order bread for tomorrow, List of breads, Change or cancel an order, My orders, Tell customers a bread failed, Baking list for tonight, Morning list by name, Which bread on which day, Sliced or whole, Bread that was not collected, Order confirmed, What the order costs, Delete my account, Change the breads and prices, Closed days, Own access for helpers. For later: The same order every week, Reminder in the morning. Not in the app: Stop somebody from ordering. I have one helper, he needs the lists too. |
| U03 | (first message) | I have one helper, he needs the lists too. |
| U04 | It is early morning and the ordered bread is out of the oven. How does it get to the person who ordered it? | They come to the bakery and collect it |
| U05 | Late in the evening, after you have worked out what to bake, somebody wants two more loaves for tomorrow. What happens? | Too late, ordering for tomorrow is closed / closed at 8 in the evening, I start the dough at 9 |
| U06 | Somebody orders three loaves tonight and gets them tomorrow. At which moment do they pay you? | In the morning, when they get the bread |
| U07 | Anna ordered two loaves and pays when she collects them. The morning is over and she has not come. What happens? | I sell them, and that is the end of it / from 12 noon on I sell them |
| U08 | Shortly before 8 in the evening somebody orders forty rolls for a party the next morning. What should happen? | Each bread has a most I can bake |
| U09 | Your helper hands out the bags alone one morning while you sleep. What may he do in the app without you? | Also tell customers that a bread failed |
| U10 | Which colours should lie behind your breads and on the order button? | Rye crust / but the button dark green, like my shop door |
| U11 | How should the breads for tomorrow be laid out when somebody opens the app? | Order list with plus and minus |
| U12 | Which app do you like to use yourself, and what do you like about it? | WhatsApp, my old customers can use it too, big letters please |

