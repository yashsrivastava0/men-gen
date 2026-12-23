# INDEX

## global
- global/assets.json
- global/behaviors.md
- global/blocks.md
- global/design-direction.md
- global/glossary.md
- global/integrations.md
- global/navigation.md
- global/needs.json
- global/personas.md
- global/platform.md
- global/roles-and-access.md
- global/routes.json
- global/rules.md
- global/scope-ledger.json
- global/tokens.dtcg.json

## contract
- contract/openapi.yaml and contract/components.yaml: the program's API (one document, per-app tags)
- contract/resources/<entity>.yaml: the operations of one entity; contract/schemas/<entity>.json: its schema
- contract/auth-matrix.json, contract/events.json

## data-model
- data-model/<module>-<n>.md: the entities owned by a module (each module file names its entities)

## journeys
- journeys/<module>-<n>.md: the user stories and journeys whose screens are mostly in a module, each under a heading with its id

## copy
- global/copy/<locale>.json, or global/copy/<locale>/<module>.json when a locale is big (one file per module and locale)

## not on a task's reading list
- global/copy/, contract/schemas/ and contract/openapi.yaml: data the app bundles or a generator reads; each screen file already holds its source-language strings and fields, and each task reads its own resource files
- every other file MANIFEST.json lists under not_read_by_tasks.evidence: kept for checks and the record, not for building

## apps
- APP-001 GharSeva: apps/APP-001/app.md
  - MOD-001 Account and sign-in: modules/MOD-001/module.md
  - MOD-002 Services and booking: modules/MOD-002/module.md
  - MOD-003 My bookings and the visit: modules/MOD-003/module.md
  - MOD-005 Bills and payouts: modules/MOD-005/module.md
  - MOD-007 Supervision and complaints: modules/MOD-007/module.md
- APP-002 GharSeva Pro: apps/APP-002/app.md
  - MOD-001 Account and sign-in: modules/MOD-001/module.md
  - MOD-004 Jobs of the professional: modules/MOD-004/module.md
  - MOD-005 Bills and payouts: modules/MOD-005/module.md
  - MOD-006 Joining and verification: modules/MOD-006/module.md
- APP-003 GharSeva Supervisor: apps/APP-003/app.md
  - MOD-001 Account and sign-in: modules/MOD-001/module.md
  - MOD-006 Joining and verification: modules/MOD-006/module.md
  - MOD-007 Supervision and complaints: modules/MOD-007/module.md
