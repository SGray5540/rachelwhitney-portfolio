/**
 * Photos in edit mode: details for the photo dialog, uploading a new photo into a spot (or as
 * a new gallery image), and changing a photo's description or crop.
 */
import { getImage } from 'astro:assets';

import { cmsFileUrl, cmsSend, cmsUpload } from '../../lib/cms';
import { docType, getIn, json, parseDoc, parsePath, readDraft, updateDraft, type Doc, type Segment } from './docs';

/** The photo fields edit mode may change, per kind of document. Anything else is refused. */
const PHOTO_PATHS: Record<string, RegExp> = {
  project: /^(strip|feature|gallery\.\d+\.image)$/,
  'about-page': /^image$/,
};
/** Lists a new photo can be added to: "gallery.+" means "a new gallery image at the end". */
const PHOTO_LISTS: Record<string, Record<string, (mediaId: number) => unknown>> = {
  project: { gallery: (image) => ({ image, span: 'full' }) },
};

/** Uploads she can send: what the editor's script produces after shrinking a photo. */
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PHOTO_BYTES = 25 * 1024 * 1024;

type CmsMedia = { id: number; url: string; alt?: string; width?: number; height?: number; focalX?: number; focalY?: number };

type Target = { doc: Doc; segments: Segment[]; addTo?: undefined } | { doc: Doc; addTo: string; segments?: undefined };

/** Checks the doc and path of a photo request: an existing spot, or "<list>.+" for a new one. */
function parseTarget(docValue: unknown, pathValue: unknown): Target | null {
  const doc = parseDoc(docValue);
  if (!doc || typeof pathValue !== 'string') return null;
  const list = pathValue.match(/^([a-z]+)\.\+$/)?.[1];
  if (list) return PHOTO_LISTS[docType(doc)]?.[list] ? { doc, addTo: list } : null;
  const path = parsePath(pathValue);
  if (!path || path.line !== undefined || !PHOTO_PATHS[docType(doc)]?.test(pathValue)) return null;
  return { doc, segments: path.segments };
}

/** The media document currently at a photo field in the latest draft. */
async function photoAt(doc: Doc, segments: Segment[]): Promise<CmsMedia | null> {
  const media = getIn(await readDraft(doc, 1), segments);
  return media && typeof media === 'object' && 'url' in media ? (media as CmsMedia) : null;
}

const clampPercent = (v: unknown, fallback: number) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 10) / 10)) : fallback;
};

/**
 * What the page needs to show a photo without reloading: resized versions served by this
 * edit site (the browser never talks to the CMS directly), plus its description and crop.
 */
async function photoForPage(m: CmsMedia) {
  const width = m.width ?? 1600;
  const height = m.height ?? 1200;
  const img = await getImage({
    src: cmsFileUrl(m.url),
    width,
    height,
    widths: [600, 1000, 1600, 2200].filter((w) => w < width).concat(width),
  });
  const focalX = m.focalX ?? 50;
  const focalY = m.focalY ?? 50;
  return { src: img.src, srcset: img.srcSet.attribute, width, height, alt: m.alt ?? '', focalX, focalY, focus: `${focalX}% ${focalY}%` };
}

const cleanAlt = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim();

/** GET /edit-api/photo: the photo in a spot, for the dialog (null when the spot is empty). */
export async function photoInfo(url: URL) {
  const target = parseTarget(url.searchParams.get('doc'), url.searchParams.get('path'));
  if (!target) return json({ error: 'That photo can’t be changed here.' }, 400);
  if (target.addTo) return json({ photo: null });
  const media = await photoAt(target.doc, target.segments);
  return json({ photo: media ? await photoForPage(media) : null });
}

/** POST /edit-api/photo: upload a new photo to the Media library, then use it in the draft. */
export async function uploadPhoto(request: Request) {
  const form = await request.formData().catch(() => null);
  if (!form) return json({ error: 'That upload didn’t arrive. Try again.' }, 400);
  const target = parseTarget(form.get('doc'), form.get('path'));
  if (!target) return json({ error: 'That photo can’t be changed here.' }, 400);

  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) return json({ error: 'Choose a photo first.' }, 400);
  if (!PHOTO_TYPES.has(file.type)) return json({ error: 'That kind of file can’t be used. Choose a JPEG or PNG photo.' }, 400);
  if (file.size > MAX_PHOTO_BYTES) return json({ error: 'That photo is too large (25 MB at most).' }, 400);

  const alt = cleanAlt(form.get('alt'));
  if (!alt) return json({ error: 'Add a short description of the photo first.' }, 400);
  if (alt.length > 300) return json({ error: 'Keep the description under 300 characters.' }, 400);

  // A plain file name: the CMS stores the file under it (and adds a number if it's taken).
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const base =
    file.name
      .replace(/\.[^.]*$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'photo';
  const named = new File([await file.arrayBuffer()], `${base}.${ext}`, { type: file.type });

  try {
    // Check the spot still exists (the page could be out of date) before uploading anything.
    const current = await readDraft(target.doc);
    if (target.segments) {
      const parent = getIn(current, target.segments.slice(0, -1));
      if (!parent || typeof parent !== 'object') {
        return json({ error: 'That part of the page no longer exists. Reload the page and try again.' }, 400);
      }
    }

    const { doc: media } = await cmsUpload<{ doc: CmsMedia }>('/api/media?depth=0', named, {
      alt,
      focalX: clampPercent(form.get('focalX'), 50),
      focalY: clampPercent(form.get('focalY'), 50),
    });

    // Point the field at the new photo (or add it to the list). The old photo stays in the
    // library, because the published site may still use it until she publishes.
    if (target.addTo) {
      const make = PHOTO_LISTS[docType(target.doc)][target.addTo];
      await updateDraft(target.doc, [target.addTo], (old) => [...(Array.isArray(old) ? old : []), make(media.id)], current);
    } else {
      await updateDraft(target.doc, target.segments, () => media.id, current);
    }
    return json({ ok: true, added: Boolean(target.addTo), photo: await photoForPage(media) });
  } catch (err) {
    return json({ error: (err as Error).message }, 400);
  }
}

/** POST /edit-api/photo-details: change a photo's description and/or crop point. */
export async function photoDetails(body: Record<string, unknown>) {
  const target = parseTarget(body.doc, body.path);
  if (!target?.segments) return json({ error: 'That photo can’t be changed here.' }, 400);
  const alt = typeof body.alt === 'string' ? cleanAlt(body.alt) : undefined;
  if (alt !== undefined && !alt) return json({ error: 'The description can’t be empty.' }, 400);
  if (alt && alt.length > 300) return json({ error: 'Keep the description under 300 characters.' }, 400);
  try {
    const media = await photoAt(target.doc, target.segments);
    if (!media) return json({ error: 'There’s no photo there yet. Choose one first.' }, 400);
    // The description and crop belong to the photo itself in the Media library, so they
    // change right away rather than as part of the page's draft.
    const { doc: updated } = await cmsSend<{ doc: CmsMedia }>('PATCH', `/api/media/${media.id}?depth=0`, {
      ...(alt !== undefined && { alt }),
      ...(body.focalX !== undefined && { focalX: clampPercent(body.focalX, media.focalX ?? 50) }),
      ...(body.focalY !== undefined && { focalY: clampPercent(body.focalY, media.focalY ?? 50) }),
    });
    return json({ ok: true, photo: await photoForPage(updated) });
  } catch (err) {
    return json({ error: (err as Error).message }, 400);
  }
}
