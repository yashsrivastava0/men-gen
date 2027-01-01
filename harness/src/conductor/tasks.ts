/** Makes task records and changes them. A change is always read, patched and saved without a wait in between. */
import type { Clock, RoleDefinition, RoleName, StateStore, TaskRecord } from '../contracts/index.ts';
import { contains, newId } from '../core/index.ts';
import { byKey, type NewTask, type View } from './decide/view.ts';

const KEPT = 'This work was written before and is still in your folders. It was not found wrong: the machine failed while it was checked or published. Do not write it again. Run `check`, correct only what it names, then call `done`.';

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
   * "Try again" is a new task that points to the old one (gap 11). Work that was blocked because a check did not run was
   * never judged wrong: the new task goes on in the old one's copy, instead of writing it all again.
   */
  async again(id: string): Promise<TaskRecord> {
    const old = this.state.task(id);
    const base = String(old.brief.key ?? old.id).split('~')[0]!;
    const n = this.state.tasks().filter((t) => String(t.brief.key ?? '').split('~')[0] === base).length + 1;
    const keeps = old.status === 'blocked' && old.brief.not_run === true && !old.brief.placeholder && old.copy !== null && !old.change && old.files.length + old.model_ops.length > 0;
    const mine = old.files.filter((f) => old.lease.some((l) => contains(l, f.path))); // a file outside its folders may be why it was refused
    if (!['done', 'placeholder', 'failed', 'cancelled'].includes(old.status)) await this.patch(id, { status: 'cancelled', holds_lease: false, ...(keeps ? { copy: null } : {}) });
    const { started_at: _s, strong: _t, blocked_by: _b, by_user: _u, unrun: _r, handovers: _h, give_up: _g, used_before: _ub, placeholder: _p, handover: _ho, backup: _bk, try3: _t3, replay: _rp, not_run: _nr, ...brief } = old.brief;
    return this.fromPartial({
      kind: old.kind, role: old.role, phase: this.state.build().phase === old.phase ? old.phase : this.state.build().phase, title: old.title, screen: old.screen, screens: old.screens, group: old.group, area: old.area,
      place: old.place, depends_on: old.depends_on, lease: old.lease, change: old.change, retry_of: old.id,
      ...(keeps ? { copy: old.copy, files: mine, model_ops: old.model_ops, base_commit: old.base_commit } : {}),
      // `let_go`: others may have published the same files meanwhile; the worker's start looks (`overtaken`)
      brief: { ...brief, key: `${base}~${n}`, ...(keeps ? { let_go: true, handover: KEPT } : {}) },
    });
  }
}
