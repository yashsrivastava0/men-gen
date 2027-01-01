/** The memory store (design 3.7): tables in memory, one writer at a time, a file after every commit and before the answer. */
import { AsyncLocalStorage } from 'node:async_hooks';
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { TableSpec } from '../../../contract';
import { checkValues, compareRows, inChoices, makeCursor, matches, newRow, orderOf, readCursor, referencesOf, removeWithRules, specOf, uniqueKeys, unknownIn, visible } from '../checks';
import type { Change, Dump, ListOptions, Read, Row, Store, StoreOptions, Tx } from '../contract';
import { StoreError, systemTables } from '../contract';
import { loadStoreFile, lockFolder, saveStoreFile } from './file';

type Content = Map<string, Map<string, Row>>;
type Tables = Record<string, TableSpec>;

export async function openMemoryStore(options: StoreOptions): Promise<Store> {
  const tables: Tables = { ...options.tables, ...systemTables };
  const say = options.say ?? (() => {});
  const unlock = options.folder ? lockFolder(options.folder) : () => {};
  const inside = new AsyncLocalStorage<boolean>();
  let content: Content = empty(tables);
  let saved = content;
  let generation = 0; // rises when a save failed and unsaved commits were taken back
  let queue: Promise<unknown> = Promise.resolve();
  let running: Promise<void> | null = null;
  let waiting: Promise<void> | null = null;

  const saveNow = async (shape = options.shapeVersion): Promise<void> => {
    if (!options.folder) return;
    const now = content, meta = now.get('_meta')?.get('meta'), dump = toDump(now);
    const head = { app: options.appId, shape, version: options.appVersion, data: String(meta?.data ?? ''), clock_offset_ms: Number(meta?.clock_offset_ms ?? 0), unknown: unknownIn(tables, dump) };
    try { await saveStoreFile(options.folder, head, dump, options.flush ?? true); saved = now; }
    catch (error) { content = saved; generation++; throw error; }
  };
  /** Commits that happen while a save runs share the next one. */
  const save = (): Promise<void> => {
    if (waiting) return waiting;
    const mine = (running ?? Promise.resolve()).catch(() => {}).then(() => { waiting = null; running = saveNow(); return running; });
    waiting = mine;
    return mine;
  };
  const oneAtATime = <R>(fn: () => Promise<R>): Promise<R> => {
    if (inside.getStore()) throw new StoreError('inside_write', 'a write cannot start inside a write. Use the `tx` you have');
    const run = queue.then(() => inside.run(true, fn));
    queue = run.catch(() => {});
    return run;
  };

  const store: Store = {
    kind: 'memory',
    read: async (fn) => fn(reader(tables, content)),
    async write(fn, { watch } = {}) {
      const done = await oneAtATime(async () => {
        const start = generation;
        const work: Content = new Map(content); // copy on write: a table is copied when it is first changed
        const changes: Change[] = [];
        const result = await fn(writer(tables, work, content, (c) => { changes.push(c); watch?.(c); }));
        checkCommit(tables, work, changes);
        if (generation !== start) throw new Error('the data could not be saved, nothing was changed');
        if (changes.length) content = work;
        return { result, changed: changes.length > 0 };
      });
      if (done.changed) await save();
      return done.result;
    },
    dump: async () => structuredClone(toDump(content)),
    async reset(rows) {
      await oneAtATime(async () => { content = fromDump(tables, rows, true, new Set(unknownIn(tables, toDump(content)))); });
      await save();
    },
    async close() { await queue; await (waiting ?? running)?.catch(() => {}); unlock(); },
  };

  try {
    const file = options.folder ? loadStoreFile(options.folder, say) : null;
    if (file) {
      if (file.app !== options.appId) throw new StoreError('bad_file', `${options.folder} holds the data of the app "${file.app}". Give this app its own folder`);
      let rows = file.tables;
      const steps = (options.upgrades ?? []).filter((u) => u.to > file.shape && u.to <= options.shapeVersion).sort((a, b) => a.to - b.to);
      const held = new Set(file.unknown);
      if (file.shape < options.shapeVersion) {
        const from = join(options.folder, 'store.json');
        if (existsSync(from)) copyFileSync(from, join(options.folder, `store.shape-${file.shape}.json`));
        const before = structuredClone(rows);
        for (const step of steps) rows = (await step.up(rows)) ?? rows;
        checkStranded(tables, before, rows, new Set([...held, ...steps.flatMap((s) => s.leaves ?? [])]), options.shapeVersion);
      }
      const unknownThings = Object.keys(rows).filter((t) => !tables[t]);
      content = fromDump(tables, rows, file.shape < options.shapeVersion, new Set([...held, ...unknownThings]));
      saved = content;
      if (file.shape < options.shapeVersion) await save();
      // gone back: noted at once, while the file still says it is a newer one's, so a later upgrade knows what was its
      else if (file.shape > options.shapeVersion) await saveNow(file.shape);
    }
    return store;
  } catch (error) { unlock(); throw error; }
}

const empty = (tables: Tables): Content => new Map(Object.keys(tables).map((t) => [t, new Map()]));
const toDump = (content: Content): Dump => Object.fromEntries([...content].map(([t, rows]) => [t, [...rows.values()]]));

/**
 * A thing this version no longer has keeps its rows in the file: it was removed, or a newer version has it. Rows are
 * stranded, and the upgrade is faulty, when the steps worked on them and left them there, or when a thing that is new
 * here takes their fields and does not have them: a rename nobody moved the rows for. `known`: left behind already, or
 * said by a step.
 */
function checkStranded(tables: Tables, before: Dump, after: Dump, known: Set<string>, shape: number): void {
  // empty values that an older step adds to every row are no work on them
  const bare = (rows: Row[] = []) => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null && !(Array.isArray(v) && !v.length))));
  for (const [thing, list] of Object.entries(after)) {
    if (tables[thing] || !list.length || known.has(thing)) continue;
    const fields = [...new Set(list.flatMap((r) => Object.keys(r)))].filter((f) => f !== 'id');
    const heir = Object.keys(tables).find((t) => !t.startsWith('_') && !Object.hasOwn(before, t) && fields.length
      && fields.every((f) => Object.hasOwn(tables[t]!.fields, f)) && list.some((r) => !after[t]?.some((n) => n.id === r.id)));
    const why = !isDeepStrictEqual(bare(before[thing]), bare(list)) ? 'an upgrade step worked on them' : heir ? `${heir} looks like its new name` : '';
    if (why) throw new StoreError('unknown_thing', `rows of ${thing} would not be shown (${list.length}): this version has no ${thing}, and ${why}. Move them in shared/upgrades/${shape}.ts, or, if they are meant to stay behind, give that step leaves: ['${thing}']`, thing);
  }
}

/**
 * `carried`: what the file holds that this version does not know and that stays as it is: rows of things without a table,
 * and choices of a newer version. Without `strict` every such row stays.
 */
function fromDump(tables: Tables, rows: Dump, strict: boolean, carried: Set<string>): Content {
  const content = empty(tables);
  const changes: Change[] = [];
  for (const [thing, list] of Object.entries(rows)) {
    if (!tables[thing] && (!strict || carried.has(thing))) { content.set(thing, new Map(list.map((r) => [r.id, r]))); continue; }
    const spec = specOf(tables, thing), into = content.get(thing)!, seen = new Set<string>();
    for (const given of list) {
      const known = Object.fromEntries(Object.entries(given).filter(([k]) => !strict || k in spec.fields || thing.startsWith('_')));
      // a carried choice is checked as a stand-in and stays as it was
      const stand = strict ? inChoices(spec, known, carried, true).row : known;
      const asWas = Object.fromEntries(Object.entries(known).filter(([k, v]) => stand[k] !== v));
      const row = strict ? { ...given, ...newRow(spec, stand), ...asWas } as Row : given;
      for (const u of strict ? uniqueKeys(spec, row) : []) {
        if (seen.has(`${u.rule}${u.key}`)) throw new StoreError('not_unique', `another ${thing} has the same ${u.fields.join(' and ')} as ${row.id}`, thing, u.fields);
        seen.add(`${u.rule}${u.key}`);
      }
      if (into.has(row.id)) throw new StoreError('not_unique', `${thing} ${row.id} is there twice`, thing, ['id']);
      into.set(row.id, row);
      changes.push({ thing, id: row.id, before: null, after: row });
    }
  }
  if (strict) checkCommit(tables, content, changes);
  return content;
}

/** References are looked at when everything is written, because two rows may point at each other (design 3.6, rule 5). */
function checkCommit(tables: Tables, content: Content, changes: Change[]): void {
  const gone = new Set<string>();
  for (const { thing, id, after } of changes) {
    const now = content.get(thing)?.get(id);
    if (!now) { if (!after) gone.add(`${thing}/${id}`); continue; }
    for (const ref of referencesOf(tables[thing]!, now)) {
      if (!content.get(ref.to)?.has(ref.id)) throw new StoreError('reference', `${thing} ${id} points with "${ref.field}" at ${ref.to} ${ref.id}, which does not exist`, thing, [ref.field]);
    }
  }
  if (!gone.size) return;
  for (const [thing, spec] of Object.entries(tables)) for (const row of content.get(thing)!.values()) for (const ref of referencesOf(spec, row)) {
    if (gone.has(`${ref.to}/${ref.id}`)) throw new StoreError('still_used', `${ref.to} ${ref.id} cannot go: ${thing} ${row.id} still points at it with "${ref.field}"`, ref.to, [ref.field]);
  }
}

function reader(tables: Tables, content: Content): Read {
  const rowsOf = (thing: string) => { specOf(tables, thing); return content.get(thing)!; };
  const filtered = (thing: string, where: object = {}) => [...rowsOf(thing).values()].filter((r) => matches(tables[thing]!, r, where as Record<string, unknown>));
  return {
    async get(thing, id) { const row = id ? rowsOf(thing).get(id) : undefined; return row ? visible(tables[thing]!, row) : null; },
    async find(thing, where) { const row = filtered(thing, where).sort((a, b) => compareRows(orderOf(tables[thing]!), a, b))[0]; return row ? visible(tables[thing]!, row) : null; },
    async list(thing, options: ListOptions<Row> = {}) {
      const spec = specOf(tables, thing), parts = orderOf(spec, options.order), after = readCursor(thing, options);
      let rows = filtered(thing, options.where).sort((a, b) => compareRows(parts, a, b));
      if (after) rows = rows.filter((r) => compareRows(parts, r, after) > 0);
      const page = options.limit ? rows.slice(0, options.limit) : rows;
      const last = page.at(-1);
      return { rows: page.map((r) => visible(spec, r)), next: last && page.length < rows.length ? makeCursor(thing, options, parts, last) : null };
    },
    async count(thing, where) { return filtered(thing, where).length; },
    async max(thing, field, where) {
      const parts = orderOf(specOf(tables, thing), [`-${field}`]);
      const top = filtered(thing, where).filter((r) => (r[field] ?? null) !== null).sort((a, b) => compareRows(parts, a, b))[0];
      return (top ? structuredClone(top[field]) : null) as never;
    },
  };
}

function writer(tables: Tables, work: Content, base: Content, changed: (c: Change) => void): Tx {
  const own = (thing: string) => {
    specOf(tables, thing);
    if (work.get(thing) === base.get(thing)) work.set(thing, new Map(base.get(thing)));
    return work.get(thing)!;
  };
  const put = (thing: string, row: Row) => {
    const spec = tables[thing]!, keys = uniqueKeys(spec, row);
    if (keys.length) for (const other of work.get(thing)!.values()) {
      if (other.id === row.id) continue;
      const clash = keys.find((k) => uniqueKeys(spec, other).some((o) => o.rule === k.rule && o.key === k.key));
      if (clash) throw new StoreError('not_unique', `another ${thing} has the same ${clash.fields.join(' and ')}`, thing, clash.fields);
    }
    own(thing).set(row.id, row);
  };
  const read = reader(tables, work);
  const tx: Tx = {
    ...read,
    lock: read.get, // one writer at a time: nobody else can change it
    async add(thing, values) {
      const spec = specOf(tables, thing), row = newRow(spec, values);
      if (work.get(thing)!.has(row.id)) throw new StoreError('not_unique', `${thing} ${row.id} is already there`, thing, ['id']);
      put(thing, row);
      changed({ thing, id: row.id, before: null, after: visible(spec, row) });
      return visible(spec, row);
    },
    async change(thing, id, patch) {
      const spec = specOf(tables, thing), before = work.get(thing)!.get(id);
      if (!before) throw new StoreError('not_found', `there is no ${thing} ${id}`, thing, ['id']);
      const good = checkValues(spec, patch);
      if (good.id !== undefined && good.id !== id) throw new StoreError('wrong_type', `the ID of a ${thing} never changes`, thing, ['id']);
      const row = { ...before, ...good } as Row;
      put(thing, row);
      changed({ thing, id, before: visible(spec, before), after: visible(spec, row) });
      return visible(spec, row);
    },
    remove: (thing, id) => removeWithRules(tables, tx, thing, id, async () => {
      const before = work.get(thing)!.get(id);
      if (!before) return false;
      own(thing).delete(id);
      changed({ thing, id, before: visible(tables[thing]!, before), after: null });
      return true;
    }),
  };
  return tx;
}
