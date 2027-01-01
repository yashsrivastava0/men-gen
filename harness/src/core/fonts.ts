/** The fonts the harness ships (fonts/catalogue.json): what a look may name. Read as data, so any part may ask. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HARNESS_ROOT } from './paths.ts';

export interface FontCatalogue { families: { family: string }[]; says: Record<string, string> }

export const fontCatalogue = (): FontCatalogue => JSON.parse(readFileSync(join(HARNESS_ROOT, 'fonts/catalogue.json'), 'utf8')) as FontCatalogue;
