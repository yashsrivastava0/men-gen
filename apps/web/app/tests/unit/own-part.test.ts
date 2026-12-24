import { expect, test } from "vitest";
import { CALM_DARK, CALM_LIGHT, CALM_STYLE, drawn, ownPart } from "~/components/look/drawing";
import { blocks } from "~/lib/markdown";

const whole = { style: CALM_STYLE, palette: CALM_LIGHT, layout: "list" } as const;

test("an option decides only the part its question is about: picked colours stay in the next question", () => {
  const picked = ownPart("colours", { ...whole, palette: CALM_DARK });
  expect(picked).toEqual({ palette: CALM_DARK });
  const option = { ...whole, layout: "cards" } as const;
  const look = drawn("list", option, picked, ownPart("main_screen", option));
  expect(look.palette).toBe(CALM_DARK);
  expect(look.layout).toBe("cards");
  expect(ownPart("liked_app", whole)).toEqual({});
});

test("a quote in the long document is read as its words, without the sign", () => {
  expect(blocks("> Every line says\n> where it comes from")).toEqual([
    { kind: "text", spans: [{ text: "Every line says where it comes from" }] },
  ]);
});
