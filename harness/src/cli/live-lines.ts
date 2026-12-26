/** One line in the terminal for each change of the build. Nothing is redrawn, so a log file reads the same. */
import type { HarnessEvent, StateStore } from '../contracts/index.ts';
import { redact } from '../core/index.ts';
import { money } from './context.ts';

type Data = Record<string, unknown>;
const text = (value: unknown): string => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '');
const inner = (value: unknown): Data => (value && typeof value === 'object' ? value as Data : {});

/** Terminal control characters in app text must not move the cursor or change colours. */
export function plain(value: string): string {
  return redact(value).replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim();
}

export function lineOf(event: HarnessEvent, phaseName: (phase: string) => string = () => ''): string | null {
  const d = event.data;
  switch (event.type) {
    case 'phase.changed': return `Phase ${text(d.phase)}  ${phaseName(text(d.phase))}`.trim();
    case 'build.changed': {
      const build = { ...inner(d.build), ...d };
      const status = text(build.status);
      const why = text(build.paused_because) || text(build.because);
      return status ? `Build ${status.replace('_', ' ')}${why ? `: ${why}` : ''}` : null;
    }
    case 'task.changed': {
      const status = text(d.status);
      return `${text(d.title) || event.screen || 'Task'}: ${status === 'running' && text(d.step) ? text(d.step) : status.replace('_', ' ')}`;
    }
    case 'question.asked': return `Question: ${text(d.text)}${Array.isArray(d.options) ? `  (${d.options.map(text).join(' / ')})` : ''}`;
    case 'question.answered': return `Answered: ${text(d.answer)}`;
    case 'published': return `Published ${text(d.version) || text(d.commit).slice(0, 8)}`;
    case 'rolled_back': return `Taken back: ${text(d.why) || 'the start check failed; the last good version stays'}`;
    case 'budget.warning': return typeof d.spent === 'number' && typeof d.cap === 'number' ? `Money: ${money(d.spent)} of ${money(d.cap)} is used` : 'Money: most of the limit is used';
    case 'fault.opened': return `Fault${event.screen ? ` in ${event.screen}` : ''}: ${text(d.message)}`;
    case 'change.changed': return `Change: ${text(d.say) || text(d.status)}`;
    case 'chat.message': {
      const message = inner(d.message);
      return text(message.from) === 'harness' ? text(message.text) : null;
    }
    default: return null;
  }
}

/** Prints until the returned function is called. What a task or the build said last is not said again. */
export function followLines(state: Pick<StateStore, 'subscribe'>, out: (line: string) => void, phaseName?: (phase: string) => string): () => void {
  const last = new Map<string, string>();
  return state.subscribe((event) => {
    const line = lineOf(event, phaseName);
    const about = `${event.type} ${event.task ?? event.screen ?? ''}`;
    if (!line || last.get(about) === line) return;
    last.set(about, line);
    out(`${event.ts.slice(11, 19)}  ${plain(line)}`);
  });
}
