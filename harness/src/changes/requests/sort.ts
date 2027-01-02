/** Who answers one need of a request (design 4.11, step 3). */
import type { RequestItem, RequestRecord, SharedArea } from '../../contracts/index.ts';
import { text } from '../deps.ts';

export type Destination = RequestRecord['area'];

export const AREA_LEASE: Record<SharedArea, string[]> = {
  look: ['frontend/kit/', 'frontend/theme/'],
  behaviour: ['shared/calls/', 'shared/rules/', 'shared/demo/'],
};

/** House rules about how things look; the others are about behaviour. */
const LOOK_WORDS = /colou?r|size|font|motion|animation|shadow|style|theme|kit|picture|layout/i;

export function sortItem(item: RequestItem): Destination {
  switch (item.kind) {
    case 'field':
    case 'text': return 'code';
    case 'component': return 'look';
    case 'call':
    case 'rule_wrong': return 'behaviour';
    case 'exception': return LOOK_WORDS.test(`${item.what} ${text(item.detail?.place)}`) ? 'look' : 'behaviour';
    case 'test_wrong': return 'dispute';
    case 'library': return 'operator';
  }
}

export function nameOf(item: RequestItem): string {
  const d = item.detail ?? {};
  return text(d.name ?? d.key ?? d.rule ?? d.book_line ?? item.book_ref) || item.what.slice(0, 80);
}

/** Two workers who ask the same thing have the same key. */
export function keyOf(item: RequestItem): string {
  const d = item.detail ?? {};
  const thing = item.kind === 'field' ? `${text(d.thing)}.${text(d.field ?? d.name)}` : nameOf(item);
  const place = item.kind === 'exception' ? `|${text(d.place)}` : '';
  return `${item.kind}:${thing}${place}`.toLowerCase().replace(/\s+/g, ' ');
}

/** The path a need would touch; used to see whether another task holds it. */
export function targetOf(item: RequestItem): string {
  if (item.detail?.demo === true) return 'shared/demo/';
  const name = nameOf(item).replace(/[^\w-]/g, '');
  if (item.kind === 'component') return `frontend/kit/${name}.tsx`;
  if (item.kind === 'call') return `shared/calls/${text(item.detail?.area) || name}/`;
  if (item.kind === 'rule_wrong') return 'shared/rules/';
  return sortItem(item) === 'look' ? 'frontend/kit/' : 'shared/calls/';
}
