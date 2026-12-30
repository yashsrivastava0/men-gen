/** A list that grows at the bottom: it stays at the newest line unless the person has scrolled up. */
import { type UIEvent, useLayoutEffect, useRef } from 'react';

export function useStickToBottom<T extends HTMLElement>(content: unknown) {
  const ref = useRef<T>(null);
  const atEnd = useRef(true);
  useLayoutEffect(() => {
    if (atEnd.current && ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [content]);
  const onScroll = (e: UIEvent<T>) => {
    const box = e.currentTarget;
    atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  };
  return { ref, onScroll };
}
