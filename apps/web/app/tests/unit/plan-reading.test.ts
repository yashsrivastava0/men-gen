import { describe, expect, it } from "vitest";
import { readPlace, writePlace } from "~/components/plan/address";
import { ALL, findPlaces, litBy, placesIn } from "~/components/plan/find/find";
import { stepsOf } from "~/components/plan/journeys/steps";
import { readPlan } from "~/components/plan/planIndex";
import { featuresOf, waitingScreens } from "~/components/plan/releases/split";
import { headline, viewsOf } from "~/components/plan/sheet/headline";
import { recordOf } from "~/components/plan/side/record";
import { changedInShort, changedInWords, screensChanged } from "~/components/plan/side/screensChanged";
import { codesIn, subjectOf } from "~/components/plan/views/codes";
import { foldersOf, wayTo } from "~/components/plan/views/folders";
import { CARDS, loadRecording } from "~/demo/recordings";
import { sketchScreen } from "~/lib/screenSketch";
import { freightOutline, freightPlan, freightReleases } from "~/routes/dev/freightPlan";
import type { PlanOutline, PlanScreen, ScreenPattern } from "~/session/types";

const screen = (id: string, areaId: string, more: Partial<PlanScreen> = {}): PlanScreen => ({
  id,
  areaId,
  name: `Screen ${id}`,
  purpose: `What ${id} is for`,
  pattern: "list",
  roleIds: ["member"],
  release: "first",
  ...more,
});

/** Two apps, three areas, and one screen of every kind that needs care. */
const OUTLINE: PlanOutline = {
  apps: [
    { id: "app", name: "Member app", kind: "phone" },
    { id: "desk", name: "Front desk", kind: "web" },
  ],
  roles: [
    { id: "member", name: "Members" },
    { id: "staff", name: "Staff" },
  ],
  areas: [
    { id: "classes", appId: "app", name: "Classes", roleIds: ["member"] },
    { id: "money", appId: "app", name: "Paying", purpose: "Packs and invoices", roleIds: ["member"] },
    { id: "day", appId: "desk", name: "Today", roleIds: ["staff"] },
  ],
  screens: [
    screen("week", "classes", { name: "Weekly timetable", roleIds: ["member", "staff"] }),
    screen("seance", "classes", { name: "Séance en ligne", featureIds: ["online"] }),
    screen("pay", "money", { name: "Pay for a pack", fromResearch: ["UPI"] }),
    screen("gift", "money", { name: "Gift cards", release: "later" }),
    screen("door", "day", { name: "At the door", roleIds: ["staff"] }),
  ],
  journeys: [
    {
      id: "book",
      name: "Book a class",
      roleIds: ["member"],
      steps: [
        { text: "Hears about it from a friend" },
        { text: "Finds a class", screenId: "week" },
        { text: "Gets an e-mail" },
        { text: "Pays", screenId: "pay" },
      ],
    },
  ],
};

describe("reading a plan", () => {
  const index = readPlan(OUTLINE);

  it("app by app, area by area, and what waits at the end of its app", () => {
    expect(index.screens.map((s) => s.screen.id)).toEqual(["week", "seance", "pay", "gift", "door"]);
    expect(index.first).toBe(4);
    expect(index.apps[0]?.later.map((s) => s.screen.id)).toEqual(["gift"]);
    expect(index.areas.map((a) => [a.area.id, a.screens.length])).toEqual([
      ["classes", 2],
      ["money", 1],
      ["day", 1],
    ]);
  });

  it("a screen waits when every feature on it was moved to later", () => {
    const moved = readPlan(OUTLINE, ["online"]);
    expect(moved.screen("seance")?.later).toBe(true);
    expect(moved.first).toBe(3);
  });

  it("names kinds of user in the plan's order, and all of them as everyone", () => {
    expect(index.who(["staff"])).toEqual(["Staff"]);
    expect(index.who(["staff", "member"])).toEqual(["Everyone"]);
    expect(index.who(["nobody"])).toEqual([]);
  });

  it("knows where a screen comes up", () => {
    expect(index.journeysWith("pay").map((j) => [j.journey.id, j.step])).toEqual([["book", 4]]);
    expect(index.journeysWith("door")).toEqual([]);
  });

  it("loses no screen that points to an area or an app that is not there", () => {
    const broken = readPlan({
      ...OUTLINE,
      apps: [],
      screens: [...OUTLINE.screens, screen("stray", "nowhere")],
    });
    expect(broken.screens).toHaveLength(6);
    expect(broken.screen("stray")?.area.name).toBe("Other screens");
  });

  it("the largest plan keeps all its screens", () => {
    const large = readPlan(freightOutline());
    expect(large.screens).toHaveLength(120);
    expect(large.apps).toHaveLength(5);
    expect(new Set(large.screens.map((s) => s.screen.id)).size).toBe(120);
  });
});

describe("the address", () => {
  it("says what is open and leaves the rest of the address alone", () => {
    const q = new URLSearchParams("tod=day&view=journeys&journey=book&step=2");
    const place = readPlace(q);
    expect(place).toEqual({ view: "journeys", screen: null, journey: "book", step: 2, file: null });
    expect(writePlace(q, { ...place, step: 3 })).toBe("?tod=day&view=journeys&journey=book&step=3");
    expect(writePlace(q, { view: "map", screen: null, journey: null, step: null, file: null })).toBe(
      "?tod=day",
    );
    expect(writePlace(new URLSearchParams(), readPlace(new URLSearchParams()))).toBe("");
  });

  it("an address from somewhere else opens the map", () => {
    expect(readPlace(new URLSearchParams("view=secret&step=-4"))).toMatchObject({ view: "map", step: null });
    expect(readPlace(new URLSearchParams("step=2.5")).step).toBeNull();
  });
});

describe("finding something", () => {
  const index = readPlan(OUTLINE);
  const places = placesIn(index);
  const names = (question: string) => findPlaces(places, question).flatMap((g) => g.items.map((p) => p.name));

  it("by the beginning of any word, without accents or capitals", () => {
    expect(names("TIME")).toEqual(["Weekly timetable"]);
    expect(names("seance")).toEqual(["Séance en ligne"]);
    expect(names("pack pay")[0]).toBe("Pay for a pack");
  });

  it("the name counts more than the words around it", () => {
    expect(names("pay")[0]).toBe("Pay for a pack");
    expect(names("pay")).toContain("Paying");
  });

  it("finds journeys and areas too, and says when there is nothing", () => {
    expect(findPlaces(places, "book a")[0]).toMatchObject({ value: "Journeys" });
    expect(names("invoices")).toEqual(["Paying"]);
    expect(names("zebra")).toEqual([]);
  });

  it("signs in a question are only signs", () => {
    expect(names("(.*")).toEqual([]);
    expect(names("a+[")).toEqual([]);
  });

  it("without a question it shows the contents of the plan", () => {
    expect(findPlaces(places, " ").map((g) => g.value)).toEqual(["Areas", "Journeys", "Screens"]);
  });

  it("a filter keeps what a kind of user sees, or what the research added", () => {
    expect(litBy(index, ALL)).toBeNull();
    expect([...(litBy(index, { roleId: "staff", research: false }) ?? [])]).toEqual(["week", "door"]);
    expect([...(litBy(index, { roleId: null, research: true }) ?? [])]).toEqual(["pay"]);
    expect(litBy(index, { roleId: "staff", research: true })?.size).toBe(0);
  });
});

describe("the steps of a journey", () => {
  const index = readPlan(OUTLINE);

  it("a step outside the app keeps the screen before it, the first one the screen after it", () => {
    const steps = stepsOf(OUTLINE.journeys[0] as (typeof OUTLINE.journeys)[number], index);
    expect(steps.map((s) => [s.number, s.entry?.screen.id, s.outside])).toEqual([
      [1, "week", true],
      [2, "week", false],
      [3, "week", true],
      [4, "pay", false],
    ]);
  });

  it("a journey that never touches the app has no screens", () => {
    const steps = stepsOf({ id: "j", name: "Calls", roleIds: [], steps: [{ text: "Calls" }] }, index);
    expect(steps).toEqual([{ number: 1, text: "Calls", entry: undefined, outside: true }]);
  });
});

describe("the head of the sheet", () => {
  const index = readPlan(OUTLINE);
  const doc = freightPlan();

  it("offers only views that have something to show", () => {
    expect(viewsOf(index, null).map((v) => v.id)).toEqual(["map", "list", "journeys"]);
    expect(viewsOf(readPlan(doc), doc).map((v) => v.id)).toContain("access");
    expect(viewsOf(readPlan({ ...OUTLINE, journeys: [] }), null).map((v) => v.id)).toEqual(["map", "list"]);
  });

  it("on a phone the map is the list of screens", () => {
    expect(viewsOf(index, null, true).map((v) => v.label)).toEqual(["Screens", "Journeys"]);
  });

  it("counts right, also one", () => {
    expect(headline("map", index, { doc, phase: "screens", written: new Set() })).toEqual({
      title: "5 screens",
      line: "2 apps, 3 areas · 1 waits for later",
    });
    expect(headline("journeys", index, { doc, phase: "screens", written: new Set() }).title).toBe(
      "1 journey",
    );
  });

  it("while it is written it says how far it is", () => {
    const { line } = headline("map", index, { doc: null, phase: "screens", written: new Set(["week"]) });
    expect(line).toMatch(/^1 written · /);
  });
});

describe("the files", () => {
  it("become folders in the order of the plan", () => {
    const top = foldersOf([
      { path: "README.md", size: 1 },
      { path: "screens/classes/week.md", size: 1 },
      { path: "screens/pay.md", size: 1 },
    ]);
    expect(top.many).toBe(3);
    expect(top.files.map((f) => f.name)).toEqual(["README.md"]);
    expect(top.folders).toHaveLength(1);
    expect(top.folders[0]).toMatchObject({ path: "screens", many: 2, files: [{ name: "pay.md" }] });
    expect(top.folders[0]?.folders[0]?.path).toBe("screens/classes");
    expect(wayTo("screens/classes/week.md")).toEqual(["screens", "screens/classes"]);
    expect(wayTo("README.md")).toEqual([]);
  });
});

describe("the screens of the Brief and of the plan", () => {
  it.each(CARDS.map((c) => c.slug))("%s: every screen more or less is named", async (slug) => {
    const { brief, plan } = await loadRecording(slug);
    const changed = screensChanged(brief.screens, plan.screens);
    const [added, gone] = [changed?.added.length ?? 0, changed?.gone.length ?? 0];
    expect(brief.screens.length + added - gone).toBe(plan.screens.length);
  });

  it("says it in one line, and in full", async () => {
    const said = async (slug: string) => {
      const { brief, plan } = await loadRecording(slug);
      const changed = screensChanged(brief.screens, plan.screens);
      return changed && [changedInShort(changed), changedInWords(changed)];
    };
    expect(await said("freight-fleet")).toEqual([
      "141 screens instead of 132",
      "The plan has 141 screens, 107 for now and 34 for later. Your Brief had 132: 9 are new.",
    ]);
    expect(await said("produce-market")).toEqual([
      "37 screens instead of 28",
      "The plan has 37 screens. Your Brief had 28: 10 are new, 1 is no longer there.",
    ]);
    expect(await said("clinic-appointments")).toBeNull();
  });

  it("a new id with the old name is the same screen; without a Brief there is nothing to compare", () => {
    const brief = [{ id: "SCR-001", name: "Sign in", purpose: "", pattern: "auth" as const, areaId: "" }];
    expect(screensChanged(brief, [screen("SCR-S009", "a", { name: "Sign-In" })])).toBeNull();
    expect(screensChanged([], [screen("x", "a")])).toBeNull();
  });
});

describe("the codes in the files", () => {
  const SCREEN = `---
id: SCR-006   kind: screen   name: New booking
app: APP-005   module: MOD-002   surface: web
roles: [ROL-001, ROL-007, ROL-008]
reached_from: [SCR-004.open_new_booking, SCR-005.book_another_load]   leads_to: [SCR-S007]
---`;

  it("are said in plain words, the most frequent first, and only those we know", () => {
    expect(codesIn(SCREEN)).toEqual([
      { code: "SCR", means: "a screen" },
      { code: "ROL", means: "a kind of user" },
      { code: "APP", means: "an app" },
      { code: "MOD", means: "an area" },
    ]);
    expect(codesIn("UTF-8, SHA-256 and ISO-8601")).toEqual([]);
  });

  it("a file that is only called by a code says what it is about", () => {
    expect(subjectOf("screens/SCR-006.md", SCREEN)).toEqual({ kind: "screen", name: "New booking" });
    expect(subjectOf("modules/MOD-002/module.md", "# Customer Bookings\nManage them.")).toEqual({
      kind: "area",
      name: "Customer Bookings",
    });
    expect(subjectOf("apps/APP-005/app.md", "# Customer portal   surface: web")).toEqual({
      kind: "app",
      name: "Customer portal",
    });
    expect(subjectOf("global/rules.md", "# Rules")).toBeNull();
  });
});

describe("first version, or later", () => {
  it("lists every feature once, with its screens and our suggestion", () => {
    const releases = {
      first: [{ id: "book", name: "Booking" }],
      later: [{ id: "online", name: "Online classes", why: "Needs video" }],
      chosen: null,
    };
    expect(featuresOf(releases, readPlan(OUTLINE))).toEqual([
      { id: "book", name: "Booking", suggested: false, screens: 0 },
      {
        id: "online",
        name: "Online classes",
        why: "Needs video",
        suggested: true,
        screens: 1,
        app: "Member app",
      },
    ]);
  });

  it("says which app a feature is in, when there are several and it is only in one", () => {
    const releases = freightReleases();
    const features = featuresOf({ ...releases, chosen: null }, readPlan(freightOutline()));
    expect(features.find((f) => f.name === "Dock")).toMatchObject({ app: "Shipper app", screens: 3 });
    expect(features.every((f) => f.app || f.screens === 0)).toBe(true);
  });

  it("a screen waits only when all its features do", () => {
    const screens = [
      screen("a", "classes", { featureIds: ["x", "y"] }),
      screen("b", "classes", { featureIds: ["x"] }),
      screen("c", "classes"),
    ];
    expect(waitingScreens(screens, new Set(["x"]))).toBe(1);
    expect(waitingScreens(screens, new Set(["x", "y"]))).toBe(2);
    expect(waitingScreens(screens, new Set())).toBe(0);
  });
});

describe("the record of versions and approvals", () => {
  const version = (doc: "brief" | "plan", v: number, hash: string) => ({
    doc,
    version: v,
    hash,
    at: v * 1000,
    summary: `About ${v}`,
  });

  it("newest first; an approval belongs to the exact text it was given for", () => {
    const yes = { gate: "plan" as const, version: 1, hash: "aaa", at: 1500, by: "You" };
    const lines = recordOf(
      [version("brief", 1, "bbb"), version("plan", 1, "aaa"), version("plan", 2, "ccc")],
      {
        plan: yes,
      },
    );
    expect(lines.map((l) => [l.name, l.approved])).toEqual([
      ["Plan, version 2", null],
      ["Plan, version 1", yes],
      ["Brief, version 1", null],
    ]);
  });
});

describe("the drawing of a screen that only exists in words", () => {
  const PATTERNS: ScreenPattern[] = [
    "list",
    "detail",
    "form",
    "dashboard",
    "search",
    "auth",
    "profile",
    "settings",
    "onboarding",
    "checkout",
    "confirmation",
    "status",
    "calendar",
    "map",
    "chat",
    "report",
    "notifications",
  ];

  it("every kind of screen has one, and it never changes", () => {
    for (const pattern of PATTERNS) {
      const drawn = sketchScreen({ id: "S1", name: "Loads", pattern });
      expect(drawn.blocks.length, pattern).toBeGreaterThan(1);
      expect(sketchScreen({ id: "S1", name: "Loads", pattern })).toEqual(drawn);
    }
  });

  it("uses the plan's own words, shortened at a word, and invents none", () => {
    const drawn = sketchScreen({
      id: "S1",
      name: "Everything that happened at the loading dock today",
      pattern: "form",
      parts: [{ name: "Seal number" }],
      actions: ["Send"],
    });
    const text = JSON.stringify(drawn.blocks);
    expect(text).toContain("Everything that happened…");
    expect(text).toContain("Seal number");
    expect(text).toContain("Send");
    expect(drawn.blocks.filter((b) => b.kind === "field").map((b) => b.label)).toEqual([
      "Seal number",
      "",
      "",
      "",
      "",
    ]);
  });

  it("shows the tab bar of its app only when there is more than one tab", () => {
    const tabs = { items: [{ label: "Home", icon: "home" as const }], active: 0 };
    const kinds = (t: typeof tabs) =>
      sketchScreen({ id: "S1", name: "A", pattern: "list" }, t).blocks.map((b) => b.kind);
    expect(kinds(tabs)).not.toContain("tabs");
    expect(kinds({ ...tabs, items: [...tabs.items, { label: "Me", icon: "home" }] })).toContain("tabs");
  });
});
