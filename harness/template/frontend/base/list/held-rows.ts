/**
 * Rows move up only one second after a touch removed one, and a touch on that spot does nothing until then: otherwise the
 * finger that is already on its way hits the next row (design 3.2, refresh rule 6). Timed by the runtime's clock.
 */
import { useEffect, useRef, useState } from 'react';
import { later } from '../runtime-link';
import { stillLeaving, withLeaving, type HeldRow, type Leaving } from './held';

export type { HeldRow };

export function useHeldRows<T>(items: readonly T[], keyOf: (item: T) => string, holdMs = 1000) {
  const [touchedKeys] = useState(() => new Set<string>());
  const [seen, setSeen] = useState(items);
  const [leaving, setLeaving] = useState<readonly Leaving<T>[]>([]);
  if (seen !== items) {
    setSeen(items);
    setLeaving(stillLeaving(seen, items, leaving, touchedKeys, keyOf));
  }

  const waits = useRef(new Map<string, () => void>());
  useEffect(() => {
    for (const { key } of leaving) {
      if (waits.current.has(key)) continue;
      waits.current.set(key, later(holdMs, () => {
        waits.current.delete(key);
        touchedKeys.delete(key);
        setLeaving((rows) => rows.filter((row) => row.key !== key));
      }));
    }
  }, [leaving, holdMs, touchedKeys]);
  useEffect(() => {
    const all = waits.current;
    return () => { for (const stop of all.values()) stop(); all.clear(); };
  }, []);

  return { rows: withLeaving(items, leaving, keyOf), touched: (key: string) => { touchedKeys.add(key); } };
}
