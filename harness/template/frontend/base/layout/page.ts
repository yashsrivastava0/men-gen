/** What a screen gives to the parts that lie on it, and what the shell gives to a screen. */
import { createContext, useContext, type ReactNode } from 'react';

/** The drawing of this main place for its coloured top: the kit's TopArt, given by the shell. */
export const PageArt = createContext<ReactNode>(null);
export const usePageArt = (): ReactNode => useContext(PageArt);

/** A list that scrolls itself says that it has left its start, so the top of the page can fold away; `spare`: how far it can scroll. */
export const PageScroll = createContext<((offset: number, spare: number) => void) | null>(null);
export const usePageScroll = (): ((offset: number, spare: number) => void) | null => useContext(PageScroll);
