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

type EditOptions = {
  kind?: EditKind;
  /** Shown faintly while the field is empty, e.g. "Add a subtitle". */
  placeholder?: string;
  /** Optional detail: while empty, only shown when the pointer is over its list item. */
  hideEmpty?: boolean;
};

/**
 * Attributes that make an element editable in edit mode, and nothing otherwise.
 *
 *   <h1 {...editable(DOC.home, 'hero.tagline')}>…</h1>
 *   <span {...editable(doc, 'award', { placeholder: 'Add an award' })}>…</span>
 *
 * `path` is the field inside the document: "title", "hero.tagline", "sections.0.heading",
 * "program.2", or "sections.0.entries.1.detail@3" for the 4th line of a multi-line field.
 * `list` fields are shown joined with commas and saved back as a list.
 */
export function editable(doc: string | undefined, path: string, options: EditKind | EditOptions = {}): Record<string, string> {
  if (!EDIT || !doc) return {};
  const { kind = 'text', placeholder, hideEmpty } = typeof options === 'string' ? { kind: options } : options;
  return {
    'data-edit': `${doc}|${path}`,
    ...(kind !== 'text' && { 'data-edit-kind': kind }),
    ...(placeholder && { 'data-placeholder': placeholder }),
    ...(hideEmpty && { 'data-hide-empty': '' }),
  };
}

/** A formatted-text area (paragraphs, subheadings, bold, italics, links, bullet lists). */
export function editableRich(doc: string | undefined, path: string, placeholder = 'Start writing…'): Record<string, string> {
  if (!EDIT || !doc) return {};
  return { 'data-edit-rich': `${doc}|${path}`, 'data-placeholder': placeholder };
}

/**
 * A list whose items can be added, removed and moved. Put it on the element that contains
 * the items, and `listItem()` on each item. `noun` names one item in buttons ("Add material").
 * `addWith: 'photo'` adds items through the photo dialog (galleries).
 */
export function editableList(doc: string | undefined, path: string, noun: string, addWith?: 'photo'): Record<string, string> {
  if (!EDIT || !doc) return {};
  return { 'data-list': `${doc}|${path}`, 'data-list-noun': noun, ...(addWith && { 'data-list-add': addWith }) };
}

/** Marks one item of the nearest `editableList` (its position is counted on the page). */
export const listItem = (): Record<string, string> => (EDIT ? { 'data-list-item': '' } : {});

/**
 * Attributes that make a photo replaceable in edit mode, and nothing otherwise.
 *
 *   <Image {...img} {...editablePhoto(entry.doc, 'strip', true)} />
 *
 * `path` is the photo field inside the document ("strip", "gallery.2.image", "image").
 * `crop` marks photos the page shows cropped, whose focal point decides what stays in view.
 */
export function editablePhoto(doc: string | undefined, path: string, crop = false): Record<string, string> {
  if (!EDIT || !doc) return {};
  return { 'data-edit-photo': `${doc}|${path}`, ...(crop && { 'data-edit-photo-crop': '' }) };
}
