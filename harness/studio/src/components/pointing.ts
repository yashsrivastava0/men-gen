/** "Point at something": the phone and the conversation share what is being pointed at. */
import { create } from 'zustand';
import type { Picked } from '../lib/preview.ts';

/** `where`: the file and line of what is pointed at, said beside it; not part of the wish. */
export const usePointing = create<{ pointing: boolean; picked: Picked | null; where: string | null }>(() => ({ pointing: false, picked: null, where: null }));
