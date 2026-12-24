/**
 * One-time import of the current site content into the CMS:
 * projects (site/src/content/work/*.md), their images, the settings, bio
 * and résumé from site/src/data/site.ts, and the logo catalog from brand/.
 *
 * Run from cms/ with the dev database up:   npm run import:site
 *
 * Safe to re-run: projects whose slug already exists and images whose filename
 * already exists are skipped. Globals are only filled in while they're empty.
 * Catalog logos are added if missing, and their SVG refreshed if brand/ changed.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import config from '@payload-config'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { getPayload } from 'payload'
import { parse as parseYaml } from 'yaml'

import { about, art, future, resume, site, skills } from '../../site/src/data/site'
import { catalog } from '../src/brand/catalog'
import { sanitizeSvg } from '../src/lib/svg'
import type { SiteSetting } from '../src/payload-types'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const SITE = path.resolve(dirname, '../../site')
const WORK_DIR = path.join(SITE, 'src/content/work')

type Frontmatter = {
  title: string
  subtitle: string
  category: 'project' | 'making'
  order: number
  program?: string[]
  term?: string
  studio?: string
  summary: string
  strip: string
  stripAlt: string
  cardFocus?: string
  feature?: string
  featureAlt?: string
  award?: string
  designers?: string[]
  software?: string[]
  analog?: string[]
  team?: { name: string; role: string }[]
  materials?: { name: string; note: string }[]
  gallery?: { image: string; alt: string; caption?: string; span?: 'full' | 'half' }[]
  draft?: boolean
}

const payload = await getPayload({ config })
const editorConfig = await editorConfigFactory.default({ config: payload.config })
const toRichText = (markdown: string) => convertMarkdownToLexical({ editorConfig, markdown })

/** "center 78%" → { focalX: 50, focalY: 78 } (Payload stores focal points as percentages). */
function focalFrom(position?: string): { focalX: number; focalY: number } | undefined {
  if (!position) return undefined
  const words: Record<string, number> = { left: 0, top: 0, center: 50, right: 100, bottom: 100 }
  const [x, y = 'center'] = position.trim().split(/\s+/)
  const pct = (v: string) => (v.endsWith('%') ? parseFloat(v) : (words[v] ?? 50))
  return { focalX: pct(x), focalY: pct(y) }
}

const mediaCache = new Map<string, number>()

/** Uploads an image once (by filename) and returns its id. */
async function upload(relativePath: string, alt: string, focal?: string): Promise<number> {
  const file = path.resolve(WORK_DIR, relativePath)
  const name = path.basename(file)
  if (mediaCache.has(name)) return mediaCache.get(name)!

  const existing = await payload.find({
    collection: 'media',
    where: { filename: { equals: name } },
    limit: 1,
  })
  if (existing.docs[0]) {
    mediaCache.set(name, existing.docs[0].id)
    return existing.docs[0].id
  }

  const doc = await payload.create({
    collection: 'media',
    data: { alt, ...focalFrom(focal) },
    filePath: file,
  })
  console.log(`  image  ${name}`)
  mediaCache.set(name, doc.id)
  return doc.id
}

function readProject(file: string): { data: Frontmatter; body: string; slug: string } {
  const raw = fs.readFileSync(file, 'utf8')
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!match) throw new Error(`No frontmatter in ${file}`)
  return {
    data: parseYaml(match[1]) as Frontmatter,
    body: match[2].trim(),
    slug: path.basename(file, '.md'),
  }
}

// ── Projects ────────────────────────────────────────────────────────────────
console.log('Projects')
const projectIds = new Map<string, number>()

for (const file of fs
  .readdirSync(WORK_DIR)
  .filter((f) => f.endsWith('.md'))
  .sort()) {
  const { data: fm, body, slug } = readProject(path.join(WORK_DIR, file))

  const existing = await payload.find({
    collection: 'projects',
    where: { slug: { equals: slug } },
    limit: 1,
    draft: true,
  })
  if (existing.docs[0]) {
    console.log(`  skip   ${slug} (already imported)`)
    projectIds.set(slug, existing.docs[0].id)
    continue
  }

  const strip = await upload(fm.strip, fm.stripAlt, fm.cardFocus ?? 'center 35%') // same default as the site
  const feature = fm.feature ? await upload(fm.feature, fm.featureAlt ?? fm.title) : undefined
  const gallery = []
  for (const item of fm.gallery ?? []) {
    gallery.push({
      image: await upload(item.image, item.alt),
      caption: item.caption,
      span: item.span ?? 'full',
    })
  }

  const status = fm.draft ? 'draft' : 'published'
  const doc = await payload.create({
    collection: 'projects',
    draft: status === 'draft',
    data: {
      _status: status,
      slug,
      title: fm.title,
      subtitle: fm.subtitle,
      summary: fm.summary,
      category: fm.category,
      order: fm.order,
      program: fm.program ?? [],
      term: fm.term,
      studio: fm.studio,
      award: fm.award,
      body: body ? toRichText(body) : undefined,
      strip,
      feature,
      gallery,
      designers: fm.designers ?? [],
      software: fm.software ?? [],
      analog: fm.analog ?? [],
      team: fm.team ?? [],
      materials: fm.materials ?? [],
    },
  })
  projectIds.set(slug, doc.id)
  console.log(`  added  ${slug} (${status})`)
}

// ── Logos (the catalog from brand/) ─────────────────────────────────────────
console.log('Logos')
const logoIds = new Map<string, number>()
for (const logo of catalog.logos) {
  const data = {
    name: logo.name,
    slug: logo.slug,
    svg: logo.svg,
    description: logo.description,
    family: logo.family,
    order: logo.order,
    source: 'catalog' as const,
  }
  const existing = await payload.find({
    collection: 'logos',
    where: { slug: { equals: logo.slug } },
    limit: 1,
  })
  const doc = existing.docs[0]
  if (!doc) {
    logoIds.set(logo.slug, (await payload.create({ collection: 'logos', data })).id)
    console.log(`  added  ${logo.slug}`)
  } else {
    logoIds.set(logo.slug, doc.id)
    // Keep catalog logos in step with brand/, but never touch ones edited or added in the CMS.
    // (Compare the cleaned SVG: that's the form the CMS stores.)
    if (
      doc.source === 'catalog' &&
      (doc.svg !== sanitizeSvg(logo.svg) || doc.description !== logo.description)
    ) {
      await payload.update({ collection: 'logos', id: doc.id, data })
      console.log(`  update ${logo.slug}`)
    }
  }
}
// Second pass: "based on" links need both logos to exist first.
for (const logo of catalog.logos) {
  const basedOn = logo.basedOn ? logoIds.get(logo.basedOn) : undefined
  if (basedOn)
    await payload.update({ collection: 'logos', id: logoIds.get(logo.slug)!, data: { basedOn } })
}
console.log(`  ${catalog.logos.length} catalog logos ready`)

// ── Globals (only while still empty) ───────────────────────────────────────
console.log('Pages and settings')

const settings = await payload.findGlobal({ slug: 'site-settings' })
if (!settings.name) {
  await payload.updateGlobal({
    slug: 'site-settings',
    data: {
      _status: 'published',
      name: site.name,
      role: site.role,
      degree: site.degree,
      school: site.school,
      location: site.location,
      description: site.description,
      email: site.email,
      linkedin: site.linkedin || undefined,
      indexable: site.indexable,
    },
  })
  console.log('  added  site settings')
} else console.log('  skip   site settings (already filled in)')

// Brand: the logo and colour the live site uses today (brand/defaults.json).
const brandSettings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
if (!brandSettings.logo) {
  await payload.updateGlobal({
    slug: 'site-settings',
    data: {
      _status: 'published',
      logo: logoIds.get(catalog.defaults.logo),
      colour: catalog.defaults.colour as SiteSetting['colour'],
      strength: catalog.defaults.strength,
      showArt: art.visible,
    },
  })
  console.log(
    `  added  brand (${catalog.defaults.logo}, ${catalog.defaults.colour} at ${catalog.defaults.strength})`,
  )
} else console.log('  skip   brand (already chosen)')

const home = await payload.findGlobal({ slug: 'home-page' })
if (!home.hero?.tagline) {
  const featured = [...projectIds.entries()]
    .map(([slug, id]) => ({ id, ...readProject(path.join(WORK_DIR, `${slug}.md`)).data }))
    .sort((a, b) => a.order - b.order)
    .map((p) => p.id)
  await payload.updateGlobal({
    slug: 'home-page',
    data: {
      _status: 'published',
      hero: { tagline: site.tagline, highlight: site.highlight, featured },
      sections: [
        { blockType: 'workGrid', heading: 'Projects', show: 'project', columns: '3' },
        { blockType: 'workGrid', heading: 'Making', show: 'making', columns: '3' },
      ],
    },
  })
  console.log('  added  home page')
} else console.log('  skip   home page (already filled in)')

const aboutPage = await payload.findGlobal({ slug: 'about-page' })
if (!aboutPage.about) {
  await payload.updateGlobal({
    slug: 'about-page',
    data: {
      _status: 'published',
      image: await upload('../../assets/work/about-strip.jpg', `Portrait of ${site.name}`),
      about: toRichText(about.join('\n\n')),
      future: toRichText(future.join('\n\n')),
      futureHeading: 'Future', // the heading the site uses
    },
  })
  console.log('  added  about page')
} else console.log('  skip   about page (already filled in)')

const resumePage = await payload.findGlobal({ slug: 'resume-page' })
if (!resumePage.sections?.length) {
  await payload.updateGlobal({
    slug: 'resume-page',
    data: {
      _status: 'published',
      sections: resume.map((s) => ({
        heading: s.heading,
        entries: s.entries.map((e) => ({
          title: e.title,
          role: e.role,
          dates: e.dates,
          detail: e.detail.join('\n'),
        })),
      })),
      skills: skills.map((s) => ({ label: s.label, items: s.items })),
    },
  })
  console.log('  added  résumé page')
} else console.log('  skip   résumé page (already filled in)')

console.log('Done.')
process.exit(0)
