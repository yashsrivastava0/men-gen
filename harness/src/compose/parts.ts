/** Makes every part once, in the order they need each other. Each part gets exactly what its own deps type asks for. */
import { join } from 'node:path';
import type {
  AppModelStore, BuildPaths, ChangeService, CheckService, Clock, ContextBuilder, Gate, Generators, HarnessConfig,
  IntakeItem, JobName, ModelPort, PictureService, PluginHost, Processes, RequestService, StateStore, ToolBox, TrialService, Workspace,
} from '../contracts/index.ts';
import { HARNESS_ROOT, currentVersions } from '../core/index.ts';
import { createAppModelStore, pickExamples, pickHardScreen, planGroups } from '../app-model/index.ts';
import { createBackend } from '../backend/index.ts';
import { createAdditions } from '../changes/addition/index.ts';
import { createChanges, createRequests, routeDone } from '../changes/index.ts';
import { createChecks } from '../checks/index.ts';
import { testsFor } from '../checks/checklist.ts';
import { createConductor } from '../conductor/index.ts';
import { Tasks } from '../conductor/tasks.ts';
import { createContext } from '../context/index.ts';
import { fence } from '../context/text.ts';
import { createGate } from '../gate/index.ts';
import { createGenerators } from '../generators/index.ts';
import { additionModels } from '../intake/addition.ts';
import { readBook } from '../intake/index.ts';
import { createModelPort, createPracticeModel, defaultPractice, type PracticeAnswers } from '../models/index.ts';
import { createPhone, type PhoneService } from '../phone/index.ts';
import { createPlugins } from '../plugins/index.ts';
import { roleOf } from '../roles/index.ts';
import { createRunner } from '../runner/index.ts';
import { createSkills } from '../skills/index.ts';
import { createState } from '../state/index.ts';
import { takeBuildSlot } from '../state/lock.ts';
import { createPictures, createTools } from '../tools/index.ts';
import { createTrials } from '../trial/index.ts';
import { createProcesses, createWorkspace } from '../workspace/index.ts';
import {
  endable, envWithFile, intakeOfBuild, lookProblemsOf, onBuildSlot, opHelpFor, opHelpLine, plainQuestionIds, rememberLock, startingPlugins, withExtraSkills,
  type BuildLock, type EndableConductor,
} from './adapters.ts';
import { backendPart } from './backend-join.ts';
import { trackRunner, type TrackedRunner } from './close.ts';
import { intakeWith } from './intake.ts';
import { late } from './late.ts';
import { practiceAnswers } from './practice/index.ts';

/** Who plays the workers when the build is not live. `true` or nothing: the answers of src/compose/practice. */
export type PracticeOptions = boolean | { answers: PracticeAnswers };

export interface PartsInput {
  config: HarnessConfig;
  paths: BuildPaths;
  env: Record<string, string | undefined>;
  clock: Clock;
  practice?: PracticeOptions | undefined;
  maxRunMicroUsd?: number | undefined;
  /** a line for the terminal that no event of the build carries; standard error when left out */
  tell?: ((line: string) => void) | undefined;
}

export interface Parts {
  config: HarnessConfig;
  paths: BuildPaths;
  state: StateStore;
  processes: Processes;
  workspace: Workspace;
  models: AppModelStore;
  generators: Generators;
  modelPort: ModelPort;
  context: ContextBuilder;
  runner: TrackedRunner;
  checks: CheckService;
  trials: TrialService;
  gate: Gate;
  requests: RequestService;
  changes: ChangeService;
  pictures: PictureService;
  toolbox: ToolBox;
  plugins: PluginHost;
  conductor: EndableConductor;
  phone: PhoneService;
  lock: BuildLock;
  probe(jobs: JobName[]): Promise<IntakeItem[]>;
}

export async function makeParts(o: PartsInput): Promise<Parts> {
  const { config, paths, clock } = o;
  const env = envWithFile(o.env);
  // two parts that are needed before they can be made
  const checksLater = late<CheckService>('checks');

  const lock = rememberLock(plainQuestionIds(await createState(paths, clock)));
  const { state } = lock;
  const processes = createProcesses(paths, { openWhereNoBox: !config.live });
  const workspace = createWorkspace(paths, state, processes);
  const models = createAppModelStore();
  const generators = createGenerators();
  const skills = createSkills(join(HARNESS_ROOT, 'skills'));
  const context = createContext({ paths, config, skills, roleOf: withExtraSkills(roleOf, config.settings.skills), opHelp: opHelpFor, testsFor });
  const answers = typeof o.practice === 'object' ? o.practice.answers : practiceAnswers({ paths, state });
  const modelPort = createModelPort({
    config, state, clock, env, ...(config.live ? {} : { practice: createPracticeModel(defaultPractice(answers)) }),
    ...(config.spend_file ? { spendFile: config.spend_file } : {}), ...(o.maxRunMicroUsd ? { maxRunMicroUsd: o.maxRunMicroUsd } : {}),
  });
  const runner = trackRunner(createRunner({ config, state, clock, modelPort }));
  const trials = createTrials({ paths, config, state, processes, workspace, checks: checksLater.part, clock, isStub: generators.isStub });
  const checks = checksLater.bind(createChecks({ paths, config, clock, processes, state, generators, models }));
  // a practice art director keeps the book's look: nobody chose a face, so there is none to hold apart from earlier apps
  const lookProblems = lookProblemsOf(paths, config.live ? config.settings.quality.look_axes_min : null);
  const gate = createGate({ paths, config, clock, state, workspace, processes, models, generators, checks, trials, lookProblems, ask: modelPort.ask });
  const forChanges = { paths, config, clock, state, workspace, processes, models, generators, modelPort, checks, trials, gate };
  const tables = createBackend({ processes, state });
  const requests = createRequests(forChanges);
  // a new piece of the book, added to the built app (design 2.13)
  const additions = createAdditions(forChanges, (folders) => {
    const { book_hash: bookHash, answers } = state.build();
    return additionModels({ book: join(paths.live, 'spec'), additions: folders, bookHash, answers, paths, config });
  });
  // on the database a change of the data needs its next migration, or it is held and never published
  const changes = createChanges({ ...forChanges, additions, plugins: { toolsFor: (role) => plugins.toolsFor(role) }, migrate: (model, dir, more) => tables.migrate(model, dir, more) });
  const doneGate = routeDone(gate, changes, state); // a task inside a user's change is judged on the change copy (design 4.10)
  const pictures = createPictures({ paths, config, clock, state, env });
  // MCP servers of the settings; started from the harness folder, so a path in `command` is read from there
  const tell = o.tell ?? ((line: string) => console.error(line));
  const plugins = createPlugins({
    plugins: config.settings.plugins ?? {}, env, cwd: HARNESS_ROOT, fence, maxSidePx: config.settings.pictures.max_side_px,
    warn: (plugin, say) => {
      state.log({ kind: 'process', result: 'did-not-run', what: 'plug-in', plugin, say });
      tell(say);
    },
  });
  const toolbox = createTools({
    paths, config, clock, state, workspace, processes, checks, trials, gate: doneGate, requests, models, generators, pictures,
    opHelp: opHelpLine, skills, modelPort, plugins,
  });
  const phone = createPhone({ paths, config, clock, state, processes });
  const backend = backendPart({
    paths, state, workspace, models, trials, gate, backend: tables,
    newTask: (part) => new Tasks(state, clock, roleOf).fromPartial(part),
  });
  // so a build begun with another builder or another book is not simply continued (design 4.14)
  const builtWith = async (bookDir: string) => ({ versions: await currentVersions(), bookHash: (await readBook(bookDir, config.settings.intake.file_max)).bookHash });
  // a build takes one of the computer's places (machine.builds_max); the other commands that lock a build do not
  const building = onBuildSlot(lock, () => takeBuildSlot(config.settings.machine.builds_max, clock));
  const conductor = endable(createConductor({
    builtWith, paths, config, clock, state: startingPlugins(building.state, plugins), workspace, processes, models, planGroups, pickExamples, pickHardScreen, generators,
    intake: intakeOfBuild(state, intakeWith(models.check)), modelPort, context, roleOf, toolbox, runner, checks, trials, gate: doneGate, requests, changes, backend,
  }), state, lock.held);
  return {
    config, paths, state, processes, workspace, models, generators, modelPort, context, runner, checks, trials, gate,
    requests, changes, pictures, toolbox, plugins, conductor, phone, lock: building, probe: (jobs) => modelPort.probe(jobs),
  };
}
