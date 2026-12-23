import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/**
 * One markdown file in src/content/work/ = one project page.
 * To add a project: copy an existing .md file, change the fields at the top,
 * drop its images in src/assets/work/, and rewrite the text below the `---`.
 */
const work = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      subtitle: z.string(),
      category: z.enum(['project', 'making']),
      /** Lower numbers appear first on the home page. */
      order: z.number(),
      /** Short list shown under the subtitle, e.g. Education / Processing / Retail. */
      program: z.array(z.string()).default([]),
      term: z.string().optional(),
      studio: z.string().optional(),
      /** One-sentence summary for cards and link previews. */
      summary: z.string(),
      /** Tall image shown on the left of the project page (and cropped on cards). */
      strip: image(),
      stripAlt: z.string(),
      /** Which part of the strip image the home-page card shows, as a CSS object-position. */
      cardFocus: z.string().default('center 35%'),
      /** Optional smaller image at the top of the text column. */
      feature: image().optional(),
      featureAlt: z.string().optional(),
      award: z.string().optional(),
      designers: z.array(z.string()).default([]),
      software: z.array(z.string()).default([]),
      analog: z.array(z.string()).default([]),
      team: z.array(z.object({ name: z.string(), role: z.string() })).default([]),
      materials: z.array(z.object({ name: z.string(), note: z.string() })).default([]),
      gallery: z
        .array(
          z.object({
            image: image(),
            alt: z.string(),
            caption: z.string().optional(),
            /** 'full' = full width; 'half' = side by side with the next half image (good for tall photos). */
            span: z.enum(['full', 'half']).default('full'),
          }),
        )
        .default([]),
      /** Set to true to hide a page without deleting it. */
      draft: z.boolean().default(false),
    }),
});

export const collections = { work };
