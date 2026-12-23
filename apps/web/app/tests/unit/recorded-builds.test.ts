import { posix } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { CARDS, loadRecording } from "~/demo/recordings";
import type { RecordedBuild } from "~/demo/recordings/types";
import { direct, playTo } from "~/session/director";
import { emptyState, reduce } from "~/session/reducer";
import type { Engine } from "~/session/types";
import { EXAMPLES, packed, sources } from "../../scripts/builds/pack";

/**
 * How big an example build may be. The player shares a fixed time per engine over all characters
 * (PACE in app/session/director.ts), so more code means faster typing, not a longer show.
 */
const SIZE: Record<Engine, { files: [number, number]; characters: [number, number] }> = {
  app: { files: [18, 21], characters: [19_000, 35_000] },
  server: { files: [6, 8], characters: [6_000, 10_000] },
  tests: { files: [2, 3], characters: [1_800, 2_600] },
};

type File = RecordedBuild["files"][number];
const isCode = (file: File) => file.language === "ts" || file.language === "tsx";
const between = (n: number, [from, to]: [number, number]) => n >= from && n <= to;

/** The colours of the app's theme, by name. */
const colours = (theme: string) =>
  Object.fromEntries([...theme.matchAll(/(\w+): "(#[0-9a-f]{6})"/g)].map(([, name, hex]) => [name, hex]));

/** How clearly a text stands out from its background (WCAG 2.2: 4.5 or more for normal text). */
function contrast(one = "", other = ""): number {
  const light = (hex: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
      const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [dark = 0, bright = 0] = [light(one), light(other)].sort((a, b) => a - b);
  return (bright + 0.05) / (dark + 0.05);
}

/** The address a screen file answers to, as a pattern: "app/(guest)/dish/[id].tsx" is "/dish/…". */
function route(path: string): RegExp {
  const parts = path
    .replace(/^app\//, "")
    .replace(/\.tsx$/, "")
    .split("/")
    .filter((part) => !/^\(.*\)$/.test(part) && part !== "index");
  return new RegExp(`^/${parts.map((part) => (part.startsWith("[") ? "[^/]+" : part)).join("/")}$`);
}

describe.each(EXAMPLES)("the recorded build of %s", (slug) => {
  const { files, tasks, checks, ready, links } = packed(slug);
  const text = (path: string) => files.find((file) => file.path === path)?.text ?? "";
  const screens = files.filter((file) => tasks.find((task) => task.id === file.taskId)?.screenId);

  it("is packed from the files in scripts/builds, and none is left out", async () => {
    const recording = await loadRecording(slug);
    expect(recording.build, "run: node scripts/builds/pack.ts").toEqual(packed(slug));
    expect(files.map((file) => file.path).sort()).toEqual(sources(slug).sort());
  });

  it.each(files.map((file) => [file.path, file] as const))("%s reads without a mistake", (path, file) => {
    if (file.language === "json") expect(() => JSON.parse(file.text)).not.toThrow();
    if (isCode(file)) {
      const { diagnostics = [] } = ts.transpileModule(file.text, {
        fileName: path,
        reportDiagnostics: true,
        compilerOptions: { target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.ReactJSX },
      });
      expect(diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "))).toEqual([]);
    }
    expect(file.text.endsWith("\n"), "ends with a line break").toBe(true);
    expect(
      file.text.split("\n").filter((line) => line.length > 92),
      "lines of at most 92 characters",
    ).toEqual([]);
    expect(file.text).not.toMatch(/\bTODO\b|\bFIXME\b|lorem ipsum|sk_(live|test)_|whsec_/i);
  });

  it("imports only its own files and the packages it lists", () => {
    const paths = new Set(files.map((file) => file.path));
    const { dependencies, devDependencies } = JSON.parse(text("package.json"));
    const packages = new Set(Object.keys({ ...dependencies, ...devDependencies }));
    for (const file of files.filter(isCode)) {
      for (const { fileName: name } of ts.preProcessFile(file.text).importedFiles) {
        if (name.startsWith("node:")) continue;
        if (name.startsWith(".")) {
          const at = posix.join(posix.dirname(file.path), name);
          const found = [at, `${at}.ts`, `${at}.tsx`].some((path) => paths.has(path));
          expect(found, `${file.path} imports ${name}`).toBe(true);
        } else {
          const owner = name
            .split("/")
            .slice(0, name.startsWith("@") ? 2 : 1)
            .join("/");
          expect(packages, `${file.path} imports ${name}`).toContain(owner);
        }
      }
    }
  });

  it("is typed throughout: nothing is any", () => {
    for (const file of files.filter(isCode)) {
      const source = ts.createSourceFile(file.path, file.text, ts.ScriptTarget.ESNext, true);
      const visit = (node: ts.Node) => {
        expect(node.kind, `${file.path}: ${node.parent?.getText()}`).not.toBe(ts.SyntaxKind.AnyKeyword);
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
  });

  it("is small enough to watch and to read", () => {
    for (const [engine, size] of Object.entries(SIZE)) {
      const own = files.filter((file) => file.engine === engine);
      const characters = own.reduce((sum, file) => sum + file.text.length, 0);
      expect(between(own.length, size.files), `${engine}: ${own.length} files`).toBe(true);
      expect(between(characters, size.characters), `${engine}: ${characters} characters`).toBe(true);
    }
    for (const { path, text } of screens) {
      const lines = text.trimEnd().split("\n").length;
      expect(between(lines, [28, 60]), `${path}: ${lines} lines`).toBe(true);
    }
  });

  it("plays from its first file to its last", async () => {
    const recording = await loadRecording(slug);
    const { startedAt, commands } = playTo(recording, recording, "end", 0);
    const project = { idea: recording.idea, title: recording.title, startedAt };
    const { build } = reduce(emptyState(), direct({ recording, project, commands }));
    expect(build?.finished).toBeTruthy();
    expect(build?.tasks.map((task) => task.state)).toEqual(tasks.map(() => "done"));
    expect(build?.checks.map((check) => check.text)).toEqual(checks.map((check) => check.text));
    expect(build?.readyScreens.toSorted()).toEqual(Object.values(ready).sort());
    for (const file of files) {
      expect(build?.files.find((one) => one.path === file.path)).toEqual({ ...file, state: "saved" });
    }
  });

  it("finishes every screen of the plan, one task each", async () => {
    const { plan, drawing } = await loadRecording(slug);
    const drawn = drawing.preview.screens.map((screen) => screen.id);
    expect(Object.values(ready).sort()).toEqual(plan.screens.map((screen) => screen.previewId).sort());
    expect(Object.values(ready).sort()).toEqual([...drawn].sort());
  });

  it("has a screen behind every button in the code", () => {
    const routes = screens.map((file) => route(file.path));
    const targets = files
      .filter((file) => file.language === "tsx")
      .flatMap((file) => [...file.text.matchAll(/(?:\bto=\{?|router\.push\()["`](\/[^"`]*)["`]/g)])
      .map(([, href = ""]) => href.replaceAll(/\$\{[^}]*\}/g, "x").replace(/\?.*$/, ""));
    expect(targets.length).toBeGreaterThan(10);
    for (const href of targets) {
      expect(
        routes.some((pattern) => pattern.test(href)),
        href,
      ).toBe(true);
    }
  });

  it("gives every switch, field and choice a name for screen readers", () => {
    const parts = files.filter((file) => file.language === "tsx").map((file) => file.text);
    const named = /^<(Button|Toggle|Field|Chips)\b[^>]*\blabel=/s;
    for (const part of parts) {
      for (const [tag] of part.matchAll(/<(?:Button|Toggle|Field|Chips)\b[\s\S]*?\/>/g)) {
        expect(tag).toMatch(named);
      }
      for (const [tag] of part.matchAll(/<(?:Switch|TextInput)\b[^/]*\/>/g)) {
        expect(tag).toContain("aria-label=");
      }
    }
  });

  it("uses colours that are easy to read", () => {
    const { quiet, ink, paper, card, green, tint, amber, sand } = colours(text("theme.ts"));
    const pairs = [
      [ink, paper],
      [quiet, paper],
      [quiet, card],
      [green, card],
      [green, tint],
      [amber, card],
      [amber, sand],
      [card, green],
      [card, ink],
    ];
    for (const [words, behind] of pairs) {
      expect(contrast(words, behind), `${words} on ${behind}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("shows on the phone what the code says", async () => {
    const { drawing } = await loadRecording(slug);
    const code = files.map((file) => file.text).join("\n");
    for (const screen of drawing.preview.screens) {
      for (const block of screen.blocks) {
        if (block.kind !== "button" && block.kind !== "toggle") continue;
        expect(code, `${screen.name}: ${block.label}`).toContain(block.label);
      }
    }
  });

  it("lets people try every journey, from its first screen to its last", async () => {
    const { plan, drawing } = await loadRecording(slug);
    const blocks = new Map(drawing.preview.screens.map((screen) => [screen.id, screen.blocks]));
    for (const { from, block, item } of links) {
      const kind = blocks.get(from)?.[block]?.kind;
      expect(["appbar", "hero", "item", "button", "tabs"], `${from} ${block}`).toContain(kind);
      expect(item !== undefined, `${from} ${block} names its tab`).toBe(kind === "tabs");
    }
    const reaches = (from: string, to: string) => {
      const seen = new Set([from]);
      for (const at of seen) for (const link of links) if (link.from === at) seen.add(link.to);
      return seen.has(to);
    };
    const drawn = new Map(plan.screens.map((screen) => [screen.id, screen.previewId ?? ""]));
    for (const journey of plan.journeys) {
      const stops = journey.steps.flatMap((step) => (step.screenId ? [drawn.get(step.screenId) ?? ""] : []));
      stops.slice(1).forEach((to, at) => {
        expect(reaches(stops[at] ?? "", to), `${journey.name}: ${stops[at]} to ${to}`).toBe(true);
      });
    }
  });
});

describe("the drawings", () => {
  it.each(CARDS.map((card) => card.slug))(
    "%s shows the same screens on its card and in its story",
    async (slug) => {
      const card = CARDS.find((one) => one.slug === slug);
      const { drawing } = await loadRecording(slug);
      for (const screen of card?.drawing.preview.screens ?? []) {
        expect(drawing.preview.screens.find((one) => one.id === screen.id)).toEqual(screen);
      }
    },
  );
});
