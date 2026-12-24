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

// https://astro.build/config
export default defineConfig({
  // Used for canonical URLs and social preview links.
  site: 'https://rachelannwhitney.com',
  // The floating toolbar Astro adds in `npm run dev` (it never appears on the live site).
  devToolbar: { enabled: false },
  ...(EDIT && { output: 'server', adapter: node({ mode: 'standalone' }), integrations: [editMode()] }),
  image: {
    // Large architectural renders: let Astro generate responsive sizes up to this width.
    layout: 'constrained',
    remotePatterns: cms
      ? [{ protocol: cms.protocol.replace(':', ''), hostname: cms.hostname, ...(cms.port && { port: cms.port }) }]
      : [],
  },
});
