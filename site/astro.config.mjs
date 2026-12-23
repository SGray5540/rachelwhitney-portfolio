// @ts-check
import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  // Used for canonical URLs and social preview links.
  site: 'https://rachelannwhitney.com',
  image: {
    // Large architectural renders: let Astro generate responsive sizes up to this width.
    layout: 'constrained',
  },
});
