/** Makes task records and changes them. A change is always read, patched and saved without a wait in between. */
import type { Clock, RoleDefinition, RoleName, StateStore, TaskRecord } from '../contracts/index.ts';
import { PHASES } from '../contracts/names.ts';
import { newId } from '../core/index.ts';
import { byKey, type NewTask, type View } from './decide/view.ts';

/** Work begun ahead of its phase (the tests of the other screens) stays in its own: the phase of today would wait for it. */
const later = (a: TaskRecord['phase'], b: TaskRecord['phase']): TaskRecord['phase'] => (PHASES.indexOf(a) > PHASES.indexOf(b) ? a : b);

const HANDED_ON = 'An earlier worker wrote the files in your folders and was stopped by something that was not its fault. Look at them, finish what is missing and call done. Do not start anew.';

export class Tasks {
  private readonly state: StateStore;
  private readonly clock: Clock;
  private readonly roleOf: (name: RoleName) => RoleDefinition;
  constructor(state: StateStore, clock: Clock, roleOf: (name: RoleName) => RoleDefinition) {
    this.state = state;
    this.clock = clock;
    this.roleOf = roleOf;
  }

  now(): string {
    return this.clock.now().toISOString();
  }

  async patch(id: string, change: Partial<TaskRecord>, brief?: Record<string, unknown>): Promise<TaskRecord> {
    const old = this.state.task(id);
    const task = { ...old, ...change, ...(brief ? { brief: { ...old.brief, ...brief } } : {}), updated: this.now() };
    await this.state.saveTask(task);
    return task;
  }

  /** From the plan. The key in `brief.key` keeps the same work from being made twice. */
  async create(v: View, n: NewTask): Promise<TaskRecord> {
    const depends = (n.after ?? []).map((k) => byKey({ ...v, tasks: this.state.tasks() }, k)?.id).filter((x): x is string => !!x);
    return this.fromPartial({
      kind: n.kind, role: n.role, phase: n.phase, title: n.title, screen: n.screen ?? null, screens: n.screens ?? (n.screen ? [n.screen] : []),
      group: n.group ?? null, area: n.area ?? null, place: n.place ?? 0, depends_on: depends, change: n.change ?? null, retry_of: n.retry_of ?? null, brief: { ...n.brief, key: n.key },
    });
  }

  /** From `requests`, `changes` or `backend`, which name only what they know. */
  async fromPartial(p: Partial<TaskRecord>): Promise<TaskRecord> {
    const at = this.now();
    const base: TaskRecord = {
      id: newId('tsk'), build: this.state.build().id, kind: 'fix', role: 'fixer', phase: this.state.build().phase, title: 'Repairing', screen: null, screens: [],
      group: null, area: null, status: 'pending', step: 'waiting', attempt: 0, priority: 3, place: 0, depends_on: [], lease: [], holds_lease: false, copy: null,
      files: [], model_ops: [], base_commit: null, seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0,
      disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null, change: null, brief: {}, outcome: null, created: at, updated: at,
    };
    const task = { ...base, ...p };
    task.brief = { key: task.id, ...p.brief };
    if (task.lease.length === 0) task.lease = [...this.roleOf(task.role).lease(task), ...((task.brief.extra_paths as string[] | undefined) ?? [])];
    await this.state.saveTask(task);
    return task;
  }

  /**
   * "Try again" is a new task that points to the old one (gap 11). One that was blocked had no fault of its own (a check could
   * not run, the builder broke): the new one goes on over its files, or they would be paid for twice.
   */
  async again(id: string): Promise<TaskRecord> {
    const old = this.state.task(id);
    const base = String(old.brief.key ?? old.id).split('~')[0]!;
    const n = this.state.tasks().filter((t) => String(t.brief.key ?? '').split('~')[0] === base).length + 1;
    const goesOn = old.status === 'blocked' && old.change === null && old.copy !== null && old.files.length + old.model_ops.length > 0;
    if (!['done', 'placeholder', 'failed', 'cancelled'].includes(old.status)) await this.patch(id, { status: 'cancelled', holds_lease: false, ...(goesOn ? { copy: null } : {}) });
    const { started_at: _s, strong: _t, blocked_by: _b, by_user: _u, unrun: _r, handovers: _h, give_up: _g, used_before: _ub, placeholder: _p, handover: _ho, backup: _bk, try3: _t3, replay: _rp, own: _o, kept: _k, last_tests: _lt, gate_saw: _gs, as_is: _ai, open_tests: _ot, not_run: _n, ...brief } = old.brief;
    return this.fromPartial({
      kind: old.kind, role: old.role, phase: later(old.phase, this.state.build().phase), title: old.title, screen: old.screen, screens: old.screens, group: old.group, area: old.area,
      place: old.place, depends_on: old.depends_on, lease: old.lease, change: old.change, retry_of: old.id,
      ...(goesOn ? { copy: old.copy, base_commit: old.base_commit, files: old.files, model_ops: old.model_ops, tries: old.tries, done_failures: old.done_failures } : {}),
      brief: { ...brief, key: `${base}~${n}`, ...(goesOn ? { let_go: true, handover: HANDED_ON, ...(old.brief.not_run && old.outcome?.kind === 'done' ? { hand_in: true } : {}) } : {}) }, // `let_go`: first it is looked up whether others wrote the same files since
    });
  }
}
