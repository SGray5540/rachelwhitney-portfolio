/**
 * Reading and changing CMS documents for edit mode: which documents exist, how a field's
 * address ("path") is written, and saving one field of a draft without touching the rest.
 */
import { cmsGet, cmsSend } from '../../lib/cms';

/** The pages edit mode can change (CMS "globals"), with the names shown to her. */
export const GLOBALS: Record<string, string> = {
  'site-settings': 'Site settings',
  'home-page': 'Home page',
  'about-page': 'About page',
  'resume-page': 'Résumé',
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** Turns a thrown error into a 400 answer with its message. */
export const failure = (err: unknown) => json({ error: (err as Error).message }, 400);

export type Doc = { kind: 'global'; slug: string } | { kind: 'project'; id: number };

/** "g:home-page" or "p:12" → which CMS document. Anything else is refused. */
export function parseDoc(doc: unknown): Doc | null {
  if (typeof doc !== 'string') return null;
  const g = doc.match(/^g:([a-z-]+)$/);
  if (g && g[1] in GLOBALS) return { kind: 'global', slug: g[1] };
  const p = doc.match(/^p:(\d+)$/);
  if (p) return { kind: 'project', id: Number(p[1]) };
  return null;
}

/** A short name for rules that differ per document: "project", "about-page", "resume-page"… */
export const docType = (d: Doc) => (d.kind === 'project' ? 'project' : d.slug);

export const docUrl = (d: Doc) => (d.kind === 'global' ? `/api/globals/${d.slug}` : `/api/projects/${d.id}`);

/** The latest draft of a document. depth=1 fills in photos; depth=0 gives just their ids. */
export const readDraft = (d: Doc, depth: 0 | 1 = 0) =>
  cmsGet<Record<string, unknown>>(`${docUrl(d)}?depth=${depth}&draft=true`);

/** Saves a document: a global is updated with POST, a project with PATCH. */
export const write = (d: Doc, query: string, body: unknown) =>
  cmsSend(d.kind === 'global' ? 'POST' : 'PATCH', `${docUrl(d)}?depth=0${query}`, body);

export type Segment = string | number;

/**
 * "sections.0.entries.2.detail@1" → { segments: ['sections', 0, 'entries', 2, 'detail'], line: 1 }.
 * Field names must look like field names, so a path can't reach anything unexpected.
 */
export function parsePath(path: unknown): { segments: Segment[]; line?: number } | null {
  if (typeof path !== 'string' || path.length > 200) return null;
  const [main, line, ...extra] = path.split('@');
  if (extra.length) return null;
  const segments: Segment[] = [];
  for (const part of main.split('.')) {
    if (/^\d+$/.test(part)) segments.push(Number(part));
    else if (/^[A-Za-z][A-Za-z0-9_]*$/.test(part)) segments.push(part);
    else return null;
  }
  if (typeof segments[0] !== 'string') return null;
  if (line !== undefined && !/^\d+$/.test(line)) return null;
  return { segments, line: line === undefined ? undefined : Number(line) };
}

/** The non-blank lines of a multi-line text (blank lines are skipped on the page too). */
export const textLines = (text: unknown) =>
  String(text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

/** Replaces the nth non-blank line of a multi-line text. */
export function replaceLine(text: string, n: number, value: string): string {
  const lines = textLines(text);
  if (n >= lines.length) throw new Error('That line no longer exists. Reload the page and try again.');
  lines[n] = value;
  return lines.join('\n');
}

/** Reads a value deep inside a CMS document, or undefined if the path doesn't exist. */
export function getIn(root: unknown, segments: Segment[]): unknown {
  let node = root;
  for (const s of segments) {
    if (node == null || typeof node !== 'object') return undefined;
    node = (node as Record<string | number, unknown>)[s];
  }
  return node;
}

/** Sets a value deep inside a copy of `root` (an object or list from the CMS). */
export function setIn(root: unknown, segments: Segment[], update: (old: unknown) => unknown): unknown {
  if (segments.length === 0) return update(root);
  const [head, ...rest] = segments;
  if (Array.isArray(root) && typeof head === 'number' && head < root.length) {
    const copy = [...root];
    copy[head] = setIn(copy[head], rest, update);
    return copy;
  }
  if (root && typeof root === 'object' && !Array.isArray(root) && typeof head === 'string') {
    const obj = root as Record<string, unknown>;
    return { ...obj, [head]: setIn(obj[head], rest, update) };
  }
  throw new Error('That part of the page no longer exists. Reload the page and try again.');
}

/**
 * Changes one value in the latest draft and saves it back as a draft. Only the top-level field
 * that contains the change is sent, so nothing else in the document is touched.
 */
export async function updateDraft(doc: Doc, segments: Segment[], update: (old: unknown) => unknown, current?: Record<string, unknown>) {
  const draft = current ?? (await readDraft(doc));
  const [field, ...rest] = segments as [string, ...Segment[]];
  await write(doc, '&draft=true', { [field]: setIn(draft[field], rest, update) });
}

/** Fields the CMS works out itself, which must not be sent back when publishing. */
const COMPUTED = new Set(['id', 'createdAt', 'updatedAt', 'globalType', 'brand', '_status']);
const withoutComputed = (doc: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(doc).filter(([k]) => !COMPUTED.has(k) && !k.endsWith('Html')));

type Pending = { doc: Doc; label: string };

/** Everything whose latest version is a draft, i.e. has changes the live site doesn't have yet. */
export async function unpublished(): Promise<Pending[]> {
  const pending: Pending[] = [];
  for (const [slug, label] of Object.entries(GLOBALS)) {
    const g = await cmsGet<{ _status?: string }>(`/api/globals/${slug}?depth=0&draft=true`);
    if (g._status === 'draft') pending.push({ doc: { kind: 'global', slug }, label });
  }
  const { docs } = await cmsGet<{ docs: { id: number; title?: string; _status?: string }[] }>(
    '/api/projects?depth=0&limit=200&draft=true',
  );
  for (const p of docs) {
    if (p._status === 'draft') pending.push({ doc: { kind: 'project', id: p.id }, label: p.title || 'Untitled project' });
  }
  return pending;
}

/** Field names in Payload's error messages → words she'd recognise. */
const FIELD_NAMES: Record<string, string> = {
  title: 'title',
  subtitle: 'subtitle',
  summary: 'summary',
  strip: 'main photo',
  heading: 'heading',
  dates: 'dates',
  name: 'name',
  role: 'role',
  note: 'note',
  label: 'label',
  about: 'About text',
};
const friendly = (message: string) =>
  message.replace(/([a-zA-Z0-9_.]+): This field is required\.?/g, (_, path: string) => {
    const name = path.split('.').filter((p) => !/^\d+$/.test(p)).pop() ?? path;
    return `the ${FIELD_NAMES[name] ?? name} is empty`;
  });

/** Publishes every draft: saving the latest draft as the published version. */
export async function publishAll() {
  const pending = await unpublished();
  const failed: string[] = [];
  for (const p of pending) {
    try {
      // The CMS checks it properly now (required fields etc.), which drafts skip.
      const latest = await readDraft(p.doc);
      await write(p.doc, '', { ...withoutComputed(latest), _status: 'published' });
    } catch (err) {
      failed.push(`${p.label}: ${friendly((err as Error).message)}`);
    }
  }
  return { published: pending.map((p) => p.label).filter((l) => !failed.some((f) => f.startsWith(`${l}:`))), failed };
}
