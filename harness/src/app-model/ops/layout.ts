/** layout.set: which layout a screen uses, and its zones. The book's layouts are an offer, so they may be changed. */
import { layoutRecord } from '../schema.ts';
import { EDITORS, find, operation, refuse, text, type Operation } from './draft.ts';

export const layoutOps: Operation[] = [
  operation({
    op: 'layout.set', about: 'Chooses a layout of a screen (`choose`, with the reason in `why`) or changes its values (`set`). Only parts and components that exist.', who: [...EDITORS, 'art-director'],
    args: { screen: text, layout: text.optional(), choose: text.optional(), set: layoutRecord.partial().strict().optional() },
    example: { screen: 'SCR-006', choose: 'SCR-006.layout.B' },
    run(d, { screen, layout, choose, set }) {
      const scr = find(d.model.screens, screen, 'screen');
      if (!choose && !set) refuse('bad_args', 'Give `choose` (a layout ID) or `set` (values of the layout), or both.');
      if (set && d.ctx.actor === 'art-director') refuse('not_allowed', 'You choose a layout with `choose`; its zones stay as the book drew them.');
      if (choose) {
        find(scr.layouts, choose, 'layout');
        if (scr.layout === choose) d.already(`${screen} uses ${choose}`);
        else { scr.layout = choose; scr.layout_why = d.why; d.touch(choose, screen); }
      }
      const id = layout ?? choose ?? scr.layout;
      if (set && d.change(id, find(scr.layouts, id, 'layout'), set)) d.touch(screen);
    },
  }),
];
