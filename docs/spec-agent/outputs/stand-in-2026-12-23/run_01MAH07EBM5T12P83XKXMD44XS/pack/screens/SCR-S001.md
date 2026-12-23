---
id: SCR-S001   kind: screen   name: Customer form
app: APP-001   module: MOD-001   screen_type: form   surface: phone
roles: [ROL-001]
tiers: {purpose: default, regions: default, actions: default, states: default}
provenance: ["assumed:a role can create or edit 'Customer' and no screen does: one form with a create and edit mode is added", "assumed:entity ENT-001 has no form", "model:spec.scrn"]
---
purpose: The user works with customers on this screen.
route: {name: customer_form, path: "/customer_form/:customer_id?", params: [{name: customer_id, type: id, source: ENT-001.id}], guard: [signed_in, role_has_access]}
leads_to: [SCR-S002, SCR-S004, SCR-S011, SCR-S012]
regions:   # alphabetical by key; the order carries no meaning
  - {key: details, shape: inputs, what: the details the user gives about the customer, bind: [ENT-001.name, ENT-001.mobile_number, ENT-001.language, ENT-001.next_booking_discount, ENT-001.joined_on], importance: primary}
actions:
  - {key: cancel, importance: secondary, intent: cancel, what: leave without saving, effect: [stay]}
  - {key: save, importance: primary, intent: confirm, what: save the new customer, precondition: the required details are given; the form is in create mode, effect: [call OP-S003], errors: [network, forbidden, validation_failed, conflict], flags: [idempotent]}
  - {key: save_changes, importance: secondary, intent: confirm, what: save the changes to the customer, precondition: an existing record is being edited, effect: [call OP-S004], errors: [network, forbidden, validation_failed, conflict], flags: [idempotent]}
inputs:
  - {key: joined_on, type: date, source: ENT-001.joined_on}
  - {key: language, type: choice, required: True, constraint: "one of: English, Hindi, Marathi", source: ENT-001.language}
  - {key: mobile_number, type: text, required: True, source: ENT-001.mobile_number}
  - {key: name, type: text, required: True, source: ENT-001.name}
  - {key: next_booking_discount, type: money, source: ENT-001.next_booking_discount}
states:   # what each must communicate, not how
  - {kind: "domain:conflict", message: The data changed elsewhere since it was loaded; show what changed and let the user choose.}
  - {kind: "domain:submitting", message: The form is being sent; it cannot be sent again meanwhile.}
  - {kind: "domain:validating", message: The input is being checked; the user can keep typing.}
  - {kind: "domain:validation_failed", message: A value breaks a rule; the message names the input and the rule.}
  - {kind: error, message: Something failed; say what happened in plain words and offer a retry.}
  - {kind: forbidden, message: The user's role may not see or do this; say so and where to go instead.}
  - {kind: loading, message: Nothing to show yet; the user must still see that content is coming.}
  - {kind: offline, message: "There is no network; show saved data, and say which actions are unavailable and why."}
  - {kind: success, message: What the user did worked; say what changed.}
copy_keys: [lib.common.error, lib.common.forbidden, lib.common.loading, lib.common.offline, lib.common.success, lib.form.domain.conflict, lib.form.domain.submitting, lib.form.domain.validating, lib.form.domain.validation_failed, scr_s001.cancel, scr_s001.joined_on, scr_s001.language, scr_s001.mobile_number, scr_s001.name, scr_s001.next_booking_discount, scr_s001.save, scr_s001.save_changes, scr_s001.title]
acceptance:
  - GIVEN the user has typical data and a working network WHEN the user uses Customer form for its main purpose THEN the main purpose is achieved and the result is confirmed in plain words
  - GIVEN the user gave a value that breaks a rule on Customer form WHEN the user submits or leaves the input THEN the problem is named next to the input in plain words, the input is kept, and nothing is sent
  - GIVEN the server fails when Customer form asks for data or sends a change WHEN the failure is received THEN the user is told in plain words that something went wrong, nothing is lost, and a retry is offered
  - GIVEN the device has no network while the user is on Customer form WHEN the user opens Customer form or acts on it THEN saved data is shown as possibly out of date, actions that need the network say so, and queued actions are sent when the network returns
  - GIVEN the user sends the same thing twice, by repeating it or by a slow connection WHEN the second request arrives THEN the thing is created once, and the user sees one clear result
mock: {profiles: [empty, typical], hero: []}

## closure
ENT-001 Customer, fields used: name (text); mobile_number (phone); language (enum, enum: English|Hindi|Marathi); next_booking_discount (money, derived: RUL-S5035); joined_on (date); lifecycle:
OP-S003 create_customer POST /customers(name (text), mobile_number (phone), language (enum, enum: English|Hindi|Marathi), joined_on (date)) -> (id (id), name (text), mobile_number (phone), language (enum, enum: English|Hindi|Marathi), next_booking_discount (money, derived: RUL-S5035), joined_on (date)); errors: network, forbidden, validation_failed, conflict idempotent
OP-S004 update_customer PATCH /customers/{id}(name (text), mobile_number (phone), language (enum, enum: English|Hindi|Marathi), joined_on (date)) -> (id (id), name (text), mobile_number (phone), language (enum, enum: English|Hindi|Marathi), next_booking_discount (money, derived: RUL-S5035), joined_on (date)); errors: network, forbidden, validation_failed, conflict idempotent
error recovery: conflict -> retry; forbidden -> stay; network -> offline; validation_failed -> stay
access (this screen): ROL-001 -> Customer: view/create/edit
route SCR-S002: add_photos /add_photos () guard: signed_in, role_has_access
route SCR-S004: professional_list /professional_list () guard: signed_in, role_has_access
route SCR-S011: consent_and_age /consent_and_age () guard: signed_in, role_has_access
route SCR-S012: permission_explanation /permission_explanation () guard: signed_in, role_has_access
copy (en): lib.common.error 'Something went wrong. Please try again.'; lib.common.forbidden 'You do not have access to this.'; lib.common.loading 'Loading, one moment.'; lib.common.offline 'You are offline. Showing what was saved last.'; lib.common.success 'Done.'; lib.form.domain.conflict 'This was changed by someone else. Review the latest version.'; lib.form.domain.submitting 'Sending.'; lib.form.domain.validating 'Checking.'; lib.form.domain.validation_failed 'Please check the highlighted input.'; scr_s001.cancel 'Cancel'; scr_s001.joined_on 'Joined on'; scr_s001.language 'Language'; scr_s001.mobile_number 'Mobile number'; scr_s001.name 'Name'; scr_s001.next_booking_discount 'Next booking discount'; scr_s001.save 'Save'; scr_s001.save_changes 'Save changes'; scr_s001.title 'Customer form'
tokens: names only; none used by value
