import type { Access } from 'payload'

/**
 * Who can do what.
 *
 * The CMS is only reachable over Tailscale (and the private Docker network), so
 * "anonymous" here means the site builder container, not the internet. Even so,
 * drafts stay private: anonymous readers only ever see published content.
 */

/** Any logged-in editor (Rachel or Sam). */
export const editorsOnly: Access = ({ req }) => Boolean(req.user)

/** Editors see everything; everyone else sees only published documents. */
export const publishedOrEditors: Access = ({ req }) => {
  if (req.user) return true
  return { _status: { equals: 'published' } }
}

/** Readable by anyone who can reach the CMS (used for globals and media, which the builder needs). */
export const anyone: Access = () => true
