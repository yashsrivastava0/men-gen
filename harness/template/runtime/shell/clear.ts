/** Questions, short messages and kept messages of one person end with that person. */
import { forgetMessages } from '../app/messages';
import { dropAsks } from '../app/words/ask';
import { dropToasts } from '../app/words/toasts';

/** What must not survive a reset or a change of person. */
export function clearShell(): void {
  dropAsks();
  dropToasts();
  forgetMessages();
}
