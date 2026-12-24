/**
 * Creating a new project from edit mode. It starts as a draft with just a title, so it's
 * invisible on the public site until she fills it in and publishes.
 */
import { cmsGet, cmsSend } from '../../lib/cms';
import { json, parseDoc } from './docs';

/** The same rule the CMS uses for page addresses: "Field Station!" → "field-station". */
const slugify = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** POST /edit-api/project { title } → { slug } of the new draft project. */
export async function createProject(body: Record<string, unknown>) {
  const title = typeof body.title === 'string' ? body.title.replace(/\s+/g, ' ').trim() : '';
  if (!title) return json({ error: 'Give the project a title first.' }, 400);
  if (title.length > 120) return json({ error: 'Keep the title under 120 characters.' }, 400);
  const base = slugify(title) || 'project';

  try {
    // Every existing project (drafts too), to pick a free address and put the new one last.
    const { docs } = await cmsGet<{ docs: { slug?: string; order?: number }[] }>('/api/projects?depth=0&limit=500&draft=true');
    const taken = new Set(docs.map((d) => d.slug));
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    const order = Math.max(0, ...docs.map((d) => d.order ?? 0)) + 1;

    // A draft can be saved with required fields still empty; publishing checks them.
    await cmsSend('POST', '/api/projects?depth=0&draft=true', { title, slug, order, category: 'project', _status: 'draft' });
    return json({ ok: true, slug });
  } catch (err) {
    return json({ error: (err as Error).message }, 400);
  }
}

/**
 * POST /edit-api/project-delete { doc }: throws away a project that has never been published
 * (one created by mistake, say). Published projects are left alone: removing those from the
 * live site belongs with the Projects page, where it can be done with care.
 */
export async function deleteDraftProject(body: Record<string, unknown>) {
  const doc = parseDoc(body.doc);
  if (doc?.kind !== 'project') return json({ error: 'That can’t be deleted here.' }, 400);
  try {
    // Without ?draft=true the CMS answers with the published version; a project that was never
    // published still says "draft" there.
    const live = await cmsGet<{ _status?: string }>(`/api/projects/${doc.id}?depth=0`);
    if (live._status !== 'draft') return json({ error: 'This project is on the live site, so it can’t be discarded here.' }, 400);
    await cmsSend('DELETE', `/api/projects/${doc.id}`);
    return json({ ok: true });
  } catch (err) {
    return json({ error: (err as Error).message }, 400);
  }
}

/** A stand-in for a project's main photo until she adds one (edit mode only). */
export const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
  <rect width="900" height="1200" fill="#ecebe6"/>
  <g fill="none" stroke="#8a8c91" stroke-width="10" stroke-linejoin="round" transform="translate(370 500)">
    <rect x="0" y="30" width="160" height="115" rx="14"/>
    <path d="M45 30 L60 5 H100 L115 30"/>
    <circle cx="80" cy="88" r="32"/>
  </g>
  <text x="450" y="720" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="38" fill="#6f727a">Add the main photo</text>
</svg>`;
