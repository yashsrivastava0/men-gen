/** Small bridges between what one part gives and what another part asks for. Each says why it is needed. */
import type { AppModel, BuildPaths, Conductor, IntakeInput, IntakeResult, ModelOpName, OpActor, PluginHost, RoleDefinition, RoleName, Settings, StateStore, TaskRecord } from '../contracts/index.ts';
import { opHelp, opHelpText } from '../app-model/index.ts';
import { tooAlike } from '../checks/look-variety.ts';
import { HARNESS_ROOT } from '../core/index.ts';
import { lookProblems } from '../generators/app/index.ts';
import { envFiles, readEnv, type Env } from '../config/env-file.ts';

/** The model port reads its keys from an env object; `loadConfig` reads the same files but says only which keys are set. */
export function envWithFile(env: Env): Env {
  return readEnv(envFiles(HARNESS_ROOT), env);
}

/**
 * The person's "--allow-unverified-hash" is not in the build record, and the conductor reads the book again.
 * A book whose exact hash was accepted when the build was made is accepted again; a changed book is not.
 */
export function intakeOfBuild(state: Pick<StateStore, 'hasBuild' | 'build'>, run: (input: IntakeInput) => Promise<IntakeResult>) {
  return async (input: IntakeInput): Promise<IntakeResult> => {
    const result = await run(input);
    if (result.report.result === 'ready' || !state.hasBuild()) return result; // a refused book may still come with a model
    const again = await run({ ...input, allowUnverifiedHash: true });
    return again.bookHash !== '' && again.bookHash === state.build().book_hash ? again : result;
  };
}

const PLAIN_ID = /^[A-Za-z0-9_-]+$/; // what the store takes as the ID of a record
const MARK = 'q-hex-';

/** The conductor names its questions "job:intake:1" or "task:tsk_…"; the store refuses the ":". Everybody still sees the conductor's ID. */
export function plainQuestionIds(state: StateStore): StateStore {
  const inside = (id: string) => (PLAIN_ID.test(id) ? id : MARK + Buffer.from(id, 'utf8').toString('hex'));
  const outside = (id: string) => (id.startsWith(MARK) ? Buffer.from(id.slice(MARK.length), 'hex').toString('utf8') : id);
  return {
    ...state,
    questions: () => state.questions().map((q) => ({ ...q, id: outside(q.id) })),
    saveQuestion: (q) => state.saveQuestion({ ...q, id: inside(q.id) }),
  };
}

export interface BuildLock { held(): boolean; release(): Promise<void> }

/**
 * The conductor takes the lock of the build folder and gives it back only when a build is stopped. A harness that closes
 * while the build waits for a person must give it back too, so the handle is remembered here.
 */
export function rememberLock(state: StateStore): BuildLock & { state: StateStore } {
  let held: { release(): Promise<void> } | null = null;
  return {
    state: { ...state, lock: async () => (held = await state.lock()) },
    held: () => held !== null,
    async release() {
      const mine = held;
      held = null;
      await mine?.release(); // giving it back twice does no harm
    },
  };
}

/**
 * A build also takes one of the computer's `machine.builds_max` places (design 4.1). The conductor's `lock` takes the build's
 * own lock and then a place; closing the harness gives both back.
 */
export function onBuildSlot(lock: BuildLock & { state: StateStore }, take: () => Promise<{ release(): Promise<void> }>): BuildLock & { state: StateStore } {
  let place: { release(): Promise<void> } | null = null;
  const release = async (): Promise<void> => {
    await lock.release();
    const mine = place;
    place = null;
    await mine?.release();
  };
  return {
    held: lock.held,
    release,
    state: {
      ...lock.state,
      async lock() {
        await lock.state.lock();
        try {
          place ??= await take();
        } catch (error) {
          await lock.release();
          throw error;
        }
        return { release };
      },
    },
  };
}

/**
 * The plug-ins start when a run takes the build's lock: after the lock, so a second harness on the same build starts none,
 * and before any worker, so a worker's tool list is complete from its first turn.
 */
export function startingPlugins(state: StateStore, plugins: Pick<PluginHost, 'start'>): StateStore {
  return {
    ...state,
    async lock() {
      const held = await state.lock();
      await plugins.start();
      return held;
    },
  };
}

/** `skills:` of the settings: what a role reads besides its own. Only the context is given this. */
export function withExtraSkills(roleOf: (name: RoleName) => RoleDefinition, extra: Settings['skills']): (name: RoleName) => RoleDefinition {
  return (name) => {
    const role = roleOf(name);
    return { ...role, skills: [...new Set([...role.skills, ...(extra?.[name] ?? [])])] };
  };
}

export interface EndableConductor extends Conductor { end(): Promise<void> }

/**
 * Two things the conductor leaves to its caller. Before `start` it refuses every action but "resume", yet the commands `wish` and
 * `restore` act on a build nobody runs: it is started first, which costs nothing while the build waits for a person.
 * And closing must first stop a build that still runs, so that nothing writes afterwards.
 */
export function endable(conductor: Conductor, state: Pick<StateStore, 'hasBuild' | 'build' | 'subscribe'>, holdsLock: () => boolean): EndableConductor {
  const runs = new Set<Promise<void>>();
  const start = (): Promise<void> => {
    const run = conductor.start();
    runs.add(run);
    return run.finally(() => runs.delete(run));
  };
  const works = () => state.hasBuild() && ['running', 'stopping'].includes(state.build().status);
  return {
    start,
    async act(action) {
      if (!holdsLock() && !runs.size && action.do !== 'resume' && state.hasBuild()) await start();
      return conductor.act(action);
    },
    snapshot: () => conductor.snapshot(),
    onlyChecks: () => conductor.onlyChecks(),
    async end() {
      if (!holdsLock() || !(runs.size || works())) return;
      await conductor.act({ do: 'stop' });
      await Promise.allSettled([...runs]);
      await new Promise<void>((resolve) => {
        const off = state.subscribe(() => { if (!works()) finish(); });
        const finish = () => { off(); resolve(); };
        if (!works()) finish();
      });
    },
  };
}

/** What `model_op` accepts from a role, as the role text prints it. Roles that change no model get nothing. */
export const opHelpFor = (role: RoleName): string => (opHelp.some((h) => h.who.includes(role as OpActor)) ? opHelpText(role as OpActor) : '');

/** One line on one operation, for the error a worker reads. */
export function opHelpLine(op: ModelOpName): string {
  const help = opHelp.find((h) => h.op === op);
  return help ? `${help.args.map((a) => a.name + (a.required ? '' : '?')).join(', ')}, why. Example: ${JSON.stringify(help.example)}` : '';
}

/** The gate wants every look fault as { id, at, why }; the generators give the contrast faults as { code, message, … }. */
export function lookProblemsOf(paths: Pick<BuildPaths, 'root'>, axesMin: number | null) {
  return (model: AppModel, task?: TaskRecord): { id: string; at: string; why: string }[] => [
    ...lookProblems(model.look).map((p) => ({ id: `look.${p.code}`, at: [p.front, p.back, p.mode].filter(Boolean).join(' / ') || 'look', why: p.message })),
    // design 7.20: unlike the apps built before, where the number is set. A look the user asked for is theirs.
    ...(task?.brief['wish'] ? [] : tooAlike(paths.root, model, axesMin)),
  ];
}
