/**
 * Formatted text in edit mode: project write-ups and the About text.
 *
 * Marked areas (data-edit-rich) become editable, with a small toolbar for bold, italics,
 * subheadings, bullet lists and links (Cmd/Ctrl+B, I and K work too). Saving turns what's on
 * the page into a simple description of paragraphs and words (see `describe`), which the
 * server rebuilds into the CMS's format (server/richtext.ts). Pasting always pastes plain text.
 */
import { api, changed, onFlush, previewing, status, track } from './shared';

const areas = [...document.querySelectorAll<HTMLElement>('[data-edit-rich]')];
const toolbar = document.querySelector<HTMLElement>('[data-rich-toolbar]')!;
const linkPanel = toolbar.querySelector<HTMLElement>('[data-rich-link-panel]')!;
const linkInput = toolbar.querySelector<HTMLInputElement>('[data-rich-link-input]')!;

// Typing Enter makes <p> paragraphs, and bold/italic use <b>/<i> rather than inline styles.
document.execCommand('defaultParagraphSeparator', false, 'p');
document.execCommand('styleWithCSS', false, 'false');

let active: HTMLElement | null = null; // the area being edited
let savedRange: Range | null = null; // the selection, kept while the link box has focus

// ─── Describing the text for saving ──────────────────────────────────────────────────────

type Inline = { text: string; bold?: boolean; italic?: boolean } | { br: true } | { link: string; content: Inline[] };
type Block = { type: 'p' | 'h'; content: Inline[] } | { type: 'ul' | 'ol'; items: Inline[][] };

const BLOCKS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'BLOCKQUOTE', 'LI']);

/** The words inside an element, with their bold/italic/link formatting. */
function inline(node: Node, fmt: { bold?: boolean; italic?: boolean } = {}): Inline[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? '').replace(/[\t\n\r]+/g, ' ');
    return text ? [{ text, ...(fmt.bold && { bold: true }), ...(fmt.italic && { italic: true }) }] : [];
  }
  if (!(node instanceof HTMLElement)) return [];
  const tag = node.tagName;
  if (tag === 'BR') return [{ br: true }];
  const next = {
    bold: fmt.bold || tag === 'B' || tag === 'STRONG' || Number(node.style.fontWeight) >= 600,
    italic: fmt.italic || tag === 'I' || tag === 'EM' || node.style.fontStyle === 'italic',
  };
  const children = [...node.childNodes].flatMap((c, i, all) => {
    const parts = inline(c, next);
    // A block inside a paragraph or list item (pasted, or made by the browser) becomes a line break.
    const isBlock = c instanceof HTMLElement && BLOCKS.has(c.tagName);
    return isBlock && i < all.length - 1 ? [...parts, { br: true } as Inline] : parts;
  });
  if (tag === 'A') {
    const href = node.getAttribute('href') ?? '';
    return href ? [{ link: href, content: children }] : children;
  }
  return children;
}

/** Trims spaces from the start and end of a paragraph's words. */
function trim(parts: Inline[]): Inline[] {
  const first = parts[0];
  if (first && 'text' in first) first.text = first.text.replace(/^\s+/, '');
  const last = parts[parts.length - 1];
  if (last && 'text' in last) last.text = last.text.replace(/\s+$/, '');
  return parts.filter((p) => !('text' in p) || p.text);
}

/** The whole area as a list of paragraphs, subheadings and lists. */
function describe(root: HTMLElement): Block[] {
  const blocks: Block[] = [];
  let loose: Inline[] = []; // words typed straight into the area, outside any paragraph
  const flush = () => {
    const content = trim(loose);
    if (content.length) blocks.push({ type: 'p', content });
    loose = [];
  };
  const visit = (el: HTMLElement) => {
    const tag = el.tagName;
    if (tag === 'UL' || tag === 'OL') {
      const items = [...el.children].map((li) => trim(inline(li))).filter((c) => c.length);
      if (items.length) blocks.push({ type: tag === 'OL' ? 'ol' : 'ul', items });
    } else if (/^H[1-6]$/.test(tag)) {
      const content = trim(inline(el));
      if (content.length) blocks.push({ type: 'h', content });
    } else if ([...el.children].some((c) => BLOCKS.has(c.tagName))) {
      // A wrapper (some browsers wrap paragraphs in a <div>): look inside it.
      for (const child of el.childNodes) {
        if (child instanceof HTMLElement && BLOCKS.has(child.tagName)) {
          flush();
          visit(child);
        } else loose.push(...inline(child));
      }
      flush();
    } else {
      const content = trim(inline(el));
      if (content.length) blocks.push({ type: 'p', content });
    }
  };
  for (const node of root.childNodes) {
    if (node instanceof HTMLElement && BLOCKS.has(node.tagName)) {
      flush();
      visit(node);
    } else loose.push(...inline(node));
  }
  flush();
  return blocks;
}

// ─── Saving ──────────────────────────────────────────────────────────────────────────────

const lastSaved = new Map<HTMLElement, string>();
const timers = new Map<HTMLElement, number>();

async function save(area: HTMLElement) {
  clearTimeout(timers.get(area));
  timers.delete(area);
  const value = describe(area);
  const snapshot = JSON.stringify(value);
  if (snapshot === lastSaved.get(area)) return;
  const [doc, path] = area.dataset.editRich!.split('|');
  status('Saving…', 'saving');
  try {
    await track(api('/edit-api/rich', { doc, path, value }));
    lastSaved.set(area, snapshot);
    area.classList.remove('edit-error');
    status('Draft saved', 'saved');
    changed();
  } catch (err) {
    area.classList.add('edit-error');
    status(`Not saved: ${(err as Error).message}`, 'error');
  }
}

onFlush(() => [...timers.keys()].forEach(save));

for (const area of areas) {
  area.contentEditable = 'true';
  area.spellcheck = true;
  lastSaved.set(area, JSON.stringify(describe(area)));
  area.addEventListener('input', () => {
    status('Typing…', 'saving');
    clearTimeout(timers.get(area));
    timers.set(area, window.setTimeout(() => save(area), 1200));
    updateToolbar();
  });
  area.addEventListener('focus', () => {
    active = area;
    showToolbar();
  });
  area.addEventListener('blur', (e) => {
    // Clicking the toolbar keeps editing; anywhere else saves and hides it.
    if (toolbar.contains(e.relatedTarget as Node)) return;
    save(area);
    // An emptied area goes back to truly empty, so its placeholder shows again.
    if (!area.textContent?.trim()) area.innerHTML = '';
    hideToolbar();
  });
  // Pasting gives plain text: blank lines become new paragraphs, nothing else comes along.
  area.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') ?? '';
    const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    if (paragraphs.length <= 1) document.execCommand('insertText', false, text.replace(/\s*\n\s*/g, ' '));
    else document.execCommand('insertHTML', false, paragraphs.map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join(''));
  });
  // Dropped files or formatted text would bring in things the site can't show.
  area.addEventListener('drop', (e) => e.preventDefault());
  area.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openLinkPanel();
    } else if (e.key === 'Escape') {
      area.blur();
    }
  });
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Links inside the text are for editing, not following, while editing.
document.addEventListener(
  'click',
  (e) => {
    if (previewing()) return;
    const link = (e.target as HTMLElement).closest('a');
    if (link && link.closest('[data-edit-rich]')) e.preventDefault();
  },
  true,
);

// ─── The toolbar ─────────────────────────────────────────────────────────────────────────

function placeToolbar() {
  if (!active) return;
  const r = active.getBoundingClientRect();
  const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
  const top = Math.max(r.top - toolbar.offsetHeight - 10, headerBottom + 8);
  toolbar.style.top = `${Math.min(top, r.bottom - toolbar.offsetHeight)}px`;
  toolbar.style.left = `${Math.max(8, Math.min(r.left, innerWidth - toolbar.offsetWidth - 8))}px`;
}
function showToolbar() {
  linkPanel.hidden = true;
  toolbar.hidden = false;
  placeToolbar();
  updateToolbar();
}
function hideToolbar() {
  toolbar.hidden = true;
  active = null;
}
addEventListener('scroll', placeToolbar, { passive: true });
addEventListener('resize', placeToolbar);

/** The block (paragraph, heading, list item) the cursor is in. */
function currentBlock(): HTMLElement | null {
  const node = getSelection()?.anchorNode;
  const el = node instanceof HTMLElement ? node : node?.parentElement;
  const block = el?.closest<HTMLElement>('p, h1, h2, h3, h4, h5, h6, li, div');
  return block && active?.contains(block) && block !== active ? block : null;
}

function updateToolbar() {
  if (!active) return;
  const block = currentBlock();
  const set = (cmd: string, on: boolean) => toolbar.querySelector(`[data-cmd="${cmd}"]`)?.setAttribute('aria-pressed', String(on));
  set('bold', document.queryCommandState('bold'));
  set('italic', document.queryCommandState('italic'));
  set('heading', Boolean(block && /^H[1-6]$/.test(block.tagName)));
  set('list', Boolean(block?.closest('ul')));
  const anchor = getSelection()?.anchorNode;
  set('link', Boolean((anchor instanceof HTMLElement ? anchor : anchor?.parentElement)?.closest('a')));
}
document.addEventListener('selectionchange', () => active && updateToolbar());

// Clicking a toolbar button mustn't take the cursor out of the text.
toolbar.addEventListener('mousedown', (e) => {
  if (!(e.target as HTMLElement).closest('input')) e.preventDefault();
});

toolbar.addEventListener('click', (e) => {
  const cmd = (e.target as HTMLElement).closest<HTMLElement>('[data-cmd]')?.dataset.cmd;
  if (!cmd || !active) return;
  switch (cmd) {
    case 'bold':
    case 'italic':
      document.execCommand(cmd);
      break;
    case 'heading': {
      const block = currentBlock();
      document.execCommand('formatBlock', false, block && /^H[1-6]$/.test(block.tagName) ? '<p>' : '<h3>');
      break;
    }
    case 'list':
      document.execCommand('insertUnorderedList');
      break;
    case 'link':
      openLinkPanel();
      return;
  }
  active.dispatchEvent(new Event('input'));
});

// ─── Links ───────────────────────────────────────────────────────────────────────────────

function openLinkPanel() {
  const sel = getSelection();
  if (!active || !sel?.rangeCount) return;
  savedRange = sel.getRangeAt(0).cloneRange();
  const anchor = sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode?.parentElement;
  linkInput.value = anchor?.closest('a')?.getAttribute('href') ?? '';
  linkPanel.hidden = false;
  linkInput.focus();
  linkInput.select();
}

function restoreSelection() {
  if (!savedRange || !active) return;
  active.focus();
  const sel = getSelection()!;
  sel.removeAllRanges();
  sel.addRange(savedRange);
}

/** "example.com" → "https://example.com"; email addresses become mailto: links. */
function normaliseUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  if (v.startsWith('/') || /^(https?:|mailto:)/i.test(v)) return v;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return `mailto:${v}`;
  if (/^[^\s]+\.[a-z]{2,}(\/\S*)?$/i.test(v)) return `https://${v}`;
  return null;
}

function applyLink() {
  const url = normaliseUrl(linkInput.value);
  if (!url) {
    linkInput.setCustomValidity('Enter a web address, like example.com, or an email address.');
    linkInput.reportValidity();
    return;
  }
  linkInput.setCustomValidity('');
  restoreSelection();
  if (savedRange?.collapsed) {
    // No words selected: the address itself becomes the linked text.
    document.execCommand('insertHTML', false, `<a href="${escapeHtml(url).replace(/"/g, '&quot;')}">${escapeHtml(linkInput.value.trim())}</a>`);
  } else {
    document.execCommand('createLink', false, url);
  }
  linkPanel.hidden = true;
  active?.dispatchEvent(new Event('input'));
}

toolbar.querySelector('[data-rich-link-apply]')!.addEventListener('click', applyLink);
toolbar.querySelector('[data-rich-link-remove]')!.addEventListener('click', () => {
  restoreSelection();
  document.execCommand('unlink');
  linkPanel.hidden = true;
  active?.dispatchEvent(new Event('input'));
});
linkInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    applyLink();
  } else if (e.key === 'Escape') {
    linkPanel.hidden = true;
    restoreSelection();
  }
});
linkInput.addEventListener('blur', (e) => {
  // Leaving the link box for somewhere outside the toolbar ends editing.
  if (!toolbar.contains(e.relatedTarget as Node) && active && !active.contains(e.relatedTarget as Node)) {
    linkPanel.hidden = true;
    const area = active;
    save(area);
    hideToolbar();
  }
});

// ─── Preview ─────────────────────────────────────────────────────────────────────────────
document.addEventListener('edit:preview', (e) => {
  const on = (e as CustomEvent<{ on: boolean }>).detail.on;
  for (const area of areas) area.contentEditable = on ? 'false' : 'true';
  if (on) hideToolbar();
});
