# Service app for lifts: requirements, version 3

## 1. Background
Hebewerk Nord services about 1,900 lifts for 340 customers in Hamburg and Bremen, Germany. 26 technicians, 4 dispatchers, one office for invoices. Today the plan is in a spreadsheet, reports are on paper, and customers phone to ask when somebody comes. Paper reports arrive up to two weeks late, so invoices are late too.

## 2. People
- **Technician**: sees the jobs of the day, works on them, writes the report, has no time to type.
- **Dispatcher**: plans jobs, takes in faults, sees where every job stands.
- **Customer** (a house manager): reports a fault, sees when somebody comes, reads finished reports of the own lifts only.
- **Office**: checks finished reports and marks them as ready for the invoice. Nobody else sees hours and parts prices.

One app for all four; what one sees depends on who one is.

## 3. What the first version must do
- Technician: day list in driving order; open a job with address, access notes and lift history; start, pause and finish a job; checklist per lift type; photos; parts used from a list; hours are counted between start and finish; customer signs on the phone; write a report by ticking and by dictating.
- Dispatcher: list and board of all jobs by state; make a job; give it to a technician or move it; see free technicians of a day; take in a fault from a call; mark a lift as out of order.
- Customer: list of own lifts with state; report a fault with photo and lift number or by scanning the sticker in the lift; see the planned time; get a message when the technician is on the way and when the lift runs again; read and download reports.
- Office: list of finished reports; send one back with a question; mark as ready for the invoice.
- Everybody: sign in with e-mail and password; the dispatcher makes the accounts, nobody can sign up alone.

## 4. Rules
- A person trapped in a lift is always first: such a fault goes to the nearest free technician at once, target is 30 minutes. The app shows the emergency phone number first and does not replace it.
- Other faults: same working day if reported before 14:00, otherwise the next working day.
- A yearly inspection is due 12 months after the last; the dispatcher sees it 6 weeks before.
- A job has these states: new, planned, on the way, in work, paused, finished, checked. Only the technician of the job may start or finish it; only the office may set it to checked.
- A finished report cannot be changed. The office can send it back, then the technician may.
- A technician has at most 8 jobs a day. Working time 7:00 to 16:00, on-call duty outside.
- Photos: at most 10 per job.

## 5. Not part of it
No invoices and no payments in the app, no chat, no tracking of technicians on a map for customers. Buying parts maybe later. A link to the accounting program comes later.

## 6. Further points
- Languages: German and English. Technicians partly speak Polish: later.
- Cellars have no reception: the day list, job details, checklist, photos and the report must work offline and be sent later.
- Phones for technicians and customers (iPhone and Android); dispatchers use a tablet.
- Volume: about 90 jobs a day, 3 to 5 faults a day.
- Messages: to the technician for a new or moved job; to the customer when planned, on the way, done; to the dispatcher when a fault comes in or a job runs 1 hour over.
- Look: clean and serious, large buttons for gloves. Our colours are dark blue #12355B and orange #E4572E and must be used. Dark mode is not needed.
