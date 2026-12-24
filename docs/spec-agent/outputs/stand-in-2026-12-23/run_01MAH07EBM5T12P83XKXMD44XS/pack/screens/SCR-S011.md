---
id: SCR-S011   kind: screen   name: Consent and age
app: APP-001   module: MOD-001   screen_type: form   surface: phone   shared by: [APP-001, APP-002, APP-003]
roles: [ROL-001, ROL-002, ROL-003]
tiers: {purpose: default, regions: default, actions: default, states: default}
provenance: ["library:system_screens.consent_age_gate"]
---
purpose: The user states their age and gives the consent the data needs before anything is collected.
route: {name: consent_and_age, path: /consent_and_age, params: [], guard: [signed_in, role_has_access]}
regions:   # alphabetical by key; the order carries no meaning
  - {key: answers, shape: inputs, what: the user's age and consents, importance: primary}
  - {key: statement, shape: text, what: "what data is collected and why, in plain words", importance: primary}
actions:
  - {key: decline, importance: secondary, intent: cancel, what: decline and leave the data uncollected, effect: [stay]}
  - {key: give_consent, importance: primary, intent: confirm, what: record the consent with its version, effect: [go SCR-003]}
inputs:
  - {key: birth_year, type: number, required: True}
  - {key: consent_given, type: toggle, required: True}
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
copy_keys: [lib.common.error, lib.common.forbidden, lib.common.loading, lib.common.offline, lib.common.success, lib.form.domain.conflict, lib.form.domain.submitting, lib.form.domain.validating, lib.form.domain.validation_failed, scr_s011.birth_year, scr_s011.consent_given, scr_s011.decline, scr_s011.give_consent, scr_s011.title]
acceptance:
  - GIVEN the user has typical data and a working network WHEN the user uses Consent and age for its main purpose THEN the main purpose is achieved and the result is confirmed in plain words
  - GIVEN the user gave a value that breaks a rule on Consent and age WHEN the user submits or leaves the input THEN the problem is named next to the input in plain words, the input is kept, and nothing is sent
  - GIVEN the server fails when Consent and age asks for data or sends a change WHEN the failure is received THEN the user is told in plain words that something went wrong, nothing is lost, and a retry is offered
  - GIVEN the device has no network while the user is on Consent and age WHEN the user opens Consent and age or acts on it THEN saved data is shown as possibly out of date, actions that need the network say so, and queued actions are sent when the network returns
  - GIVEN the user sends the same thing twice, by repeating it or by a slow connection WHEN the second request arrives THEN the thing is created once, and the user sees one clear result

## closure
route SCR-003: services_home /services_home () guard: signed_in, role_has_access
copy (en): lib.common.error 'Something went wrong. Please try again.'; lib.common.forbidden 'You do not have access to this.'; lib.common.loading 'Loading, one moment.'; lib.common.offline 'You are offline. Showing what was saved last.'; lib.common.success 'Done.'; lib.form.domain.conflict 'This was changed by someone else. Review the latest version.'; lib.form.domain.submitting 'Sending.'; lib.form.domain.validating 'Checking.'; lib.form.domain.validation_failed 'Please check the highlighted input.'; scr_s011.birth_year 'Birth year'; scr_s011.consent_given 'Consent given'; scr_s011.decline 'Decline'; scr_s011.give_consent 'Give consent'; scr_s011.title 'Consent and age'
tokens: names only; none used by value
