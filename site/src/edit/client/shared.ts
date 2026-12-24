/**
 * Small helpers shared by edit mode's browser code (editor.ts, richtext.ts, lists.ts…).
 * Each module is loaded once, so everything here is shared between them.
 */

export type State = 'idle' | 'saving' | 'saved' | 'error' | 'pending';

/** Shows a message in the edit bar (editor.ts listens for this). */
export const status = (text: string, state: State) =>
  document.dispatchEvent(new CustomEvent('edit:status', { detail: { text, state } }));

/** Tells the edit bar to recount unpublished changes. */
export const changed = () => document.dispatchEvent(new CustomEvent('edit:changed'));

/** True while Preview is on: the page behaves exactly as visitors see it. */
export const previewing = () => document.documentElement.classList.contains('edit-preview');

/**
 * Sends JSON to the edit site's API and returns its answer. Throws with the API's own message
 * on failure; an expired login goes to the login page (and comes back here afterwards).
 */
export async function api<T = Record<string, unknown>>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) throw new Error('Couldn’t reach the edit site. Check your connection and try again.');
  if (res.status === 401) location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}

// ─── Saves in progress ───────────────────────────────────────────────────────────────────
// Changes that reload the page (adding a list item, say) first wait for typing to be saved.

let running = 0;
const waiting: (() => void)[] = [];
const flushers = new Set<() => void>();

/** Counts a save while it runs. */
export async function track<T>(work: Promise<T>): Promise<T> {
  running++;
  try {
    return await work;
  } finally {
    running--;
    if (running === 0) waiting.splice(0).forEach((resolve) => resolve());
  }
}

/** Registers a function that starts any save that's waiting for a pause in typing. */
export const onFlush = (flush: () => void) => flushers.add(flush);

/** Is anything waiting to be saved? (Used to warn before leaving the page.) */
export const busy = () => running > 0;

/** Saves everything now and resolves once nothing is still saving. */
export function whenIdle(): Promise<void> {
  (document.activeElement as HTMLElement | null)?.blur?.();
  flushers.forEach((flush) => flush());
  return running === 0 ? Promise.resolve() : new Promise((resolve) => waiting.push(resolve));
}

/** Reloads the page, then puts the cursor in the field with this key ("doc|path"). */
export function reloadAndFocus(key?: string) {
  if (key) sessionStorage.setItem('edit:focus', key);
  location.reload();
}
