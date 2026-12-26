/** What may stand in a field, reckoned without any screen: longest length in whole characters, and numbers as they are typed. */
export function cutTo(text: string, max: number | undefined): string {
  if (max === undefined) return text;
  const signs = [...text];
  return signs.length > max ? signs.slice(0, max).join('') : text;
}

/** Keeps a number as the person types it: digits, one point or comma, a minus only when allowed. */
export function typedNumber(raw: string, decimals: number, negative: boolean): string {
  const sign = negative && raw.trim().startsWith('-') ? '-' : '';
  const [whole = '', ...rest] = raw.replace(/[^0-9.,]/g, '').split(/[.,]/);
  const point = /[.,]/.exec(raw)?.[0] ?? '';
  return sign + whole + (decimals > 0 && point ? point + rest.join('').slice(0, decimals) : '');
}

/** null: nothing that is a number yet */
export function asNumber(text: string): number | null {
  const plain = text.replace(',', '.');
  if (plain === '' || plain === '-' || plain === '.' || plain === '-.') return null;
  const value = Number(plain);
  return Number.isNaN(value) ? null : value;
}

export const asTyped = (value: number | null): string => (value === null || Number.isNaN(value) ? '' : String(value));
export const digitsOnly = (raw: string): string => raw.replace(/\D/g, '');

/**
 * A field shows what was typed at once, while the form above may answer later and several letters behind. `ours` are the
 * texts we sent up and have not seen come back. One of them coming back is old news; anything else is a real new value.
 */
export function heardFromAbove(value: string, ours: readonly string[]): { take: boolean; ours: readonly string[] } {
  const at = ours.lastIndexOf(value);
  return at < 0 ? { take: true, ours: [] } : { take: false, ours: ours.slice(at + 1) };
}
