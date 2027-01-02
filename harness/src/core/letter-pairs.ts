/** Which colours of a look are read on which: the plain letters on every ground, and each `on_x`, `text_on_x` or `x_text` on its own `x`. */
const LETTERS = ['text', 'letters', 'ink', 'quiet_text', 'quiet', 'quiet_letters', 'muted', 'text_quiet'];
const GROUNDS = ['ground', 'background', 'paper', 'base', 'card', 'surface', 'raised', 'sheet'];

export function letterPairs(roles: string[]): [front: string, back: string][] {
  const has = new Set(roles);
  const pairs = LETTERS.filter((role) => has.has(role)).flatMap((front) => GROUNDS.filter((role) => has.has(role)).map((back): [string, string] => [front, back]));
  for (const front of roles) {
    const back = /^(?:text_on_|letters_on_|on_)(.+)$/.exec(front)?.[1] ?? /^(.+)_(?:text|letters)$/.exec(front)?.[1];
    // `quiet_text` beside `quiet`: two names for the same letters, never one on the other
    if (back && has.has(back) && !LETTERS.includes(back)) pairs.push([front, back]);
  }
  return pairs;
}
