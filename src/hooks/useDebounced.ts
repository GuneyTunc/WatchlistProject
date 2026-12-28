import { useEffect, useState } from 'react';

export const SEARCH_DEBOUNCE_MS = 350;

export function useDebounced<T>(value: T, delay = SEARCH_DEBOUNCE_MS): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return v;
}
