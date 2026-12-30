/** Only this computer: the caller's address is ours, the name it used is ours, and no tunnel passed the request on. */
import type { Context, Next } from 'hono';

export async function onlyLocal(c: Context, next: Next): Promise<Response | void> {
  const address = (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress ?? '127.0.0.1';
  const host = new URL(c.req.url).hostname;
  const local = /^(::1|(::ffff:)?127\.)/.test(address) && /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(host) && !c.req.header('x-forwarded-for') && !c.req.header('forwarded');
  if (!local) return c.json({ ok: false, code: 'not_allowed', say: 'only from this computer' }, 403);
  await next();
}
