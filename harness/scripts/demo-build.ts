/** A pretend build for looking at the page and for its tests: no book, no model, no app. */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConfig } from '../src/config/index.ts';
import type { BuildSnapshot, ChatMessage, Conductor, HarnessConfig, HarnessEvent, StateStore, UserAction } from '../src/contracts/index.ts';
import { buildPaths } from '../src/core/index.ts';

const TITLES: [string, string][] = [
  ['Today', 'Orders'], ['One order', 'Orders'], ['New order', 'Orders'], ['Order sent', 'Orders'], ['Breads', 'Shop'], ['One bread', 'Shop'],
  ['Opening hours', 'Shop'], ['Profile', 'You'], ['Sign in', 'You'], ['Help', 'You'],
];
const STEPS = ['waiting', 'writing tests', 'building', 'checking', 'publishing', 'done'] as const;
type Tile = BuildSnapshot['tiles'][number];

export async function demoBuild(buildsDir: string, o: { config?: HarnessConfig; titles?: [string, string][] } = {}) {
  const paths = buildPaths(buildsDir, 'demo');
  await Promise.all([paths.shots, paths.logs, paths.state].map((dir) => mkdir(dir, { recursive: true })));
  const config = o.config ?? await loadConfig({ env: {} });
  const events: HarnessEvent[] = [];
  const chat: ChatMessage[] = [];
  const listeners = new Set<(e: HarnessEvent) => void>();
  const acts: UserAction[] = [];
  const at = new Date().toISOString();
  const s: BuildSnapshot = {
    build: {
      id: 'bld_demo', app: 'demo', name: 'Morning Bread', phase: '4', status: 'running', paused_because: null, book_dir: '', book_hash: '', app_version: 'v0', shared_revision: 0,
      answers: { country: null, currency: null }, approvals: { examples: at, preview1: null, preview2: null }, store: 'memory', versions: { harness: '', runtime: '', template: '', node: '' }, created: at, updated: at,
    },
    tiles: (o.titles ?? TITLES).map(([title, group], i) => ({ screen: `SCR-${String(i + 1).padStart(3, '0')}`, title, group, state: 'waiting', shot: null })),
    phases: (['0', '1', '2a', '2b', '3', '4', '5', 'preview1', '6', '7', 'preview2'] as const).map((phase, i) => ({ phase, name: phase, state: i < 5 ? 'done' : i === 5 ? 'running' : 'waiting' })),
    tasks: [], questions: [], changes: [], versions: [], spent_micro_usd: 0, budget_micro_usd: 60_000_000, preview: { url: null, version: 'v0' },
    honest: { not_run: 41, placeholders: [], degraded: [], never_on_a_phone: true, stand_in: true, gaps: [], unproven: [] }, last_seq: 0,
  };
  const emit: StateStore['emit'] = (type, data, where) => {
    const event: HarnessEvent = { seq: (s.last_seq += 1), ts: new Date().toISOString(), type, data, ...where };
    events.push(event);
    for (const fn of [...listeners]) fn(event);
  };
  const say = async (m: Omit<ChatMessage, 'id' | 'at'>) => {
    const message = { ...m, id: `msg_${chat.length}`, at: new Date().toISOString() };
    chat.push(message);
    emit('chat.message', { message });
    return message;
  };
  const state = {
    paths, emit, say, chat: () => chat, events: (from = 0) => events.filter((e) => e.seq >= from),
    subscribe: (fn: (e: HarnessEvent) => void) => { listeners.add(fn); return () => listeners.delete(fn); },
    tasks: () => [], verifications: () => [], findings: () => [], faults: () => [], publications: () => [], hasBuild: () => true, flush: async () => {}, log: () => {},
  } as unknown as StateStore;
  const conductor: Conductor = {
    start: async () => {},
    snapshot: () => structuredClone(s),
    onlyChecks: () => false,
    act: async (a) => {
      acts.push(a);
      if (a.do === 'pause') s.build.status = 'paused';
      if (a.do === 'resume') s.build.status = 'running';
      if (a.do === 'stop') s.build.status = 'stopped';
      if (a.do === 'raise-budget') s.budget_micro_usd = a.build;
      if (a.do === 'approve') { s.build.approvals[a.what] = new Date().toISOString(); s.build.status = 'running'; }
      if (a.do === 'answer') for (const q of s.questions) if (q.id === a.question) q.answer = a.text;
      if (a.do === 'wish') { await say({ from: 'user', text: a.text }); await say({ from: 'harness', text: 'Saved. I will do this after your first try.' }); }
      emit('build.changed', { status: s.build.status });
      return { ok: true, say: 'Done.' };
    },
  };
  /** one step on; false when everything has been shown */
  const step = async (picture: (tile: Tile) => Promise<Uint8Array>): Promise<boolean> => {
    if (s.build.status !== 'running') return true;
    const open = s.tiles.filter((t) => !['done', 'placeholder'].includes(t.state)).slice(0, 3);
    for (const tile of open) {
      tile.state = STEPS[STEPS.indexOf(tile.state as (typeof STEPS)[number]) + 1] ?? 'done'; // steps may overlap when the demo runs fast
      if (tile.state === 'checking') {
        await mkdir(join(paths.shots, tile.screen), { recursive: true });
        await writeFile(join(paths.shots, tile.screen, 'latest.png'), await picture(tile));
        tile.shot = join(paths.shots, tile.screen, 'latest.png');
      }
      if (tile.state === 'done' && tile.screen === 'SCR-007') { tile.state = 'placeholder'; s.honest.placeholders.push(`${tile.title}: not built`); }
      s.spent_micro_usd += 60_000;
      emit('task.changed', { title: tile.title, status: 'running', step: tile.state }, { screen: tile.screen });
    }
    if (s.tiles[3]?.state === 'building' && !s.questions.length) {
      s.questions.push({ id: 'q_1', task: null, text: 'May a customer change an order after sending it?', options: ['Until 8 in the evening', 'Never', 'Always'], answer: null, asked: at, answered: null });
      emit('question.asked', { text: s.questions[0]!.text });
    }
    if (open.length) return true;
    if (s.build.phase !== 'preview1') {
      s.build.phase = 'preview1'; s.build.status = 'needs_user'; s.build.app_version = 'v1'; s.preview.version = 'v1';
      for (const p of s.phases) p.state = ['5', '4'].includes(p.phase) ? 'done' : p.phase === 'preview1' ? 'running' : p.state;
      s.versions.push({ version: 'v1', at: new Date().toISOString(), what: 'The first version you can try.' });
      s.questions.push({ id: 'preview1', task: null, text: 'Your app is ready to try. Is it right?', options: ['Approve and build the backend', 'I want changes'], answer: null, asked: at, answered: null });
      emit('phase.changed', { phase: 'preview1' });
    }
    return false;
  };
  return { paths, config, state, conductor, snapshot: s, acts, emit, step };
}
