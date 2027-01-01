/** The way out of this machine: where the environment names a proxy, every real request goes through it. */
import http from 'node:http';

const HERE = ['localhost', '127.0.0.1', '::1'];
let on = false;

/** Node uses the proxy of the environment only when it is told to; without it a call leaves directly and is refused. */
export function useProxy(env: NodeJS.ProcessEnv = process.env): boolean {
  if (on) return true;
  const named = ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'].some((name) => env[name]);
  if (!named || typeof http.setGlobalProxyFromEnv !== 'function') return false; // an older Node 24 needs NODE_USE_ENV_PROXY=1
  // the app's server and the preview are on this machine, whatever the environment says
  const direct = [...new Set([...(env['NO_PROXY'] ?? env['no_proxy'] ?? '').split(',').map((n) => n.trim()).filter(Boolean), ...HERE])].join(',');
  http.setGlobalProxyFromEnv({ ...env, NO_PROXY: direct, no_proxy: direct });
  return (on = true);
}
