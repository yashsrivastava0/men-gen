/**
 * B24, the fonts: does the app really get the letters of the chosen look, with a licence that lets them ship (design 2.4)?
 * A font is in the app only as a file of yours whose title is the family name (src/generators/app/fonts.ts), and a font
 * file is only taken with may_ship "yes" and its licence named (inputs.ts). Nothing is fetched here.
 */
import type { AssetRecord, IntakeItem } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { item } from './item.ts';

export function checkFonts(book: Book, assets: Record<string, AssetRecord>): IntakeItem {
  const look = book.looks.find((l) => l.number === book.meta.chosen_look) ?? book.looks.find((l) => l.recommended) ?? book.looks[0];
  const families = [...new Set((look?.fonts[0]?.uses ?? []).map((f) => f.family.trim()))].filter((f) => f && !/^system$/i.test(f));
  const have = new Set(Object.values(assets).filter((a) => a.kind === 'font').map((a) => a.title.trim().toLowerCase()));
  return item('B24', 'warn', families.filter((f) => !have.has(f.toLowerCase())).map((f) => `${f}: no file of yours that may ship`),
    'Some fonts of the look are not in the app. The phone’s own letters are shown in their place.',
    'Put each font file in your --inputs folder and list it in manifest.json (kind font, title = the family name, may_ship yes, licence named).',
    'Every font of the look is the phone’s own, or a file of yours that may ship and names its licence.');
}
