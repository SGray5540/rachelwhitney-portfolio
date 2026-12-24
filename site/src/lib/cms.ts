/**
 * Talking to the CMS (Payload) at build time.
 *
 * The site only reads from the CMS while it's being built, never from a visitor's browser:
 * the CMS is private (Tailscale only), and the published site is plain static files.
 *
 * CMS_URL turns this on, e.g. CMS_URL=http://localhost:3000 for your local CMS.
 * When it isn't set (Cloudflare's builds today), the site uses the files in src/data/ instead.
 */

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
export async function cmsGet<T>(path: string): Promise<T> {
  // Calling this without a CMS configured is a mistake in the code, not a network problem.
  if (!cmsUrl) throw new Error(`cmsGet('${path}') was called, but CMS_URL isn't set`);

  const url = `${cmsUrl}${path}`;
  let response: Response;
  try {
    // AbortSignal.timeout cancels the request after 10 s, so a CMS that never answers
    // fails the build quickly instead of leaving it hanging.
    response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  } catch (err) {
    // No answer at all: the CMS is down, the address is wrong, or it timed out.
    throw new Error(`Couldn't reach the CMS at ${url}: ${(err as Error).message}`);
  }

  // An answer, but not a good one (404 = wrong path, 403 = not allowed, 500 = CMS error).
  if (!response.ok) throw new Error(`The CMS answered ${response.status} ${response.statusText} for ${url}`);

  return (await response.json()) as T;
}
