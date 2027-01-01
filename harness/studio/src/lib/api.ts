/** Every call to the harness. The page only reads, and presses the buttons of /api/act. */
import { QueryClient } from '@tanstack/react-query';
import type { BuildSnapshot, ChatMessage, IntakeReport, UserAction } from '../../../src/contracts/index.ts';
import type { StudioFaults, StudioFiles, StudioFileText, StudioRefusal } from '../../../src/studio/types.ts';

export type { BuildSnapshot, ChatMessage, IntakeReport, UserAction };
export type { StudioFault, StudioFile, StudioFiles, StudioFileText } from '../../../src/studio/types.ts';
export type Tile = BuildSnapshot['tiles'][number];
export type Change = BuildSnapshot['changes'][number];

/** GET /api/snapshot (src/web/index.ts). Tile `shot` is an address under /api/shot/. */
export interface Envelope {
  boot: string;
  seq: number;
  practice: boolean;
  intake: IntakeReport | null;
  chat: ChatMessage[];
  snapshot: BuildSnapshot;
}
/** GET /api/screen/:id (src/web/screen.ts) */
export interface ScreenDetail {
  screen: string;
  title: string;
  group: string;
  state: Tile['state'];
  shot: string | null;
  shots: { file: string; url: string; at: string }[];
  checklist: { item: string; text: string; state: string; message: string }[];
  faults: { id: string; check: string; message: string; status: string; attempts: number; expected: string | null; got: string | null }[];
  findings: { note: string; weight: string; status: string }[];
  task: { id: string; status: string; step: string; attempt: number; say: string } | null;
  sheet: { job: string; first_question: string; parts: { id: string; text: string }[]; actions: { id: string; text: string }[] } | null;
}
/** GET /api/diff/:version (src/web/diff.ts) */
export type VersionDiff =
  | { ok: true; version: string; from: string; files: { path: string; added: string; removed: string }[]; patch: string; cut: boolean }
  | { ok: false; say: string };
export type LogRow = { ts?: string; seq?: number; kind?: string; result?: string; phase?: string } & Record<string, unknown>;

export const queries = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 1000 } },
});

const token = document.querySelector('meta[name="harness-token"]')?.getAttribute('content') ?? '';

export class Refused extends Error {
  readonly status: number;
  constructor(status: number, say: string) {
    super(say);
    this.status = status;
  }
}

export async function getJson<T>(path: string): Promise<T> {
  const answer = await fetch(path);
  const body = (await answer.json().catch(() => null)) as T | StudioRefusal | null;
  if (!answer.ok || body === null) throw new Refused(answer.status, (body as StudioRefusal | null)?.say ?? 'The harness does not answer.');
  return body as T;
}

export const getFiles = () => getJson<StudioFiles>('/api/studio/files');
export const getFile = (path: string) => getJson<StudioFileText>(`/api/studio/file?path=${encodeURIComponent(path)}`);
/** the file and line of the app that draw a tapped element (src/web/element.ts) */
export const getElement = (screen: string, element: string) => getJson<{ file: string; line: number } | { file: null }>(`/api/element?screen=${encodeURIComponent(screen)}&element=${encodeURIComponent(element)}`);
export const getFaults = () => getJson<StudioFaults>('/api/studio/faults');
export const getScreen = (id: string) => getJson<ScreenDetail>(`/api/screen/${encodeURIComponent(id)}`);
export const getDiff = (version: string) => getJson<VersionDiff>(`/api/diff/${encodeURIComponent(version)}`);
export const getLogs = (q: Record<string, string>) => getJson<{ rows: LogRow[] }>(`/api/logs?${new URLSearchParams(q)}`);

/** One press, one action. The answer's sentence is shown by the caller (lib/live.ts `act`). */
export async function postAct(action: UserAction | Record<string, unknown>): Promise<{ ok: boolean; say: string }> {
  try {
    const answer = await fetch('/api/act', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-harness-token': token },
      body: JSON.stringify({ actionId: crypto.randomUUID(), action }),
    });
    return (await answer.json()) as { ok: boolean; say: string };
  } catch {
    return { ok: false, say: 'The harness does not answer. Is it still running?' };
  }
}
