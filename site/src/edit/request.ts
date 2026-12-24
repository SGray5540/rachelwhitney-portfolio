/**
 * Per-request state in edit mode: the editor's login token and a cache, so each page render
 * fetches each CMS document once and always sees fresh drafts.
 *
 * The middleware runs the whole render inside `requestContext.run(...)`, so code deep inside
 * components (lib/cms.ts) can read the token without it being passed through every component.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export type RequestState = { token?: string; cache: Map<string, Promise<unknown>> };

export const requestContext = new AsyncLocalStorage<RequestState>();

export const currentToken = () => requestContext.getStore()?.token;

/** The cookie that holds the editor's login (a Payload token), only ever sent to the edit site. */
export const SESSION_COOKIE = 'raw-edit-session';
