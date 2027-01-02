/** What a look holds besides the runtime's `LookSpec`: depth, button shape, page movement and letter details. */
import type { LookSpec } from '../../runtime/contract';

/** how raised things are told apart: by tone only, a thin line, soft or strong shadows, a solid offset shadow, a glow */
export type Elevation = 'flat' | 'line' | 'soft' | 'lifted' | 'hard' | 'glow';
/** how a new screen and its content arrive */
export type PageMotion = 'slide' | 'rise' | 'fade' | 'zoom';

/** a drawn pattern on a colour; PatternSurface of the base draws them */
export type PatternKind = 'checks' | 'stripes' | 'tiles' | 'dots' | 'grid' | 'waves' | 'rays';

export type LookFont = LookSpec['fonts'][string] & {
  /** letter spacing as a share of the size: -0.02 pulls a large title together */
  tracking?: number;
  /** written in capitals */
  caps?: boolean;
};

export type AppLook = Omit<LookSpec, 'fonts'> & {
  fonts: Record<string, LookFont>;
  elevation: Elevation;
  /** corner of buttons and chips; 999 is a pill */
  buttonCorner: number;
  transition: PageMotion;
  /** the top of every main place */
  top: { band: boolean; pattern: PatternKind | null; strength: number; round: boolean };
  /** the ready bar of the main places */
  bar: { floating: boolean; mark: 'line' | 'pill' };
};
