/**
 * The edit site's own small API, used by the editor script on each page:
 *
 *   POST /edit-api/login     { email, password }        → sets the session cookie
 *   POST /edit-api/logout
 *   POST /edit-api/save      { doc, path, value, kind } → saves one field as a draft
 *   GET  /edit-api/status                               → what has unpublished changes
 *   POST /edit-api/publish                              → publishes all of it
 *
 * The browser only ever talks to the edit site; the edit site talks to the CMS with the
 * editor's token. The token lives in an HttpOnly cookie, so page scripts can't read it.
 */
import type { APIRoute } from 'astro';

import { cmsGet, cmsSend, cmsUrl } from '../../lib/cms';
import { SESSION_COOKIE } from '../request';

export const prerender = false;

const GLOBALS: Record<string, string> = {
  'site-settings': 'Site settings',
  'home-page': 'Home page',
  'about-page': 'About page',
  'resume-page': 'Résumé',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

type Doc = { kind: 'global'; slug: string } | { kind: 'project'; id: number };

/** "g:home-page" or "p:12" → which CMS document. Anything else is refused. */
function parseDoc(doc: unknown): Doc | null {
  if (typeof doc !== 'string') return null;
  const g = doc.match(/^g:([a-z-]+)$/);
  if (g && g[1] in GLOBALS) return { kind: 'global', slug: g[1] };
  const p = doc.match(/^p:(\d+)$/);
  if (p) return { kind: 'project', id: Number(p[1]) };
  return null;
}

const docUrl = (d: Doc) => (d.kind === 'global' ? `/api/globals/${d.slug}` : `/api/projects/${d.id}`);

/** Saves a document: a global is updated with POST, a project with PATCH. */
const write = (d: Doc, query: string, body: unknown) =>
  cmsSend(d.kind === 'global' ? 'POST' : 'PATCH', `${docUrl(d)}?depth=0${query}`, body);

type Segment = string | number;

/**
 * "sections.0.entries.2.detail@1" → { segments: ['sections', 0, 'entries', 2, 'detail'], line: 1 }.
 * Field names must look like field names, so a path can't reach anything unexpected.
 */
function parsePath(path: unknown): { segments: Segment[]; line?: number } | null {
  if (typeof path !== 'string' || path.length > 200) return null;
  const [main, line] = path.split('@');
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

/** Replaces the nth non-blank line of a multi-line text (blank lines are skipped on the page too). */
function replaceLine(text: string, n: number, value: string): string {
  const lines = text.split('\n');
  let seen = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() && ++seen === n) {
      lines[i] = value;
      return lines.join('\n');
    }
  }
  throw new Error('That line no longer exists. Reload the page and try again.');
}

/** Sets a value deep inside a copy of `root` (an object or list from the CMS). */
function setIn(root: unknown, segments: Segment[], update: (old: unknown) => unknown): unknown {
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

/** Fields the CMS works out itself, which must not be sent back when publishing. */
const COMPUTED = new Set(['id', 'createdAt', 'updatedAt', 'globalType', 'brand', '_status']);
const withoutComputed = (doc: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(doc).filter(([k]) => !COMPUTED.has(k) && !k.endsWith('Html')));

type Pending = { doc: Doc; label: string };

/** Everything whose latest version is a draft, i.e. has changes the live site doesn't have yet. */
async function unpublished(): Promise<Pending[]> {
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

export const GET: APIRoute = async ({ params }) => {
  if (params.action !== 'status') return json({ error: 'Not found' }, 404);
  const pending = await unpublished();
  return json({ count: pending.length, items: pending.map((p) => p.label) });
};

export const POST: APIRoute = async ({ params, request, cookies, url }) => {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  switch (params.action) {
    case 'login': {
      if (typeof body.email !== 'string' || typeof body.password !== 'string') {
        return json({ error: 'Enter your email and password.' }, 400);
      }
      const res = await fetch(`${cmsUrl}/api/users/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: body.email, password: body.password }),
        signal: AbortSignal.timeout(15_000),
      }).catch(() => null);
      if (!res) return json({ error: 'The CMS isn’t answering. Is it running?' }, 502);
      const data = (await res.json().catch(() => ({}))) as { token?: string; exp?: number; errors?: { message: string }[] };
      if (!res.ok || !data.token) {
        // Payload locks an account for 10 minutes after 5 wrong attempts; pass its message on.
        return json({ error: data.errors?.[0]?.message ?? 'That email or password isn’t right.' }, 401);
      }
      cookies.set(SESSION_COOKIE, data.token, {
        path: '/',
        httpOnly: true, // page scripts can't read it
        sameSite: 'strict', // never sent with requests started by other sites
        secure: url.protocol === 'https:',
        expires: data.exp ? new Date(data.exp * 1000) : undefined,
      });
      return json({ ok: true });
    }

    case 'logout': {
      cookies.delete(SESSION_COOKIE, { path: '/' });
      return json({ ok: true });
    }

    case 'save': {
      const doc = parseDoc(body.doc);
      const path = parsePath(body.path);
      if (!doc || !path) return json({ error: 'That can’t be edited here.' }, 400);
      if (typeof body.value !== 'string' || body.value.length > 10_000) return json({ error: 'That text is too long.' }, 400);
      const text = body.value.replace(/\s+/g, ' ').trim();
      const value = body.kind === 'list' ? text.split(',').map((s) => s.trim()).filter(Boolean) : text;

      try {
        // Start from the latest draft, change one field, save it back as a draft. Only the
        // top-level field that contains the change is sent, so nothing else is touched.
        const current = await cmsGet<Record<string, unknown>>(`${docUrl(doc)}?depth=0&draft=true`);
        const [field, ...rest] = path.segments as [string, ...Segment[]];
        const updated = setIn(current[field], rest, (old) =>
          path.line === undefined ? value : replaceLine(typeof old === 'string' ? old : '', path.line, text),
        );
        await write(doc, '&draft=true', { [field]: updated });
        return json({ ok: true });
      } catch (err) {
        return json({ error: (err as Error).message }, 400);
      }
    }

    case 'publish': {
      const pending = await unpublished();
      const failed: string[] = [];
      for (const p of pending) {
        try {
          // Publishing = saving the latest draft as the published version. The CMS checks it
          // properly now (required fields etc.), which drafts skip.
          const latest = await cmsGet<Record<string, unknown>>(`${docUrl(p.doc)}?depth=0&draft=true`);
          await write(p.doc, '', { ...withoutComputed(latest), _status: 'published' });
        } catch (err) {
          failed.push(`${p.label}: ${(err as Error).message}`);
        }
      }
      if (failed.length) return json({ error: `Some changes couldn’t be published. ${failed.join(' · ')}`, failed }, 400);
      return json({ ok: true, published: pending.map((p) => p.label) });
    }
  }
  return json({ error: 'Not found' }, 404);
};
