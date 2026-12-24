import { describe, expect, it } from "vitest";
import { briefNumbers, countSources, screensByArea, shownBrief } from "~/components/brief/brief";
import { areaId, briefDoc, newValue } from "~/session/live/compass-brief";
import {
  languages,
  plain,
  readingWords,
  sourceFrom,
  topicLabel,
  topicPath,
  valueWords,
} from "~/session/live/compass-words";
import { type Json, object, rows } from "~/session/live/json";
import type { BriefDoc } from "~/session/types";
import { saved } from "./live-compass-saved";

const TITLE = "Bakery orders";
const of = (raw: Json, view: Json): BriefDoc => {
  const doc = briefDoc(raw, view, TITLE);
  if (!doc) throw new Error("no Brief");
  return doc;
};
const first = () => of(saved("small-bakery/06-brief"), saved("small-bakery/07-view"));
const approved = () => of(saved("small-bakery/brief-approved"), saved("small-bakery/view-approved"));
const lines = (doc: BriefDoc) => doc.sections.flatMap((s) => s.rows);
const line = (doc: BriefDoc, id: string) => lines(doc).find((r) => r.id === id);

/** The same view, with something else in the way of an approval. */
const blockedBy = (blockers: string[], readiness: Json[] = []) => {
  const view = saved("small-bakery/07-view");
  return of(saved("small-bakery/06-brief"), {
    ...view,
    header: { ...object(view.header), readiness },
    footer: { approvable: false, blockers },
  });
};

describe("Compass's Brief as our document", () => {
  it("has the version and the fingerprint that are approved with it", () => {
    const doc = approved();
    expect([doc.version, doc.hash]).toEqual([
      11,
      "0662bd38afc10ab3ff2230e00e176c53c1983c039be17c54211cc447308a378c",
    ]);
    expect(doc.title).toBe(TITLE);
    expect(doc.oneLine).toContain("order custom cakes");
    expect(briefNumbers(doc)).toEqual(["5 screens", "2 areas", "1 kind of user", "1 journey"]);
  });

  it("says each thing once: what stands elsewhere on the page has no section of its own", () => {
    const doc = first();
    expect(doc.sections.map((s) => s.id)).toEqual([
      "idea",
      "who",
      "apps_roles",
      "features",
      "look",
      "access",
      "details",
    ]);
    // every assumption that a line repeats is asked on that line
    const { assumed } = shownBrief(doc);
    expect(assumed.length).toBeLessThan(doc.assumptions.length);
    for (const a of assumed) expect(lines(doc).map((r) => `${r.label}: `)).not.toContain(a.text);
    expect(line(doc, "experience.locales")?.assumptionId).toBe("ASM-001");
  });

  it("knows who said a line, and in which words", () => {
    const doc = first();
    expect(line(doc, "context.geo")).toMatchObject({
      label: "Country and city",
      value: "Pune",
      source: "you",
      editable: true,
    });
    expect(line(doc, "idea.summary")?.quote).toContain("An app for my bakery in Pune");
    expect(line(doc, "experience.density_mode")).toMatchObject({ value: "Balanced", source: "typical" });
    expect(countSources(shownBrief(doc)).reduce((n, c) => n + c.lines, 0)).toBeGreaterThan(20);
  });

  it("shows apps, kinds of users and features by their names", () => {
    const doc = first();
    expect(line(doc, "apps.APP-001.name")).toMatchObject({
      label: "App",
      value: "One app for everybody",
      note: "Works on: Mobile",
    });
    expect(line(doc, "roles.ROL-001.name_in_user_words")).toMatchObject({
      label: "Kind of user",
      value: "Customer",
    });
    expect(line(doc, "scope.FTR-001.name")).toMatchObject({ label: "Feature", tag: "Nice to have" });
    const raw = saved("small-bakery/06-brief");
    const [feature] = rows(raw.scope);
    const view = saved("small-bakery/07-view");
    const sections = rows(view.sections).map((s) =>
      s.id === "features"
        ? {
            ...s,
            rows: rows(s.rows).map((r) => ({ ...r, value: { kind: "text", text: "Pay with a card" } })),
          }
        : s,
    );
    const told = of({ ...raw, scope: [{ ...feature, priority: "must" }] }, { ...view, sections });
    expect(line(told, "scope.FTR-001.intent")).toMatchObject({
      label: "Sign-up and a profile page",
      value: "Pay with a card",
      tag: "First version",
    });
  });

  it("puts the small facts under their subjects, folded", () => {
    const details = first().sections.find((s) => s.id === "details");
    expect(details?.folded).toBe(true);
    const subjects = details?.rows.map((r) => r.label) ?? [];
    expect(new Set(subjects).size).toBe(subjects.length);
    expect(details?.rows.every((r) => !r.editable)).toBe(true);
  });

  it("asks about what it assumed, the important ones marked", () => {
    const doc = first();
    expect(doc.assumptions).toHaveLength(13);
    expect(doc.assumptions[0]).toEqual({
      id: "ASM-001",
      text: "Languages: English",
      why: "A typical choice for this kind of app.",
      important: true,
    });
    expect(approved().assumptions.every((a) => a.decision === "keep")).toBe(true);
  });

  it("says the features by their names, and nothing in small letters", () => {
    const assumption = (slot_id: string, claim: string) => ({ id: slot_id, slot_id, claim, reason: "x" });
    const claims = [
      assumption("scope.features", "Features: Browse, Look at all there is, in one place., Pay online"),
      assumption("idea.business_model", "How it earns money: per_transaction_fee"),
    ];
    const scope = [{ name: "Browse" }, { name: "Pay online" }, { name: "Not in it" }];
    const raw = { ...saved("small-bakery/06-brief"), scope, assumptions: claims };
    expect(of(raw, saved("small-bakery/07-view")).assumptions.map((a) => a.text)).toEqual([
      "Features: Browse, Pay online",
      "How it earns money: Per transaction fee",
    ]);
  });

  it("turns a question left to us into our answer to it", () => {
    const raw = saved("small-bakery/06-brief");
    const claim = "Decided for you: Who should use the app? Patients, doctors";
    const doc = of(
      { ...raw, assumptions: [{ id: "ASM-1", claim, impact: "low", decision: "changed", reason: "x" }] },
      saved("small-bakery/07-view"),
    );
    expect(doc.assumptions).toEqual([
      {
        id: "ASM-1",
        text: "Patients, doctors",
        why: "You left this one to us: “Who should use the app?”",
        important: false,
        decision: "change",
      },
    ]);
  });

  it("has the screens in areas with names a person knows", () => {
    const doc = first();
    expect(doc.screens.map((s) => s.pattern)).toContain("auth");
    expect(screensByArea(doc.screens).map((a) => a.name)).toEqual(["Account", "Sign up and a profile page"]);
    expect(areaId("Orders & payments", "MOD-1")).toBe("orders-and-payments");
    expect(areaId("ऑर्डर", "MOD-1")).not.toBe("MOD-1");
    expect(areaId("2024", "MOD-1")).toBe("MOD-1");
  });

  it("is nothing at all when a part of it did not arrive", () => {
    expect(briefDoc(null, saved("small-bakery/07-view"), TITLE)).toBeNull();
    expect(briefDoc(saved("small-bakery/06-brief"), {}, TITLE)).toBeNull();
    expect(briefDoc({ code: "not_found" }, { code: "not_found" }, TITLE)).toBeNull();
  });
});

describe("what keeps it from being approved", () => {
  it("does not count what approving settles by itself", () => {
    expect(first().blockers).toEqual([]);
    expect(
      blockedBy([
        "9 important assumptions still need your decision",
        "4 parts of the app plan still need your look (accept each, or use Approve all)",
      ]).blockers,
    ).toEqual([]);
  });

  it("names a missing answer in plain words and gives it a line to fill in", () => {
    const doc = blockedBy([
      "Some required answers are still empty: idea.subcategory, auth.methods, locales, roles.list",
    ]);
    expect(doc.blockers).toEqual([
      "Still needed: Kind of app, in detail; How people sign in; Languages; Roles. Fill it in here or tell me in the conversation.",
    ]);
    expect(line(doc, "roles")).toBeUndefined();
    const waiting = lines(doc).filter((r) => r.missing);
    expect(waiting.map((r) => [r.id, r.value, r.editable])).toEqual([
      ["idea.subcategory", "", true],
      ["experience.locales", "", true],
      ["access.auth_methods", "", true],
    ]);
    // Compass says the sentence in the language of the conversation; its names stay the same
    expect(blockedBy(["कुछ ज़रूरी जवाब अभी खाली हैं: context.geo"]).blockers[0]).toContain("Country and city");
  });

  it("says what is not detailed enough, not which of our engines is unhappy", () => {
    const gap = "What should each of these features let people do: Cancelling?";
    const said = "The plan is not yet detailed enough for the next steps: blueprint";
    expect(blockedBy([said], [{ consumer: "blueprint", ready: false, gaps: [gap, gap] }]).blockers).toEqual([
      gap,
    ]);
    expect(blockedBy([said]).blockers).toEqual(["Some parts are not detailed enough yet."]);
    const open = "A question is still open: Design: 2 colours, or more?";
    expect(blockedBy([open]).blockers).toEqual([open]);
  });
});

describe("changing a line", () => {
  it("keeps a list a list, and words words", () => {
    const raw = saved("small-bakery/06-brief");
    expect(newValue(raw, "context.geo", " Porto,\nPortugal ")).toBe("Porto, Portugal");
    expect(newValue(raw, "audience.segments", "Neighbours\nVolunteers")).toEqual([
      "Neighbours",
      "Volunteers",
    ]);
    expect(newValue(raw, "experience.locales", "Hindi, English")).toEqual(["Hindi", "English"]);
    expect(newValue(raw, "scope.FTR-001.name", "Order a cake, or two")).toBe("Order a cake, or two");
    expect(newValue({}, "access.auth_methods", "Email")).toEqual(["Email"]);
  });
});

describe("Compass's words", () => {
  it("have no codes in them", () => {
    expect(plain("per_transaction_fee")).toBe("Per transaction fee");
    expect(plain("How it earns money: per_transaction_fee")).toBe("How it earns money: per transaction fee");
    expect(plain("See https://a.example/my_page")).toBe("See https://a.example/my_page");
    expect(plain("Ask me@my_shop.example")).toBe("Ask me@my_shop.example");
    expect(plain(undefined)).toBe("");
  });

  it("call a language by its name", () => {
    expect(languages("Languages: mr, en")).toBe("Languages: Marathi, English");
    expect(languages("hi")).toBe("Hindi");
    expect(languages("pt-BR")).toBe("Brazilian Portuguese");
    for (const same of ["Hindi", "Languages: as many as we can", "xx", ""])
      expect(languages(same)).toBe(same);
  });

  it("say what was found in a file without a programmer's numbers", () => {
    const read = (rest: string) => readingWords(`I read menu.pdf: ${rest}.`);
    expect(read("read 100%; 1 statement; 0 need confirming; 0 conflict")).toBe(
      "I read menu.pdf. I found 1 point about your app in it.",
    );
    expect(
      read(
        "read 60%; 187 statements; 1 needs confirming; 4 conflict; 2 pages could not be read (3, 4); 1 open question",
      ),
    ).toBe(
      "I read menu.pdf. I could read 60% of it. 2 pages could not be read. I found 187 points about your app in it. I am not sure about 1 point. 4 points said something different from what I had.",
    );
    expect(readingWords("I already have this file.")).toBe("I already have this file.");
    expect(read("I found no readable text in it.")).toBeNull();
    expect(readingWords("menu.pdf is password protected, so I could not open it.")).toBeNull();
  });

  it("name every topic, also one made up for this idea", () => {
    expect(topicLabel("audience.segments")).toBe("Who it is for");
    expect(topicLabel("domain:delivery_responsibility")).toBe("Delivery responsibility");
    expect(topicLabel("constructor")).toBe("Constructor");
    expect(topicPath("locales")).toBe("experience.locales");
    expect(topicPath("context.geo")).toBe("context.geo");
  });

  it("read any value as words", () => {
    expect(valueWords({ city: "Pune", country: "India" })).toBe("Pune, India");
    expect(valueWords(["pilot_small", { name: "Member" }, ""])).toEqual(["Pilot small", "Member"]);
    expect([valueWords(3), valueWords(true), valueWords(null)]).toEqual(["3", "Yes", ""]);
  });

  it("say where something came from", () => {
    expect(sourceFrom("you_said", "typical")).toBe("you");
    expect(sourceFrom("nonsense", "assumed")).toBe("assumed");
    expect(sourceFrom()).toBe("suggested");
  });
});
