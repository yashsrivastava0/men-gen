import type { PackageChange, PackageLine, PackageView, SizeId } from "./types";

/**
 * One touch on the approval page, as an example applies it. Our agents do this themselves and also move
 * everything that depends on the line; an example only changes what is on the page.
 */
export function touched(view: PackageView, change: PackageChange): PackageView {
  const { action, target = "", value = "" } = change;
  const words = change.text?.trim() ?? "";
  const line = (l: PackageLine): PackageLine =>
    l.target !== target ? l : { ...l, ...(words ? { text: words } : {}), mark: "said" };
  switch (action) {
    case "set_feature": {
      const choice = value === "first" || value === "later" || value === "no" ? value : null;
      if (!choice) return view;
      const back = view.leftOut.find((n) => n.target === target);
      if (back && choice !== "no")
        return {
          ...view,
          leftOut: view.leftOut.filter((n) => n !== back),
          groups: [
            ...view.groups,
            {
              name: "Added by you",
              features: [{ target, name: back.what, mark: "said", choice, screens: 1 }],
            },
          ],
        };
      return {
        ...view,
        groups: view.groups.map((g) => ({
          ...g,
          features: g.features.map((f) => (f.target === target ? { ...f, choice, mark: "said" } : f)),
        })),
      };
    }
    case "answer_check":
      return {
        ...view,
        pleaseCheck: view.pleaseCheck.map((c) => {
          if (c.target !== target) return c;
          const { answer: _a, ownWords: _w, ...rest } = c;
          return words ? { ...rest, ownWords: words } : { ...rest, answer: value };
        }),
      };
    case "assumed":
      return { ...view, assumed: view.assumed.map(line) };
    case "answer_open":
      return { ...view, youTellUs: view.youTellUs.map(line) };
    case "change_line":
      return { ...view, summary: view.summary.map(line) };
    case "change_look":
      return {
        ...view,
        look: {
          ...view.look,
          choices: view.look.choices.map((c) =>
            c.target === target && words ? { ...c, ownWords: words, mark: "said" } : c,
          ),
        },
      };
    case "remove_person":
      return {
        ...view,
        summary: view.summary.filter((l) => l.target !== `${target}.name`),
      };
    case "redo_basic": // only our agents can write a part again
      return view;
    case "set_size": {
      const size = (["small", "medium", "large"] as SizeId[]).find((s) => s === value);
      return size ? { ...view, size, sizeFrom: "user" } : view;
    }
  }
}

/** The long document of an example's package: the same lines as the page, as markdown. */
export function packageMarkdown(view: PackageView): string {
  const list = (lines: string[]) => lines.map((l) => `- ${l}`).join("\n");
  const part = (title: string, body: string) => (body ? [`## ${title}`, body] : []);
  return [
    `# ${view.title}`,
    ...view.summary.map((l) => l.text),
    ...view.groups.flatMap((g) =>
      part(
        g.name,
        list(g.features.filter((f) => f.choice === "first").map((f) => `**${f.name}**. ${f.sentence ?? ""}`)),
      ),
    ),
    ...part("Left out", list(view.leftOut.map((n) => n.what))),
    ...part("We assumed this", list(view.assumed.map((l) => l.text))),
    ...part("You tell us", list(view.youTellUs.map((l) => l.text))),
  ].join("\n\n");
}
