import { describe, expect, it } from "vitest";
import type { PreviewBlock } from "~/components/phone/types";
import { layOut } from "~/components/phone/webPage";
import { sketchScreen } from "~/lib/screenSketch";
import { SCREEN_PATTERNS } from "~/session/types";

const page = (...blocks: PreviewBlock[]) => layOut({ id: "a", name: "Open bookings", blocks });
const item = (title: string): PreviewBlock => ({ kind: "item", title });

describe("a screen at a desk", () => {
  it("has its figures across the top, the table wide, the facts beside it, the first button in the head", () => {
    const { title, menu, action, figures, main, side } = page(
      { kind: "appbar", title: "Bookings" },
      { kind: "stat", items: [{ label: "To assign", value: "14" }] },
      { kind: "section", title: "Today" },
      item("Pune to Chennai"),
      item("Pune to Delhi"),
      { kind: "row", label: "Loads", value: "14" },
      { kind: "button", label: "New booking" },
      { kind: "button", label: "Export", tone: "secondary" },
      { kind: "tabs", items: [{ label: "Bookings", icon: "receipt" }], active: 0 },
    );
    expect(title).toBe("Bookings");
    expect(menu).toEqual({ items: ["Bookings"], active: 0 });
    expect(action?.label).toBe("New booking");
    expect(figures).toHaveLength(1);
    expect(main.map((p) => [p.title, p.blocks.length])).toEqual([["Today", 2]]);
    expect(side.map((p) => p.blocks[0]?.kind)).toEqual(["row", "button"]);
  });

  it("goes on with a table nobody has written yet, and never with a real one", () => {
    expect(page(item(""), item("")).main[0]?.blocks).toHaveLength(13);
    expect(page(item("Pune to Chennai")).main[0]?.blocks).toHaveLength(1);
  });

  it("is never empty, whatever kind of screen it is, and leaves the drawing as it was", () => {
    for (const pattern of SCREEN_PATTERNS) {
      const sketch = sketchScreen({ id: "S1", name: "Loads", pattern });
      const before = JSON.stringify(sketch);
      expect(layOut(sketch).main.length, pattern).toBeGreaterThan(0);
      expect(JSON.stringify(sketch), pattern).toBe(before);
    }
  });
});
