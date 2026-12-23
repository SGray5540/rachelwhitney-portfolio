import type { GlobalConfig } from 'payload'

import { anyone, editorsOnly } from '../lib/access'

export const AboutPage: GlobalConfig = {
  slug: 'about-page',
  label: 'About page',
  admin: { group: 'Pages' },
  versions: { max: 20 },
  access: { read: anyone, update: editorsOnly },
  fields: [
    { name: 'image', type: 'upload', relationTo: 'media' },
    { name: 'about', type: 'richText', required: true },
    { name: 'futureHeading', type: 'text', defaultValue: 'Looking ahead' },
    { name: 'future', type: 'richText' },
  ],
}
