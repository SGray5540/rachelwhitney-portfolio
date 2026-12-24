/**
 * The edit site's own small API, used by the editor script on each page:
 *
 *   POST /edit-api/login         { email, password }         → sets the session cookie
 *   POST /edit-api/logout
 *   POST /edit-api/save          { doc, path, value, kind }  → saves one text field as a draft
 *   POST /edit-api/rich          { doc, path, value }        → saves formatted text (server/richtext.ts)
 *   POST /edit-api/list          { doc, path, op, index, to }→ adds, removes or moves a list item (server/lists.ts)
 *   GET  /edit-api/photo?doc=…&path=…                        → a photo's details (server/photos.ts)
 *   POST /edit-api/photo         (form data)                 → uploads a new photo into the draft
 *   POST /edit-api/photo-details { doc, path, alt, focalX, focalY } → a photo's description or crop
 *   POST /edit-api/project       { title }                   → creates a draft project (server/projects.ts)
 *   POST /edit-api/project-delete { doc }                    → discards a never-published project
 *   GET  /edit-api/status                                    → what has unpublished changes
 *   POST /edit-api/publish                                   → publishes all of it, then updates the live site
 *
 * The browser only ever talks to the edit site; the edit site talks to the CMS with the
 * editor's token. The token lives in an HttpOnly cookie, so page scripts can't read it.
 */
import type { APIRoute } from 'astro';

import { cmsUrl } from '../../lib/cms';
import { SESSION_COOKIE } from '../request';
import { requestDeploy, siteState } from '../server/deploy';
import { failure, json, parseDoc, parsePath, publishAll, replaceLine, unpublished, updateDraft } from '../server/docs';
import { listOp } from '../server/lists';
import { photoDetails, photoInfo, uploadPhoto } from '../server/photos';
import { createProject, deleteDraftProject, PLACEHOLDER_SVG } from '../server/projects';
import { saveRich } from '../server/richtext';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  switch (params.action) {
    case 'status': {
      const pending = await unpublished();
      // `site`: how the live site's update is going (only on the nucbox, where Publish deploys).
      return json({ count: pending.length, items: pending.map((p) => p.label), site: siteState() });
    }
    case 'photo':
      return photoInfo(url);
    case 'placeholder.svg':
      return new Response(PLACEHOLDER_SVG, { headers: { 'content-type': 'image/svg+xml', 'cache-control': 'max-age=3600' } });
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
        await updateDraft(doc, path.segments, (old) =>
          path.line === undefined ? value : replaceLine(typeof old === 'string' ? old : '', path.line, text),
        );
        return json({ ok: true });
      } catch (err) {
        return failure(err);
      }
    }

    case 'rich':
      return saveRich(body);
    case 'list':
      return listOp(body);
    case 'photo-details':
      return photoDetails(body);
    case 'project':
      return createProject(body);
    case 'project-delete':
      return deleteDraftProject(body);

    case 'publish': {
      const { published, failed } = await publishAll();
      // Rebuild the live site with whatever did publish. Also when nothing was pending but the last
      // update failed: that's how "Try again" works.
      if (published.length || siteState()?.state === 'failed') requestDeploy();
      if (failed.length) return json({ error: `Some changes couldn’t be published. ${failed.join(' · ')}`, failed, published }, 400);
      return json({ ok: true, published });
    }
  }
  return json({ error: 'Not found' }, 404);
};
