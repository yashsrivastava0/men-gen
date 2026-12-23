---
id: SCR-S007   kind: screen   name: Language
app: APP-001   module: MOD-001   screen_type: settings   surface: phone   shared by: [APP-001, APP-002, APP-003]
roles: [ROL-001, ROL-002, ROL-003]
tiers: {purpose: default, regions: default, actions: default, states: default}
provenance: ["library:system_screens.language"]
---
purpose: The user picks the language the app speaks.
route: {name: language, path: /language, params: [], guard: [signed_in, role_has_access]}
regions:   # alphabetical by key; the order carries no meaning
  - {key: languages, shape: options, what: "the languages the app offers, each in its own language", importance: primary}
actions:
  - {key: choose_language, importance: primary, intent: select_one, what: switch the app to the chosen language at once, effect: [stay]}
states:   # what each must communicate, not how
  - {kind: "domain:save_failed", message: The change was not saved; the previous value is restored and the reason is given.}
  - {kind: error, message: Something failed; say what happened in plain words and offer a retry.}
  - {kind: loading, message: Nothing to show yet; the user must still see that content is coming.}
  - {kind: offline, message: "There is no network; show saved data, and say which actions are unavailable and why."}
  - {kind: success, message: What the user did worked; say what changed.}
copy_keys: [lib.common.error, lib.common.loading, lib.common.offline, lib.common.success, lib.settings.domain.save_failed, scr_s007.choose_language, scr_s007.title]
acceptance:
  - GIVEN the user has typical data and a working network WHEN the user uses Language for its main purpose THEN the main purpose is achieved and the result is confirmed in plain words
  - GIVEN the server fails when Language asks for data or sends a change WHEN the failure is received THEN the user is told in plain words that something went wrong, nothing is lost, and a retry is offered
  - GIVEN the device has no network while the user is on Language WHEN the user opens Language or acts on it THEN saved data is shown as possibly out of date, actions that need the network say so, and queued actions are sent when the network returns
  - GIVEN the user's session ended while Language was open WHEN the user does something that needs the session THEN the user is asked to sign in again, comes back to Language afterwards, and keeps any unsent input
  - GIVEN the user changes the app language while Language is open WHEN the change is applied THEN all text on Language follows the new language, numbers and dates follow its formats, and the user's place and input are kept

## closure
copy (en): lib.common.error 'Something went wrong. Please try again.'; lib.common.loading 'Loading, one moment.'; lib.common.offline 'You are offline. Showing what was saved last.'; lib.common.success 'Done.'; lib.settings.domain.save_failed 'That setting could not be changed. Try again.'; scr_s007.choose_language 'Choose language'; scr_s007.title 'Language'
tokens: names only; none used by value
