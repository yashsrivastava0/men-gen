import { describe, expect, it } from "vitest";
import { inWords, newestTurn, sideAfter } from "~/components/questions/talk";
import type { ChatEntry } from "~/session/types";

let n = 0;
const entry = (part: object): ChatEntry => {
  n += 1;
  return { id: `e${n}`, at: n, step: "build", from: "mobigen", ...part } as ChatEntry;
};
const handover = () => entry({ kind: "handover" });
const stamp = () => entry({ kind: "approved", from: "you" });
const you = () => entry({ kind: "text", from: "you", text: "Larger buttons, please" });
const we = () => entry({ kind: "text", text: "Noted." });

describe("where a step's own part stands in the conversation", () => {
  it("comes first when nothing opened the step", () => {
    expect(sideAfter([])).toBe(0);
    expect(sideAfter([you(), we()])).toBe(0);
  });

  it("follows the hand-over, and the talk since then follows it", () => {
    expect(sideAfter([handover(), you(), we()])).toBe(1);
  });

  it("goes on behind the stamp and the hand-over that come in the middle of the build", () => {
    expect(sideAfter([handover(), you(), we(), stamp(), handover()])).toBe(5);
    expect(sideAfter([handover(), you(), we(), stamp(), handover(), you()])).toBe(5);
  });
});

describe("the newest turn of a step", () => {
  it("is none while nobody approved or handed over anything", () => {
    expect(newestTurn([])).toBeNull();
    expect(newestTurn([you(), we()])).toBeNull();
  });

  it("starts at the stamp when a hand-over follows it, whatever is said later", () => {
    const [first, stamped, second] = [handover(), stamp(), handover()];
    expect(newestTurn([first, you(), we()])).toBe(first.id);
    expect(newestTurn([first, you(), stamped, second])).toBe(stamped.id);
    expect(newestTurn([first, you(), stamped, second, you(), we()])).toBe(stamped.id);
  });
});

describe("the line for older things", () => {
  it("counts answers, not groups, and messages of both sides", () => {
    const entries = [
      entry({ kind: "idea", from: "you", text: "A yoga app" }),
      entry({ kind: "size", from: "you", size: "small" }),
      entry({ kind: "understood" }),
      entry({ kind: "answers", from: "you", batchId: "b1" }),
      you(),
      we(),
      entry({ kind: "answers", from: "you", batchId: "b2" }),
    ];
    const answersIn = (id: string) => (id === "b1" ? 3 : 2);
    expect(inWords(entries, answersIn)).toBe("Your idea, what I understood, 5 answers, 2 messages");
  });

  it("says one of something as one", () => {
    expect(inWords([you()], () => 0)).toBe("1 message");
    expect(inWords([entry({ kind: "answers", from: "you", batchId: "b" })], () => 1)).toBe("1 answer");
  });
});
