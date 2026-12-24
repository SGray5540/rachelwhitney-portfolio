/**
 * Talking to the CMS (Payload) at build time.
 *
 * The site only reads from the CMS while it's being built, never from a visitor's browser:
 * the CMS is private (Tailscale only), and the published site is plain static files.
 *
 * CMS_URL turns this on, e.g. CMS_URL=http://localhost:3000 for your local CMS.
 * When it isn't set (Cloudflare's builds today), the site uses the files in src/data/ instead.
 */

import { currentToken } from '../edit/request';

/** The CMS address with no trailing slash, or undefined when the site should use local files. */
export const cmsUrl: string | undefined = (import.meta.env.CMS_URL || process.env.CMS_URL)?.replace(/\/+$/, '') || undefined;

/**
 * Fetch one thing from the CMS's REST API and return its JSON.
 *
 *   const settings = await cmsGet<CmsSiteSettings>('/api/globals/site-settings?depth=0')
 *
 * Throws instead of quietly falling back to the local files: a build that can't reach the CMS
 * should fail loudly, so an old copy of the site is never published by accident.
 */
/**
 * Request headers. In edit mode a logged-in editor's token is added, which lets the CMS return
 * drafts and accept changes; the public build never has one, so it only ever sees published content.
 */
function headers(extra: Record<string, string> = {}): Record<string, string> {
  const token = currentToken();
  return { Accept: 'application/json', ...(token && { Authorization: `JWT ${token}` }), ...extra };
}

export async function cmsGet<T>(path: string): Promise<T> {
  // Calling this without a CMS configured is a mistake in the code, not a network problem.
  if (!cmsUrl) throw new Error(`cmsGet('${path}') was called, but CMS_URL isn't set`);

  const url = `${cmsUrl}${path}`;
  let response: Response;
  try {
    // AbortSignal.timeout cancels the request after 10 s, so a CMS that never answers
    // fails the build quickly instead of leaving it hanging.
    response = await fetch(url, { headers: headers(), signal: AbortSignal.timeout(10_000) });
  } catch (err) {
    // No answer at all: the CMS is down, the address is wrong, or it timed out.
    throw new Error(`Couldn't reach the CMS at ${url}: ${(err as Error).message}`);
  }

  // An answer, but not a good one (404 = wrong path, 403 = not allowed, 500 = CMS error).
  if (!response.ok) throw new Error(`The CMS answered ${response.status} ${response.statusText} for ${url}`);

  return (await response.json()) as T;
}

/**
 * The full address of a file in the CMS (e.g. an uploaded image), always on CMS_URL.
 * Payload builds file URLs from its own SERVER_URL setting, which may name a different address
 * (localhost on the nucbox, say); only the path matters, so it's re-based onto CMS_URL.
 */
export function cmsFileUrl(url: string): string {
  if (!cmsUrl) throw new Error(`cmsFileUrl('${url}') was called, but CMS_URL isn't set`);
  const { pathname, search } = new URL(url, cmsUrl);
  return `${cmsUrl}${pathname}${search}`;
}

/** The error Payload sends back, as one readable line (e.g. "title: This field is required."). */
function payloadError(body: unknown): string {
  const errors = (body as { errors?: { message?: string; data?: { errors?: { path?: string; message?: string }[] } }[] })?.errors;
  if (!errors?.length) return '';
  return errors
    .map((e) => e.data?.errors?.map((f) => `${f.path}: ${f.message}`).join('; ') || e.message)
    .filter(Boolean)
    .join('; ');
}

/**
 * Change something in the CMS (edit mode only): POST, PATCH or DELETE, return the JSON answer.
 * Throws with Payload's own explanation when it refuses (e.g. a required field left empty).
 */
export async function cmsSend<T>(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown, token?: string): Promise<T> {
  if (!cmsUrl) throw new Error(`cmsSend('${path}') was called, but CMS_URL isn't set`);
  const url = `${cmsUrl}${path}`;
  const auth: Record<string, string> = token ? { Authorization: `JWT ${token}` } : {};
  const response = await fetch(url, {
    method,
    headers: headers({ 'Content-Type': 'application/json', ...auth }),
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  }).catch((err: Error) => {
    throw new Error(`Couldn't reach the CMS at ${url}: ${err.message}`);
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payloadError(json) || `The CMS answered ${response.status} for ${url}`);
  return json as T;
}

/**
 * Upload a file to the CMS (edit mode only): POST multipart form data, return the JSON answer.
 * Payload reads the file from `file` and the other fields from `_payload` (a JSON string).
 */
export async function cmsUpload<T>(path: string, file: File, data: Record<string, unknown>): Promise<T> {
  if (!cmsUrl) throw new Error(`cmsUpload('${path}') was called, but CMS_URL isn't set`);
  const url = `${cmsUrl}${path}`;
  const form = new FormData();
  form.append('file', file, file.name);
  form.append('_payload', JSON.stringify(data));
  // No Content-Type header: fetch writes the multipart one itself, with its boundary.
  const response = await fetch(url, { method: 'POST', headers: headers(), body: form, signal: AbortSignal.timeout(120_000) }).catch(
    (err: Error) => {
      throw new Error(`Couldn't reach the CMS at ${url}: ${err.message}`);
    },
  );
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payloadError(json) || `The CMS answered ${response.status} for ${url}`);
  return json as T;
}
