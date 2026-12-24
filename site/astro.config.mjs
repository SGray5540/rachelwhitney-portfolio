// @ts-check
import node from '@astrojs/node';
import { defineConfig } from 'astro/config';

import { editMode } from './src/edit/integration.mjs';

// Edit mode (npm run edit): pages render on request from the CMS's drafts, with editing on.
// The public site (npm run build) stays plain static files.
const EDIT = process.env.EDIT_MODE === '1';

// With CMS_URL set, the site's content comes from the CMS, and Astro may download and optimise
// images from that address (and only that address) during the build.
const cms = process.env.CMS_URL ? new URL(process.env.CMS_URL) : undefined;

// On the nucbox, the edit server sits behind Caddy, which answers at this address over HTTPS and
// passes requests on over plain HTTP inside Docker. Trusting Caddy's X-Forwarded-Host/Proto headers
// for this one address (and nothing else) lets the server see its real https:// address, which the
// "changes must come from this site" check and the secure login cookie both rely on.
const EDIT_HOST = process.env.EDIT_HOST || 'edit.rachelannwhitney.com';

// https://astro.build/config
export default defineConfig({
  // Used for canonical URLs and social preview links.
  site: 'https://rachelannwhitney.com',
  // The floating toolbar Astro adds in `npm run dev` (it never appears on the live site).
  devToolbar: { enabled: false },
  // Image and download caches. On the nucbox this points at a Docker volume, so each Publish only
  // processes new photos instead of all of them.
  ...(process.env.ASTRO_CACHE_DIR && { cacheDir: process.env.ASTRO_CACHE_DIR }),
  ...(EDIT && {
    output: 'server',
    adapter: node({ mode: 'standalone' }),
    integrations: [editMode()],
    // The edit server's own build goes in a separate folder, so Publish can build the public site
    // into dist/ while the edit server keeps running.
    outDir: './dist-edit',
    security: { allowedDomains: [{ hostname: EDIT_HOST, protocol: 'https' }] },
  }),
  image: {
    // Large architectural renders: let Astro generate responsive sizes up to this width.
    layout: 'constrained',
    remotePatterns: cms
      ? [{ protocol: cms.protocol.replace(':', ''), hostname: cms.hostname, ...(cms.port && { port: cms.port }) }]
      : [],
  },
});
