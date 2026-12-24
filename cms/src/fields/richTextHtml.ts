import { convertLexicalToHTML } from '@payloadcms/richtext-lexical/html'
import type { Field } from 'payload'

/**
 * A computed, read-only HTML copy of a rich text field, for the site build.
 *
 * Rich text is stored as an editor document (JSON). The site wants plain HTML, so this adds
 * `<name>Html` next to it, worked out on every read and never stored. Indents and alignment are
 * left out so the site's own styles decide how text looks.
 */
export const richTextHtml = (source: string): Field => ({
  name: `${source}Html`,
  type: 'text',
  virtual: true,
  admin: { hidden: true },
  hooks: {
    afterRead: [
      ({ siblingData }) => {
        const doc = siblingData?.[source]
        if (!doc || typeof doc !== 'object' || !('root' in doc)) return ''
        return convertLexicalToHTML({
          data: doc,
          disableContainer: true,
          disableIndent: true,
          disableTextAlign: true,
        })
      },
    ],
  },
})
