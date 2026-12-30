/** "Point at something": the phone and the conversation share what is being pointed at. */
import { create } from 'zustand';
import type { Picked } from '../lib/preview.ts';

export const usePointing = create<{ pointing: boolean; picked: Picked | null }>(() => ({ pointing: false, picked: null }));
