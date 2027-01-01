/** `useCall` and `useAction`: the React side of the answers and of a press. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useIsFocused } from 'expo-router';
import { calls } from '@generated/calls';
import type { CallSpec } from '../../contract';
import { runtime } from '../the-runtime';
import { useAppOpen, useInternet } from '../time/hooks';
import type { Outcome } from './action';
import type { CallView } from './answers';
import type { Values } from './call';
import { lockName } from './lock';
import { shouldAskAgain } from './polling';
import { nameOf, type ServerCall } from './server';
import { stable } from './stable';

const specs = calls as Record<string, CallSpec>;
export interface CallState<Out> extends Omit<CallView, 'value'> { value: Out | null; again(): Promise<void> }

export function useCall<In, Out, Err extends string>(call: ServerCall<In, Out, Err>, values?: In): CallState<Out> {
  const name = nameOf(call);
  const text = stable(values ?? {});
  const given = useMemo(() => JSON.parse(text) as Values, [text]);
  const watch = useCallback((w: () => void) => runtime.answers.watch(name, given, w), [name, given]);
  const look = useCallback(() => runtime.answers.view(name, given), [name, given]);
  const view = useSyncExternalStore(watch, look, look);
  // Not the user: an app without a sign-in has none, and its first screen would wait for ever after other data was loaded.
  const life = useSyncExternalStore(watch, runtime.answers.life, runtime.answers.life);
  const focused = useIsFocused();
  const appOpen = useAppOpen();
  const online = useInternet();
  const spec = specs[name];
  const live = spec ? shouldAskAgain({ live: spec.live, refreshMs: spec.refreshMs, focused, appOpen, online }) : false;

  useEffect(() => { void runtime.answers.read(name, given); }, [name, given, life]);
  const was = useRef(online);
  useEffect(() => {
    if (online && !was.current) void runtime.answers.read(name, given, 'refresh');
    was.current = online;
  }, [online, name, given]);
  useEffect(() => (live && spec ? runtime.clock.every(spec.refreshMs, () => { void runtime.answers.read(name, given, 'refresh'); }) : undefined), [live, spec, name, given]);

  const again = useCallback(() => runtime.answers.read(name, given, 'press'), [name, given]);
  return { ...view, value: view.value as Out | null, again };
}

export interface ActionOptions<Out> { id: string; about?: string | null; onDone?: (value: Out, outcome: Outcome) => void }
export interface Action<In> { run(values?: In): Promise<Outcome | null>; busy: boolean; outcome: Outcome | null; clear(): void }

export function useAction<In, Out, Err extends string>(call: ServerCall<In, Out, Err>, o: ActionOptions<Out>): Action<In> {
  const { id, about = null } = o;
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Read through a subscription: the React Compiler would keep the first answer of a plain read for ever.
  const isBusy = () => runtime.locks.busy(lockName(id, about));
  const busy = useSyncExternalStore(runtime.locks.subscribe, isBusy, isBusy);
  const there = useRef(true);
  useEffect(() => { there.current = true; return () => { there.current = false; }; }, []);
  const spec = specs[nameOf(call)];
  // The function of the screen as it was at the press: it runs even when the screen is gone.
  const run = (values?: In) => {
    if (!spec) return Promise.resolve(null);
    return runtime.action({
      spec, id, about, values: (values ?? {}) as Values, onDone: o.onDone as ((value: never, outcome: Outcome) => void) | undefined,
      changed(_busy, end) { if (there.current) setOutcome(end); }, // a sentence shows only if the screen is still there
    });
  };
  return { run, busy, outcome: outcome && outcome.about === about ? outcome : null, clear: () => setOutcome(null) };
}
