/** Finds the person behind a demo user ID and their role, from the app's own tables. Nothing here knows an app. */
import type { TableSpec } from '../contract';
import type { Read, Row } from './store/contract';
import type { Generated } from './types';

const plain = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const COMMON = ['user', 'person', 'member', 'account', 'profile', 'people'];

export interface People { find(tx: Read, id: string): Promise<{ thing: string; row: Row; role: string } | null>; all(tx: Read): Promise<{ id: string; name: string; role: string; thing: string }[]> }

export function createPeople(g: Pick<Generated, 'tables' | 'calls' | 'navigation'>): People {
  const roles = [...new Set([...Object.values(g.calls).flatMap((c) => c.roles), ...Object.keys(g.navigation?.places ?? {})])];
  const roleOf = (text: string) => roles.find((r) => plain(r) === plain(text)) ?? '';
  const roleField = (t: TableSpec) => Object.entries(t.fields).find(([, f]) => f.type === 'choice' && !f.many && f.choices.length > 0 && f.choices.some(roleOf) && f.choices.filter(roleOf).length >= Math.min(2, roles.length))?.[0];
  const all = Object.values(g.tables);
  const withRole = all.filter((t) => roleOf(t.thing));
  const byName = all.filter((t) => COMMON.includes(plain(t.thing)));
  const byField = all.filter((t) => roleField(t) && ('name' in t.fields || 'email' in t.fields));
  const byShape = all.filter((t) => 'name' in t.fields && Object.keys(t.fields).some((f) => /e?mail|phone_number/.test(f)));
  const things = withRole.length ? withRole : byName.length ? byName : byField.length ? byField : byShape;
  const role = (t: TableSpec, row: Row) => roleOf(t.thing) || roleOf(String(row[roleField(t) ?? ''] ?? '')) || (roles.length === 1 ? roles[0]! : '');
  return {
    async find(tx, id) {
      for (const t of id ? things : []) { const row = await tx.get(t.thing, id); if (row) return { thing: t.thing, row, role: role(t, row) }; }
      return null;
    },
    async all(tx) {
      const lists = await Promise.all(things.map(async (t) => (await tx.list(t.thing)).rows.map((row) => ({ id: row.id, name: String(row.name ?? row.email ?? row.id), role: role(t, row), thing: t.thing }))));
      return lists.flat();
    },
  };
}
