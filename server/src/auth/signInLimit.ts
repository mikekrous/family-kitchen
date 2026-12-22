// Limits sign-ins for the whole family together, because Apps Script never says who is calling.
// People already signed in are not affected.
import type { WriteDeps } from "../sheet/write";

const WINDOW_MS = 10 * 60_000;
const MAX_ATTEMPTS = 20;

/** Google's cache. It can forget early, which only allows a few more attempts. */
export interface AttemptStore {
  get(key: string): string | null;
  put(key: string, value: string, seconds: number): void;
}

/** Counts an attempt before Google is asked. The lock keeps the count right when many arrive at once. */
export function takeAttempt(store: AttemptStore, lock: Pick<WriteDeps, "withLock" | "now">): "OK" | "TOO_MANY" | "BUSY" {
  const key = `sign-in:${Math.floor(lock.now() / WINDOW_MS)}`;
  const used = () => Number(store.get(key) ?? 0);
  // Checked first without the lock, so a flood of attempts cannot hold up the family's saves.
  if (used() >= MAX_ATTEMPTS) return "TOO_MANY";
  return lock.withLock(() => {
    const count = used();
    if (count >= MAX_ATTEMPTS) return "TOO_MANY" as const;
    store.put(key, String(count + 1), (2 * WINDOW_MS) / 1000);
    return "OK" as const;
  }) ?? "BUSY";
}
