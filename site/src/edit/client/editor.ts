/**
 * Edit mode's text editing and the bar at the bottom of each page (markup in chrome.ts).
 */
import { busy, onFlush, track, type State } from './shared';

const bar = document.querySelector<HTMLElement>('[data-edit-bar]')!;
const statusText = bar.querySelector<HTMLElement>('[data-status]')!;
const dot = bar.querySelector<HTMLElement>('[data-dot]')!;
const publishBtn = bar.querySelector<HTMLButtonElement>('[data-publish]')!;
const previewBtn = bar.querySelector<HTMLButtonElement>('[data-preview]')!;

const setStatus = (text: string, state: State) => {
  statusText.textContent = text;
  dot.dataset.state = state;
};

// ─── Unpublished changes ───────────────────────────────────────────────────────────────
type SiteState = { state: 'idle' | 'running' | 'done' | 'failed'; error?: string };
let pendingCount = 0;
let site: SiteState | undefined; // only on the nucbox, where Publish also updates the live site
let siteTimer = 0;

async function refreshStatus(quiet = false) {
  const res = await fetch('/edit-api/status').catch(() => null);
  if (!res?.ok) return;
  const body = (await res.json()) as { count: number; site?: SiteState };
  const before = site?.state;
  pendingCount = body.count;
  site = body.site;
  const retry = !pendingCount && site?.state === 'failed';
  publishBtn.disabled = (!pendingCount && !retry) || site?.state === 'running';
  publishBtn.textContent = pendingCount ? `Publish ${pendingCount}` : retry ? 'Try again' : 'Publish';

  // While the live site is updating, check back every few seconds and say how it went.
  clearTimeout(siteTimer);
  if (site?.state === 'running') {
    setStatus('Updating the live site… (about a minute)', 'saving');
    siteTimer = window.setTimeout(() => refreshStatus(true), 4000);
    return;
  }
  if (before === 'running' && site?.state === 'done') return setStatus('The live site is up to date', 'saved');
  if (site?.state === 'failed' && (before === 'running' || !quiet)) {
    return setStatus('The live site couldn’t be updated. Your changes are safe; try again.', 'error');
  }
  if (!quiet) {
    setStatus(pendingCount ? `${pendingCount} ${pendingCount === 1 ? 'page has' : 'pages have'} unpublished changes` : 'Everything is published', pendingCount ? 'pending' : 'idle');
  }
}

// ─── Click-to-edit text ────────────────────────────────────────────────────────────────
const fields = [...document.querySelectorAll<HTMLElement>('[data-edit]')];
// plaintext-only: typing and pasting give plain text, never formatting or pasted HTML.
const probe = document.createElement('div');
probe.contentEditable = 'plaintext-only';
const plainTextOnly = probe.contentEditable === 'plaintext-only';

const saved = new Map<HTMLElement, string>();
/** Saves waiting for a pause in typing: field key → timer and element. */
const timers = new Map<string, { id: number; el: HTMLElement }>();

for (const el of fields) {
  el.contentEditable = plainTextOnly ? 'plaintext-only' : 'true';
  el.spellcheck = true;
  saved.set(el, el.textContent ?? '');
}
const sameField = (key: string) => fields.filter((f) => f.dataset.edit === key);

async function save(el: HTMLElement) {
  const key = el.dataset.edit!;
  const value = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (value === (saved.get(el) ?? '').replace(/\s+/g, ' ').trim()) return;
  const [doc, path] = key.split('|');
  setStatus('Saving…', 'saving');
  try {
    const res = await track(
      fetch('/edit-api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doc, path, value, kind: el.dataset.editKind ?? 'text' }),
      }),
    );
    const body = await res.json().catch(() => ({}));
    if (res.status === 401) location.href = `/login?next=${encodeURIComponent(location.pathname)}`;
    if (!res.ok) throw new Error(body.error ?? 'Couldn’t save.');
    for (const f of sameField(key)) {
      saved.set(f, value);
      f.classList.remove('edit-error');
    }
    setStatus('Draft saved', 'saved');
    refreshStatus(true);
  } catch (err) {
    el.classList.add('edit-error');
    setStatus(`Not saved: ${(err as Error).message}`, 'error');
  }
}

const cancelTimer = (key: string) => {
  clearTimeout(timers.get(key)?.id);
  timers.delete(key);
};
const scheduleSave = (el: HTMLElement) => {
  const key = el.dataset.edit!;
  cancelTimer(key);
  const id = window.setTimeout(() => {
    timers.delete(key);
    save(el);
  }, 800);
  timers.set(key, { id, el });
};
// Before the page reloads (after adding a list item, say), save whatever is still waiting.
onFlush(() => {
  for (const [key, { el }] of timers) {
    cancelTimer(key);
    save(el);
  }
});

document.addEventListener('input', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]');
  if (!el) return;
  // The same field can appear more than once (her name in the header and footer): keep them in step.
  for (const other of sameField(el.dataset.edit!)) if (other !== el) other.textContent = el.textContent;
  setStatus('Typing…', 'saving');
  scheduleSave(el);
});

document.addEventListener('focusout', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]');
  if (!el) return;
  cancelTimer(el.dataset.edit!);
  save(el);
});

document.addEventListener('keydown', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-edit]');
  if (!el) return;
  if (e.key === 'Enter') {
    // These are single lines: Enter means "done".
    e.preventDefault();
    el.blur();
  } else if (e.key === 'Escape') {
    // Escape undoes what was typed since the last save.
    const original = saved.get(el) ?? '';
    for (const f of sameField(el.dataset.edit!)) f.textContent = original;
    cancelTimer(el.dataset.edit!);
    el.blur();
    setStatus('Change undone', 'idle');
  }
});

// Browsers without plaintext-only: paste as plain text so formatting never sneaks in.
if (!plainTextOnly) {
  document.addEventListener('paste', (e) => {
    if (!(e.target as HTMLElement).closest('[data-edit]')) return;
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? '');
  });
}

// Text inside a link (a project title on a card, her name in the header) is for editing,
// so clicking it places the cursor instead of following the link. The rest of the card still works.
document.addEventListener(
  'click',
  (e) => {
    if (document.documentElement.classList.contains('edit-preview')) return;
    const el = (e.target as HTMLElement).closest('[data-edit]');
    if (el && el.closest('a')) e.preventDefault();
  },
  true,
);

// Don't lose typing by leaving the page mid-save.
window.addEventListener('beforeunload', (e) => {
  if (busy() || timers.size > 0) e.preventDefault();
});

// ─── Preview, publish, log out ─────────────────────────────────────────────────────────
previewBtn.addEventListener('click', () => {
  const on = document.documentElement.classList.toggle('edit-preview');
  previewBtn.setAttribute('aria-pressed', String(on));
  previewBtn.textContent = on ? 'Back to editing' : 'Preview';
  for (const el of fields) el.contentEditable = on ? 'false' : plainTextOnly ? 'plaintext-only' : 'true';
  document.dispatchEvent(new CustomEvent('edit:preview', { detail: { on } }));
});

publishBtn.addEventListener('click', async () => {
  const retry = !pendingCount && site?.state === 'failed';
  if (!pendingCount && !retry) return;
  if (retry && site?.error) console.warn('Last live-site update failed:', site.error);
  if (!retry && !confirm(`Publish your changes? ${pendingCount} ${pendingCount === 1 ? 'page' : 'pages'} will be updated.`)) return;
  publishBtn.disabled = true;
  setStatus('Publishing…', 'saving');
  const res = await fetch('/edit-api/publish', { method: 'POST' }).catch(() => null);
  const body = res ? await res.json().catch(() => ({})) : {};
  if (res?.ok) {
    // On the nucbox the live site now rebuilds (refreshStatus follows it); elsewhere it doesn't.
    setStatus('Published.', 'saved');
    refreshStatus(true);
  } else {
    // Usually something still empty that the live site needs; say exactly what.
    const failed: string[] = body.failed ?? [];
    setStatus(failed.length ? 'Some changes weren’t published' : (body.error ?? 'Couldn’t publish.'), 'error');
    if (failed.length) alert(`These still need something before they can go live:\n\n• ${failed.join('\n• ')}`);
    refreshStatus(true);
  }
});

bar.querySelector('[data-logout]')!.addEventListener('click', async () => {
  await fetch('/edit-api/logout', { method: 'POST' });
  location.href = '/login';
});

// The photo dialog reports through these, so all status shows in one place.
document.addEventListener('edit:status', (e) => {
  const { text, state } = (e as CustomEvent<{ text: string; state: State }>).detail;
  setStatus(text, state);
});
document.addEventListener('edit:changed', () => refreshStatus(true));

// ─── Back from a reload ────────────────────────────────────────────────────────────────
// After adding a list item the page reloads; put the cursor in the new item, text selected,
// so she can type over the placeholder straight away.
const focusKey = sessionStorage.getItem('edit:focus');
if (focusKey) {
  sessionStorage.removeItem('edit:focus');
  const target = fields.find((f) => f.dataset.edit === focusKey);
  if (target) {
    target.scrollIntoView({ block: 'center' });
    target.focus();
    getSelection()?.selectAllChildren(target);
  }
}

refreshStatus();
