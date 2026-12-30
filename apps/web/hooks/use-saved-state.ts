import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from "react";
import { useAuth } from "@/contexts/auth-context";

/**
 * What this tab has set. Read before local storage, so another open tab never
 * changes this one's list, and filters still work when storage is blocked.
 */
const current = new Map<string, string | null>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function read(key: string) {
  const known = current.get(key);
  if (known !== undefined) return known;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(key);
  } catch {
    // Storage is blocked: start from the default.
  }
  current.set(key, saved);
  return saved;
}

function write(key: string, value: string | null) {
  current.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage is blocked or full: it still lasts until the page is closed.
  }
  for (const listener of listeners) listener();
}

function parse<T>(raw: string | null, initial: T, allowed?: readonly T[]): T {
  if (raw === null) return initial;
  try {
    const value = JSON.parse(raw) as T;
    if (allowed && !allowed.includes(value)) return initial;
    if (Array.isArray(initial) !== Array.isArray(value)) return initial;
    return value;
  } catch {
    return initial;
  }
}

/**
 * `useState` for a list's filters and sorting that stays in this browser's
 * local storage, separately for each user and company. Don't save search text:
 * a forgotten search would look like missing records.
 *
 * `initial` and `allowed` must keep their identity between renders. A saved
 * value outside `allowed` is ignored.
 */
export function useSavedState<T>(
  name: string,
  initial: T,
  allowed?: readonly T[],
): [T, Dispatch<SetStateAction<T>>] {
  const { user, activeCompany } = useAuth();
  const key = `stuttgart:list:${user?.uid ?? ""}:${activeCompany}:${name}`;
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const value = useMemo(
    () => parse(raw, initial, allowed),
    [raw, initial, allowed],
  );
  const setValue = useCallback(
    (next: SetStateAction<T>) => {
      const value =
        typeof next === "function"
          ? (next as (previous: T) => T)(parse(read(key), initial, allowed))
          : next;
      const text = JSON.stringify(value);
      // The default isn't stored, so changing it later reaches everyone.
      write(key, text === JSON.stringify(initial) ? null : text);
    },
    [key, initial, allowed],
  );
  return [value, setValue];
}

/** The same for an optional date, e.g. a "From" filter. */
export function useSavedDate(
  name: string,
): [Date | undefined, (date: Date | undefined) => void] {
  const [saved, setSaved] = useSavedState<string | null>(name, null);
  const date = useMemo(() => {
    const parsed = saved ? new Date(saved) : undefined;
    return parsed && !Number.isNaN(parsed.getTime()) ? parsed : undefined;
  }, [saved]);
  const setDate = useCallback(
    (next: Date | undefined) => setSaved(next ? next.toISOString() : null),
    [setSaved],
  );
  return [date, setDate];
}
