/** Phase 5: journey tests, one check of the whole app, reviewers, repair, and the check again on what repair changed. */
import { openTests } from '../../core/index.ts';
import { byKey, FINAL, type View } from '../decide/view.ts';
import { empty, settled, verified, type PhaseDefinition } from './plan.ts';
import { screenOrder } from './screens.ts';

/** Findings that hurt become one fix task for each screen and round, at most `review.rounds`. */
export function reviewFixes(v: View): { screen: string; findings: string[] }[] {
  const open = v.findings.filter((f) => f.status === 'open' && f.weight !== 'taste' && v.model?.screens[f.screen]);
  const by = new Map<string, string[]>();
  for (const f of open) by.set(f.screen, [...(by.get(f.screen) ?? []), f.id]);
  return [...by].map(([screen, findings]) => ({ screen, findings }));
}

export const phase5: PhaseDefinition = {
  phase: '5', name: 'Whole app', says: 'Checking the whole app and fixing what I find.',
  plan: (v) => {
    const plan = empty();
    const screens = screenOrder(v);
    const journeys = Object.entries(v.model?.journeys ?? {});
    journeys.forEach(([id, j], i) => {
      const on = [...new Set(j.steps.map((s) => s.screen).filter((s) => screens.includes(s)))];
      plan.tasks.push({ key: `journey:${id}`, kind: 'journey-tests', role: 'test-writer', phase: '5', title: `Writing a test for "${j.name}"`, area: `journeys/${id}`, screens: on, place: i, brief: { journey: id } });
    });
    // screens that went in with tests of their own failing: the rest stands now, so the strong model takes them up once more
    for (const o of openTests(v.tasks, v.verifications)) {
      plan.tasks.push({ key: `open-tests:${o.screen}`, kind: 'fix', role: 'fixer', phase: '5', title: `Repairing ${o.title}`, screen: o.screen, group: v.model?.screens[o.screen]?.group ?? null, place: 10, brief: { faults: o.faults, left_open: true, strong: true, paths: [`frontend/screens/${o.screen}/`] } });
    }
    const journeysReady = journeys.every(([id]) => settled(v, `journey:${id}`));
    const fixing = v.tasks.some((t) => ['fix', 'shared-fix'].includes(t.kind) && !FINAL.has(t.status));
    const item = `whole:${v.run.head}`;
    const checked = verified(v, item);
    // the gate ends a task before it writes down the new commit: in between `head` is still the old one, and a check of it is for nothing
    const published = v.run.gateIdle && v.run.gateQueue === 0 && v.run.submitted.length === 0;
    if (journeysReady && !fixing && !checked && published) plan.jobs.push({ key: item, kind: 'verify', whole: true, screens, journeys: journeys.map(([id]) => id) });

    const everChecked = v.verifications.some((r) => r.item.startsWith('whole:'));
    const groups = Object.entries(v.model?.groups ?? {});
    if (everChecked) {
      groups.forEach(([id, g], i) => plan.tasks.push({ key: `review:${id}`, kind: 'review', role: 'reviewer', phase: '5', title: `Looking at ${g.name || id}`, group: id, screens: g.screens, place: 50 + i }));
      plan.tasks.push({ key: 'review:all', kind: 'review', role: 'reviewer', phase: '5', title: 'Looking at all screens side by side', screens, place: 90, after: groups.map(([id]) => `review:${id}`), brief: { side_by_side: true } });
    }
    const reviewed = everChecked && settled(v, 'review:all') && groups.every(([id]) => settled(v, `review:${id}`));
    if (reviewed) {
      for (const { screen, findings } of reviewFixes(v)) {
        for (let round = 1; round <= v.settings.review.rounds; round += 1) {
          const key = `review-fix:${screen}:${round}`;
          if (round > 1 && !settled(v, `review-fix:${screen}:${round - 1}`)) break;
          if (byKey(v, key) && FINAL.has(byKey(v, key)!.status)) continue;
          plan.tasks.push({ key, kind: 'fix', role: 'fixer', phase: '5', title: `Improving ${v.model!.screens[screen]!.title}`, screen, group: v.model!.screens[screen]!.group, place: 60, brief: { findings, paths: [`frontend/screens/${screen}/`] } });
          break;
        }
      }
    }
    plan.done = reviewed && checked && !fixing;
    return plan;
  },
};
