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
