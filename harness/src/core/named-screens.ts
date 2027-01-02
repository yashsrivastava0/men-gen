/** The screens a sentence of the book names: by ID ("SCR-001 opens"), or as people call them ("Opens the menu."). */

interface Named { id: string; name: string; title: string }
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function screensNamed<S extends Named>(screens: Record<string, S>, text: string): S[] {
  const all = Object.values(screens);
  const byId = [...text.matchAll(/SCR-[A-Z]?\d+/g)].flatMap(([id]) => screens[id] ?? []);
  // only the short form is read by name: in a longer sentence a word such as "order" means the thing, not the page
  const called = plain(/^opens (?:the )?([^.,;]+)\.?$/i.exec(text.trim())?.[1] ?? '');
  const byName = called ? all.filter((s) => plain(s.title) === called || plain(s.name) === called) : [];
  return [...new Set([...byId, ...byName])];
}
