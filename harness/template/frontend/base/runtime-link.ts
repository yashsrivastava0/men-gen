/**
 * The one place where the ready parts touch the runtime. If the runtime names something differently, fix it here only.
 */
import { announce, go, partTimer, phone, say, serverAddress, trackMotion, useAskRequest, useInternet, useShownMessages, useToasts } from '@runtime';
import type { AskRequest, ShownMessage } from '@runtime';

export type { AskRequest, ShownMessage };

/** Runs `job` after `ms` of the app clock; returns how to call it off. Not `clock.after`: that ends with the page in front, and a list under another page would keep a row for ever that is gone. */
export const later = (ms: number, job: () => void): (() => void) => partTimer(ms, job);
/** One page back, or to the page this one falls back to. */
export const goBack = (): void => { (go as unknown as { back(): void }).back(); };
/** Says a change to a screen reader. */
export const tell = (text: string): void => announce(text);
/** Tells the runtime that something moves; call the answer when it stands still. */
export const moving = (what: string): (() => void) => trackMotion(what);
/** One short, light tap of the phone; nothing on the web. */
export const lightTap = (): void => { void phone.haptics.tap(); };
export const useHasInternet = (): boolean => useInternet();
/** A path of the app's server with its address in front; on the web the page is the server, so nothing is added. */
export const onServer = (path: string): string => serverAddress(path);
export const useAsked = (): AskRequest | null => useAskRequest();
export const useShown = (): ShownMessage[] => useShownMessages();
/** The last text for a screen reader; the web has no announcement of its own, so the toast host holds it. */
export const useSpoken = (): { n: number; text: string } => useToasts().spoken;
/** The book's sentence with this ID; '' when nobody wrote it (the runtime logs that). The ID is known only while running. */
export const bookSentence = (id: string, values: Record<string, unknown>): string => (say as unknown as (key: string, values: Record<string, unknown>) => string)(id, values);
