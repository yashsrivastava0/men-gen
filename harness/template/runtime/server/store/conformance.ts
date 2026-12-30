/** The store contract as tests (design 3.6): both stores must pass every case. Tables: a move, its parents, tasks, boxes. */
import { afterEach, describe, expect, it } from 'vitest';
import type { FieldKind, TableField, TableSpec } from '../../contract';
import { isNotUnique, type Store, type StoreOptions } from './contract';

const f = (type: FieldKind, more: Partial<TableField> = {}): TableField => ({ type, required: false, many: false, choices: [], refersTo: '', ...more });
const t = (thing: string, fields: Record<string, TableField>, more: Partial<TableSpec> = {}): TableSpec => ({ thing, fields: { id: f('id', { required: true }), ...fields }, unique: [], onDelete: 'refuse', states: [], startState: '', ...more });
export const contractTables: Record<string, TableSpec> = {
  Move: t('Move', { city: f('text'), starter: f('reference', { refersTo: 'Parent' }), places: f('whole_number') }, { onDelete: 'delete-too' }),
  Parent: t('Parent', { name: f('text', { required: true }), move: f('reference', { refersTo: 'Move' }) }, { unique: [{ fields: ['name'] }], onDelete: 'clear' }),
  Task: t('Task', { move: f('reference', { refersTo: 'Move', required: true }), title: f('text', { required: true }), note: f('text'), doer: f('reference', { refersTo: 'Parent' }), tags: f('text', { many: true }), due_on: f('date'), done_at: f('moment'), at: f('time'), price: f('money'), state: f('choice', { choices: ['open', 'done'], required: true }) }, { states: ['open', 'done'], startState: 'open' }),
  Box: t('Box', { move: f('reference', { refersTo: 'Move', required: true }), number: f('whole_number', { required: true }), state: f('choice', { choices: ['packed', 'deleted'], required: true }) }, { unique: [{ fields: ['move', 'number'] }], states: ['packed', 'deleted'], startState: 'packed' }),
  Invitation: t('Invitation', { move: f('reference', { refersTo: 'Move', required: true }), state: f('choice', { choices: ['open', 'closed'], required: true }) }, { unique: [{ fields: ['move'], when: 'state=open' }], states: ['open', 'closed'], startState: 'open' }),
};
export type OpenStore = (options: Pick<StoreOptions, 'tables' | 'shapeVersion' | 'appId' | 'appVersion'>) => Promise<Store>;

export function storeContract(name: string, open: OpenStore): void {
  describe(`store contract: ${name}`, () => {
    let store: Store;
    const fresh = async (): Promise<Store> => {
      store = await open({ tables: contractTables, shapeVersion: 1, appId: 'contract', appVersion: 'v1' });
      await store.write(async (tx) => { await tx.add('Move', { id: 'm', city: 'Leipzig', places: 1 }); });
      return store;
    };
    const refused = async (code: string, work: Promise<unknown>) => expect(await work.then(() => 'saved', (e: { code?: string }) => e.code)).toBe(code);
    const task = (id: string, more: Record<string, unknown> = {}) => ({ id, move: 'm', title: id, ...more });
    afterEach(async () => { await store?.close(); });

    it('two people book the last place at the same moment: one yes, one full', async () => {
      const s = await fresh();
      const book = (id: string) => s.write(async (tx) => {
        const move = await tx.lock('Move', 'm');
        if ((await tx.count('Task', { move: 'm' })) >= Number(move!.places)) return 'full';
        await tx.add('Task', task(id));
        return 'yes';
      });
      expect((await Promise.all([book('a'), book('b')])).sort()).toEqual(['full', 'yes']);
    });
    it('the same key twice at once: one row', async () => {
      const s = await fresh();
      const send = () => s.write(async (tx) => { const old = await tx.get('_once', 'k'); if (old) return old.answer; await tx.add('_once', { id: 'k', answer: { n: 1 } }); return { n: 1 }; });
      const both = await Promise.all([send(), send().catch(send)]);
      expect(both).toEqual([{ n: 1 }, { n: 1 }]);
      expect(await s.read((tx) => tx.count('_once'))).toBe(1);
    });
    it('box numbers are never given twice, not after number 3 was deleted', async () => {
      const s = await fresh();
      const add = () => s.write(async (tx) => { await tx.lock('Move', 'm'); return tx.add('Box', { move: 'm', number: Number((await tx.max('Box', 'number', { move: 'm' })) ?? 0) + 1 }); });
      const boxes = [...(await Promise.all([add(), add()])), await add()];
      expect(boxes.map((b) => b.number).sort()).toEqual([1, 2, 3]);
      const third = boxes.find((b) => b.number === 3)!;
      await s.write((tx) => tx.change('Box', third.id, { state: 'deleted' }));
      expect((await add()).number).toBe(4);
    });
    it('"Anna" and " anna": one of them is refused, and "Änna" is another name', async () => {
      const s = await fresh();
      await s.write((tx) => tx.add('Parent', { id: 'a', name: 'Anna' }));
      await refused('not_unique', s.write((tx) => tx.add('Parent', { name: ' anna' })));
      await s.write((tx) => tx.add('Parent', { name: 'Änna' }));
      expect((await s.read((tx) => tx.find('Parent', { name: { same: 'ANNA' } })))?.id).toBe('a');
    });
    it('one open invitation for each move, any number of closed ones', async () => {
      const s = await fresh();
      await s.write(async (tx) => { await tx.add('Invitation', { move: 'm', state: 'closed' }); await tx.add('Invitation', { move: 'm', state: 'closed' }); await tx.add('Invitation', { id: 'i', move: 'm' }); });
      await refused('not_unique', s.write((tx) => tx.add('Invitation', { move: 'm' })));
      await s.write(async (tx) => { await tx.change('Invitation', 'i', { state: 'closed' }); await tx.add('Invitation', { move: 'm' }); });
    });
    it('delete then change is not_found, delete twice says it was gone', async () => {
      const s = await fresh();
      await s.write((tx) => tx.add('Task', task('x')));
      expect(await s.write((tx) => tx.remove('Task', 'x'))).toBe(true);
      expect(await s.write((tx) => tx.remove('Task', 'x'))).toBe(false);
      await refused('not_found', s.write((tx) => tx.change('Task', 'x', { note: 'n' })));
    });
    it('paging: 25 rows of the same second, rows added on the way, none lost, none twice', async () => {
      const s = await fresh();
      const add = (id: string) => s.write((tx) => tx.add('Task', task(id, { done_at: '2027-01-05T18:40:00Z' })));
      for (let i = 0; i < 25; i++) await add(`t${String(i).padStart(2, '0')}`);
      const seen: string[] = [];
      let after: string | null = null;
      do {
        const page: { rows: { id: string }[]; next: string | null } = await s.read((tx) => tx.list('Task', { order: ['-done_at'], limit: 10, after }));
        seen.push(...page.rows.map((r) => r.id));
        after = page.next;
        if (seen.length === 10) { await add('a-new'); await add('z-new'); }
      } while (after);
      expect(seen.filter((x) => x.startsWith('t')).length).toBe(25);
      expect(new Set(seen).size).toBe(seen.length);
      const first = await s.read((tx) => tx.list('Task', { order: ['title'], limit: 1 }));
      await refused('bad_cursor', s.read((tx) => tx.list('Task', { order: ['-title'], limit: 1, after: first.next })));
    });
    it('order: missing values last both ways, ties by ID', async () => {
      const s = await fresh();
      await s.write(async (tx) => { for (const [id, due_on] of [['b', '2027-01-02'], ['a', '2027-01-02'], ['c', null], ['d', '2027-01-01']] as const) await tx.add('Task', task(id, { due_on })); });
      const ids = async (order: string) => (await s.read((tx) => tx.list('Task', { order: [order] }))).rows.map((r) => r.id).join('');
      expect(await ids('due_on')).toBe('dabc');
      expect(await ids('-due_on')).toBe('abdc');
    });
    it('a failure after three writes leaves no row, no message, no job', async () => {
      const s = await fresh();
      await s.write(async (tx) => { await tx.add('Task', task('x')); await tx.add('_outbox', { id: 'o' }); await tx.add('_jobs', { id: 'j' }); throw new Error('no'); }).catch(() => {});
      expect(await s.read(async (tx) => [await tx.count('Task'), await tx.count('_outbox'), await tx.count('_jobs')])).toEqual([0, 0, 0]);
    });
    it('a caught "not unique" leaves the transaction usable', async () => {
      const s = await fresh();
      await s.write(async (tx) => {
        await tx.add('Parent', { name: 'Anna' });
        try { await tx.add('Parent', { name: 'anna' }); } catch (e) { if (!isNotUnique(e, 'name')) throw e; }
        await tx.add('Parent', { name: 'Ben' });
      });
      expect(await s.read((tx) => tx.count('Parent'))).toBe(2);
    });
    it('a patch: left out keeps, null takes away, "" is a value; a list is never null', async () => {
      const s = await fresh();
      await s.write((tx) => tx.add('Task', task('x', { note: 'n' })));
      const change = async (patch: object) => (await s.write((tx) => tx.change('Task', 'x', patch))).note;
      expect([await change({ title: 'y' }), await change({ note: '' }), await change({ note: null })]).toEqual(['n', '', null]);
      expect((await s.write((tx) => tx.change('Task', 'x', { tags: null as never }))).tags).toEqual([]);
    });
    it('dates and moments of zones -11 and +14 come back as the same text', async () => {
      const s = await fresh();
      const row = await s.write((tx) => tx.add('Task', task('x', { due_on: '2027-03-28', done_at: '2027-01-05T23:30:00.900-11:00', at: '18:40' })));
      expect([row.due_on, row.done_at, row.at]).toEqual(['2027-03-28', '2027-01-06T10:30:00Z', '18:40']);
      expect((await s.write((tx) => tx.change('Task', 'x', { done_at: '2027-01-06T08:00:00+14:00' }))).done_at).toBe('2027-01-05T18:00:00Z');
    });
    it('emoji and accents: length and order', async () => {
      const s = await fresh();
      const names = ['Zoë', '👩‍👧 Émile', 'emil', 'Émile', 'Zoe'];
      await s.write(async (tx) => { for (const name of names) await tx.add('Parent', { name }); });
      expect((await s.read((tx) => tx.list('Parent', { order: ['name'] }))).rows.map((r) => r.name)).toEqual(['emil', 'Émile', 'Zoe', 'Zoë', '👩‍👧 Émile']);
    });
    it('a returned row is a copy', async () => {
      const s = await fresh();
      const row = await s.write((tx) => tx.add('Task', task('x', { tags: ['a'] })));
      row.title = 'changed'; (row.tags as string[]).push('b');
      expect(await s.read((tx) => tx.get('Task', 'x'))).toMatchObject({ title: 'x', tags: ['a'] });
    });
    it('unknown fields, wrong types, unknown choices and missing values are refused', async () => {
      const s = await fresh();
      const add = (more: Record<string, unknown>) => s.write((tx) => tx.add('Task', { ...task('x'), ...more }));
      await refused('unknown_field', add({ colour: 'red' }));
      await refused('wrong_type', add({ price: 1.5 }));
      await refused('wrong_type', add({ due_on: '2027-02-30' }));
      await refused('unknown_choice', add({ state: 'lost' }));
      await refused('missing', add({ title: null }));
    });
    it('references are checked at commit, so two rows may point at each other', async () => {
      const s = await fresh();
      await s.write(async (tx) => { await tx.add('Parent', { id: 'p', name: 'P', move: 'm2' }); await tx.add('Move', { id: 'm2', starter: 'p' }); });
      await refused('reference', s.write((tx) => tx.add('Parent', { name: 'Q', move: 'nowhere' })));
      expect(await s.read((tx) => tx.count('Parent'))).toBe(1);
    });
    it('deleting: a move takes its tasks along and frees its parents; a removed parent is cleared', async () => {
      const s = await fresh();
      await s.write(async (tx) => { await tx.add('Parent', { id: 'p', name: 'P', move: 'm' }); await tx.add('Task', task('x', { doer: 'p' })); });
      await s.write((tx) => tx.remove('Parent', 'p'));
      expect((await s.read((tx) => tx.get('Task', 'x')))?.doer).toBe(null);
      await s.write((tx) => tx.remove('Move', 'm'));
      expect(await s.read((tx) => tx.count('Task'))).toBe(0);
    });
    it('reset replaces everything, and changes nothing when the new content is bad', async () => {
      const s = await fresh();
      await refused('reference', s.reset({ Task: [{ ...task('x'), move: 'nowhere' }] }));
      expect(await s.read((tx) => tx.count('Move'))).toBe(1);
      await s.reset({ Move: [{ id: 'n' }] });
      expect((await s.dump()).Move!.map((r) => r.id)).toEqual(['n']);
    });
  });
}
