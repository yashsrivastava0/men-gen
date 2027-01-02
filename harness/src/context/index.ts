/** Builds what a worker reads: app text, role text, group message, task message (design 6.2). */
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import sharp from 'sharp';
import type { AppModel, BuildPaths, ContextBuilder, FaultRecord, HarnessConfig, Picture, RoleDefinition, RoleName, TaskRecord } from '../contracts/index.ts';
import { listFiles, sha256 } from '../core/index.ts';
import { anchorPicture } from './anchor.ts';
import { appBlock, audienceOf } from './app-block.ts';
import { BlockStore } from './blocks.ts';
import { groupBlock } from './group-block.ts';
import { forGallery, forKit } from './kit-task.ts';
import { concerns, handoverText, noteText } from './notes.ts';
import { recentLooks } from './recent-looks.ts';
import { callTester, prompt, roleBlock } from './role-block.ts';
import { forFixer, forScreen } from './screen-task.ts';
import { renderSheet } from './sheet/index.ts';
import { faultNote, taskBlock, type ScreenTests } from './task-block.ts';
import { forCalls } from './call-task.ts';
import { areaCalls, forTests } from './test-task.ts';
import { clean, tokensOf } from './text.ts';

export interface SkillText { name: string; text: string; /** the line by which a listed skill is chosen */ description?: string }
export interface ContextDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  skills: { load(name: string): Promise<SkillText> };
  roleOf(name: RoleName): RoleDefinition;
  /** what model_op accepts from this role, as text */
  opHelp?(role: RoleName): string;
  /** the tool list as sent, only to count its size */
  toolText?(role: RoleName): string;
  /** what the test writer of a screen is asked for: its tests and starting states (checks/checklist) */
  testsFor?(model: AppModel, screen: string): ScreenTests;
}

const WANTS_PICTURES = new Set<RoleName>(['art-director', 'kit', 'reviewer']);
const PICTURES_AT_START = 6;

/** every still picture intake takes as a reference; of a moving gif the first frame is seen */
const PICTURE_ENDINGS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
/** where intake keeps the frames of the owner's screen recordings (intake/inputs.ts) */
const FRAMES = 'recording-frames/';

/** The owner's reference pictures, made small before they enter a conversation (design 6.9), and what to say about them. */
async function references(deps: ContextDeps, role: RoleName): Promise<{ pictures: Picture[]; words: string }> {
  if (!WANTS_PICTURES.has(role)) return { pictures: [], words: '' };
  const side = deps.config.settings.pictures.max_side_px;
  // `assets/` holds what goes into the app, not what to learn from (design 2.1)
  const files = (await listFiles(deps.paths.inputs)).filter((f) => !f.startsWith('assets/') && PICTURE_ENDINGS.has(extname(f).toLowerCase())).sort();
  // up to half the places are kept for a recording, so that many screenshots do not crowd it out
  const frames = files.filter((f) => f.startsWith(FRAMES));
  const stills = files.filter((f) => !f.startsWith(FRAMES)).slice(0, PICTURES_AT_START - Math.min(frames.length, PICTURES_AT_START / 2));
  const shown = [...stills, ...frames].slice(0, PICTURES_AT_START);
  const filmed = shown.length - stills.length;
  const pictures = await Promise.all(shown.map(async (f) => {
    const small = await sharp(await readFile(join(deps.paths.inputs, f))).resize(side, side, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    return { mime: 'image/jpeg', base64: small.toString('base64') } satisfies Picture;
  }));
  const words = filmed ? `The last ${filmed} pictures are frames of a screen recording the owner gave, in time order. Read from one to the next what moves and how. All of them are in inputs/${FRAMES}.` : '';
  return { pictures, words };
}

const FAULT_PICTURES = 2;
/** The failing screens, as their fault reports kept them (design 7.17). */
async function failing(deps: ContextDeps, task: TaskRecord, faults: FaultRecord[]): Promise<Picture[]> {
  const named = (task.brief['faults'] as string[] | undefined) ?? [];
  const side = deps.config.settings.pictures.max_side_px;
  const out: Picture[] = [];
  for (const f of faults) {
    if (out.length === FAULT_PICTURES) break;
    if (!f.screen || !(named.includes(f.id) || (task.tries[f.id] !== undefined && f.status === 'open'))) continue;
    const small = await readFile(join(deps.paths.shots, f.screen, `${f.id}.png`))
      .then((bytes) => sharp(bytes).resize(side, side, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()).catch(() => null);
    if (small) out.push({ mime: 'image/jpeg', base64: small.toString('base64') });
  }
  return out;
}

export function createContext(deps: ContextDeps): ContextBuilder {
  const store = new BlockStore(deps.paths.state);
  return {
    async build(task, { appDir, model, notes, handover, faults, findings }) {
      const role = deps.roleOf(task.role);
      const thirdTry = task.brief['try3'] === true;
      const group = groupBlock(model, task);
      const audience = audienceOf(task);
      // inside a user's change the change copy moves without notes, so nothing older may be sent
      const pinned = task.change === null;
      const app = await store.keep(`${task.phase} app ${audience}`, await appBlock(model, appDir, clean(await prompt('house-rules')), audience), notes, pinned);
      const ofCalls = task.role === 'test-writer' && areaCalls(model, task).length > 0;
      const text = await store.keep(`${task.phase} role ${task.role}${ofCalls ? ' calls' : ''}${thirdTry ? ' try3' : ''}`, await (ofCalls ? callTester() : roleBlock(deps, role, thirdTry)), notes, pinned);
      const shared = await store.keep(`${task.phase} group ${task.role} ${group.key}`, group.text, notes, pinned);
      const since = Math.min(app.revision, text.revision, shared.revision);
      // a look the user asked for is theirs: nothing is refused then (gate/judge/still.ts)
      const least = task.brief['wish'] ? null : deps.config.settings.quality?.look_axes_min ?? null;
      const recent = task.role === 'art-director' ? await recentLooks(deps.paths.root, model.source.book_hash, least) : '';
      const named = [...(faults ?? []).map((f) => `${f.file ?? ''} ${f.message}`), ...(findings ?? []).filter((f) => JSON.stringify(task.brief['findings'] ?? '').includes(f.id)).map((f) => `${f.where ?? ''} ${f.note}`)].join(' ');
      const start = [...forTests(task, model), ...await forCalls(task, model, appDir), ...await forKit(task, appDir), ...await forGallery(task, appDir), ...await forScreen(deps, task, model, appDir), ...await forFixer(task, appDir, task.lease.length ? task.lease : role.lease(task), named)];
      const own = await taskBlock({
        start, task, role, model, appDir, paths: deps.paths, ...(deps.testsFor ? { testsFor: deps.testsFor } : {}),
        notes: notes.filter((n) => n.revision > since && (task.change !== null || concerns(n, task.role))).sort((a, b) => a.revision - b.revision), ...(handover ? { handover } : {}), ...(faults ? { faults } : {}), ...(findings ? { findings } : {}), ...(recent ? { recent } : {}),
      });
      const anchor = await anchorPicture(deps, task, model);
      const { pictures, words } = anchor ? { pictures: [anchor.picture], words: anchor.words } : await references(deps, task.role);
      const taskPictures = await failing(deps, task, faults ?? []);
      const together = words ? `${shared.text}\n\n${words}` : shared.text;
      const system = [app.text, text.text];
      const all = [deps.toolText?.(task.role) ?? '', ...system, together, own].join('');
      return { system, group: together, task: own, hash: sha256([...system, together].join('\u0000')), tokens: tokensOf(all, pictures.length + taskPictures.length), pictures, ...(taskPictures.length ? { taskPictures } : {}) };
    },
    sheet: (model, screen, reader) => renderSheet(model, screen, reader),
    noteText,
    concerns,
    faultNote: (task, faults, o) => faultNote(task, faults, o.appDir, deps.paths),
    handover: handoverText,
  };
}
