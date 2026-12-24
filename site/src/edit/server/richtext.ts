/**
 * Formatted text (project write-ups, About text) in edit mode.
 *
 * The editor's script sends a small, simple description of the text:
 *
 *   [{ type: 'p', content: [{ text: 'Hello ' }, { text: 'world', bold: true }] },
 *    { type: 'h', content: [...] },
 *    { type: 'ul', items: [[{ text: 'First' }], [{ text: 'Second' }]] }]
 *
 * and this file builds the CMS's own format (Lexical JSON) from it. Building it here, from an
 * allowlist, means only paragraphs, subheadings, lists, bold, italics, line breaks and links can
 * ever be saved, whatever the browser sends.
 */
import { docType, json, parseDoc, updateDraft } from './docs';

/** Formatted-text fields edit mode may change, per kind of document. */
const RICH_FIELDS: Record<string, Set<string>> = {
  project: new Set(['body']),
  'about-page': new Set(['about', 'future']),
};

const MAX_BLOCKS = 400;
const MAX_CHARS = 60_000;

type Inline = { text?: unknown; bold?: unknown; italic?: unknown; br?: unknown; link?: unknown; newTab?: unknown; content?: unknown };
type Block = { type?: unknown; content?: unknown; items?: unknown };

const base = { format: '', indent: 0, version: 1, direction: 'ltr' as const };

/** Links may go to web pages, email addresses, or pages of this site. */
function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    const parsed = new URL(url);
    return ['http:', 'https:', 'mailto:'].includes(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Builds the CMS's text pieces for one paragraph, heading or list item. */
function inlines(value: unknown, budget: { chars: number }, inLink = false): unknown[] {
  if (!Array.isArray(value)) return [];
  const out: unknown[] = [];
  for (const raw of value as Inline[]) {
    if (!raw || typeof raw !== 'object') continue;
    if (raw.br === true) {
      out.push({ type: 'linebreak', version: 1 });
    } else if (raw.link !== undefined && !inLink) {
      const url = safeUrl(raw.link);
      const children = inlines(raw.content, budget, true);
      if (!children.length) continue;
      // A link that isn't allowed keeps its words, without the link.
      if (!url) out.push(...children);
      else out.push({ ...base, type: 'link', version: 3, fields: { linkType: 'custom', url, newTab: raw.newTab === true }, children });
    } else if (typeof raw.text === 'string' && raw.text) {
      const text = raw.text.replace(/\u00a0/g, ' ');
      budget.chars -= text.length;
      if (budget.chars < 0) throw new Error('That text is too long to save.');
      // Lexical stores bold and italic as bits of one number: 1 = bold, 2 = italic.
      const format = (raw.bold === true ? 1 : 0) | (raw.italic === true ? 2 : 0);
      out.push({ type: 'text', text, format, mode: 'normal', style: '', detail: 0, version: 1 });
    }
  }
  // Trim line breaks from the ends; an empty paragraph has no pieces.
  while (out.length && (out[0] as { type: string }).type === 'linebreak') out.shift();
  while (out.length && (out[out.length - 1] as { type: string }).type === 'linebreak') out.pop();
  return out;
}

/** The whole field, in the CMS's format. Throws if it isn't a list of blocks. */
export function toLexical(value: unknown) {
  if (!Array.isArray(value) || value.length > MAX_BLOCKS) throw new Error('That text couldn’t be saved. Reload the page and try again.');
  const budget = { chars: MAX_CHARS };
  const children: unknown[] = [];
  for (const block of value as Block[]) {
    if (!block || typeof block !== 'object') continue;
    if (block.type === 'ul' || block.type === 'ol') {
      const items = (Array.isArray(block.items) ? block.items : [])
        .map((item) => inlines(item, budget))
        .filter((c) => c.length)
        .map((c, i) => ({ ...base, type: 'listitem', value: i + 1, children: c }));
      if (items.length) {
        const ordered = block.type === 'ol';
        children.push({ ...base, type: 'list', listType: ordered ? 'number' : 'bullet', tag: ordered ? 'ol' : 'ul', start: 1, children: items });
      }
      continue;
    }
    const content = inlines(block.content, budget);
    if (!content.length) continue;
    if (block.type === 'h') children.push({ ...base, type: 'heading', tag: 'h3', children: content });
    else children.push({ ...base, type: 'paragraph', textFormat: 0, textStyle: '', children: content });
  }
  return { root: { ...base, type: 'root', children } };
}

/** POST /edit-api/rich: save a formatted-text field as a draft. */
export async function saveRich(body: Record<string, unknown>) {
  const doc = parseDoc(body.doc);
  if (!doc || typeof body.path !== 'string' || !RICH_FIELDS[docType(doc)]?.has(body.path)) {
    return json({ error: 'That text can’t be edited here.' }, 400);
  }
  try {
    const value = toLexical(body.value);
    await updateDraft(doc, [body.path], () => value);
    return json({ ok: true });
  } catch (err) {
    return json({ error: (err as Error).message }, 400);
  }
}
