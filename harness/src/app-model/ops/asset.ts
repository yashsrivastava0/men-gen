/** asset.add: a file of the catalogue. Only code adds one, because only code can show that it may ship (design 2.6). */
import { assetRecord } from '../schema-records.ts';
import { operation, same, text, type Operation } from './draft.ts';

export const assetOps: Operation[] = [
  operation({
    op: 'asset.add', about: 'Adds a picture, sound, font or animation that may ship. Used by code only.', who: ['code'], args: { id: text.regex(/^ast_\w+$/), asset: assetRecord },
    example: { id: 'ast_01', asset: { file: 'pictures/box.webp', kind: 'photo', title: 'A box', source: 'https://example.org', licence: 'CC0', may_ship: 'yes', sha256: '0' } },
    run(d, { id, asset }) {
      const now = d.model.assets[id];
      if (now) { if (same(now, asset)) return d.already(`${id} is in the catalogue`); d.clash(`The asset ${id}`, now); }
      d.fresh(id);
      d.model.assets[id] = asset;
      d.touch(id);
    },
  }),
];
