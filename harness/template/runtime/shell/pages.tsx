/** Pages of the shell itself: the start, "not found" and the gallery of parts. */
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { firstPlace } from '../app/moving/gate-order';
import { jumpTo, nav } from '../app/moving/go';
import { useLook } from '../app/words/look';
import { ErrorFence, Plain } from './ErrorPage';
import { me, mode } from './seam';

const toStart = () => void jumpTo(firstPlace(nav, me.get()?.role ?? null), {}, { replace: true }, 'start');

/** `/`: opens the first place of the person, or the app's start. */
export function StartScreen() {
  useFocusEffect(useCallback(toStart, []));
  return <View style={{ flex: 1 }} />;
}

export function NotFoundScreen() {
  return <Plain testID="not_found" title="This page does not exist."
    buttons={[{ label: 'To the start', testID: 'not_found.start', run: toStart }]} />;
}

export interface GalleryPart { name: string; states: string[]; part: Record<string, unknown> }
type Shown = ComponentType<Record<string, unknown>>;

/**
 * Every component in every state it declares. A component file may export `examples`: state name -> props; what it
 * names beyond the declared states (busy, blocked, long words) is drawn too. Without one the part is drawn with `state` alone. In a production build the route answers "not found".
 */
export function kitGallery(parts: GalleryPart[], Around: ComponentType<{ children: ReactNode }> = ({ children }) => children): ComponentType {
  return function KitGallery() {
    const { colour } = useLook();
    if (mode !== 'preview' && mode !== 'test') return <NotFoundScreen />;
    return (
      <Around>
        <ScrollView testID="kit_gallery" style={{ backgroundColor: colour.ground ?? '#fff' }} contentContainerStyle={{ padding: 16, gap: 24 }}>
          {parts.map(({ name, states, part }) => {
            const Part = (part[name] ?? part.default) as Shown | undefined;
            const examples = (part.examples ?? {}) as Record<string, Record<string, unknown>>;
            return (
              <View key={name} testID={`kit.${name}`} style={{ gap: 12 }}>
                <Text style={{ fontWeight: '700', color: colour.text ?? '#111' }}>{name}</Text>
                {[...new Set([...(states.length ? states : ['normal']), ...Object.keys(examples)])].map((state) => (
                  <View key={state} testID={`kit.${name}:${state}`} style={{ gap: 4 }}>
                    <Text style={{ fontSize: 12, color: colour.text ?? '#111' }}>{state}</Text>
                    {Part ? <ErrorFence where={`kit.${name}:${state}`} canGoBack={false}><Part {...(examples[state] ?? { state })} /></ErrorFence>
                      : <Text testID={`kit.${name}.missing`}>{`${name} is not exported`}</Text>}
                  </View>
                ))}
              </View>
            );
          })}
        </ScrollView>
      </Around>
    );
  };
}
