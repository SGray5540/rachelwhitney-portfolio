// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Used for canonical URLs and social preview links.
  site: 'https://rachelannwhitney.com',
  // The floating toolbar Astro adds in `npm run dev` (it never appears on the live site).
  devToolbar: { enabled: false },
  image: {
    // Large architectural renders: let Astro generate responsive sizes up to this width.
    layout: 'constrained',
  },
});
