/** The names of the signs: how one is found, and what to say when there is none. */

/** `circle-alert` and `CircleAlert` are the same sign. */
export const pascal = (name: string): string => name.split('-').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
const dashed = (name: string): string => name.replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/([0-9])([A-Z])/g, '$1-$2').toLowerCase();

/** Up to six names that share a word with the one asked for, the shortest first. */
export function likeIt(name: string, all: readonly string[]): string[] {
  const words = dashed(pascal(name)).split('-').filter((word) => word.length > 2);
  const near = [...new Set(all.filter((one) => !/^Lucide|Icon$|Provider$|^(create|use)/.test(one)).map(dashed))].filter((one) => words.some((word) => one.split('-').includes(word)));
  return near.sort((a, b) => a.length - b.length || a.localeCompare(b)).slice(0, 6);
}

const said = new Set<string>();
/** An empty place where a sign should be looks like a mistake of spacing, so the console names it: every test and every look reads that. */
export function noIcon(name: string, all: readonly string[]): void {
  if (said.has(name)) return;
  said.add(name);
  const near = likeIt(name, all);
  console.error(`There is no icon "${name}", so nothing is drawn there. ${near.length ? `Names near it: ${near.join(', ')}.` : 'Use the name of a Lucide icon.'}`);
}
