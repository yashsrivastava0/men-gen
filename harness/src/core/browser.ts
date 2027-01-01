/**
 * The Chromium of this computer. Playwright looks only for the one build it was made with, and its download can be
 * forbidden or forgotten while a good browser is there. So: the one `MDE_CHROMIUM` names, Playwright's own, another
 * build Playwright installed (the newest), a browser of the system.
 */
import { accessSync, constants, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const SYSTEM = [
  '/opt/pw-browsers/chromium', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
];
const PROGRAMS = ['chrome-headless-shell', 'headless_shell', 'chrome', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'Chromium.app/Contents/MacOS/Chromium'];

const runs = (path: string): boolean => {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
};
const names = (folder: string): string[] => {
  try {
    return readdirSync(folder);
  } catch {
    return []; // not there
  }
};

/** `wanted`: where Playwright expects its own (`chromium.executablePath()`). Null: there is none on this computer. */
export function findBrowser(wanted: string, env: NodeJS.ProcessEnv = process.env, system: string[] = SYSTEM): string | null {
  const named = env['MDE_CHROMIUM'];
  if (named) return runs(named) ? named : null; // named by a person: another one would be a surprise
  const own = Number(/chromium-(\d+)/.exec(wanted)?.[1] ?? 0);
  // a folder named for the browsers stands for the usual ones, as it does for Playwright itself
  const chosen = env['PLAYWRIGHT_BROWSERS_PATH'] ?? '';
  const folders = chosen.startsWith('/') ? [chosen] : [join(homedir(), 'Library/Caches/ms-playwright'), join(homedir(), '.cache/ms-playwright')];
  const installed = folders.flatMap((folder) => names(folder).flatMap((name) => {
    const made = /^chromium(_headless_shell)?-(\d+)$/.exec(name);
    return made ? [{ folder: join(folder, name), small: Boolean(made[1]), build: Number(made[2]) }] : [];
  }));
  // its own build first, then the newest; of one build the small browser without windows
  installed.sort((a, b) => Number(b.build === own) - Number(a.build === own) || b.build - a.build || Number(b.small) - Number(a.small));
  const found = installed.flatMap((i) => names(i.folder).flatMap((sub) => PROGRAMS.map((program) => join(i.folder, sub, program))));
  return [...found, wanted, ...system].find(runs) ?? null;
}
