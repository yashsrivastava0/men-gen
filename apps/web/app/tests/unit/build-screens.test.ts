import { describe, expect, it } from "vitest";
import {
  asTouched,
  builtScreens,
  byFolder,
  inSituation,
  linesIn,
  situationsOf,
  stageOf,
  tablesIn,
} from "~/components/build/screens";
import type { PreviewScreen } from "~/components/phone/types";
import { emptyState, reduce } from "~/session/reducer";
import type { StudioEvent } from "~/session/types";

const menu: PreviewScreen = {
  id: "menu",
  name: "Menu",
  blocks: [
    { kind: "appbar", title: "Tonight's menu" },
    { kind: "chips", items: ["All", "Mains"], active: 0 },
    { kind: "hero", title: "Tomato basil pasta" },
    { kind: "item", title: "Harvest bowl" },
    { kind: "item", title: "Summer salad" },
    { kind: "toggle", label: "Show drinks", on: false },
    { kind: "button", label: "See my order" },
  ],
};

describe("where the build stands", () => {
  // the events as the engines send them, through the site's own reducer
  const tasks = [
    { id: "a", title: "Menu", engine: "app" },
    { id: "s", title: "Tables", engine: "server" },
    { id: "t", title: "Order and pay", engine: "tests" },
  ];
  const approval = { gate: "look", version: 1, hash: "h1", at: 0 };
  const story: [object, ReturnType<typeof stageOf>][] = [
    [{ type: "build.started", tasks, files: [] }, "app"],
    [{ type: "task.started", id: "a" }, "app"],
    [{ type: "task.finished", id: "a", ok: true }, "app"],
    [{ type: "gate.opened", gate: "look", version: 1, hash: "h1" }, "look"],
    // said yes, and the next engine has not reported yet: never back to the screens
    [{ type: "approved", approval }, "server"],
    [{ type: "engine.changed", engine: "server" }, "server"],
    [{ type: "engine.changed", engine: "tests" }, "tests"],
    [{ type: "build.finished", text: "All there" }, "done"],
  ];
  const events = story.map(([e], i) => ({ ...e, seq: i + 1, at: i })) as unknown as StudioEvent[];
  const upTo = (n: number) => reduce(emptyState(), events.slice(0, n));

  it("the screens, the person's yes, the data, the tests, done", () => {
    expect(stageOf(emptyState())).toBeNull();
    expect(story.map((_, i) => stageOf(upTo(i + 1)))).toEqual(story.map(([, stage]) => stage));
  });

  it("a look that changed waits for the person again, and a screen written again is a screen", () => {
    const next = (...list: object[]) =>
      stageOf(
        reduce(upTo(6), list.map((e, i) => ({ ...e, seq: 20 + i, at: 20 + i })) as unknown as StudioEvent[]),
      );
    expect(next({ type: "gate.opened", gate: "look", version: 2, hash: "h2" })).toBe("look");
    expect(next({ type: "engine.changed", engine: "app" }, { type: "task.started", id: "a" })).toBe("app");
  });
});

describe("a screen in a situation", () => {
  it("offers an empty list only where there is a list", () => {
    expect(situationsOf(menu)).toEqual(["usual", "loading", "empty", "offline"]);
    expect(situationsOf({ ...menu, blocks: [{ kind: "appbar", title: "Pay" }] })).not.toContain("empty");
    expect(situationsOf(undefined)).toEqual(["usual", "loading", "offline"]);
  });

  it("without a signal it says so under the title, and every other part keeps its place for taps", () => {
    const { screen, from } = inSituation(menu, "offline");
    expect(screen.blocks[1]).toMatchObject({ kind: "notice", tone: "warn" });
    expect(from).toEqual([0, -1, 1, 2, 3, 4, 5, 6]);
  });

  it("with nothing there the list and what belongs to it go; the button still finds its link", () => {
    const { screen, from } = inSituation(menu, "empty");
    expect(screen.blocks.map((b) => b.kind)).toEqual(["appbar", "chips", "notice", "toggle", "button"]);
    expect(from).toEqual([0, 1, -1, 5, 6]);
  });

  it("changes nothing as usual", () => {
    expect(inSituation(menu, "usual").screen).toEqual(menu);
  });
});

it("switches and chips stay as the person left them, on their own screen only", () => {
  const used = asTouched(menu, { "menu:5": true, "menu:1": 1, "order:5": false });
  expect(used.blocks[5]).toMatchObject({ on: true });
  expect(used.blocks[1]).toMatchObject({ active: 1 });
  expect(menu.blocks[5]).toMatchObject({ on: false });
});

it("the screens being built carry the plan's words, in the order they are written", () => {
  const tasks = [
    { id: "base", title: "The base of the app", engine: "app", state: "done" },
    { id: "t-menu", title: "Menu page", engine: "app", state: "doing", screenId: "SCR-1" },
    { id: "t-new", title: "Something new", engine: "app", state: "waiting", screenId: "SCR-9" },
  ] as unknown as Parameters<typeof builtScreens>[0];
  const planned = [{ id: "SCR-1", name: "Menu", previewId: "menu" }] as unknown as Parameters<
    typeof builtScreens
  >[1];
  expect(builtScreens(tasks, planned).map((s) => [s.id, s.name])).toEqual([
    ["menu", "Menu"],
    ["SCR-9", "Something new"],
  ]);
  expect(builtScreens(undefined, undefined)).toEqual([]);
});

it("files are listed by folder, the top first", () => {
  const files = ["server/index.ts", "package.json", "app/_layout.tsx", "app/menu.tsx"].map((path) => ({
    path,
  }));
  expect(byFolder(files).map((f) => [f.folder, f.files.length])).toEqual([
    ["", 1],
    ["app", 2],
    ["server", 1],
  ]);
});

describe("the tables in a database file", () => {
  const sql = `-- what the restaurant remembers
create table tables (number int primary key, seats int not null, code text unique);
create table if not exists orders (
  id bigint generated always as identity primary key,
  table_id int references tables (number),
  price numeric(10, 2) check (price > 0),
  primary key (id)
);`;

  it("names them and their columns in plain words", () => {
    expect(tablesIn(sql)).toEqual([
      { name: "Tables", columns: ["number", "seats", "code"], open: false },
      { name: "Orders", columns: ["table", "price"], open: false },
    ]);
  });

  it("shows only what is already written, never half a word", () => {
    const half = tablesIn(sql.slice(0, sql.indexOf("references")));
    expect(half[1]).toEqual({ name: "Orders", columns: ["table"], open: true });
    const word = tablesIn("create table dishes (name text, pri");
    expect(word).toEqual([{ name: "Dishes", columns: ["name"], open: true }]);
    expect(tablesIn("create tab")).toEqual([]);
  });

  it("never fails, wherever the writing stops", () => {
    for (let i = 0; i <= sql.length; i++) expect(tablesIn(sql.slice(0, i)).length).toBeLessThanOrEqual(2);
  });
});

it("counts lines as an editor does", () => {
  expect(linesIn("")).toBe(0);
  expect(linesIn("one")).toBe(1);
  expect(linesIn("one\ntwo\n")).toBe(2);
});
