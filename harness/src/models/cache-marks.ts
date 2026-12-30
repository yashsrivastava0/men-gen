/** Where the cache marks go, for each kind of cache (design 6.2 and 6.5). Marks move; content never changes here. */
import type { Message } from '@earendil-works/pi-ai';
import type { ModelRecord, Settings } from '../contracts/index.ts';

type Block = Record<string, unknown>;
type Wire = { role?: string; content?: string | Block[] };

/** The system parts as the runner gave them, and whether a group message stands before the task message. */
export function frontOf(messages: readonly Message[]): { system: string[]; group: boolean } {
  const first = messages[0];
  const system = first?.role !== 'system' ? [] : typeof first.content === 'string' ? [first.content] : first.content.map((c) => c.text);
  const rest = messages.filter((m, i) => i > 0 || m.role !== 'system');
  return { system: system.filter((s) => s.length > 0), group: rest[0]?.role === 'user' && rest[1]?.role === 'user' };
}

export function placeMarks(payload: unknown, record: ModelRecord, messages: readonly Message[], cache: Settings['cache']): unknown {
  const front = frontOf(messages);
  if (record.cache.kind === 'marks') {
    const body = payload as { tools?: Block[]; system?: Block[]; messages: Wire[] };
    const life = (wanted: string): Block => ({ type: 'ephemeral', ...(wanted === '1h' && record.cache.lives.includes('1h') ? { ttl: '1h' } : {}) });
    const tools = body.tools?.map(({ cache_control: _moved, ...tool }) => tool);
    const system = front.system.map((text) => ({ type: 'text', text, cache_control: life(cache.life_front) }));
    const firstUser = body.messages.findIndex((m) => m.role === 'user');
    const list = body.messages.map((m, i): Wire => {
      if (!Array.isArray(m.content) || !m.content.length) return m;
      const marked = m.content.some((b) => 'cache_control' in b);
      const isGroup = front.group && i === firstUser;
      if (!marked && !isGroup) return m;
      const content = m.content.map(({ cache_control: _old, ...block }) => block as Block);
      const last = content[content.length - 1];
      if (last) last['cache_control'] = life(isGroup ? cache.life_front : cache.life_turns);
      return { ...m, content };
    });
    return { ...body, ...(tools ? { tools } : {}), ...(system.length ? { system } : {}), messages: list };
  }
  if (record.cache.kind === 'breakpoints') {
    const mark = { prompt_cache_breakpoint: { mode: 'explicit' } };
    const body = payload as { input: Wire[] };
    const firstUser = body.input.findIndex((m) => m.role === 'user');
    const lead = body.input.findIndex((m) => typeof m.content === 'string'); // a tool list may stand before it
    const input = body.input.map((m, i): Wire => {
      if (i === lead && i < firstUser && front.system.length) {
        return { ...m, content: front.system.map((text) => ({ type: 'input_text', text, ...mark })) };
      }
      if (front.group && i === firstUser && Array.isArray(m.content)) {
        return { ...m, content: m.content.map((b, at, all) => (at === all.length - 1 ? { ...b, ...mark } : b)) };
      }
      return m;
    });
    return { ...body, input };
  }
  return payload;
}
