/** Free space on the disk that holds the build. */
import { statfs } from 'node:fs/promises';
import { dirname } from 'node:path';

export async function freeDiskGb(path: string): Promise<number> {
  for (let at = path; ; at = dirname(at)) {
    const disk = await statfs(at).catch((error: unknown) => {
      if (at === dirname(at)) throw error;
      return null; // the folder is not made yet: ask its parent
    });
    if (disk) return (disk.bavail * disk.bsize) / 1e9;
  }
}
