/** Text helpers of the blocks: fences, clean lines, token estimate. Same input, same bytes (design 6.4). */

/** Pi's rule: 3.5 characters a token, 4,800 characters a picture (design 6.9). */
export function tokensOf(text: string, pictures = 0): number {
  return Math.ceil((text.length + pictures * 4800) / 3.5);
}

/** LF, NFC, no trailing spaces, at most one empty line in a row. */
export function clean(text: string): string {
  return `${text.replaceAll('\r\n', '\n').normalize('NFC').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Material from the book, the web or a user: named as data, and unable to close its own fence. */
export function fence(from: string, about: string, body: string): string {
  const safe = body.trim().replace(/<(\/?)data\b/gi, '<$1 data');
  return `<data from="${from}" about="${about}">\n${safe}\n</data>`;
}

export function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** `label: text`, or nothing when the book is silent. */
export function line(label: string, text: string | undefined, indent = ''): string[] {
  const value = oneLine(text ?? '');
  return value ? [`${indent}${label}: ${value}`] : [];
}

export function pairs(values: Record<string, string>): string {
  return Object.keys(values).sort().map((k) => `${k} <- ${oneLine(values[k]!)}`).join(', ');
}

/** Keeps the start; says what was cut and where the whole text is. */
export function cut(text: string, tokens: number, where: string): string {
  if (tokensOf(text) <= tokens) return text;
  const room = Math.floor(tokens * 3.5);
  const end = text.lastIndexOf('\n', room);
  return `${text.slice(0, end > 0 ? end : room)}\n[Cut here to save room. The rest: ${where}]`;
}
