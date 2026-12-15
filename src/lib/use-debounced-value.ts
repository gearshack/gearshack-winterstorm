import { useEffect, useState } from 'react';

/** Gibt `value` erst wieder aus, wenn es `delayMs` lang unverändert blieb (z. B. für die Suche beim Tippen). */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
