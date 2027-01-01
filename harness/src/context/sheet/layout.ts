/** The chosen layout of a sheet: zones, order, motion, and the parts it does not place. */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { line, oneLine } from '../text.ts';

export function layout(model: AppModel, s: ScreenModel): string[] {
  const l = s.layouts[s.layout];
  if (!l) return ['none in the book: design it from the purpose and the first question'];
  const placed = new Set(l.zones.flatMap((z) => z.parts));
  const missing = [...s.order.parts, ...s.order.inputs, ...s.order.actions].filter((id) => !placed.has(id));
  const components = [...new Set(l.zones.flatMap((z) => z.components))].sort();
  return [
    `${s.layout} "${l.name}": ${oneLine(l.idea)}`, ...line('chosen because', s.layout_why), ...line('leads', l.leads), ...line('grouping', l.grouping),
    ...l.zones.map((z) => `- ${z.name} (${z.from_percent}% to ${z.to_percent}%${z.stays ? ', stays in place' : ''}): ${z.parts.join(', ') || 'no parts'}${z.components.length ? `  with ${z.components.join(', ')}` : ''}`),
    ...line('main action', l.action_place), ...line('bar', l.bar), ...line('thumb', l.thumb),
    ...l.moves.map((m) => `moves: ${oneLine(m.what)}. Why: ${oneLine(m.why)}. Without motion: ${oneLine(m.without_motion)}`),
    ...l.moments.map((m) => `moment ${oneLine(m.moment)}: ${oneLine(m.looks)}`),
    ...line('small phone', l.small_phone), ...line('large text', l.large_text), ...line('remembered for', l.remembered_for),
    ...line('the same in every layout', l.same_in_all.join('; ')),
    ...line('not placed by the layout; you find the place', missing.join(', ')),
    ...components.flatMap((c) => line(`component ${c}`, model.components[c]?.job)),
  ];
}
