/** test_line.add, test_line.replace: what must be true of a screen. A replaced line stays, marked. */
import { testLine } from '../schema.ts';
import { EDITORS, find, list, operation, refuse, text, type Operation } from './draft.ts';

const line = { given: testLine.shape.given, when: testLine.shape.when, then: testLine.shape.then, rules: list.optional() };
const says = (a: { given: string; when: string; then: string }, b: { given: string; when: string; then: string }) => a.given === b.given && a.when === b.when && a.then === b.then;

export const testLineOps: Operation[] = [
  operation({
    op: 'test_line.add', about: 'Adds a test line to a screen: given, when, then.', who: EDITORS, args: { screen: text, id: text.optional(), ...line },
    example: { screen: 'SCR-006', given: 'One task without minutes.', when: 'The list opens.', then: 'No minutes are shown.' },
    run(d, { screen, id, rules = [], ...values }) {
      const scr = find(d.model.screens, screen, 'screen');
      const twin = Object.entries(scr.tests).find(([, t]) => says(t, values));
      if (twin) return d.already(`${twin[0]} says the same`);
      if (id && scr.tests[id]) d.clash(`The test line ${id}`, scr.tests[id]);
      const chosen = d.givenId(id, `${screen}.tH`, 1);
      scr.tests[chosen] = { ...values, rules };
      d.touch(chosen, screen);
    },
  }),
  operation({
    op: 'test_line.replace', about: 'Replaces a test line: the old one stays, marked, and a new one is added.', who: EDITORS, args: { screen: text, line: text, id: text.optional(), ...line },
    example: { screen: 'SCR-006', line: 'SCR-006.t1', given: 'One task.', when: 'The list opens.', then: 'Its minutes are shown.' },
    run(d, { screen, line: old, id, rules, ...values }) {
      const scr = find(d.model.screens, screen, 'screen');
      const now = find(scr.tests, old, 'test line');
      if (now.replaced_by) {
        if (Object.values(scr.tests).some((t) => says(t, values))) return d.already(`${old} is replaced`);
        refuse('clash', `${old} was already replaced by ${now.replaced_by}. Replace the newer line.`);
      }
      if (/\.t\d+$/.test(old)) d.bookFact(scr.by, `The test line ${old}`);
      const chosen = d.givenId(id, `${screen}.tH`, 1);
      now.replaced_by = d.ctx.by;
      scr.tests[chosen] = { ...values, rules: rules ?? now.rules };
      d.touch(old, chosen, screen);
    },
  }),
];
