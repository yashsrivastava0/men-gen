/** The public list of '@runtime'. A name that is not here does not exist for a screen. */
import { runtime } from './the-runtime';
import { serverBase } from './state/device';

export { server, loadAgain, whenLoadAgain } from './client/server';
export type { Server, ServerCall } from './client/server';
export { useCall, useAction } from './client/hooks';
export type { Action, CallState } from './client/hooks';
export type { Outcome } from './client/action';
export { newMark } from './client/marks';
export { shared, useShared } from './state/shared';
export { session, signInEnded, atNextStart } from './state/session';
export { clock, partTimer, trackMotion } from './time/clock';
export { useInternet, useToday, awaySince } from './time/hooks';
export { log } from './log/log';

export * from './words';
export { go, openedFrom, useLeaveGuard } from './moving';
export { useStandInMode } from './moving/stand-in';
export { onMessage } from './messages';
export { phone } from './phone';
export type { Result } from '../contract';
export type { RouteValues } from '@generated/routes';

/** For runtime/shell only; the linter keeps screens away from these. */
export { sharedNow } from './state/shared';
export { me, signInAs } from './state/session';
export { sharedReady, startRuntime } from './the-runtime';
export { enterScreen, screenLeft } from './time/clock';
export { installSwitches, SWITCHES_ON } from './time/switches';
export { RuntimeProvider } from './provider';
export const serverAddress = (path: string): string => `${serverBase()}${path}`;
export const setInternet = (state: 'on' | 'off' | 'server_down'): void => runtime.internet.force(state);
