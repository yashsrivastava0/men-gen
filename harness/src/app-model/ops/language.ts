/** language.add: a new language needs every word. */
import { z } from 'zod';
import { placeholdersIn } from '../check.ts';
import { operation, refuse, same, text, type Operation } from './draft.ts';

export const languageOps: Operation[] = [
  operation({
    op: 'language.add', about: 'Adds a language with the text of every word.', who: ['editor', 'intake', 'code'],
    args: { language: text.regex(/^[a-z]{2,3}(-[A-Z]{2})?$/), words: z.record(z.string(), z.string()) },
    example: { language: 'de', words: { 'task_list.done': 'Erledigt' } },
    run(d, { language, words }) {
      const { app, words: all } = d.model;
      const main = all[app.languages[0]!] ?? {};
      if (app.languages.includes(language)) {
        if (Object.entries(words).every(([k, t]) => all[language]?.[k]?.text === t)) return d.already(`the app has ${language}`);
        refuse('clash', `The app has ${language} already. Change single texts with word.set_text.`);
      }
      const few = (keys: string[]) => keys.slice(0, 10).join(', ') + (keys.length > 10 ? ' …' : '');
      const missing = Object.keys(main).filter((k) => !words[k]?.trim());
      if (missing.length) refuse('bad_args', `${missing.length} words have no text in ${language}: ${few(missing)}.`);
      const extra = Object.keys(words).filter((k) => !(k in main));
      if (extra.length) refuse('bad_args', `The app has no words with these keys: ${few(extra)}.`);
      const wrong = Object.keys(main).filter((k) => !same(placeholdersIn(words[k]!).sort(), [...main[k]!.placeholders].sort()));
      if (wrong.length) refuse('bad_args', `These texts need the same {placeholders} as in ${app.languages[0]}: ${few(wrong)}.`);
      all[language] = Object.fromEntries(Object.keys(main).map((k) => [k, { text: words[k]!, at: main[k]!.at, placeholders: [...main[k]!.placeholders], by: d.ctx.by }]));
      app.languages = [...app.languages, language];
      d.touch(`language:${language}`);
    },
  }),
];
