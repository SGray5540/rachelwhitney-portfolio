/**
 * The edit site's own small API, used by the editor script on each page:
 *
 *   POST /edit-api/login     { email, password }        → sets the session cookie
 *   POST /edit-api/logout
 *   POST /edit-api/save      { doc, path, value, kind } → saves one field as a draft
 *   GET  /edit-api/status                               → what has unpublished changes
 *   POST /edit-api/publish                              → publishes all of it
 *
 *   GET  /edit-api/photo?doc=…&path=…                   → a photo's details, for the photo dialog
 *   POST /edit-api/photo     (form: doc, path, file, alt, focalX, focalY)
 *                                                       → uploads a new photo, puts it in the draft
 *   POST /edit-api/photo-details { doc, path, alt, focalX, focalY }
 *                                                       → changes a photo's description or crop
 *
 * The browser only ever talks to the edit site; the edit site talks to the CMS with the
 * editor's token. The token lives in an HttpOnly cookie, so page scripts can't read it.
 */
import type { APIRoute } from 'astro';
import { getImage } from 'astro:assets';

import { cmsFileUrl, cmsGet, cmsSend, cmsUpload, cmsUrl } from '../../lib/cms';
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

// ─── Photos ────────────────────────────────────────────────────────────────────────────────

/** The photo fields edit mode may change, per kind of document. Anything else is refused. */
const PHOTO_PATHS: Record<string, RegExp> = {
  project: /^(strip|feature|gallery\.\d+\.image)$/,
  'about-page': /^image$/,
};
const photoPathAllowed = (doc: Doc, path: string) =>
  (PHOTO_PATHS[doc.kind === 'project' ? 'project' : doc.slug]?.test(path)) ?? false;

/** Uploads she can send: what the editor's script produces after shrinking a photo. */
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

type CmsMedia = { id: number; url: string; alt?: string; width?: number; height?: number; focalX?: number; focalY?: number };

/** Reads a value deep inside a CMS document, or undefined if the path doesn't exist. */
function getIn(root: unknown, segments: Segment[]): unknown {
  let node = root;
  for (const s of segments) {
    if (node == null || typeof node !== 'object') return undefined;
    node = (node as Record<string | number, unknown>)[s];
  }
  return node;
}

/** The media document currently at a photo field in the latest draft. */
async function photoAt(doc: Doc, segments: Segment[]): Promise<CmsMedia | null> {
  const current = await cmsGet<Record<string, unknown>>(`${docUrl(doc)}?depth=1&draft=true`);
  const media = getIn(current, segments);
  return media && typeof media === 'object' && 'url' in media ? (media as CmsMedia) : null;
}

const clampPercent = (v: unknown, fallback: number) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 10) / 10)) : fallback;
};

/**
 * What the page needs to show a photo without reloading: resized versions served by this
 * edit site (the browser never talks to the CMS directly), plus its description and crop.
 */
async function photoForPage(m: CmsMedia) {
  const width = m.width ?? 1600;
  const height = m.height ?? 1200;
  const img = await getImage({ src: cmsFileUrl(m.url), width, height, widths: [600, 1000, 1600, 2200].filter((w) => w < width).concat(width) });
  const focalX = m.focalX ?? 50;
  const focalY = m.focalY ?? 50;
  return { src: img.src, srcset: img.srcSet.attribute, width, height, alt: m.alt ?? '', focalX, focalY, focus: `${focalX}% ${focalY}%` };
}

/** Checks the doc and path of a photo request. */
function parsePhotoTarget(docValue: unknown, pathValue: unknown) {
  const doc = parseDoc(docValue);
  const path = parsePath(pathValue);
  if (!doc || !path || path.line !== undefined || !photoPathAllowed(doc, String(pathValue))) return null;
  return { doc, segments: path.segments };
}

/** A new photo: upload it to the CMS's Media library, then point the field at it in the draft. */
async function uploadPhoto(request: Request): Promise<Response> {
  const form = await request.formData().catch(() => null);
  if (!form) return json({ error: 'That upload didn’t arrive. Try again.' }, 400);
  const target = parsePhotoTarget(form.get('doc'), form.get('path'));
  if (!target) return json({ error: 'That photo can’t be changed here.' }, 400);

  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return json({ error: 'Choose a photo first.' }, 400);
  if (!PHOTO_TYPES.has(file.type)) return json({ error: 'That kind of file can’t be used. Choose a JPEG or PNG photo.' }, 400);
  if (file.size > MAX_PHOTO_BYTES) return json({ error: 'That photo is too large (25 MB at most).' }, 400);

  const alt = String(form.get('alt') ?? '').replace(/\s+/g, ' ').trim();
  if (!alt) return json({ error: 'Add a short description of the photo first.' }, 400);
  if (alt.length > 300) return json({ error: 'Keep the description under 300 characters.' }, 400);

  // A plain file name: the CMS stores the file under it (and adds a number if it's taken).
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const base =
    file.name
      .replace(/\.[^.]*$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'photo';
  const named = new File([await file.arrayBuffer()], `${base}.${ext}`, { type: file.type });

  try {
    // Check the spot still exists (the page could be out of date) before uploading anything.
    const current = await cmsGet<Record<string, unknown>>(`${docUrl(target.doc)}?depth=0&draft=true`);
    const parent = getIn(current, target.segments.slice(0, -1));
    if (!parent || typeof parent !== 'object') {
      return json({ error: 'That part of the page no longer exists. Reload the page and try again.' }, 400);
    }

    const { doc: media } = await cmsUpload<{ doc: CmsMedia }>('/api/media?depth=0', named, {
      alt,
      focalX: clampPercent(form.get('focalX'), 50),
      focalY: clampPercent(form.get('focalY'), 50),
    });

    // Same as saving text: change one field of the latest draft. The old photo stays in the
    // library, because the published site may still use it until she publishes.
    const [field, ...rest] = target.segments as [string, ...Segment[]];
    const updated = setIn(current[field], rest, () => media.id);
    await write(target.doc, '&draft=true', { [field]: updated });

    return json({ ok: true, photo: await photoForPage(media) });
  } catch (err) {
    return json({ error: (err as Error).message }, 400);
  }
}

export const GET: APIRoute = async ({ params, url }) => {
  if (params.action === 'status') {
    const pending = await unpublished();
    return json({ count: pending.length, items: pending.map((p) => p.label) });
  }
  if (params.action === 'photo') {
    const target = parsePhotoTarget(url.searchParams.get('doc'), url.searchParams.get('path'));
    if (!target) return json({ error: 'That photo can’t be changed here.' }, 400);
    const media = await photoAt(target.doc, target.segments);
    // No photo there yet (the About page before one is chosen): the dialog offers to add one.
    return json({ photo: media ? await photoForPage(media) : null });
  }
  return json({ error: 'Not found' }, 404);
};

export const POST: APIRoute = async ({ params, request, cookies, url }) => {
  // Photo uploads are form data, not JSON, so they're read separately.
  if (params.action === 'photo') return uploadPhoto(request);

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

    case 'photo-details': {
      const target = parsePhotoTarget(body.doc, body.path);
      if (!target) return json({ error: 'That photo can’t be changed here.' }, 400);
      const alt = typeof body.alt === 'string' ? body.alt.replace(/\s+/g, ' ').trim() : undefined;
      if (alt !== undefined && !alt) return json({ error: 'The description can’t be empty.' }, 400);
      if (alt && alt.length > 300) return json({ error: 'Keep the description under 300 characters.' }, 400);
      try {
        const media = await photoAt(target.doc, target.segments);
        if (!media) return json({ error: 'There’s no photo there yet. Choose one first.' }, 400);
        // The description and crop belong to the photo itself in the Media library, so they
        // change right away rather than as part of the page's draft.
        const { doc: updated } = await cmsSend<{ doc: CmsMedia }>('PATCH', `/api/media/${media.id}?depth=0`, {
          ...(alt !== undefined && { alt }),
          ...(body.focalX !== undefined && { focalX: clampPercent(body.focalX, media.focalX ?? 50) }),
          ...(body.focalY !== undefined && { focalY: clampPercent(body.focalY, media.focalY ?? 50) }),
        });
        return json({ ok: true, photo: await photoForPage(updated) });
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
