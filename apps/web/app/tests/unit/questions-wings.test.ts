import { describe, expect, it } from "vitest";
import { fanOut, SCREENS, SHEET } from "~/components/questions/wings";
import type { SizeId } from "~/session/types";

const stages = {
  "1528x732": { stage: { w: 1060, h: 676 }, phone: { w: 295, h: 636 } },
  "1366x650": { stage: { w: 948, h: 594 }, phone: { w: 257, h: 554 } },
  "1920x1080": { stage: { w: 1452, h: 1024 }, phone: { w: 306, h: 660 } },
  "820x1180": { stage: { w: 460, h: 1124 }, phone: { w: 306, h: 660 } },
};

describe.each(Object.entries(stages))("the screens behind the phone at %s", (_, { stage, phone }) => {
  it.each(Object.keys(SCREENS) as SizeId[])("%s: as many as it says, half on each side", (size) => {
    const places = fanOut(SCREENS[size], stage, phone);
    expect(places).toHaveLength(SCREENS[size]);
    expect(places.filter((p) => p.x < 0)).toHaveLength(SCREENS[size] / 2);
  });

  it("stay on the stage and look out from behind the phone", () => {
    for (const size of Object.keys(SCREENS) as SizeId[]) {
      for (const p of fanOut(SCREENS[size], stage, phone)) {
        const half = { w: (SHEET.w * p.scale) / 2, h: (SHEET.h * p.scale) / 2 };
        expect(Math.abs(p.y) + half.h).toBeLessThan(stage.h / 2 + 8);
        expect(Math.abs(p.x), `${size} beside the phone`).toBeGreaterThan(phone.w / 2);
        expect(Math.abs(p.x) + half.w, `${size} on the stage`).toBeLessThan(stage.w / 2 + 4);
      }
    }
  });
});

it("a bigger app has more and smaller screens", () => {
  const { stage, phone } = stages["1528x732"];
  const scale = (size: SizeId) => fanOut(SCREENS[size], stage, phone)[0]?.scale ?? 0;
  expect(scale("small")).toBeGreaterThan(scale("medium"));
  expect(scale("medium")).toBeGreaterThan(scale("large"));
});
