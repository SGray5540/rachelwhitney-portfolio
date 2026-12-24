/**
 * Lists in edit mode (résumé entries, materials, team, gallery photos…).
 *
 * Each list (data-list) gets an "+ Add …" button. Pointing at an item (data-list-item), or
 * tapping into its text on a phone, shows small controls: move up, move down, add below,
 * half/full width (gallery photos), remove. Changes are saved to the draft, then the page
 * reloads to show them, with the cursor in the new item's text when one was added.
 */
import { api, changed, previewing, reloadAndFocus, status, whenIdle } from './shared';

const tools = document.querySelector<HTMLElement>('[data-list-tools]')!;
const lists = [...document.querySelectorAll<HTMLElement>('[data-list]')];

/** The items of a list, in page order (not those of lists nested inside it). */
const itemsOf = (list: HTMLElement) =>
  [...list.querySelectorAll<HTMLElement>('[data-list-item]')].filter((item) => item.closest('[data-list]') === list);

const listOf = (item: HTMLElement) => item.parentElement!.closest<HTMLElement>('[data-list]')!;

let busy = false;

/** Sends one change to the server, then reloads to show it. */
async function change(list: HTMLElement, op: string, index?: number, to?: number) {
  if (busy) return;
  busy = true;
  const [doc, path] = list.dataset.list!.split('|');
  try {
    await whenIdle(); // anything still being typed is saved first
    status('Saving…', 'saving');
    const { focus } = await api<{ focus?: string }>('/edit-api/list', { doc, path, op, index, to });
    changed();
    reloadAndFocus(focus ? `${doc}|${focus}` : undefined);
  } catch (err) {
    status((err as Error).message, 'error');
    busy = false;
  }
}

// ─── "+ Add" buttons ─────────────────────────────────────────────────────────────────────

for (const list of lists) {
  // Lists inside another list's items (an entry's lines, a section's entries) get their
  // "+ Add" button only while empty; otherwise the "+" on an item adds one below it,
  // which keeps the page from filling up with buttons.
  if (list.parentElement?.closest('[data-list-item]') && itemsOf(list).length > 0) continue;
  const noun = list.dataset.listNoun ?? 'item';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'edit-list-add edit-only';
  button.textContent = `+ Add ${noun}`;
  button.addEventListener('click', () => {
    const [doc, path] = list.dataset.list!.split('|');
    // Gallery photos start in the photo dialog: a photo is needed before the item exists.
    if (list.dataset.listAdd === 'photo') {
      document.dispatchEvent(new CustomEvent('edit:add-photo', { detail: { doc, path: `${path}.+` } }));
    } else {
      change(list, 'add');
    }
  });
  // Lists (<ul>, <dl>…) can only contain their items, so the button goes just after them.
  if (['UL', 'OL', 'DL'].includes(list.tagName)) list.after(button);
  else list.append(button);
}

// ─── Item controls ───────────────────────────────────────────────────────────────────────

let current: HTMLElement | null = null;
let hideTimer: number | undefined;

const btn = (name: string) => tools.querySelector<HTMLButtonElement>(`[data-tool="${name}"]`)!;

function showTools(item: HTMLElement) {
  clearTimeout(hideTimer);
  if (previewing() || busy) return;
  current?.classList.remove('edit-list-current');
  current = item;
  item.classList.add('edit-list-current'); // outlines the item the controls belong to
  const list = listOf(item);
  const items = itemsOf(list);
  const i = items.indexOf(item);
  const noun = list.dataset.listNoun ?? 'item';
  btn('up').disabled = i <= 0;
  btn('down').disabled = i >= items.length - 1;
  btn('add').hidden = list.dataset.listAdd === 'photo';
  btn('add').title = `Add a ${noun} below`;
  btn('remove').title = `Remove this ${noun}`;
  const span = item.dataset.span;
  btn('span').hidden = !span;
  btn('span').textContent = span === 'half' ? 'Full width' : 'Half width';
  tools.hidden = false;
  place();
}

function place() {
  if (!current || tools.hidden) return;
  const r = current.getBoundingClientRect();
  // Just above the item's top right corner (inside it if that would leave the screen).
  const top = r.top - tools.offsetHeight - 4 < 70 ? r.top + 4 : r.top - tools.offsetHeight - 4;
  tools.style.top = `${top}px`;
  tools.style.left = `${Math.max(8, Math.min(r.right - tools.offsetWidth, innerWidth - tools.offsetWidth - 8))}px`;
}

const hideSoon = () => {
  clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    tools.hidden = true;
    current?.classList.remove('edit-list-current');
    current = null;
  }, 250);
};

// The innermost item under the pointer (a résumé line rather than its whole entry).
document.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const target = e.target as HTMLElement;
  if (tools.contains(target)) return clearTimeout(hideTimer);
  const item = target.closest<HTMLElement>('[data-list-item]');
  if (item) showTools(item);
  else hideSoon();
});
// On a phone there's no pointing: tapping into an item's text shows its controls.
document.addEventListener('focusin', (e) => {
  const item = (e.target as HTMLElement).closest<HTMLElement>('[data-list-item]');
  if (item) showTools(item);
});
addEventListener('scroll', place, { passive: true });

tools.addEventListener('click', (e) => {
  const name = (e.target as HTMLElement).closest<HTMLElement>('[data-tool]')?.dataset.tool;
  if (!name || !current) return;
  const list = listOf(current);
  const i = itemsOf(list).indexOf(current);
  const noun = list.dataset.listNoun ?? 'item';
  switch (name) {
    case 'up':
      return change(list, 'move', i, i - 1);
    case 'down':
      return change(list, 'move', i, i + 1);
    case 'add':
      return change(list, 'add', i + 1);
    case 'span':
      return change(list, 'span', i);
    case 'remove':
      if (confirm(`Remove this ${noun}? You can’t undo this, but the live site keeps it until you publish.`)) change(list, 'remove', i);
  }
});

document.addEventListener('edit:preview', () => {
  tools.hidden = true;
  current?.classList.remove('edit-list-current');
});
