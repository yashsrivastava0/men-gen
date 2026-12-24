# The talk behind the package "bakery"

> **STAND-IN.** The real prompts and the real code of Compass; the answers of the model, the reader and the person were written by coding assistants, no live model call. Invented idea, no real people. Made on 2026-12-24 with prompt 14 finished. The same as data: `stand-in-package-medium-bakery.json`.

> I want an app for my bakery so people can order bread for the next morning.

## Batch 1

**You want people to order bread for the next morning. What belongs in the first version?**  
_What you leave in is built first; the rest waits or stays out._

- Look before signing in [getting_in: first]
- Sign in to order [getting_in: first]
- My name and phone number [own_profile: first]
- Order bread for tomorrow [main_thing: first]
- List of breads [main_thing: first]
- Change or cancel an order [main_thing: first]
- My orders [main_thing: first]
- Tell customers a bread failed [between_people: first]
- Baking list for tonight [niche: first]
- Morning list by name [niche: first]
- Which bread on which day [niche: first]
- The same order every week [niche: later]
- Sliced or whole [niche: later]
- Bread that was not collected [safety: first]
- Stop somebody from ordering [safety: later]
- Order confirmed [messages: first]
- Reminder in the morning [messages: first]
- What the order costs [money: first]
- Delete my account [settings_account: first]
- Change the breads and prices [behind_the_scenes: first]
- Closed days [behind_the_scenes: first]
- Own access for helpers [behind_the_scenes: later]

Answer: Look before signing in: first; Sign in to order: first; My name and phone number: first; Order bread for tomorrow: first; List of breads: first; Change or cancel an order: first; My orders: first; Tell customers a bread failed: first; Baking list for tonight: first; Morning list by name: first; Which bread on which day: first; The same order every week: later; Sliced or whole: first; Bread that was not collected: first; Stop somebody from ordering: no; Order confirmed: first; Reminder in the morning: later; What the order costs: first; Delete my account: first; Change the breads and prices: first; Closed days: first; Own access for helpers: first / I have one helper, he needs the lists too.

**It is early morning and the ordered bread is out of the oven. How does it get to the person who ordered it?**  
_It decides what your morning looks like, and theirs._

- They come to the bakery and collect it (we suggest this: nobody has to leave the bakery while the shop is full)
- We bring it to their door
- The customer picks one of the two each time
- It waits at a few fixed places nearby

Answer: They come to the bakery and collect it

**Late in the evening, after you have worked out what to bake, somebody wants two more loaves for tomorrow. What happens?**  
_It decides whether you can rely on your baking list._

- Too late, ordering for tomorrow is closed (we suggest this: your baking list stays as it is once you start)
- Fine, as long as some are left
- I decide each late order myself

Answer: Too late, ordering for tomorrow is closed / closed at 8 in the evening, I start the dough at 9

**Somebody orders three loaves tonight and gets them tomorrow. At which moment do they pay you?**  
_It decides who carries the loss when the bread is not taken._

- In the morning, when they get the bread
- Right away, in the app
- Regulars collect a tab and settle it later

Answer: In the morning, when they get the bread

## Batch 2

**Anna ordered two loaves and pays when she collects them. The morning is over and she has not come. What happens?**  
_You baked them for her, and nobody has paid yet._

- I sell them, and that is the end of it (we suggest this: the bread is still fresh enough to sell that day)
- She pays for them the next time she comes
- She gets a message and says if she still comes
- I keep the bag for her until the next day

Answer: I sell them, and that is the end of it / from 12 noon on I sell them

**Shortly before 8 in the evening somebody orders forty rolls for a party the next morning. What should happen?**  
_The dough starts an hour later, and there are two of you._

- It goes through like every other order
- A big order waits until I say yes (we suggest this: you see it before you promise it, and small orders need no work)
- Each bread has a most I can bake
- Big orders have to come days earlier

Answer: Each bread has a most I can bake

**Your helper hands out the bags alone one morning while you sleep. What may he do in the app without you?**  
_It decides what can change without you knowing._

- Only read the lists
- Read the lists and tick off what is collected (we suggest this: the list is right even when you are not there)
- Also tell customers that a bread failed
- Everything I can do

Answer: Also tell customers that a bread failed

## Batch 3

**Somebody opens the app in the evening to order bread. What should it feel like?**  
_It decides the shapes and how much stands on one screen._

- Shop counter (we suggest this: your customers order a few loaves quickly before 8 and want to see everything in one look)
- Chalkboard at the door
- Warm roll
- Order pad

Answer (you_decide):

**Which colours should lie behind your breads and on the order button?**  
_The breads should look good and the button should be found at once._

- Blue apron (we suggest this: the brown crust of your breads stands out best in front of blue)
- Rye crust
- Oven at night
- Raspberry jam

Answer: Rye crust / but the button dark green, like my shop door

**How should the breads for tomorrow be laid out when somebody opens the app?**  
_It is the screen your customers see every time they order._

- Order list with plus and minus (we suggest this: people who know your breads are done in a minute, just before 8)
- Breads with big pictures
- My bread for tomorrow first

Answer: Order list with plus and minus

**Which app do you like to use yourself, and what do you like about it?**  
_One example says more than many words, for instance big pictures, few taps, large letters, or a list you can tick off._


Answer: WhatsApp, my old customers can use it too, big letters please

