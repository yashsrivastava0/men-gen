/** Run by the harness's `check` on a worker's demo rows. Prints one line of JSON: { problems: string[] }. */
import { app } from '@generated/app';
import { demoSets } from '@generated/demo';
import { shapeVersion, tables } from '@generated/tables';
import { extra } from '../../shared/demo';
import { demoProblems } from './demo-rows';
import type { Generated } from './types';

const problems = await demoProblems({ app, tables, shapeVersion, demoSets, extra } as unknown as Generated, new Date().toISOString())
  .catch((error: unknown) => [error instanceof Error ? error.message : String(error)]);
console.log(JSON.stringify({ problems }));
