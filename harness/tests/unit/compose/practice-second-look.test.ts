/** The practice test writer's second state has to change what the screen shows, or TC-14 blames a sound screen. */
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeSkeleton } from '../../../scripts/skeleton.ts';
import { testWriter } from '../../../src/compose/practice/test-writer.ts';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { tempFolder } from '../../integration/books.ts';

const GYM = join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');

describe('the second state of a screen that shows one record', () => {
  it('opens another record: renaming the only member changes nothing such a page shows', async () => {
    const temp = await tempFolder('second-look');
    try {
      const { model } = await makeSkeleton(GYM, join(temp.dir, 'live'));
      // Class details, Booking confirmed, Booking details of the gym book
      for (const [screen, need] of [['SCR-003', 'class_id'], ['SCR-004', 'booking_id'], ['SCR-006', 'booking_id']] as const) {
        const files = testWriter(model, { screen, screens: [], area: null, change: null } as unknown as TaskRecord).files;
        const read = (name: string) => JSON.parse(files.find((f) => f.path === `tests/${screen}/states/${name}.json`)!.content);
        const [first, second] = [read('ready'), read('second')];
        expect(second.route.values[need]).not.toBe(first.route.values[need]);
      }
    } finally {
      await temp.remove();
    }
  }, 120_000);
});
