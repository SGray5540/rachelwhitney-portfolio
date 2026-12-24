/**
 * Where every page gets its site-wide content from.
 *
 * Pages call `await getSettings()` instead of importing src/data/site.ts directly. With CMS_URL
 * set, the values come from the CMS (Site settings); without it, from src/data/site.ts as before.
 * Either way the pages get the same shape, so they don't need to know which one was used.
 */
import { art, site as localSite } from '../data/site';
import { cmsGet, cmsUrl } from './cms';

export type Settings = {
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
const isDev = import.meta.env.DEV === true;

function fromLocalFiles(): Settings {
  return { ...localSite, showArt: art.visible || isDev, accent: DEFAULT_ACCENT };
}

async function fromCms(): Promise<Settings> {
  const s = await cmsGet<CmsSiteSettings>('/api/globals/site-settings?depth=0');
  const { light, dark } = s.brand?.accent ?? {};
  // The colours go into a <style> tag, so only accept plain hex codes.
  if (!HEX.test(light ?? '') || !HEX.test(dark ?? '')) {
    throw new Error(`CMS returned unexpected accent colours: ${JSON.stringify(s.brand?.accent)}`);
  }
  return {
    name: s.name,
    role: s.role,
    degree: s.degree ?? undefined,
    school: s.school ?? undefined,
    location: s.location ?? undefined,
    description: s.description,
    email: s.email,
    linkedin: s.linkedin ?? '',
    indexable: s.indexable === true,
    showArt: s.showArt === true || isDev,
    accent: { light: light!, dark: dark! },
  };
}

// Every page asks for the settings; fetch them once per build and share the answer.
let settings: Promise<Settings> | undefined;

export function getSettings(): Promise<Settings> {
  settings ??= cmsUrl ? fromCms() : Promise.resolve(fromLocalFiles());
  return settings;
}
