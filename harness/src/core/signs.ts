/** The signs of the icon library that every app carries (Lucide), read from the template: their names and their lines. */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FOLDER = fileURLToPath(new URL('../../template/node_modules/lucide-react-native/dist/esm/icons/', import.meta.url));
const TAGS = 'path|circle|rect|line|ellipse|polyline|polygon';
let names: string[] | null = null;

export function signNames(): string[] {
  if (!names) { try { names = readdirSync(FOLDER).filter((file) => file.endsWith('.mjs') && file !== 'index.mjs').map((file) => file.slice(0, -4)); } catch { names = []; } }
  return names;
}

/** `Coffee`, `coffee` and `cup soda` as the library writes them. */
export const signName = (given: string): string => given.trim().replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/[\s_]+/g, '-').toLowerCase();

/** The shapes of one sign as SVG on a field of 24 by 24, or null where the library has none of this name. */
export function signShapes(name: string): string[] | null {
  if (!/^[a-z0-9-]+$/.test(name)) return null;
  let text: string;
  try { text = readFileSync(`${FOLDER}${name}.mjs`, 'utf8'); } catch { return null; }
  const shapes = [...text.matchAll(new RegExp(`\\[\\s*"(${TAGS})",\\s*\\{([^}]*)\\}`, 'g'))]
    .map(([, tag, inside]) => `<${tag} ${[...inside!.matchAll(/(\w+):\s*"([^"]*)"/g)].filter(([, key]) => key !== 'key').map(([, key, value]) => `${key}="${value}"`).join(' ')}/>`);
  return shapes.length ? shapes : null;
}
