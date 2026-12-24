/**
 * Edit mode: the same site, rendered live from the CMS's drafts, with click-to-edit switched on.
 *
 * Started with `npm run edit` (EDIT_MODE=1). The public site is built without it, so none of the
 * editing code, markers or routes ever reach rachelannwhitney.com.
 */
export const EDIT = process.env.EDIT_MODE === '1';

/** Which CMS document a piece of the page belongs to. */
export const DOC = {
  settings: 'g:site-settings',
  home: 'g:home-page',
  about: 'g:about-page',
  resume: 'g:resume-page',
  project: (id: number | string) => `p:${id}`,
} as const;

export type EditKind = 'text' | 'list';

/**
 * Attributes that make an element editable in edit mode, and nothing otherwise.
 *
 *   <h1 {...editable(DOC.home, 'hero.tagline')}>…</h1>
 *
 * `path` is the field inside the document: "title", "hero.tagline", "sections.0.heading",
 * "program.2", or "sections.0.entries.1.detail@3" for the 4th line of a multi-line field.
 * `list` fields are shown joined with commas and saved back as a list.
 */
export function editable(doc: string | undefined, path: string, kind: EditKind = 'text'): Record<string, string> {
  if (!EDIT || !doc) return {};
  return { 'data-edit': `${doc}|${path}`, ...(kind !== 'text' && { 'data-edit-kind': kind }) };
}
