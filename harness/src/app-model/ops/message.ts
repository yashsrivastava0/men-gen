/** message.set, message.remove: what the app sends, and the screen it opens. No `by`: a number without H is the book's. */
import { messageRecord } from '../schema-records.ts';
import { EDITORS, operation, refuse, same, text, words, type Operation } from './draft.ts';

const values = messageRecord.omit({ text: true, text_key: true }).partial().strict();
const maker = (id: string) => (/-\d+$/.test(id) ? 'book' : '');

export const messageOps: Operation[] = [
  operation({
    op: 'message.set', about: 'Adds a message with its text, or changes the one `message` names. Change a text with word.set_text.', who: EDITORS,
    args: { message: text.optional(), id: text.optional(), text: words.optional(), set: values },
    example: { text: 'Your note was read.', set: { when: 'when somebody reads it', channel: 'push', opens: 'SCR-006' } },
    run(d, { message, id, text: label, set }) {
      const name = message ?? id ?? '';
      const now = d.model.messages[name];
      if (now) {
        if (Object.entries(set).some(([k, v]) => !same(now[k as keyof typeof now], v))) d.bookFact(maker(name), `The message ${name}`);
        d.change(name, now, set);
        return;
      }
      if (message) refuse('not_found', `There is no message ${message}. Leave \`message\` out to add one.`);
      if (!label || !set.channel || !set.when) refuse('bad_args', 'A new message needs `text`, and `channel` and `when` in `set`.');
      const main = typeof label === 'string' ? label : label[d.model.app.languages[0]!] ?? '';
      const twin = Object.entries(d.model.messages).find(([, m]) => m.text === main && m.channel === set.channel && m.when === set.when);
      if (twin) return d.already(`${twin[0]} is this message`);
      const chosen = d.givenId(id, 'MSG-H');
      const key = `message.${chosen.toLowerCase().replace('-', '_')}`;
      d.putWord(key, label, chosen);
      d.model.messages[chosen] = { to: [], to_whom: '', opens: '', with_values: {}, switch: '', if_refused: '', ...set, when: set.when, channel: set.channel, text: main, text_key: key };
      d.touch(chosen);
    },
  }),
  operation({
    op: 'message.remove', about: 'Removes a message and its text.', who: EDITORS, removes: true, args: { message: text }, example: { message: 'MSG-H01' },
    run(d, { message }) {
      const now = d.model.messages[message];
      if (!now) return d.already(`there is no message ${message}`);
      d.bookFact(maker(message), `The message ${message}`);
      delete d.model.messages[message];
      if (now.text_key) d.dropWord(now.text_key);
      d.retire(message);
    },
  }),
];
