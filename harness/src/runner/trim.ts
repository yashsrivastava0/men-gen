/**
 * Old tool results cut from what is sent, when the room runs short (C3). The saved conversation keeps them whole.
 * One cut is sticky, so the shorter history is cached once and read from there on.
 */
import type { AgentMessage } from '@earendil-works/pi-agent-core';

/** The results of the last two replies stay whole. */
const KEEP_REPLIES = 2;
const SHORT = 600;

/** The first message that stays whole: the second reply from the end. 0: nothing may be cut. */
export function cutPoint(messages: readonly AgentMessage[]): number {
  const replies = messages.flatMap((m, i) => (m.role === 'assistant' ? [i] : []));
  return replies.length > KEEP_REPLIES ? replies[replies.length - KEEP_REPLIES]! : 0;
}

/** Tool results before `upTo` keep their first line; pictures go. Everything else stays as it is. */
export function trimmed(messages: readonly AgentMessage[], upTo: number): AgentMessage[] {
  return messages.map((m, i) => {
    if (i >= upTo || m.role !== 'toolResult') return m;
    const text = m.content.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join('\n');
    if (text.length <= SHORT && m.content.every((c) => c.type === 'text')) return m;
    const first = text.split('\n')[0]!.slice(0, 150);
    return { ...m, content: [{ type: 'text' as const, text: `${first}\n(cut to save room; call it again only if you need it)` }] };
  });
}
