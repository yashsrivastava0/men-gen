/** phone.set, phone.remove: what the app asks of the phone. A record with an ID is the book's. */
import { phoneRecord } from '../schema-records.ts';
import { EDITORS, operation, refuse, same, text, type Operation } from './draft.ts';

export const phoneOps: Operation[] = [
  operation({
    op: 'phone.set', about: 'Adds or changes a phone ability, by its name.', who: EDITORS, args: { ability: text.min(1), set: phoneRecord.omit({ id: true }).partial().strict() },
    example: { ability: 'camera', set: { asked_when: 'at the first photo', asks_with: 'To take a photo of the box.', expo_part: 'expo-image-picker' } },
    run(d, { ability, set }) {
      const now = d.model.phone[ability];
      if (now) {
        if (now.id && Object.entries(set).some(([k, v]) => !same(now[k as keyof typeof now], v))) d.bookFact('book', `The phone ability ${ability}`);
        d.change(ability, now, set);
        return;
      }
      if (!set.asks_with || !set.expo_part) refuse('bad_args', 'A new phone ability needs `asks_with` (the sentence shown) and `expo_part` in `set`.');
      d.model.phone[ability] = { asked_when: '', if_refused: '', iphone: '', android: '', screens: [], ...set, asks_with: set.asks_with, expo_part: set.expo_part, id: '' };
      d.warn(`This part does not check whether the runtime can do "${ability}": compare it with capabilities.json.`);
      d.touch(ability);
    },
  }),
  operation({
    op: 'phone.remove', about: 'Removes a phone ability; its permission is no longer asked.', who: EDITORS, removes: true, args: { ability: text }, example: { ability: 'camera' },
    run(d, { ability }) {
      const now = d.model.phone[ability];
      if (!now) return d.already(`there is no phone ability ${ability}`);
      if (now.id) d.bookFact('book', `The phone ability ${ability}`);
      delete d.model.phone[ability];
      d.touch(ability);
    },
  }),
];
