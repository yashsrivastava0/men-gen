/** The outside services as fakes (design 3.5). `sendFor` gives them to a handler; `deliver` hands over what was committed. */
import type { Clock } from '../clock';
import type { Faults } from '../faults';
import { randomKey } from '../ids';
import type { People } from '../people';
import type { Store, Tx } from '../store/contract';
import type { Generated, Later, Mode, Send } from '../types';
import { checkCode, code, codesSent } from './codes';
import { mail, sms } from './mail';
import type { Context } from './outbox';
import { payment, social } from './payments';
import { push } from './push';

export interface Services { sendFor(tx: Tx, now: string): Send; laterFor(tx: Tx, call: string, user: string): Later; deliver(): Promise<void> }
export function createServices(o: { generated: Generated; store: Store; people: People; faults: Faults; clock: Clock; mode?: Mode }): Services {
  const jobId = (call: string, key: string) => JSON.stringify([call, key]);
  return {
    sendFor(tx, now) {
      const c: Context = { tx, now, refused: (service) => o.faults.take(`send.${service}`) };
      return {
        mail: mail(c), sms: sms(c), push: push(c, o.generated, o.people), payment: payment(c), social: social(c),
        code: code(c, o.mode === 'test'), codesSent: codesSent(c), checkCode: checkCode(c),
        link: ({ path }) => { const key = randomKey(24); return { key, url: `${o.generated.app.scheme}://${path.replace(/^\//, '').replace(/\{\w+\}/, key)}` }; },
        async file(id) { const f = await tx.get('_files', id); return f ? { id: f.id, type: String(f.type), size: Number(f.size) } : null; },
      };
    },
    laterFor(tx, call, user) {
      const put = async (j: { key: string; at: string; job: string; values?: Record<string, unknown> }) => {
        const id = jobId(call, j.key), row = { due: j.at, call, job: j.job, user, values: j.values ?? {}, tries: 0, state: 'waiting' };
        if (await tx.get('_jobs', id)) await tx.change('_jobs', id, row); else await tx.add('_jobs', { id, ...row });
      };
      return Object.assign(put, { cancel: async (key: string) => { await tx.remove('_jobs', jobId(call, key)); } });
    },
    async deliver() {
      const { rows } = await o.store.read((tx) => tx.list('_outbox', { where: { state: 'waiting' } }));
      if (!rows.length) return;
      await o.store.write(async (tx) => { for (const m of rows) if (await tx.get('_outbox', m.id)) await tx.change('_outbox', m.id, { state: 'sent' }); });
    },
  };
}
