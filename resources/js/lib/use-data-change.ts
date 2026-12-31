import { useRef } from "react";

/**
 * Change detection for the 15s overview poll.
 *
 * Returns a token that starts at 0 on mount and increments only when `value`
 * actually changes afterwards. A component passes the token into `useGSAP` so
 * only changed numbers animate — never the untouched cells on a poll tick,
 * and never on the first render (arrival choreography owns that).
 */
export function useValueChange(key: string, value: string | number | null | undefined): number {
  const previous = useRef(new Map<string, string>());
  const counter = useRef(0);
  const serialized = value == null ? "" : String(value);

  if (previous.current.has(key) && previous.current.get(key) !== serialized) {
    counter.current += 1;
  }
  previous.current.set(key, serialized);

  return counter.current;
}

/**
 * Names of rows that appeared after the initial mount of a ledger.
 *
 * The first snapshot establishes the baseline without animating anything;
 * subsequent polls mark genuinely new units with `data-new-row`.
 */
export function useNewRows<T extends { name: string }>(rows: readonly T[]): ReadonlySet<string> {
  const seen = useRef<Set<string> | null>(null);
  const fresh = new Set<string>();

  for (const row of rows) {
    if (seen.current && !seen.current.has(row.name)) fresh.add(row.name);
  }
  seen.current = new Set(rows.map((row) => row.name));

  return fresh;
}
