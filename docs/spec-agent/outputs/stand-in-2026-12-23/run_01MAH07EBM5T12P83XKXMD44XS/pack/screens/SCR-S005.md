---
id: SCR-S005   kind: screen   name: Professional profile
app: APP-001   module: MOD-001   screen_type: detail   surface: phone
roles: [ROL-001, ROL-002, ROL-003]
tiers: {purpose: default, regions: default, actions: default, states: default}
provenance: ["research:RI-018"]
---
purpose: The user uses Professional profile to get this part of the job done.
route: {name: professional_profile, path: /professional_profile, params: [], guard: [signed_in, role_has_access]}
leads_to: [SCR-S006]
regions:   # alphabetical by key; the order carries no meaning
  - {key: account_links, shape: collection, what: ways to the account's other screens, importance: supporting, cardinality: many}
  - {key: identity, shape: key_values, what: "the user's name, picture and contact details", importance: primary}
actions:
  - {key: edit_details, importance: primary, intent: enter_text, what: change the user's own details, effect: [stay]}
  - {key: sign_out, importance: secondary, intent: sign_out, what: end the session on this device, effect: [call OP-S058, go SCR-001], errors: [network]}
states:   # what each must communicate, not how
  - {kind: error, message: Something failed; say what happened in plain words and offer a retry.}
  - {kind: forbidden, message: The user's role may not see or do this; say so and where to go instead.}
  - {kind: loading, message: Nothing to show yet; the user must still see that content is coming.}
  - {kind: not_found, message: The item does not exist or was removed; offer a way back.}
  - {kind: offline, message: "There is no network; show saved data, and say which actions are unavailable and why."}
  - {kind: stale, message: The data shown may be out of date; the user can ask for the latest.}
copy_keys: [lib.common.error, lib.common.forbidden, lib.common.loading, lib.common.not_found, lib.common.offline, lib.common.stale, scr_s005.edit_details, scr_s005.sign_out, scr_s005.title]
acceptance:
  - GIVEN the user has typical data and a working network WHEN the user uses Professional profile for its main purpose THEN the main purpose is achieved and the result is confirmed in plain words
  - GIVEN the server fails when Professional profile asks for data or sends a change WHEN the failure is received THEN the user is told in plain words that something went wrong, nothing is lost, and a retry is offered
  - GIVEN the device has no network while the user is on Professional profile WHEN the user opens Professional profile or acts on it THEN saved data is shown as possibly out of date, actions that need the network say so, and queued actions are sent when the network returns
  - GIVEN the network is slow while Professional profile loads WHEN the wait passes the moment the user expects THEN the user can see that content is coming, and a wait past the timeout becomes an error with a retry
  - GIVEN the user opens a link to Professional profile and is signed out WHEN the app starts from the link THEN the user signs in first and then arrives at Professional profile, not at the home screen

## closure
OP-S058 End the session on this device POST /auth/sign-out() -> (); errors: network
error recovery: network -> offline
route SCR-001: sign_in /sign_in ()
route SCR-S006: settings /settings () guard: signed_in, role_has_access
copy (en): lib.common.error 'Something went wrong. Please try again.'; lib.common.forbidden 'You do not have access to this.'; lib.common.loading 'Loading, one moment.'; lib.common.not_found 'We could not find this. It may have been removed.'; lib.common.offline 'You are offline. Showing what was saved last.'; lib.common.stale 'This may be out of date.'; scr_s005.edit_details 'Edit details'; scr_s005.sign_out 'Sign out'; scr_s005.title 'Professional profile'
tokens: names only; none used by value
