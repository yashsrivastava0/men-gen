/** The letters that fit the surface they lie on. A band, a coloured box or a pattern says it once; words and signs inside follow. */
import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { Tones } from '@theme';

const PAIRS: Partial<Record<keyof Tones, keyof Tones>> = {
  ground: 'onGround', card: 'onCard', main: 'onMain', second: 'onSecond', band: 'onBand', success: 'onSuccess', warning: 'onWarning', error: 'onError', disabled: 'onDisabled',
};
/** `main` -> `onMain`. A tone that is no surface (a line, letters) keeps the letters of the ground. */
export const lettersOn = (surface: keyof Tones): keyof Tones => PAIRS[surface] ?? 'onGround';

/** Tones that are made for the ground and for cards: on a coloured surface they would vanish, so they become its letters. */
const FOR_THE_GROUND: readonly (keyof Tones)[] = ['quiet', 'main', 'band', 'line', 'onGround', 'onCard', 'wrong', 'ground', 'card'];
export const toneOn = (tone: keyof Tones | undefined, letters: keyof Tones): keyof Tones =>
  !tone || (letters !== 'onGround' && letters !== 'onCard' && FOR_THE_GROUND.includes(tone)) ? letters : tone;

export const Letters = createContext<keyof Tones>('onGround');
export const useLetters = (): keyof Tones => useContext(Letters);
/** For a ready part with a ground of its own, wherever it lies: a field, a track. */
export const OnGround = ({ children }: { children: ReactNode }) => createElement(Letters.Provider, { value: 'onGround' }, children);

/** Room at the sides of the page, so that a line which scrolls sideways can run to the edge. 0 inside a box. */
export const SideRoom = createContext(0);
export const useSideRoom = (): number => useContext(SideRoom);
