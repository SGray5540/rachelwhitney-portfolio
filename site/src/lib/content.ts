/**
 * Where every page gets its content from.
 *
 * Pages call these functions instead of importing src/data/site.ts or the content collection
 * directly. The same page code then works in three situations:
 *
 * - No CMS_URL (Cloudflare's builds today): local files, as before.
 * - CMS_URL set (a build of the public site): the published content in the CMS.
 * - Edit mode (npm run edit): the editor's latest drafts, fetched fresh on every page load.
 */
import type { ImageMetadata } from 'astro';
import { getCollection } from 'astro:content';

import {
  about as localAbout,
  art,
  future as localFuture,
  resume as localResume,
  site as localSite,
  skills as localSkills,
} from '../data/site';
import { DOC, EDIT } from '../edit/mode';
import { requestContext } from '../edit/request';
import { cmsFileUrl, cmsGet, cmsUrl } from './cms';

/** In edit mode, ask the CMS for the latest drafts rather than the published versions. */
const draft = EDIT ? '&draft=true' : '';
const isDev = import.meta.env.DEV === true;

/**
 * Fetch each thing once. Public build: once per build. Edit mode: once per page load (so a
 * reload always shows the latest drafts), using the cache the edit middleware sets up.
 */
const buildCache = new Map<string, Promise<unknown>>();
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const cache = requestContext.getStore()?.cache ?? buildCache;
  if (!cache.has(key)) cache.set(key, load());
  return cache.get(key) as Promise<T>;
}

// ─── Site settings ─────────────────────────────────────────────────────────────────────────

export type Settings = {
  /** The CMS document these came from, for edit mode (undefined when using local files). */
  doc?: string;
  name: string;
  role: string;
  degree?: string;
  school?: string;
  location?: string;
  description: string;
  email: string;
  linkedin: string;
  indexable: boolean;
  /** Build and link the Art page. Always true while developing locally, so it can be previewed. */
  showArt: boolean;
  /** Accent colours: `light` for white backgrounds, `dark` for the charcoal band. */
  accent: { light: string; dark: string };
};

/** The part of the CMS's Site settings the site uses (see cms/src/globals/SiteSettings.ts). */
type CmsSiteSettings = {
  name: string;
  role: string;
  degree?: string | null;
  school?: string | null;
  location?: string | null;
  description: string;
  email: string;
  linkedin?: string | null;
  indexable?: boolean | null;
  showArt?: boolean | null;
  brand: { accent: { light: string; dark: string } };
};

/** The colours in src/styles/global.css (oxblood at 55%), used when there's no CMS. */
const DEFAULT_ACCENT = { light: '#663537', dark: '#a45b5e' };
const HEX = /^#[0-9a-f]{6}$/i;

export function getSettings(): Promise<Settings> {
  return cached('settings', async () => {
    if (!cmsUrl) return { ...localSite, showArt: art.visible || isDev, accent: DEFAULT_ACCENT };

    const s = await cmsGet<CmsSiteSettings>(`/api/globals/site-settings?depth=0${draft}`);
    const { light, dark } = s.brand?.accent ?? {};
    // The colours go into a <style> tag, so only accept plain hex codes.
    if (!HEX.test(light ?? '') || !HEX.test(dark ?? '')) {
      throw new Error(`CMS returned unexpected accent colours: ${JSON.stringify(s.brand?.accent)}`);
    }
    return {
      doc: DOC.settings,
      name: s.name ?? '',
      role: s.role ?? '',
      degree: s.degree ?? undefined,
      school: s.school ?? undefined,
      location: s.location ?? undefined,
      description: s.description ?? '',
      email: s.email ?? '',
      linkedin: s.linkedin ?? '',
      indexable: s.indexable === true,
      showArt: s.showArt === true || isDev,
      accent: { light: light!, dark: dark! },
    };
  });
}

// ─── Home, About and Résumé pages ──────────────────────────────────────────────────────────

export type Home = { doc?: string; tagline: string; highlight?: string };

export type About = {
  doc?: string;
  /** The About text as HTML paragraphs. */
  html: string;
  futureHeading: string;
  futureHtml: string;
  /** Plain-text summary for search engines and link previews. */
  description: string;
  /** Image from the CMS (a URL the build downloads), or undefined to use the local watercolour. */
  image?: { src: string; alt: string };
};

export type Resume = {
  doc?: string;
  sections: { heading: string; entries: { title: string; role?: string; dates: string; detail: string[] }[] }[];
  skills: { label: string; items: string[] }[];
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const paragraphs = (lines: readonly string[]) => lines.map((p) => `<p>${escapeHtml(p)}</p>`).join('');
/** The text of the nth <p> in some HTML, for meta descriptions. */
const nthParagraphText = (html: string, n: number) =>
  (html.match(/<p[^>]*>([\s\S]*?)<\/p>/g)?.[n] ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();

export function getHome(): Promise<Home> {
  return cached('home', async () => {
    if (!cmsUrl) return { tagline: localSite.tagline, highlight: localSite.highlight };
    const h = await cmsGet<{ hero?: { tagline?: string | null; highlight?: string | null } }>(
      `/api/globals/home-page?depth=0${draft}`,
    );
    return { doc: DOC.home, tagline: h.hero?.tagline ?? '', highlight: h.hero?.highlight ?? undefined };
  });
}

export function getAbout(): Promise<About> {
  return cached('about', async () => {
    if (!cmsUrl) {
      return {
        html: paragraphs(localAbout),
        futureHeading: 'Future',
        futureHtml: paragraphs(localFuture),
        description: localAbout[1],
      };
    }
    const a = await cmsGet<{
      aboutHtml?: string;
      futureHeading?: string | null;
      futureHtml?: string;
      image?: { url: string; alt: string } | null;
    }>(`/api/globals/about-page?depth=1${draft}`);
    const html = a.aboutHtml ?? '';
    return {
      doc: DOC.about,
      html,
      futureHeading: a.futureHeading || 'Future',
      futureHtml: a.futureHtml ?? '',
      description: nthParagraphText(html, 1) || nthParagraphText(html, 0),
      image: a.image ? { src: cmsFileUrl(a.image.url), alt: a.image.alt } : undefined,
    };
  });
}

export function getResume(): Promise<Resume> {
  return cached('resume', async () => {
    if (!cmsUrl) return { sections: localResume, skills: localSkills };
    const r = await cmsGet<{
      sections?:
        | { heading: string; entries?: { title: string; role?: string | null; dates: string; detail?: string | null }[] | null }[]
        | null;
      skills?: { label: string; items?: string[] | null }[] | null;
    }>(`/api/globals/resume-page?depth=0${draft}`);
    return {
      doc: DOC.resume,
      sections: (r.sections ?? []).map((s) => ({
        heading: s.heading ?? '',
        entries: (s.entries ?? []).map((e) => ({
          title: e.title ?? '',
          role: e.role ?? undefined,
          dates: e.dates ?? '',
          // "One line per item" in the CMS. Edit mode counts lines the same way (blank ones skipped).
          detail: (e.detail ?? '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean),
        })),
      })),
      skills: (r.skills ?? []).map((s) => ({ label: s.label ?? '', items: s.items ?? [] })),
    };
  });
}

// ─── Projects ──────────────────────────────────────────────────────────────────────────────

/**
 * An image: a local/downloaded one Astro has already analysed (public build), or a CMS URL with
 * its size (edit mode, where Astro resizes it on request). Spread it into <Image {...img} />.
 */
export type Img = { src: ImageMetadata } | { src: string; width: number; height: number };

/** The full-size URL of an image, for "open full-size" links. */
export const imgUrl = (img: Img) => (typeof img.src === 'string' ? img.src : img.src.src);

export type Work = {
  /** The page address: /work/<id>/ */
  id: string;
  /** The CMS document, for edit mode. */
  doc?: string;
  /** The write-up as HTML. */
  html: string;
  data: {
    title: string;
    subtitle: string;
    category: 'project' | 'making';
    order: number;
    program: string[];
    term?: string;
    studio?: string;
    summary: string;
    strip: Img;
    stripAlt: string;
    cardFocus: string;
    /** The strip's focal point as a CSS object-position (CMS only; local files use the CSS default). */
    focus?: string;
    /** Edit mode: a new project without its main photo yet (a placeholder is shown instead). */
    needsPhoto?: boolean;
    /** Edit mode: never published (only these can be discarded from their page). */
    neverPublished?: boolean;
    feature?: Img;
    featureAlt?: string;
    award?: string;
    designers: string[];
    software: string[];
    analog: string[];
    team: { name: string; role: string }[];
    materials: { name: string; note: string }[];
    gallery: { image: Img; alt: string; caption?: string; span: 'full' | 'half' }[];
  };
};

type CmsMedia = { url: string; alt: string; width?: number | null; height?: number | null; focalX?: number | null; focalY?: number | null };
type CmsProject = {
  id: number;
  slug: string;
  title?: string | null;
  subtitle?: string | null;
  summary?: string | null;
  category?: 'project' | 'making' | null;
  order?: number | null;
  program?: string[] | null;
  term?: string | null;
  studio?: string | null;
  award?: string | null;
  bodyHtml?: string | null;
  strip?: CmsMedia | null;
  feature?: CmsMedia | null;
  gallery?: { image?: CmsMedia | null; caption?: string | null; span?: 'full' | 'half' | null }[] | null;
  designers?: string[] | null;
  software?: string[] | null;
  analog?: string[] | null;
  team?: { name: string; role: string }[] | null;
  materials?: { name: string; note: string }[] | null;
};

const remote = (m: CmsMedia): Img => ({ src: cmsFileUrl(m.url), width: m.width ?? 1600, height: m.height ?? 1200 });

/** Stands in for the main photo of a new project until she adds one (served by edit mode). */
const PLACEHOLDER: CmsMedia = { url: '/edit-api/placeholder.svg', alt: '', width: 900, height: 1200 };

/** Edit mode: projects straight from the CMS, drafts included, images served by URL. */
async function liveWork(): Promise<Work[]> {
  const { docs } = await cmsGet<{ docs: CmsProject[] }>(`/api/projects?depth=1&limit=200&sort=order${draft}`);
  // Which projects are on the live site. (Logged in, the CMS would also list never-published
  // ones, so ask for published ones by name.)
  const live = await cmsGet<{ docs: { id: number }[] }>(
    '/api/projects?depth=0&limit=200&select[id]=true&where[_status][equals]=published',
  );
  const liveIds = new Set(live.docs.map((d) => d.id));
  return docs
    .map((p) => ({ ...p, needsPhoto: !p.strip, strip: p.strip ?? PLACEHOLDER }))
    .map((p) => ({
      id: p.slug,
      doc: DOC.project(p.id),
      html: p.bodyHtml ?? '',
      data: {
        title: p.title ?? '',
        subtitle: p.subtitle ?? '',
        category: p.category ?? 'project',
        order: p.order ?? 100,
        program: p.program ?? [],
        term: p.term ?? undefined,
        studio: p.studio ?? undefined,
        summary: p.summary ?? '',
        strip: p.needsPhoto ? { src: PLACEHOLDER.url, width: 900, height: 1200 } : remote(p.strip),
        needsPhoto: p.needsPhoto,
        neverPublished: !liveIds.has(p.id),
        stripAlt: p.strip.alt,
        cardFocus: `${p.strip.focalX ?? 50}% ${p.strip.focalY ?? 35}%`,
        focus: `${p.strip.focalX ?? 50}% ${p.strip.focalY ?? 50}%`,
        feature: p.feature ? remote(p.feature) : undefined,
        featureAlt: p.feature?.alt,
        award: p.award ?? undefined,
        designers: p.designers ?? [],
        software: p.software ?? [],
        analog: p.analog ?? [],
        team: p.team ?? [],
        materials: p.materials ?? [],
        gallery: (p.gallery ?? [])
          .filter((g) => g.image)
          .map((g) => ({ image: remote(g.image!), alt: g.image!.alt, caption: g.caption ?? undefined, span: g.span ?? 'full' })),
      },
    }));
}

/** Public build: the `work` content collection (local markdown, or the CMS loader). */
async function collectionWork(): Promise<Work[]> {
  const entries = await getCollection('work', ({ data }) => !data.draft);
  return entries.map((entry) => {
    const d = entry.data;
    return {
      id: entry.id,
      html: entry.rendered?.html ?? '',
      data: {
        ...d,
        strip: { src: d.strip },
        feature: d.feature ? { src: d.feature } : undefined,
        gallery: d.gallery.map((g) => ({ ...g, image: { src: g.image } })),
      },
    };
  });
}

/** All published projects (or, in edit mode, all projects with their drafts), in order. */
export function getWork(): Promise<Work[]> {
  return cached('work', async () => {
    const work = EDIT ? await liveWork() : await collectionWork();
    return work.sort((a, b) => a.data.order - b.data.order);
  });
}
