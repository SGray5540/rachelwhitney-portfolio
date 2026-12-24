/**
 * Edit mode's gatekeeper. Every request must come from a logged-in editor, except the login
 * page itself and the site's static files (styles, fonts, icons).
 */
import { defineMiddleware } from 'astro:middleware';

import { cmsGet } from '../lib/cms';
import { editChrome } from './chrome';
import { requestContext, SESSION_COOKIE } from './request';

const OPEN = [/^\/login\/?$/, /^\/edit-api\/login$/, /^\/_astro\//, /^\/@/, /^\/node_modules\//, /^\/src\//, /\.(css|js|woff2?|svg|png|ico|txt|webmanifest)$/];

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url, cookies } = context;

  // Changes must come from the edit site's own pages: refuse anything posted from elsewhere.
  if (!['GET', 'HEAD'].includes(request.method) && request.headers.get('origin') !== url.origin) {
    return new Response('Forbidden', { status: 403 });
  }

  const token = cookies.get(SESSION_COOKIE)?.value;
  const isOpen = OPEN.some((re) => re.test(url.pathname));
  const toLogin = () =>
    url.pathname.startsWith('/edit-api/')
      ? new Response(JSON.stringify({ error: 'Please log in again.' }), { status: 401 })
      : context.redirect(`/login?next=${encodeURIComponent(url.pathname)}`);

  if (!isOpen) {
    if (!token) return toLogin();
    // Check the login is still valid (tokens expire after a week, or the account was removed).
    const me = await requestContext.run({ token, cache: new Map() }, () =>
      cmsGet<{ user: { id: number } | null }>('/api/users/me').catch(() => ({ user: null })),
    );
    if (!me.user) {
      cookies.delete(SESSION_COOKIE, { path: '/' });
      return toLogin();
    }
  }

  // Render the whole page inside the request's context, so every CMS request carries the token.
  // The page is fully rendered before it's sent (no streaming), so nothing runs outside it.
  return requestContext.run({ token, cache: new Map() }, async () => {
    const response = await next();
    const type = response.headers.get('content-type') ?? '';
    if (!type.includes('text/html')) return response;
    let html = await response.text();
    // Every site page gets the edit bar and photo dialog (not the login page: it's not logged in).
    if (!isOpen && html.includes('</body>')) {
      const at = html.lastIndexOf('</body>');
      html = html.slice(0, at) + editChrome() + html.slice(at);
    }
    const headers = new Headers(response.headers);
    // Never let a browser or proxy keep a copy of a page with unpublished drafts on it.
    headers.set('cache-control', 'no-store');
    headers.set('x-robots-tag', 'noindex, nofollow');
    return new Response(html, { status: response.status, headers });
  });
});
