/**
 * B24, the fonts: does the app really get the letters of the chosen look, with a licence that lets them ship (design 2.4)?
 * A font is in the app as a file of yours whose title is the family name, or as a file of the harness's library
 * (harness/fonts/catalogue.json, src/generators/app/fonts.ts). Your file is only taken with may_ship "yes" and its licence
 * named (inputs.ts). Nothing is fetched here: the library's packages come with `pnpm install` in harness/.
 */
import type { AssetRecord, IntakeItem } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { item } from './item.ts';
import type { ShippedFont } from './machine.ts';

export function checkFonts(book: Book, assets: Record<string, AssetRecord>, library: ShippedFont[]): IntakeItem {
  const look = book.looks.find((l) => l.number === book.meta.chosen_look) ?? book.looks.find((l) => l.recommended) ?? book.looks[0];
  const families = [...new Set((look?.fonts[0]?.uses ?? []).map((f) => f.family.trim()))].filter((f) => f && !/^system(-ui)?$/i.test(f));
  const yours = Object.values(assets).filter((a) => a.kind === 'font').map((a) => a.title.replace(/ w[1-9]00$/i, ''));
  const have = new Set([...yours, ...library.filter((f) => f.installed).map((f) => f.family)].map((name) => name.trim().toLowerCase()));
  const why = (family: string) => {
    const shipped = library.find((f) => f.family.toLowerCase() === family.toLowerCase());
    return shipped ? `the package ${shipped.package} is not installed (run pnpm install in harness/)` : 'no file of yours that may ship';
  };
  return item('B24', 'warn', families.filter((f) => !have.has(f.toLowerCase())).map((f) => `${f}: ${why(f)}`),
    'Some fonts of the look are not in the app. A close family of the harness stands in for each.',
    'Put each font file in your --inputs folder and list it in manifest.json (kind font, title = the family name, may_ship yes, licence named).',
    'Every font of the look is the phone’s own, one of the harness’s open-licence files, or a file of yours that may ship and names its licence.');
}
