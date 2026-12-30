/** Mail and text messages: written to the message log, shown in the demo panel. */
import type { Send } from '../types';
import { accept, type Context } from './outbox';

export const mail = (c: Context): Send['mail'] => (o) => accept(c, 'mail', o.to, { text: [o.subject, o.text].filter(Boolean).join('\n'), link: o.link ?? null, code: o.code ?? null });
export const sms = (c: Context): Send['sms'] => (o) => accept(c, 'sms', o.to, { text: o.text, code: o.code ?? null });
