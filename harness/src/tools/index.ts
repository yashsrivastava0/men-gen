/** The tools a worker may call. One file for each tool; the path guard and the record of written files are in lib/ (design 5.3 to 5.6). */
import type { PluginHost, RoleDefinition, TaskRecord, ToolBox, ToolDefinition, ToolErrorCode, ToolName, ToolResult } from '../contracts/index.ts';
import { HarnessError, messageOf, redact, Seats, seatsFor } from '../core/index.ts';
import { ask_user } from './ask-user.ts';
import { bash } from './bash.ts';
import { cannot } from './cannot.ts';
import { check } from './check.ts';
import { done } from './done.ts';
import { edit } from './edit.ts';
import { find_image } from './find-image.ts';
import { glob } from './glob.ts';
import { grep } from './grep.ts';
import { checkArgs } from './lib/args.ts';
import { errorResult, ToolFail } from './lib/errors.ts';
import { beforeCall, logCall } from './lib/log.ts';
import { repairArgs } from './lib/repair.ts';
import { cleanText } from './lib/text.ts';
import type { Args, Session, ToolDeps, ToolSpec, WebSettings } from './lib/types.ts';
import { logs } from './logs.ts';
import { look } from './look.ts';
import { model_op } from './model-op.ts';
import { read } from './read.ts';
import { report } from './report.ts';
import { request } from './request.ts';
import { tap } from './tap.ts';
import { try_ } from './try.ts';
import { webTools } from './web.ts';
import { write } from './write.ts';

export type { SkillStore, ToolDeps, WebModel, WebSettings } from './lib/types.ts';
export type { WebNet } from './lib/web.ts';
export { createPictures } from './pictures.ts';

const TOOLS: Record<ToolName, ToolSpec | ((role: RoleDefinition) => ToolSpec)> = {
  read, grep, glob, edit, write, check, try: try_, look, request, find_image, model_op, done, cannot, bash, tap, logs, ask_user, report,
};

const KNOWN_CODES: ToolErrorCode[] = ['outside_lease', 'read_only', 'not_found', 'bad_args', 'too_large', 'timeout', 'busy', 'refused'];

function finish(s: Session, spec: ToolSpec, result: ToolResult): ToolResult {
  return { ...result, text: redact(spec.exact && !result.error ? result.text : cleanText(s, result.text)) };
}

function define(s: Session, spec: ToolSpec): ToolDefinition & { prepareArguments(input: unknown): Args } {
  const prepare = (input: unknown): Args => (spec.prepare && input && typeof input === 'object' ? spec.prepare({ ...(input as Args) }) : input as Args);
  return {
    name: spec.name, description: spec.description, parameters: spec.parameters, mode: spec.mode, timeoutMs: spec.timeoutMs,
    prepareArguments: (input) => repairArgs(spec.parameters, prepare(input)) as Args, // for a loop that checks arguments itself before it calls run
    async run(input, call) {
      const before = beforeCall(s);
      const answer = await (async (): Promise<ToolResult> => {
        try {
          call.signal.throwIfAborted();
          return finish(s, spec, await spec.run(checkArgs(spec.name, spec.parameters, prepare(input)), call, s));
        } catch (error) {
          if (error instanceof ToolFail) return finish(s, spec, errorResult(error.code, error.message));
          if (call.signal.aborted) return errorResult('timeout', 'the call was stopped before it ended. Nothing more will come from it.');
          const code = error instanceof HarnessError ? KNOWN_CODES.find((c) => c === error.code) : undefined;
          return finish(s, spec, errorResult(code ?? 'harness', `${messageOf(error)}. ${code ? 'Try another way.' : 'This is a fault of the build system, not yours. Go on another way.'}`));
        }
      })();
      logCall(s, spec.name, before, answer);
      return answer;
    },
  };
}

/** A plug-in's tool (src/plugins) answers for itself; here it gets its line of the build log, like every other. */
function logged(s: Session, tool: ToolDefinition): ToolDefinition {
  return {
    ...tool,
    async run(input, call) {
      const before = beforeCall(s);
      const answer = await tool.run(input, call);
      logCall(s, tool.name, before, answer);
      return answer;
    },
  };
}

export function createTools(deps: ToolDeps & { plugins?: Pick<PluginHost, 'toolsFor'> }): ToolBox {
  const seats = new Seats(seatsFor(deps.config.settings.checks.max, 2));
  const web = (deps.config.settings as { web?: WebSettings }).web;
  return {
    toolsFor(role: RoleDefinition, task: TaskRecord): ToolDefinition[] {
      if (!task.copy) throw new HarnessError('harness', `The task ${task.id} has no copy yet, so it can have no tools.`);
      const s: Session = {
        deps, role, seats, taskId: task.id, attempt: task.attempt, copy: task.copy.replace(/\/$/, ''),
        versions: new Map(), editMisses: new Map(), pictures: 0, lastPicture: null, lastElements: null, lastShot: null, cannotRefused: false, reported: [], webCalls: 0,
      };
      const own = role.tools.map((name) => {
        const spec = TOOLS[name];
        return define(s, typeof spec === 'function' ? spec(role) : spec);
      });
      // the fixer alone, and only when the settings turn it on (design 5.3, "Optional tools")
      const ours = role.name === 'fixer' && web?.enabled ? [...own, ...webTools(web).map((spec) => define(s, spec))] : own;
      // then those the settings give this role (`plugins:`), always in the same order
      return [...ours, ...(deps.plugins?.toolsFor(role.name) ?? []).map((tool) => logged(s, tool))];
    },
  };
}
