/** rule.add, rule.change, rule.remove: the app's own rules. */
import { ruleRecord } from '../schema-records.ts';
import { find, operation, text, type Operation } from './draft.ts';

const values = ruleRecord.omit({ by: true, text: true }).partial().strict();
const who: Operation['who'] = ['editor', 'rules', 'code'];

export const ruleOps: Operation[] = [
  operation({
    op: 'rule.add', about: 'Adds a rule in one plain sentence, with a worked example if it can be counted.', who, args: { id: text.optional(), text: text.min(1), set: values.optional() },
    example: { text: 'A note has at most 500 letters.', set: { figures: ['500 letters'] } },
    run(d, { id, text: sentence, set = {} }) {
      const twin = Object.entries(d.model.rules).find(([, r]) => r.text === sentence);
      if (twin && (!id || id === twin[0])) return d.already(`${twin[0]} says the same`);
      if (id && d.model.rules[id]) d.clash(`The rule ${id}`, d.model.rules[id].text);
      const chosen = d.givenId(id, 'RUL-H');
      d.model.rules[chosen] = { exceptions: '', figures: [], formula: '', inputs: {}, expected: '', example_text: '', screens: [], calls: [], people: [], ...set, text: sentence, by: d.ctx.by };
      d.touch(chosen);
    },
  }),
  operation({
    op: 'rule.change', about: 'Changes a rule. A rule of the book only inside a change the user asked for.', who, args: { rule: text, set: values.extend({ text: text.min(1).optional() }).strict() },
    example: { rule: 'RUL-H01', set: { text: 'A note has at most 300 letters.' } },
    run(d, { rule, set }) {
      if (d.change(rule, find(d.model.rules, rule, 'rule'), set) && set.text) d.warn(`Test lines that name ${rule} may say the old rule. Replace them with test_line.replace.`);
    },
  }),
  operation({
    op: 'rule.remove', about: 'Removes a rule; screens, parts and test lines no longer name it.', who, removes: true, args: { rule: text }, example: { rule: 'RUL-H01' },
    run(d, { rule }) {
      const now = d.model.rules[rule];
      if (!now) return d.already(`there is no rule ${rule}`);
      d.bookFact(now.by, `The rule ${rule}`);
      delete d.model.rules[rule];
      const drop = (ids: string[]) => ids.filter((r) => r !== rule);
      for (const scr of Object.values(d.model.screens)) {
        scr.rules = drop(scr.rules);
        for (const r of [...Object.values(scr.parts), ...Object.values(scr.tests)]) r.rules = drop(r.rules);
      }
      d.retire(rule);
    },
  }),
];
