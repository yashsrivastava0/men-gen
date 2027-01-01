/**
 * Run by the harness at the join: tsx runtime/server/store/pg/move-main.ts <store.json> <data folder> <migrations folder>
 * Prints one JSON line, the move report. Exit code 0 only when every row was read back the same.
 */
import { app } from '../../../../shared/generated/app';
import { shapeVersion, tables } from '../../../../shared/generated/tables';
import type { Dump, Store } from '../contract';
import { readStoreFile } from '../memory/file';
import { asThisVersion, isNewer, moveIntoPg, type MoveReport } from './move';
import { openPgStore } from './open';

async function main(): Promise<void> {
  const [file, folder, migrationsDir] = process.argv.slice(2);
  if (!file || !folder || !migrationsDir) throw new Error('needs three paths: store.json, the data folder, the migrations folder');
  const saved = readStoreFile(file);
  const store = await openPgStore({ tables, shapeVersion, appId: saved.app, appVersion: saved.version, folder, migrationsDir, url: process.env.MDE_DATABASE_URL ?? '' });
  try {
    const report = saved.app !== app.slug ? { ok: false, counts: {}, different: [], say: `The saved data belongs to the app "${saved.app}".` }
      : saved.shape < shapeVersion ? { ok: false, counts: {}, different: [], say: `The saved data has shape ${saved.shape}, the app has ${shapeVersion}. Start the app once on the saved file, then move.` }
      : isNewer(saved, shapeVersion, tables) ? await newer(saved.tables, store)
      : await moveIntoPg(saved.tables, store);
    console.log(JSON.stringify(report));
    process.exitCode = report.ok ? 0 : 1;
  } finally { await store.close(); }
}
async function newer(saved: Dump, store: Store): Promise<MoveReport> {
  const { rows, left } = asThisVersion(saved, tables);
  const report = await moveIntoPg(rows, store);
  return report.ok && left ? { ...report, say: `${report.say} ${left} values that a newer version added stay in the saved file.` } : report;
}

main().catch((error: unknown) => {
  console.log(JSON.stringify({ ok: false, counts: {}, different: [], say: error instanceof Error ? error.message : String(error) }));
  process.exitCode = 1;
});
