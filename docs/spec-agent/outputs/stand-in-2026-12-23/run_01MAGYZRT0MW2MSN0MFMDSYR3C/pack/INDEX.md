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
- APP-001 Driver mobile app: apps/APP-001/app.md
  - MOD-001 Account and Sign-In: modules/MOD-001/module.md
  - MOD-005 Driver Trips: modules/MOD-005/module.md
  - MOD-006 Driver Expenses: modules/MOD-006/module.md
- APP-002 Dispatcher app or portal: apps/APP-002/app.md
  - MOD-001 Account and Sign-In: modules/MOD-001/module.md
  - MOD-004 Dispatch: modules/MOD-004/module.md
  - MOD-011 Organisation Admin: modules/MOD-011/module.md
- APP-003 Manager portal: apps/APP-003/app.md
  - MOD-001 Account and Sign-In: modules/MOD-001/module.md
  - MOD-005 Driver Trips: modules/MOD-005/module.md
  - MOD-007 Fleet Maintenance: modules/MOD-007/module.md
  - MOD-010 Operations Dashboard: modules/MOD-010/module.md
  - MOD-011 Organisation Admin: modules/MOD-011/module.md
- APP-004 Finance and compliance portal: apps/APP-004/app.md
  - MOD-001 Account and Sign-In: modules/MOD-001/module.md
  - MOD-008 Finance: modules/MOD-008/module.md
  - MOD-009 Compliance: modules/MOD-009/module.md
  - MOD-011 Organisation Admin: modules/MOD-011/module.md
- APP-005 Customer portal: apps/APP-005/app.md
  - MOD-001 Account and Sign-In: modules/MOD-001/module.md
  - MOD-002 Customer Bookings: modules/MOD-002/module.md
  - MOD-003 Trip Tracking: modules/MOD-003/module.md
  - MOD-008 Finance: modules/MOD-008/module.md
- APP-006 Fleet maintenance screens: apps/APP-006/app.md
  - MOD-001 Account and Sign-In: modules/MOD-001/module.md
  - MOD-007 Fleet Maintenance: modules/MOD-007/module.md
