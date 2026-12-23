import { CARDS } from "~/demo/recordings";
import { STEPS } from "~/session/types";

export interface Guess {
  to: string;
  name: string;
  text: string;
}

const PAGES: (Guess & { also: string[] })[] = [
  {
    to: "/app",
    name: "Your projects",
    text: "Everything you have started",
    also: ["projects", "apps", "dashboard"],
  },
  {
    to: "/app/settings",
    name: "Settings",
    text: "Your account and this browser",
    also: ["settings", "account", "profile"],
  },
  {
    to: "/sign-in",
    name: "Sign in",
    text: "To your projects",
    also: ["signin", "login", "log-in", "signup", "register"],
  },
  {
    to: "/#examples",
    name: "Examples",
    text: "Apps you can look through",
    also: ["examples", "example", "demo"],
  },
  {
    to: "/#how",
    name: "How it works",
    text: "From an idea to an approved plan",
    also: ["how", "how-it-works", "about", "help"],
  },
];

/** How many letters differ, up to `most`. */
function apart(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        (row[j] ?? 0) + 1,
        (next[j - 1] ?? 0) + 1,
        (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    row = next;
  }
  return row[b.length] ?? 0;
}

const near = (typed: string, name: string) => apart(typed, name, 2) <= (name.length > 5 ? 2 : 1);

/** The page someone most likely meant by an address that leads nowhere; null when nothing is close. */
export function closestPage(pathname: string): Guess | null {
  const parts = pathname.toLowerCase().split("/").filter(Boolean).slice(0, 8);
  const project = parts.indexOf("p");
  const id = parts[project + 1];
  if (parts[0] === "app" && project === 1 && id) {
    // the id as it was typed: a project's address is not lower case by nature
    const own = pathname.split("/").filter(Boolean)[project + 1] ?? id;
    const step = STEPS.find((s) => parts.slice(project + 2).some((p) => near(p, s)));
    return {
      to: `/app/p/${encodeURIComponent(own)}${step ? `/${step}` : ""}`,
      name: "The project in this address",
      text: "Opens where it stands",
    };
  }
  for (const typed of parts.map((p) => p.slice(0, 60)).reverse()) {
    const card = CARDS.find((c) => near(typed, c.slug));
    if (card)
      return { to: `/examples/${card.slug}`, name: card.title, text: "An example you can look through" };
    const page = PAGES.find((p) => p.also.some((name) => near(typed, name)));
    if (page) return { to: page.to, name: page.name, text: page.text };
  }
  return null;
}
