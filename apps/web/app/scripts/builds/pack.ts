// Puts the source files of an example build into the recording that the website plays.
//
//   node scripts/builds/pack.ts                   every example that has a folder here
//   node scripts/builds/pack.ts table-ordering    only this one
//
// The sources are real files: scripts/builds/<example>/ holds the tree of the generated app. Their names
// end in ".txt", so our own type check, lint and tests leave them alone. manifest.json says which task
// writes which files (in the order they are written), which screen a task finishes, what is checked after
// it, and what a tap on a finished screen opens. Run `pnpm format` afterwards.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { RecordedBuild } from "~/demo/recordings/types";
import type { CodeLanguage, Engine } from "~/session/types";

interface Manifest {
  tasks: { id: string; engine: Engine; title: string; screen?: string; files: string[] }[];
  checks: RecordedBuild["checks"];
  links: RecordedBuild["links"];
}

const HERE = fileURLToPath(new URL(".", import.meta.url));
const RECORDINGS = join(HERE, "../../app/demo/recordings");
const LANGUAGES: Record<string, CodeLanguage> = {
  ".tsx": "tsx",
  ".ts": "ts",
  ".json": "json",
  ".sql": "sql",
};

/** The examples that have sources here. */
export const EXAMPLES = readdirSync(HERE, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(HERE, entry.name, "manifest.json")))
  .map((entry) => entry.name);

/** Every source file of an example, named as in the generated app. */
export function sources(example: string): string[] {
  const root = join(HERE, example);
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".txt"))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))
    .map((path) => path.replaceAll("\\", "/").slice(0, -".txt".length));
}

/** The build of an example, put together from its files. */
export function packed(example: string): RecordedBuild {
  const root = join(HERE, example);
  const read = (path: string) => readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
  const { tasks, checks, links } = JSON.parse(read("manifest.json")) as Manifest;
  return {
    engines: [...new Set(tasks.map((task) => task.engine))],
    tasks: tasks.map(({ id, engine, title, screen }) => ({
      id,
      engine,
      title,
      ...(screen ? { screenId: screen } : {}),
    })),
    files: tasks.flatMap(({ id, engine, files }) =>
      files.map((path) => ({
        path,
        engine,
        taskId: id,
        language: LANGUAGES[extname(path)] ?? "text",
        text: read(`${path}.txt`),
      })),
    ),
    checks,
    ready: Object.fromEntries(tasks.flatMap(({ id, screen }) => (screen ? [[id, screen]] : []))),
    links,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [only] = process.argv.slice(2);
  for (const example of only ? [only] : EXAMPLES) {
    const file = join(RECORDINGS, example, "recording.json");
    const recording = JSON.parse(readFileSync(file, "utf8"));
    recording.build = packed(example);
    writeFileSync(file, `${JSON.stringify(recording, null, 2)}\n`);
    const { files, tasks } = recording.build as RecordedBuild;
    const size = files.reduce((sum, { text }) => sum + text.length, 0);
    console.log(`${example}: ${files.length} files, ${size} characters, ${tasks.length} tasks`);
  }
}
