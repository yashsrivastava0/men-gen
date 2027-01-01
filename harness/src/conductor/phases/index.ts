/** The phases in order (design 1.3). Phase 6 and the previews move on only when a person says so. */
import type { Phase } from '../../contracts/index.ts';
import type { PhaseDefinition } from './plan.ts';
import { phase0, phase1 } from './start.ts';
import { phase2a, phase2b } from './shared.ts';
import { phase3, phase4 } from './screens.ts';
import { phase5 } from './whole-app.ts';
import { phase6, phase7, preview1, preview2 } from './after.ts';

export const PHASE_LIST: readonly PhaseDefinition[] = [phase0, phase1, phase2a, phase2b, phase3, phase4, phase5, preview1, phase6, phase7, preview2];
export const phaseOf = (phase: Phase): PhaseDefinition => PHASE_LIST.find((p) => p.phase === phase)!;

export function nextPhase(phase: Phase): Phase | null {
  if (phase === 'preview1' || phase === '6') return '7'; // a preview1 that was not approved says `next: '6'` itself
  if (phase === 'preview2') return null;
  return PHASE_LIST[PHASE_LIST.findIndex((p) => p.phase === phase) + 1]?.phase ?? null;
}
