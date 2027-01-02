/** What the page shows (design 8.2) with the honest list of design 7.22. Code writes it from records; no model does. */
import type { BuildSnapshot, QuestionRecord, TaskRecord } from '../contracts/index.ts';
import { brokenJourneys, openTests, openWords, placeholderScreens } from '../core/index.ts';
import { FINAL, goesWithout, isOpen, keyOf, type Ask } from './decide/view.ts';
import type { Parts } from './parts.ts';
import { PHASE_LIST } from './phases/index.ts';

type Tile = BuildSnapshot['tiles'][number];

function tileState(tasks: TaskRecord[], screen: string, empty: Set<string>): Tile['state'] {
  const main = tasks.findLast((t) => t.screen === screen && ['screen', 'example'].includes(t.kind));
  const extra = tasks.findLast((t) => t.screen === screen && ['fix', 'change'].includes(t.kind) && !FINAL.has(t.status));
  const t = extra ?? main;
  // whether a placeholder stands there is not the newest task's to say: a held change's task does not, an editor's files do
  if (empty.has(screen) && (t?.status === 'done' || t?.status === 'placeholder')) return 'placeholder';
  if (!t || t.status === 'pending' || t.status === 'cancelled') {
    return tasks.some((x) => x.screen === screen && x.kind === 'tests' && isOpen(x)) ? 'writing tests' : 'waiting';
  }
  if (t.status === 'failed') return 'blocked';
  if (t.status === 'needs_user') return 'needs you';
  if (t.status === 'done' || t.status === 'placeholder') return 'done';
  if (t.status === 'publishing' || t.status === 'blocked') return t.status;
  return t.step === 'checking' ? 'checking' : 'building';
}

/** What nobody tested or looked at, because the one who should have gave up: the app went on without it. */
function without(tasks: TaskRecord[]): string[] {
  const newest = new Map(tasks.map((t) => [keyOf(t).split('~')[0]!, t]));
  return [...newest.values()].flatMap((t) => {
    const of = testedBy(t);
    const gaveUp = goesWithout(t) && !t.brief.dispute && !t.brief.answers;
    if (gaveUp && t.kind === 'tests') return [`No written tests for ${of}: only the checks made by code looked at it`];
    if (gaveUp && t.kind === 'review') return [`Nobody reviewed the look: ${t.title} gave no answer`];
    const left = t.status === 'done' ? t.brief.left_out as string[] | undefined : undefined;
    return left?.length ? [`Tests left out for ${of}, not run: ${left.join(', ')}`] : [];
  });
}

/** What a test task is about, from its own title: `status` reads a build from disk, without the model. */
const testedBy = (t: TaskRecord): string => t.title.replace(/^Writing (tests|a test) for /, '');

/** What no written test proves. A later task that did write them takes the name off the list. */
function unproven(tasks: TaskRecord[]): string[] {
  const newest = new Map(tasks.filter((t) => ['tests', 'journey-tests'].includes(t.kind) && !t.brief.dispute && !t.brief.answers).map((t) => [keyOf(t).split('~')[0]!, t]));
  return [...newest.values()].flatMap((t) => {
    if (goesWithout(t)) return [testedBy(t)];
    const left = t.status === 'done' ? t.brief.left_out as string[] | undefined : undefined;
    return left?.length ? [`${testedBy(t)} (in part: ${left.join(', ')})`] : [];
  });
}

/** The card of a preview names what is not proven: who says yes there knows what they say yes to. */
export function notProven(p: Parts, card: Ask): Ask {
  const open = /^preview[12]\b/.test(card.id) ? unproven(ofTheApp(p)) : [];
  return open.length ? { ...card, text: card.text.replace(/ (?=Is it right\?$)|$/, ` Not proven by tests: ${open.join(', ')}. `).trim() } : card;
}

/** A change on hold or dropped, and an earlier try, worked on a copy the app never got: they say nothing about the app. */
function ofTheApp({ d: { state } }: Parts): TaskRecord[] {
  const dropped = new Set(state.changes().filter((c) => c.status === 'held' || c.status === 'cancelled').map((c) => c.id));
  return state.tasks().filter((t) => !t.brief.past && !(t.change && dropped.has(t.change)));
}

/** An approval asked again (after a change) replaces the earlier card, which is not shown again. */
function current(all: QuestionRecord[]): QuestionRecord[] {
  const card = (q: QuestionRecord) => q.id.split(':')[0]!;
  const newest = new Map(all.map((q) => [card(q), q.id]));
  return all.filter((q) => q.answer !== null || !['examples', 'preview1', 'preview2'].includes(card(q)) || newest.get(card(q)) === q.id);
}

/** The newest picture of a screen as most people see it: light, normal text, its usual content. Any picture is better than none. */
function everyday(all: Record<string, unknown>[]): string | null {
  const usual = all.findLast((x) => x.state === 'typical' && !/-dark|-large-text/.test(String(x.path)));
  return ((usual ?? all.at(-1))?.path as string | undefined) ?? null;
}

/** The first line only: a tool's whole answer is for the worker, and for the log. */
function stopped(t: TaskRecord): { why?: string } {
  if (!['blocked', 'needs_user', 'failed'].includes(t.status)) return {};
  const why = (typeof t.brief.why === 'string' ? t.brief.why : t.outcome?.say ?? '').trim().split('\n')[0]!;
  return why ? { why: why.length > 240 ? `${why.slice(0, 239)}…` : why } : {};
}

export function takeSnapshot(p: Parts): BuildSnapshot {
  const { state, config } = p.d;
  const build = state.build();
  const tasks = state.tasks();
  const model = p.memory.model;
  const at = PHASE_LIST.findIndex((x) => x.phase === build.phase);
  const shots = state.events().filter((e) => e.type === 'shot.taken' && e.screen);
  const latest = new Map(state.verifications().map((r) => [r.item, r])); // the newest result of each line
  const done = tasks.filter((t) => t.status === 'done');
  const empty = placeholderScreens(tasks, state.changes());
  const ofApp = ofTheApp(p);
  const open = openTests(ofApp, state.verifications());
  const named = new Set(open.flatMap((o) => o.faults));
  const followed = new Set(tasks.map((t) => t.retry_of));
  // the tables are made anew under the same key, without a word about the earlier try; IDs rise with time
  const newest = new Map<unknown, string>();
  for (const t of tasks) if (t.brief.key && t.id > (newest.get(t.brief.key) ?? '')) newest.set(t.brief.key, t.id);
  for (const t of tasks) if (t.brief.key && newest.get(t.brief.key) !== t.id) followed.add(t.id);
  const stopsAt = p.d.modelPort.stopsAt?.() ?? null;
  return {
    build,
    tiles: Object.values(model?.screens ?? {}).map((s) => ({ screen: s.id, title: s.title, group: s.group, state: tileState(ofApp, s.id, empty), shot: everyday(shots.filter((e) => e.screen === s.id).map((e) => e.data)) })),
    phases: PHASE_LIST.map((x, i) => ({ phase: x.phase, name: x.name, state: i < at || build.status === 'finished' ? 'done' : i === at ? 'running' : 'waiting' })),
    tasks: tasks.map((t) => ({ id: t.id, title: t.title, role: t.role, status: t.status, step: t.step, cost_micro_usd: t.used.cost_micro_usd, ...stopped(t), ...(followed.has(t.id) ? { again: true as const } : {}) })),
    questions: current(state.questions()),
    changes: state.changes(),
    versions: state.publications().filter((x) => x.state === 'recorded' && x.app_version).map((x) => ({ version: x.app_version!, at: x.at, what: x.tasks.map((id) => tasks.find((t) => t.id === id)?.title ?? id).join(', ') })),
    spent_micro_usd: state.ledger.spent(),
    budget_micro_usd: config.settings.budget.build,
    ...(stopsAt === null ? {} : { run_stops_at_micro_usd: stopsAt }),
    preview: { url: p.memory.previewUrl, version: build.app_version },
    honest: {
      not_run: [...latest.values()].filter((r) => r.verdict === 'did-not-run').length,
      placeholders: [...empty].map((screen) => {
        const t = tasks.findLast((x) => x.screen === screen && x.status === 'placeholder' && !x.brief.past);
        return `${t?.title ?? model?.screens[screen]?.title ?? screen}: ${t?.outcome?.say ?? ''}`;
      }),
      degraded: done.filter((t) => t.degraded.length).map((t) => `${t.title}: ${t.degraded.join(', ')}`),
      never_on_a_phone: !state.verifications().some((r) => r.check === 'phone' && r.verdict === 'pass'),
      stand_in: /stand.?in/i.test(model?.source.label ?? ''),
      unproven: unproven(ofApp),
      failing: [...open.map(openWords), ...brokenJourneys(model?.journeys ?? {}, state.verifications())],
      gaps: [
        ...without(ofApp),
        ...state.faults().filter((f) => f.status === 'unfixed' && !named.has(f.id)).map((f) => `Not fixed: ${f.message}`),
        ...state.findings().filter((f) => f.status !== 'fixed' && f.weight !== 'taste').map((f) => `${f.screen}: ${f.note}`),
        ...[...latest.values()].filter((r) => r.unsteady).map((r) => `Unsteady test: ${r.item}`),
        ...[...latest.values()].filter((r) => r.check === 'journey' && r.verdict === 'did-not-run').map((r) => `Journey ${r.item} ${r.message ?? 'was not run'}`),
        ...done.flatMap((t) => t.outcome?.notes?.exceptions.map((e) => `Exception to ${e.rule}: ${t.title}`) ?? []),
        ...done.flatMap((t) => t.outcome?.notes?.assumptions.map((a) => `Assumed: ${a}`) ?? []),
      ],
    },
    last_seq: state.events().at(-1)?.seq ?? 0,
  };
}
