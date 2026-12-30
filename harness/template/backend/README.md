# The backend folder

Starts empty and is filled when the app moves from its saved file to a database.

| Place | Written by | What it is |
| --- | --- | --- |
| `generated/schema.ts` | code | the tables, from the app model |
| `migrations/0001_first.sql` … | code | how the database came to its shape. Never edited after it ran |
| `migrations/shape.json` | code | the shape those migrations have built |
| `<area>/indexes.json` | backend worker | a list of `{ "thing": "", "fields": [], "why": "" }` |
| `<area>/services/<name>.ts` | backend worker | a real service behind an interface of `runtime/server/services` |

Screens, calls and rules do not change here. Sign-in stays the demo sign-in.

## Which database

| Setting | The store |
| --- | --- |
| `MDE_STORE=pg` | PGlite, in the data folder (`MDE_DATA`). The default |
| `MDE_STORE=pg` and `MDE_DATABASE_URL=postgres://…` | that PostgreSQL server. Needs the driver: `pnpm add pg` |

The first start makes the tables from `migrations/`. On a server, make a backup before an update: the data folder is copied
before a migration, a server is not (a migration that fails still changes nothing).
