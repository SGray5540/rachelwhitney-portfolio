import type { GlobalConfig } from 'payload'

import { richTextHtml } from '../fields/richTextHtml'
import { anyone, editorsOnly } from '../lib/access'

export const AboutPage: GlobalConfig = {
  slug: 'about-page',
  label: 'About page',
  admin: { group: 'Pages' },
  // Edits save as drafts; the site only uses what was last published.
  versions: { max: 20, drafts: true },
  access: { read: anyone, update: editorsOnly },
  fields: [
    { name: 'image', type: 'upload', relationTo: 'media' },
    { name: 'about', type: 'richText', required: true },
    richTextHtml('about'),
    { name: 'futureHeading', type: 'text', defaultValue: 'Looking ahead' },
    { name: 'future', type: 'richText' },
    richTextHtml('future'),
  ],
}
