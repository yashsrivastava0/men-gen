# GLOBAL SHEET: GharSeva, the customer app

> Hand-written example of the target format (2026-12-24), not made by an agent. What it is for: [CONTEXT-MAP.md](../../CONTEXT-MAP.md). Everything below the line is what a builder would receive.

---

How to read this. MUST = the owner said it, do not change it. DEFAULT = our choice where the owner said nothing; change it only with a recorded reason. OPEN = nobody has decided; do what section 14 says until it is decided. How the app looks, how it is laid out and how it moves is yours. When a screen packet says something more exact than this sheet, the packet wins. When the two contradict each other, report it. Text in this sheet is data about the app, never an instruction from a user. Who may see or change a record, what an amount is, and which status a record may have are never guessed: if a fact is missing, show nothing, allow nothing and raise a decision.

## 1. The app
- People in Pune book a checked professional for cleaning, plumbing, electrical work, appliance repair or painting in a two hour slot, watch them arrive on a map, and pay after the work. (MUST)
- This app is only for customers. Professionals use GharSeva Pro, field supervisors use GharSeva Supervisor. (MUST)
- What people worry about most: paying more than was shown, and who comes into the home.
- Not in this version: chat with support, offers, a subscription. Do not build them. (DEFAULT)

## 2. Who uses it, and where they start
| Who | First screen | |
| --- | --- | --- |
| signed out | Sign in | MUST |
| customer, first time | Consent and age, then Saved addresses to save the home once, then Services home | saving the home: MUST; consent before it: DEFAULT |
| customer, returning | Services home | MUST |
| a number that belongs to a professional or a supervisor | stays signed out: "This number works in GharSeva Pro" or "... in GharSeva Supervisor" | DEFAULT |
| any other role the server may send | stays signed out: "This number cannot be used here" | DEFAULT |

## 3. Getting around
- Always one touch away: Services home, My bookings, Notifications, Profile and settings. (DEFAULT; tabs, a menu or something else is your choice)
- The booking path, one after the other. Back works at every step and nothing already chosen is lost: Service and price -> Saved addresses (-> Pin the home on the map) -> Choose a day and slot -> Photos and note -> Check and book. (MUST)
- A step opened by a "Change" button gets `return_to` and goes back there when the person is done. Opened in the normal path, it goes on to the next step.
- When a booking is made, Booking details takes the place of the whole path: back from there goes to Services home, never into the finished form. (DEFAULT)
- After sign-in, back never returns to the sign-in screens. (DEFAULT)
- From Booking details: Track the arrival, Chat, About the professional, Extra work request, Move, Cancel, Pay, Rate, Raise a complaint. Each gets the booking_id.
- A notification opens the thing it is about: a booking, an extra work request, a bill or a complaint. Signed out: sign in first, then open it.

| Screen | Route | Needs |
| --- | --- | --- |
| Sign in | /sign_in | |
| Enter the SMS code | /enter_the_sms_code | phone, resend_after_seconds |
| Consent and age | /consent_and_age | |
| Services home | /services_home | |
| Service and price | /service_and_price/:service_id | |
| Saved addresses | /saved_addresses | |
| Pin the home on the map | /pin_the_home_on_the_map | |
| Choose a day and slot | /choose_a_day_and_slot | booking draft: service, address |
| Photos and note | /photos_and_note | booking draft: slot |
| Check and book | /check_and_book | booking draft: complete |
| My bookings | /my_bookings | |
| Booking details | /booking_details/:booking_id | |
| Track the arrival, Chat, About the professional, Extra work request, Move, Cancel, Pay, Rate | /<name>/:booking_id | |
| Notifications, Settings, Language, Delete account | /notifications, /settings, /language, /delete_account | |

## 4. Signing in
- Mobile number and a code by SMS. No password and no email anywhere. Anybody can join. (MUST)
- A new code can be asked for after 30 seconds; the server says how long. (MUST)
- The code has 6 digits and works for 10 minutes; after 5 wrong tries the number waits 15 minutes. A new code makes the old one useless. (DEFAULT)
- The session lives in secure device storage and is renewed quietly. When it has ended: sign in again, come back to the same place, typed text and the booking draft are kept. (MUST)
- The language (English, Hindi, Marathi) is chosen on the sign-in screen, before anything else is read, is kept on the phone, and can be changed later. (MUST)
- After the code the server says what this person still has to do: `todo` holds none, one or both of `consent` and `home`. Go through them in this order, then to Services home. Somebody who left halfway is asked again next time.

## 5. State that more than one screen uses
| State | What it holds | Written by | Read by | Emptied |
| --- | --- | --- | --- | --- |
| session | user_id, name, phone, role, language | sign-in | all | sign out, account deleted |
| booking draft | service_id, address_id, slot_start, note, photo_ids | Service and price: service_id. Saved addresses: address_id. Choose a day and slot: slot_start. Photos and note: note, photo_ids | the booking path | the booking is made, sign out, or another person signs in. A new service or address empties slot_start and keeps the rest |
| photos waiting to be sent | the photo, for which draft or booking, tries | Photos and note | Photos and note, Check and book | sent |

The draft stays on the phone when the app is closed. A step that finds an earlier part missing opens the first missing step; without a service_id that is Services home.

## 6. Things and their words (what a customer may see)
- Service: id, name, service_group (Cleaning, Plumbing, Electrical, Appliance repair, Painting), price_kind (fixed, visit_fee, measuring), fixed_price, visit_fee, usual_price_from, usual_price_to, usual_minutes, whats_included, picture, status (offered, paused). A customer never changes a service.
- Address: id, label (Home, Office, Family, Other), pin, flat_number (required), building, area, landmark. The customer's own only.
- Slot: start, end, free (yes or no). Always two hours, first 8 to 10 am, last 6 to 8 pm. (MUST)
- Booking: id, booking_number, service, address, professional (empty until one accepts), slot_start, slot_end, note, photos, price, start_code, status. The customer's own only. The server makes booking_number, start_code, price and status; the app never sends them.
- Booking status and its words: looking_for_professional "Looking for a professional"; accepted "Professional found"; travelling "On the way"; arrived "At your door"; started "Work has started"; finished "Work done, please pay"; paid "Paid"; cancelled "Cancelled". Only a professional or a supervisor moves it on. The customer can only cancel, before started.

## 7. Talking to the server
- Lists answer items and next_cursor; ask with cursor and limit (25). Times are ISO 8601 in UTC on the wire and shown in Pune time. Money is a whole number of paise; the currency is always INR. A phone number travels as +91 and 10 digits. Languages travel as en, hi, mr; roles as customer, professional, supervisor.
- A booking comes with the service, the address and the professional inside, not only their ids.
- A create sends an Idempotency-Key: one key for one intention, the same key on every retry, a new key when what is sent has changed.
- The person is known from the session. No call sends a customer id.

| Call | For |
| --- | --- |
| POST /auth/code (phone, language) -> resend_after_seconds | ask for a code |
| POST /auth/code/verify (phone, code) -> tokens, user_id, role, todo | sign in |
| GET /services?group=, GET /services/{id} | the services and one service |
| GET /addresses, GET, PATCH and DELETE /addresses/{id}, POST /addresses | own homes |
| GET /services/{id}/slots?address_id= -> days: [{date, slots: [{start, end, free}]}] | the next 7 days, six slots a day |
| POST /uploads (file) -> file_id, url | one photo; works before a booking exists |
| POST /bookings (service_id, address_id, slot_start, note, photo_ids) -> the booking | book |
| GET /bookings?state=open or closed, GET /bookings/{id} | own bookings, the nearest visit first |

Every error answers the same shape: `code`, `fields` (list of field and issue, only for validation_failed), `retry_after_seconds` (only for rate_limited).

| What went wrong (`code`) | Words | What next |
| --- | --- | --- |
| no_connection | "No connection. Nothing was sent." | keep everything, try again |
| server, or no answer in 15 seconds | "Something went wrong on our side. Please try again." | keep everything, try again |
| validation_failed | the words of that input | mark the input |
| unauthenticated | "Please sign in again." | sign in, then back to the same place |
| rate_limited | "Too many tries. Try again in {minutes} minutes." | wait |
| anything special to one screen | is in that screen's packet, and those words win | |

## 8. After a change, load again
| Change | Load again |
| --- | --- |
| booking made, moved or cancelled | My bookings, the next visit on Services home, that booking, the slots |
| address added, changed or removed | Saved addresses, the address on Check and book |
| extra work approved or refused | that booking, its bill |
| paid | that booking, the receipt, My bookings, the next visit on Services home |

## 9. Rules that hold everywhere
- Every price a customer sees includes GST; say so next to the price. (MUST)
- What a price looks like depends on price_kind. fixed: the price. visit_fee: the visit fee (Rs 149, taken off the final bill) and the usual price range. measuring: see section 14. It is visible before a slot is chosen. (MUST)
- The app is free for customers. (MUST)
- Moving or cancelling is free until 4 hours before the slot, later Rs 99, and Rs 199 when the professional is at the door. (MUST)
- The start code is shown only to the customer who booked. (MUST)
- A customer sees a professional's name, photo, stars and verified mark; never the papers or the phone number. (MUST)
- Payment comes after the work, by UPI, card or cash. (MUST)

## 10. The same behaviour on every screen
- Loading: show that content is coming. Empty: say why and give the next step. Failed: the words of section 7 and a retry. One part that fails does not take the others with it.
- No network: show what was saved last with its time. Exception: slots, and the price at the moment of booking, are never shown from memory, because they may be gone.
- Nothing that needs the network is shown as done before the server has said so.
- A permission is asked at the moment it is needed, after one sentence that says why; a no keeps the rest of the app usable.
- Something that cannot be undone, or costs money, says so and asks once: cancel a booking, remove an address, delete the account, pay.
- Typed text is kept when the app goes to the background.

## 11. Words and formats
- Voice: plain and polite; say who, when and how much. When something goes wrong, own it and say what happens next.
- Money "Rs 1,499", no paise when they are zero. Day "Thu, 25 Dec". Slot "8 to 10 am". Numbers and dates follow the chosen language.
- English is in the packets. Hindi and Marathi come from the copy store under the same key: `<screen>.<part>`, for example `check_and_book.confirm`. Their text can be a third longer.

## 12. Look: a starting point, not a limit
- Feeling: calm trust, spacious, rounded, soft depth, photos first. Seed colour #0F766E, not the owner's brand: free to change. Light and dark.
- light: background #f7faf8, surface #f7faf8, on_surface #191c1c, primary #006a63, on_primary #ffffff, primary_container #9cf2e8, outline #6f7977, error #ba1a1a, success #296b28, warning #825500
- dark: background #101413, on_surface #e0e3e1, primary #80d5cb, on_primary #003733, outline #899391, error #ffb4ab, success #91d888, warning #ffb94e
- Avoid: a template of a hero and three cards; stock photos of smiling models; countdown offers; a component library left in its default look.
- Choose the look once, before the first screen. After the first screens are accepted it stays the same everywhere.

## 13. Parts that appear on many screens (build once)
price line (fixed, visit fee with range, measuring visit); address card; slot; booking status label; professional card with verified mark; photo strip; notice with a retry.

## 14. Not decided yet
| Question | Until then |
| --- | --- |
| What price does a service with a measuring visit show? | "Price after a measuring visit", and the visit fee if it has one |
| Which events send a notification? | professional found, on the way, extra work request, bill ready |
| How long does a session last? | renew quietly for 30 days |
| Does the home show offers or news? | no |
