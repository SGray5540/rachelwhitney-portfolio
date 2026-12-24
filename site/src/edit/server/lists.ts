/**
 * Lists in edit mode: adding, removing and moving items (résumé entries, materials, team,
 * program tags, gallery photos…). Only the lists named here can be changed, and each says
 * what a new item starts out as. She then clicks the new item's text to fill it in.
 *
 * Built to work on any list of sections, so later on whole pages can be lists of blocks.
 */
import { docType, getIn, json, parseDoc, parsePath, readDraft, textLines, updateDraft } from './docs';

type ListRule = {
  /** What a new item starts as (placeholder text she types over). Omitted: items can't be added here. */
  make?: () => unknown;
  /** Which field of a new item gets the cursor ('' = the item itself is the text). */
  focus?: string;
  /** Lists of photos can switch each photo between full and half width. */
  spans?: boolean;
  max: number;
};

/** Paths are matched with the numbers replaced by "#": "sections.2.entries" → "sections.#.entries". */
const LISTS: Record<string, Record<string, ListRule>> = {
  project: {
    program: { make: () => 'New tag', focus: '', max: 12 },
    designers: { make: () => 'Name', focus: '', max: 20 },
    software: { make: () => 'Software', focus: '', max: 30 },
    analog: { make: () => 'Tool', focus: '', max: 30 },
    materials: { make: () => ({ name: 'Material', note: 'What it’s used for' }), focus: 'name', max: 30 },
    team: { make: () => ({ name: 'Name', role: 'Role' }), focus: 'name', max: 30 },
    // New gallery photos are added through the photo dialog (they need a photo first).
    gallery: { spans: true, max: 80 },
  },
  'resume-page': {
    sections: { make: () => ({ heading: 'New section', entries: [{ title: 'Title', dates: 'Dates', detail: '' }] }), focus: 'heading', max: 20 },
    'sections.#.entries': { make: () => ({ title: 'Title', role: '', dates: 'Dates', detail: '' }), focus: 'title', max: 40 },
    // The lines of an entry's detail text ("…detail@" = a list of its lines).
    'sections.#.entries.#.detail@': { make: () => 'New line', focus: '', max: 30 },
    skills: { make: () => ({ label: 'Skills', items: ['Skill'] }), focus: 'label', max: 20 },
  },
};

const ruleFor = (type: string, path: string) => LISTS[type]?.[path.replace(/\.\d+(?=\.|@|$)/g, '.#')];

const index = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null);

/** POST /edit-api/list { doc, path, op: 'add' | 'remove' | 'move' | 'span', index, to } */
export async function listOp(body: Record<string, unknown>) {
  const doc = parseDoc(body.doc);
  const pathText = typeof body.path === 'string' ? body.path : '';
  const lines = pathText.endsWith('@'); // a multi-line text, edited as a list of lines
  const path = parsePath(lines ? pathText.slice(0, -1) : pathText);
  const rule = doc && path && path.line === undefined ? ruleFor(docType(doc), pathText) : undefined;
  if (!doc || !path || !rule) return json({ error: 'That list can’t be changed here.' }, 400);

  try {
    const current = await readDraft(doc);
    const raw = getIn(current, path.segments);
    if (raw === undefined && path.segments.length > 1 && getIn(current, path.segments.slice(0, -1)) == null) {
      throw new Error('That part of the page no longer exists. Reload the page and try again.');
    }
    const items: unknown[] = lines ? textLines(raw) : Array.isArray(raw) ? [...raw] : [];
    const at = index(body.index);
    let focusIndex: number | null = null;

    switch (body.op) {
      case 'add': {
        if (!rule.make) return json({ error: 'Add photos with the “Add photo” button.' }, 400);
        if (items.length >= rule.max) return json({ error: `That list is full (${rule.max} at most).` }, 400);
        const where = at === null ? items.length : Math.min(at, items.length);
        items.splice(where, 0, rule.make());
        focusIndex = where;
        break;
      }
      case 'remove': {
        if (at === null || at >= items.length) throw new Error('That item no longer exists. Reload the page and try again.');
        items.splice(at, 1);
        break;
      }
      case 'move': {
        const to = index(body.to);
        if (at === null || at >= items.length || to === null || to >= items.length) {
          throw new Error('That item no longer exists. Reload the page and try again.');
        }
        const [moved] = items.splice(at, 1);
        items.splice(to, 0, moved);
        break;
      }
      case 'span': {
        if (!rule.spans || at === null || at >= items.length) return json({ error: 'That can’t be changed here.' }, 400);
        const item = items[at] as Record<string, unknown>;
        items[at] = { ...item, span: item.span === 'half' ? 'full' : 'half' };
        break;
      }
      default:
        return json({ error: 'That can’t be changed here.' }, 400);
    }

    await updateDraft(doc, path.segments, () => (lines ? items.join('\n') : items), current);

    // Where the cursor goes after the page reloads: the new item's first text.
    let focus: string | undefined;
    if (focusIndex !== null) {
      const base = lines ? `${pathText}${focusIndex}` : `${pathText}.${focusIndex}`;
      focus = rule.focus ? `${base}.${rule.focus}` : base;
    }
    return json({ ok: true, focus });
  } catch (err) {
    return json({ error: (err as Error).message }, 400);
  }
}
