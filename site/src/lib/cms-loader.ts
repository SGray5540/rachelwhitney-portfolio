/**
 * Fills the `work` collection (project pages) from the CMS instead of src/content/work/.
 *
 * Each project's images are downloaded from the CMS into .cms-cache/ (not in git) during the
 * build, so Astro treats them exactly like local images: same resizing, same WebP output, same
 * pages. Images already downloaded are reused, so repeat builds only fetch what's new.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Loader } from 'astro/loaders';

import { cmsFileUrl, cmsGet } from './cms';

type CmsMedia = {
  url: string;
  filename: string;
  alt: string;
  filesize?: number | null;
  focalX?: number | null;
  focalY?: number | null;
};

type CmsProject = {
  slug: string;
  title: string;
  subtitle: string;
  summary: string;
  category: 'project' | 'making';
  order: number;
  program?: string[] | null;
  term?: string | null;
  studio?: string | null;
  award?: string | null;
  bodyHtml?: string | null;
  strip: CmsMedia;
  feature?: CmsMedia | null;
  gallery?: { image: CmsMedia; caption?: string | null; span: 'full' | 'half' }[] | null;
  designers?: string[] | null;
  software?: string[] | null;
  analog?: string[] | null;
  team?: { name: string; role: string }[] | null;
  materials?: { name: string; note: string }[] | null;
};

const CACHE = '.cms-cache/work';

export function cmsWorkLoader(): Loader {
  return {
    name: 'cms-work',
    load: async ({ config, store, parseData, logger }) => {
      const root = fileURLToPath(config.root);
      const mediaDir = join(root, CACHE, 'media');
      mkdirSync(mediaDir, { recursive: true });

      /** Downloads an image once and returns its path relative to the (virtual) entry file. */
      async function download(media: CmsMedia): Promise<string> {
        // The filename comes from the CMS; keep only safe characters so it can't point elsewhere.
        const name = media.filename.replace(/[^\w.-]/g, '_');
        const dest = join(mediaDir, name);
        if (!existsSync(dest) || (media.filesize && readFileSync(dest).length !== media.filesize)) {
          const url = cmsFileUrl(media.url);
          const res = await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch((err: Error) => {
            throw new Error(`Couldn't download ${url}: ${err.message}`);
          });
          if (!res.ok) throw new Error(`Couldn't download ${url}: ${res.status}`);
          writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
          logger.info(`downloaded ${name}`);
        }
        return `./media/${name}`;
      }

      // Anonymous requests only ever see published projects (see cms/src/lib/access.ts).
      const { docs } = await cmsGet<{ docs: CmsProject[] }>('/api/projects?depth=1&limit=200&sort=order');

      store.clear();
      for (const p of docs) {
        const relative = `${CACHE}/${p.slug}.json`;
        const absolute = join(root, relative);

        const data = {
          title: p.title,
          subtitle: p.subtitle,
          category: p.category,
          order: p.order,
          program: p.program ?? [],
          term: p.term ?? undefined,
          studio: p.studio ?? undefined,
          summary: p.summary,
          strip: await download(p.strip),
          stripAlt: p.strip.alt,
          // The focal point Rachel clicks in the CMS becomes the card crop.
          cardFocus: `${p.strip.focalX ?? 50}% ${p.strip.focalY ?? 35}%`,
          focus: `${p.strip.focalX ?? 50}% ${p.strip.focalY ?? 50}%`,
          feature: p.feature ? await download(p.feature) : undefined,
          featureAlt: p.feature?.alt,
          award: p.award ?? undefined,
          designers: p.designers ?? [],
          software: p.software ?? [],
          analog: p.analog ?? [],
          team: p.team ?? [],
          materials: p.materials ?? [],
          gallery: await Promise.all(
            (p.gallery ?? []).map(async (g) => ({
              image: await download(g.image),
              alt: g.image.alt,
              caption: g.caption ?? undefined,
              span: g.span,
            })),
          ),
        };

        // A small record of what came from the CMS; the entry's images are resolved next to it.
        writeFileSync(absolute, JSON.stringify(p, null, 2));
        const parsed = await parseData({ id: p.slug, data, filePath: absolute });
        store.set({
          id: p.slug,
          data: parsed,
          filePath: relative,
          digest: createHash('sha256').update(JSON.stringify(p)).digest('hex'),
          rendered: { html: p.bodyHtml ?? '' },
        });
      }
      logger.info(`${docs.length} projects from the CMS`);
    },
  };
}
