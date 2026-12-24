/**
 * Checks the access rules against a real database.
 * Needs the dev database running (npm run db:up) and cms/.env filled in.
 * Run with: npm run test:int
 */
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import config from '@/payload.config'

let payload: Payload
const created: { collection: 'projects' | 'media' | 'logos'; id: number }[] = []

// A 1×1 white JPEG, so the test doesn't need an image file on disk.
const tinyJpeg = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==',
  'base64',
)

beforeAll(async () => {
  payload = await getPayload({ config: await config })
})

afterAll(async () => {
  for (const doc of created.reverse()) {
    await payload.delete({ collection: doc.collection, id: doc.id })
  }
})

describe('access rules', () => {
  it('hides drafts from anonymous readers but shows published projects', async () => {
    const media = await payload.create({
      collection: 'media',
      data: { alt: 'test image' },
      file: {
        data: tinyJpeg,
        mimetype: 'image/jpeg',
        name: 'access-test.jpg',
        size: tinyJpeg.length,
      },
    })
    created.push({ collection: 'media', id: media.id })

    const base = {
      subtitle: 's',
      summary: 's',
      category: 'project' as const,
      order: 999,
      strip: media.id,
    }
    const draft = await payload.create({
      collection: 'projects',
      data: { ...base, title: 'Access test draft', _status: 'draft' },
      draft: true,
    })
    const published = await payload.create({
      collection: 'projects',
      data: { ...base, title: 'Access test published', _status: 'published' },
    })
    created.push(
      { collection: 'projects', id: draft.id },
      { collection: 'projects', id: published.id },
    )

    // overrideAccess: false = apply the access rules, as for an anonymous HTTP request.
    const asAnonymous = await payload.find({
      collection: 'projects',
      overrideAccess: false,
      where: { order: { equals: 999 } },
    })
    const titles = asAnonymous.docs.map((d) => d.title)
    expect(titles).toContain('Access test published')
    expect(titles).not.toContain('Access test draft')
  })

  it('does not let anonymous readers list editor accounts', async () => {
    await expect(payload.find({ collection: 'users', overrideAccess: false })).rejects.toThrow()
  })

  it('does not let anonymous visitors create content', async () => {
    await expect(
      payload.create({
        collection: 'projects',
        overrideAccess: false,
        data: { title: 'x', subtitle: 'x', summary: 'x', category: 'project', order: 1, strip: 1 },
      }),
    ).rejects.toThrow()
  })

  it('lets the site builder read logos and the computed brand, but only editors add logos', async () => {
    const logo = await payload.create({
      collection: 'logos',
      data: {
        name: 'Access test logo',
        source: 'custom',
        svg: '<svg viewBox="0 0 10 10" onload="alert(1)"><path d="M0 0L9 9"/></svg>',
      },
    })
    created.push({ collection: 'logos', id: logo.id })
    expect(logo.svg).not.toContain('onload')

    const read = await payload.findByID({ collection: 'logos', id: logo.id, overrideAccess: false })
    expect(read.name).toBe('Access test logo')
    await expect(
      payload.create({
        collection: 'logos',
        overrideAccess: false,
        data: { name: 'x', source: 'custom', svg: '<svg viewBox="0 0 1 1"></svg>' },
      }),
    ).rejects.toThrow()

    const settings = await payload.findGlobal({ slug: 'site-settings', overrideAccess: false })
    expect(settings.brand?.accent.light).toMatch(/^#[0-9a-f]{6}$/)
    expect(settings.brand?.logo.svg).toContain('<svg')
  })

  it('refuses SVG files in Media (logos go through the Logos section, which cleans them)', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    )
    await expect(
      payload.create({
        collection: 'media',
        data: { alt: 'svg test' },
        file: { data: svg, mimetype: 'image/svg+xml', name: 'evil.svg', size: svg.length },
      }),
    ).rejects.toThrow()
  })

  it('strips GPS and camera metadata from uploaded photos', async () => {
    // JPEG with an EXIF block containing a GPS pointer (tag 0x8825), built by hand.
    const exif = Buffer.from(
      '457869660000' + // "Exif\0\0"
        '49492a0008000000' + // little-endian TIFF header, first IFD at offset 8
        '0100' + // 1 entry
        '25880400010000001a000000' + // tag 0x8825 (GPSInfo), LONG, count 1, offset 26
        '00000000' + // no next IFD
        '0000', // empty GPS IFD
      'hex',
    )
    const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0, exif.length + 2]), exif])
    const withGps = Buffer.concat([tinyJpeg.subarray(0, 2), app1, tinyJpeg.subarray(2)])
    expect(withGps.includes(Buffer.from([0x25, 0x88]))).toBe(true)

    const media = await payload.create({
      collection: 'media',
      data: { alt: 'gps test' },
      file: { data: withGps, mimetype: 'image/jpeg', name: 'gps-test.jpg', size: withGps.length },
    })
    created.push({ collection: 'media', id: media.id })

    const fs = await import('node:fs/promises')
    const path = await import('node:path')
    const stored = await fs.readFile(path.join(mediaStaticDir(), media.filename!))
    expect(stored.includes(Buffer.from('Exif'))).toBe(false)
  })
})

function mediaStaticDir(): string {
  const media = payload.collections.media.config.upload
  return typeof media === 'object' && media.staticDir ? media.staticDir : 'media'
}
