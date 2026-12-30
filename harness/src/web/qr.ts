/**
 * A QR code for a short address: byte mode, error level M, sizes 1 to 6 (106 bytes), mask 0. That holds every link of
 * the phone preview, so no library is taken for it. The tests read the result back with zxing.
 */

// data bytes, check bytes in each block, blocks (level M; in these sizes all blocks are alike)
const SIZES = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]] as const;
const FORMAT = '101010000010010'; // level M, mask 0

// GF(256) with x^8 + x^4 + x^3 + x^2 + 1, for the Reed-Solomon check bytes
const EXP: number[] = [];
const LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i += 1, x = x & 128 ? (x << 1) ^ 0x11d : x << 1) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
}
const times = (a: number, b: number) => (a && b ? EXP[LOG[a]! + LOG[b]!]! : 0);

function checkBytes(data: number[], count: number): number[] {
  let rule = [1];
  for (let i = 0; i < count; i += 1) rule = [...rule, 0].map((c, j) => c ^ (j ? times(rule[j - 1]!, EXP[i]!) : 0));
  const rest = Array<number>(count).fill(0);
  for (const byte of data) {
    const front = byte ^ rest.shift()!;
    rest.push(0);
    for (let j = 0; j < count; j += 1) rest[j]! ^= times(rule[j + 1]!, front);
  }
  return rest;
}

/** The bytes in the order they are drawn: the blocks' data byte by byte in turn, then their check bytes the same way. */
function stream(text: Uint8Array, [data, check, blocks]: readonly [number, number, number]): number[] {
  let bits = `0100${text.length.toString(2).padStart(8, '0')}${[...text].map((b) => b.toString(2).padStart(8, '0')).join('')}0000`;
  bits = bits.slice(0, data * 8);
  const bytes = (bits.match(/.{1,8}/g) ?? []).map((b) => parseInt(b.padEnd(8, '0'), 2));
  for (let i = 0; bytes.length < data; i += 1) bytes.push(i % 2 ? 0x11 : 0xec);
  const parts = Array.from({ length: blocks }, (_, i) => bytes.slice((i * data) / blocks, ((i + 1) * data) / blocks));
  const checks = parts.map((p) => checkBytes(p, check));
  const inTurn = (lists: number[][]) => lists[0]!.flatMap((_, i) => lists.map((list) => list[i]!));
  return [...inTurn(parts), ...inTurn(checks)];
}

/** Rows of squares, true = dark. Null when the text is too long for these sizes. */
export function qrOf(words: string): boolean[][] | null {
  const text = new TextEncoder().encode(words);
  const version = SIZES.findIndex(([data]) => text.length <= data - 2) + 1;
  if (!version) return null;
  const side = 17 + 4 * version;
  const grid: (boolean | null)[][] = Array.from({ length: side }, () => Array<boolean | null>(side).fill(null));
  const set = (row: number, col: number, dark: boolean) => { if (row >= 0 && col >= 0 && row < side && col < side) grid[row]![col] = dark; };

  for (const [top, left] of [[0, 0], [0, side - 7], [side - 7, 0]] as const) { // the three big squares, with their white edge
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
        set(top + r, left + c, ring !== 2 && ring !== 4);
      }
    }
  }
  for (let i = 8; i < side - 8; i += 1) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  if (version > 1) { // the small square
    const at = side - 7;
    for (let r = -2; r <= 2; r += 1) for (let c = -2; c <= 2; c += 1) set(at + r, at + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  }
  set(side - 8, 8, true);
  [...FORMAT].forEach((bit, i) => { // written twice
    const dark = bit === '1';
    set(i < 8 ? 8 : i === 8 ? 7 : 14 - i, i < 6 ? i : i < 8 ? i + 1 : 8, dark);
    set(i < 7 ? side - 1 - i : 8, i < 7 ? 8 : side - 15 + i, dark);
  });

  const bits = stream(text, SIZES[version - 1]!).map((b) => b.toString(2).padStart(8, '0')).join('');
  let next = 0;
  for (let right = side - 1; right > 0; right -= 2) { // up and down in pairs of columns, from the lower right
    if (right === 6) right = 5;
    for (let k = 0; k < side; k += 1) {
      const row = ((right + 1) & 2) === 0 ? side - 1 - k : k;
      for (const col of [right, right - 1]) {
        if (grid[row]![col] !== null) continue;
        grid[row]![col] = (bits[next] === '1') !== ((row + col) % 2 === 0);
        next += 1;
      }
    }
  }
  return grid.map((row) => row.map((dark) => dark === true));
}

const EDGE = 4; // the white border a reader needs

export function qrSvg(dark: boolean[][]): string {
  const side = dark.length + 2 * EDGE;
  const squares = dark.flatMap((row, y) => row.map((on, x) => (on ? `M${x + EDGE} ${y + EDGE}h1v1h-1z` : ''))).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges"><rect width="${side}" height="${side}" fill="#fff"/><path d="${squares}" fill="#000"/></svg>`;
}

/** For a terminal: two squares in one character, the white ones filled (most terminals are dark). */
export function qrText(dark: boolean[][]): string[] {
  const side = dark.length + 2 * EDGE;
  const light = (row: number, col: number) => !dark[row - EDGE]?.[col - EDGE];
  return Array.from({ length: Math.ceil(side / 2) }, (_, line) => Array.from({ length: side }, (_c, col) => {
    const upper = light(2 * line, col);
    const lower = light(2 * line + 1, col);
    return upper ? (lower ? '█' : '▀') : lower ? '▄' : ' ';
  }).join(''));
}
