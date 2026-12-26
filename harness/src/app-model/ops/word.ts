/** word.add, word.set_text, word.remove: every text of the app, in every language. */
import { placeholdersIn } from '../check.ts';
import { ASKERS, close, FIXERS, operation, refuse, same, text, words, type Operation } from './draft.ts';

export const wordOps: Operation[] = [
  operation({
    op: 'word.add', about: 'Adds a text under a new key, <route name>.<element>, in every language.', who: [...ASKERS, 'intake'], args: { key: text, text: words, at: text.optional() },
    example: { key: 'task_list.minutes', text: '{minutes} min', at: 'SCR-006' },
    run(d, { key, text: value, at }) {
      if (!/^[a-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(key)) refuse('bad_args', `The key "${key}" must look like task_list.done: small letters, digits, _ and dots.`);
      d.putWord(key, value, at ?? '');
    },
  }),
  operation({
    op: 'word.set_text', about: 'Changes a text. Its {placeholders} stay the same.', who: FIXERS, args: { key: text, text: words }, example: { key: 'task_list.done', text: 'Tick off' },
    run(d, { key, text: value }) {
      const langs = d.model.app.languages;
      const main = langs[0]!;
      const now = d.model.words[main]?.[key] ?? refuse('not_found', `There is no word ${key}.${close(d.model.words[main] ?? {}, key)}`);
      const at = (l: string) => d.model.words[l]?.[key] ?? refuse('bad_args', `The app has no language ${l}. Its languages: ${langs.join(', ')}.`);
      const changed = Object.entries(typeof value === 'string' ? { [main]: value } : value).filter(([l, t]) => at(l).text !== t);
      if (!changed.length) return d.already(`${key} has this text`);
      if (typeof value === 'string' && langs.length > 1) d.warn(`Only the ${main} text of ${key} was given. Check: ${langs.slice(1).join(', ')}.`);
      for (const [l, t] of changed) {
        const record = at(l);
        d.bookFact(record.by, `The text ${key}`);
        if (!same(placeholdersIn(t).sort(), [...record.placeholders].sort())) refuse('bad_args', `The new text of ${key} must hold exactly these placeholders: ${record.placeholders.map((p) => `{${p}}`).join(', ') || 'none'}. For others, add a new word.`);
        record.text = t;
        record.by = d.ctx.by;
      }
      for (const m of Object.values(d.model.messages)) if (m.text_key === key) m.text = now.text;
      for (const scr of Object.values(d.model.screens)) {
        for (const p of Object.values(scr.parts)) if (p.word === key) p.says = now.text;
        for (const e of [...Object.values(scr.inputs), ...Object.values(scr.actions)]) if (e.word === key) e.label = now.text;
      }
      d.touch(key);
    },
  }),
  operation({
    op: 'word.remove', about: 'Removes a text nothing shows any more.', who: FIXERS, removes: true, args: { key: text }, example: { key: 'task_list.minutes' },
    run(d, { key }) {
      const all = d.model.words[d.model.app.languages[0]!] ?? {};
      if (!all[key]) return d.already(`there is no word ${key}.${close(all, key)}`);
      d.bookFact(all[key].by, `The word ${key}`);
      d.dropWord(key);
    },
  }),
];
