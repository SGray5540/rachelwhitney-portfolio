import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { CollectionConfig } from 'payload'
import sharp from 'sharp'

import { anyone, editorsOnly } from '../lib/access'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/** Image formats we re-encode on upload to remove hidden metadata. */
const STRIPPABLE = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/tiff', 'image/avif', 'image/heic', 'image/heif'])

export const Media: CollectionConfig = {
  slug: 'media',
  admin: {
    group: 'Content',
    description: 'Images and files used on the site. Alt text describes the image for people using screen readers.',
  },
  access: {
    read: anyone,
    create: editorsOnly,
    update: editorsOnly,
    delete: editorsOnly,
  },
  upload: {
    // Stored on a Docker volume in production (MEDIA_DIR), never in git.
    staticDir: process.env.MEDIA_DIR || path.resolve(dirname, '../../media'),
    // Raster images and PDFs only. SVGs can carry scripts, so logos go in the Logos section,
    // which cleans them on save; Media never accepts them.
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/tiff', 'image/heic', 'image/heif', 'application/pdf'],
    // Lets Rachel click the part of an image that matters; cards and crops keep it in view.
    focalPoint: true,
    imageSizes: [{ name: 'thumbnail', width: 480 }],
    adminThumbnail: 'thumbnail',
  },
  hooks: {
    beforeOperation: [
      /**
       * Privacy: phone and camera photos carry hidden EXIF metadata, often including
       * the GPS location where they were taken. Re-encoding with sharp drops all of it
       * (sharp only keeps metadata when asked to). `.rotate()` first applies the
       * EXIF orientation so photos don't end up sideways once that tag is gone.
       */
      async ({ operation, req }) => {
        const file = req.file
        if ((operation === 'create' || operation === 'update') && file && STRIPPABLE.has(file.mimetype)) {
          const cleaned = await sharp(file.data).rotate().toBuffer()
          file.data = cleaned
          file.size = cleaned.length
        }
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      label: 'Alt text',
      type: 'text',
      required: true,
      admin: { description: 'A short description of the image, e.g. "Physical model of the gridshell hub."' },
    },
    {
      name: 'caption',
      type: 'text',
    },
  ],
}
