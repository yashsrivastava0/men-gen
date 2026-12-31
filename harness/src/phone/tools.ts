/** Which phone tools this computer has. Nothing is installed; what is missing is said in plain words (design 8.4). */
import { existsSync } from 'node:fs';
import type { Processes } from '../contracts/index.ts';

export const PHONE_TOOLS = ['xcode', 'simulator', 'android', 'java', 'maestro', 'eas'] as const;
export type PhoneTool = (typeof PHONE_TOOLS)[number];
export interface ToolState { tool: PhoneTool; found: boolean; say: string }

const ASK: Record<PhoneTool, { cmd: string[]; good: RegExp; missing: string }> = {
  xcode: { cmd: ['xcodebuild', '-version'], good: /^Xcode \d/m, missing: 'Xcode is not installed, so no iPhone app can be built here.' },
  simulator: { cmd: ['xcrun', 'simctl', 'list', 'devices', 'available'], good: /\([0-9A-F-]{36}\)/, missing: 'There is no iPhone simulator.' },
  android: { cmd: ['adb', 'version'], good: /Android Debug Bridge/, missing: 'The Android SDK is not installed, so no Android app can be built here.' },
  java: { cmd: ['java', '-version'], good: /version "\d+/, missing: 'Java is not installed; the Android build needs it.' },
  maestro: { cmd: ['maestro', '--version'], good: /\d+\.\d+/, missing: 'Maestro is not installed, so no phone test can run.' },
  eas: { cmd: ['eas', '--version'], good: /eas-cli/, missing: 'The Expo build tool (EAS) is not installed.' },
};

export async function findTools(processes: Processes, cwd: string): Promise<ToolState[]> {
  return Promise.all(PHONE_TOOLS.map(async (tool) => {
    const { cmd, good, missing } = ASK[tool];
    const r = await processes.run(cmd, { cwd, timeoutMs: 20_000 }).catch(() => null); // a missing program is an answer
    const line = `${r?.stdout ?? ''}\n${r?.stderr ?? ''}`;
    const found = r !== null && r.code === 0 && good.test(line);
    // Installed but not chosen looks the same as not installed, and the cure is another one.
    const unselected = !found && tool === 'xcode' && /active developer directory/.test(line) && existsSync('/Applications/Xcode.app');
    return { tool, found, say: found ? (line.trim().split('\n')[0] ?? tool) : unselected ? 'Xcode is installed but not selected. Run: sudo xcode-select -s /Applications/Xcode.app' : missing };
  }));
}
