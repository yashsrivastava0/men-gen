/**
 * What Studio's own read-only routes answer. The page imports these types, so both sides agree.
 * Every route answers `StudioRefusal` when it will not or cannot.
 */

/** One file of builds/<app>/live. `path` uses `/` and is relative to live. */
export interface StudioFile {
  path: string;
  size: number;
  /** milliseconds since 1970 */
  mtime: number;
}

/** GET /api/studio/files */
export interface StudioFiles {
  /** false while live/ does not exist yet */
  live: boolean;
  files: StudioFile[];
  /** true when there are more files than are listed */
  truncated: boolean;
}

/** GET /api/studio/file?path=<relative path>. The text has passed the redaction. */
export interface StudioFileText {
  path: string;
  size: number;
  mtime: number;
  text: string;
}

export interface StudioRefusal {
  ok: false;
  say: string;
}

/** One fault of the build, with the fault file the gate wrote for it. */
export interface StudioFault {
  id: string;
  screen: string | null;
  check: string;
  file: string | null;
  message: string;
  status: 'open' | 'fixed' | 'unfixed' | 'dropped';
  attempts: number;
  expected: string | null;
  got: string | null;
  at: string;
  /** logs/faults/<id>.md, redacted and cut to a sane length; null when none was written */
  report: string | null;
}

/** GET /api/studio/faults: newest first */
export interface StudioFaults {
  faults: StudioFault[];
}
