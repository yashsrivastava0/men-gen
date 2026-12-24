---
id: SCR-S001   kind: screen   name: Driver form
app: APP-003   module: MOD-005   screen_type: form   surface: web
roles: [ROL-017]
tiers: {purpose: default, regions: default, actions: default, states: default}
provenance: ["assumed:a role can create or edit 'Driver' and no screen does: one form with a create and edit mode is added", "assumed:entity ENT-010 has no form", "model:spec.scrn", "user:FTR-003", "user:FTR-015", "user:FTR-016", "user:FTR-017"]
stories: [US-S003, US-S012, US-S013, US-S014]
---
purpose: Add a new driver or correct an existing driver's details, including own or hired, branch, app language and availability.
route: {name: driver_form, path: "/driver_form/:driver_id?", params: [{name: driver_id, type: id, source: ENT-010.id}], guard: [signed_in, role_has_access]}
reached_from: [SCR-035.add_driver]   leads_to: []
regions:   # alphabetical by key; the order carries no meaning
  - {key: details, shape: inputs, what: "the driver's name, phone, type, branch, language and availability", bind: [ENT-010.full_name, ENT-010.phone, ENT-010.driver_type, ENT-010.branch_id, ENT-010.language, ENT-010.status], importance: primary}
actions:
  - {key: cancel, importance: secondary, intent: cancel, what: leave without saving, effect: [stay]}
  - {key: save, importance: primary, intent: confirm, what: add the new driver, precondition: the required details are given and no existing driver is being edited, effect: [call OP-S043], errors: [network, forbidden, validation_failed, conflict], flags: [idempotent]}
  - {key: save_changes, importance: primary, intent: confirm, what: save the changes to the driver, precondition: an existing driver is being edited, effect: [call OP-S044], errors: [network, forbidden, validation_failed, conflict], flags: [idempotent]}
inputs:
  - {key: branch_id, type: choice, required: True, source: ENT-010.branch_id}
  - {key: driver_type, type: choice, required: True, constraint: "one of: own, hired", source: ENT-010.driver_type}
  - {key: full_name, type: text, required: True, source: ENT-010.full_name}
  - {key: language, type: choice, required: True, constraint: "one of: english, hindi, marathi", source: ENT-010.language}
  - {key: phone, type: phone, required: True, constraint: a valid phone number, source: ENT-010.phone}
  - {key: status, type: choice, constraint: "one of: available, on_trip, unavailable, inactive", source: ENT-010.status}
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
copy_keys: [lib.common.error, lib.common.forbidden, lib.common.loading, lib.common.offline, lib.common.success, lib.form.domain.conflict, lib.form.domain.submitting, lib.form.domain.validating, lib.form.domain.validation_failed, scr_s001.branch_id, scr_s001.cancel, scr_s001.driver_type, scr_s001.full_name, scr_s001.language, scr_s001.phone, scr_s001.save, scr_s001.save_changes, scr_s001.status, scr_s001.title]
analytics: [driver_created, driver_save_failed, driver_updated]
accessibility: Every input has a spoken label, and each problem is announced with the input it belongs to.
acceptance:
  - GIVEN the user has typical data and a working network WHEN the user uses Driver form for its main purpose THEN the main purpose is achieved and the result is confirmed in plain words
  - GIVEN the user gave a value that breaks a rule on Driver form WHEN the user submits or leaves the input THEN the problem is named next to the input in plain words, the input is kept, and nothing is sent
  - GIVEN the server fails when Driver form asks for data or sends a change WHEN the failure is received THEN the user is told in plain words that something went wrong, nothing is lost, and a retry is offered
  - GIVEN the device has no network while the user is on Driver form WHEN the user opens Driver form or acts on it THEN saved data is shown as possibly out of date, actions that need the network say so, and queued actions are sent when the network returns
  - GIVEN the user sends the same thing twice, by repeating it or by a slow connection WHEN the second request arrives THEN the thing is created once, and the user sees one clear result
  - GIVEN the user's role may not see or do what Driver form offers WHEN the user reaches Driver form or tries the action THEN the user sees the forbidden state with the reason and a way to somewhere allowed, and no restricted data is shown
  - GIVEN the data on Driver form was changed elsewhere after it was loaded WHEN the user acts on the older data THEN the user is told it changed, sees the newer data, and nothing is overwritten without the user's choice
  - GIVEN the user's session ended while Driver form was open WHEN the user does something that needs the session THEN the user is asked to sign in again, comes back to Driver form afterwards, and keeps any unsent input
  - GIVEN an existing driver is opened for editing WHEN the administrator changes the language and saves THEN that driver is updated, no second driver is created, and the saved language is confirmed
mock: {profiles: [broken, empty, offline, typical], hero: ["ENT-010:available", "ENT-010:on_trip", "ENT-010:unavailable"]}
confirm: [Whether a driver on a trip can be marked unavailable or inactive, Whether two drivers may share one phone number]

## closure
ENT-010 Driver, fields used: full_name (text); phone (phone); driver_type (enum, enum: own|hired); branch_id (ref); language (enum, enum: english|hindi|marathi); status (enum, enum: available|on_trip|unavailable|inactive); lifecycle: available|on_trip|unavailable|inactive
OP-S043 create_driver POST /drivers(full_name (text), phone (phone), driver_type (enum, enum: own|hired), branch_id (ref), language (enum, enum: english|hindi|marathi)) -> (id (id), full_name (text), phone (phone), driver_type (enum, enum: own|hired), branch_id (ref), language (enum, enum: english|hindi|marathi), status (enum, enum: available|on_trip|unavailable|inactive)); errors: network, forbidden, validation_failed, conflict idempotent
OP-S044 update_driver PATCH /drivers/{id}(full_name (text), phone (phone), driver_type (enum, enum: own|hired), branch_id (ref), language (enum, enum: english|hindi|marathi)) -> (id (id), full_name (text), phone (phone), driver_type (enum, enum: own|hired), branch_id (ref), language (enum, enum: english|hindi|marathi), status (enum, enum: available|on_trip|unavailable|inactive)); errors: network, forbidden, validation_failed, conflict idempotent
error recovery: conflict -> retry; forbidden -> stay; network -> offline; validation_failed -> stay
access (this screen): ROL-017 -> Driver: view/create/edit/delete/manage
copy (en): lib.common.error 'Something went wrong. Please try again.'; lib.common.forbidden 'You do not have access to this.'; lib.common.loading 'Loading, one moment.'; lib.common.offline 'You are offline. Showing what was saved last.'; lib.common.success 'Done.'; lib.form.domain.conflict 'This was changed by someone else. Review the latest version.'; lib.form.domain.submitting 'Sending.'; lib.form.domain.validating 'Checking.'; lib.form.domain.validation_failed 'Please check the highlighted input.'; scr_s001.branch_id 'Branch'; scr_s001.cancel 'Cancel'; scr_s001.driver_type 'Own or hired'; scr_s001.full_name 'Full name'; scr_s001.language 'App language'; scr_s001.phone 'Phone'; scr_s001.save 'Add driver'; scr_s001.save_changes 'Save changes'; scr_s001.status 'Availability'; scr_s001.title 'Driver details'
tokens: names only; none used by value
