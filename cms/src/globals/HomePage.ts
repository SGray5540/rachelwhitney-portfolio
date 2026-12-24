import type { GlobalConfig } from 'payload'

import { homeBlocks } from '../blocks'
import { anyone, editorsOnly } from '../lib/access'

export const HomePage: GlobalConfig = {
  slug: 'home-page',
  label: 'Home page',
  admin: { group: 'Pages' },
  // Edits save as drafts; the site only uses what was last published.
  versions: { max: 20, drafts: true },
  access: { read: anyone, update: editorsOnly },
  fields: [
    {
      name: 'hero',
      type: 'group',
      fields: [
        { name: 'tagline', type: 'textarea', required: true, admin: { description: 'The one-line introduction.' } },
        { name: 'highlight', type: 'text', admin: { description: 'Short line under the tagline, e.g. an award.' } },
        {
          name: 'featured',
          label: 'Featured projects',
          type: 'relationship',
          relationTo: 'projects',
          hasMany: true,
          admin: { description: 'Listed beside the hero image, in this order. Drag to reorder.' },
        },
      ],
    },
    {
      name: 'sections',
      type: 'blocks',
      blocks: homeBlocks,
      admin: { description: 'Everything below the hero. Add, remove and drag sections into any order.' },
    },
  ],
}
