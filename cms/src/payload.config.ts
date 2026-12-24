import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { Logos } from './collections/Logos'
import { Media } from './collections/Media'
import { Projects } from './collections/Projects'
import { Users } from './collections/Users'
import { AboutPage } from './globals/AboutPage'
import { HomePage } from './globals/HomePage'
import { ResumePage } from './globals/ResumePage'
import { SiteSettings } from './globals/SiteSettings'
import { databaseUrl, requireSecret } from './lib/env'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * `next build` (inside `docker build`) loads this file but never talks to the database
 * or signs a session, and no secrets exist at build time by design. Placeholders are
 * used only during that phase; at runtime a missing secret stops the CMS from starting.
 */
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build'

export default buildConfig({
  serverURL: process.env.SERVER_URL || '',
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' · Rachel Whitney CMS' },
  },
  collections: [Projects, Media, Logos, Users],
  globals: [HomePage, AboutPage, ResumePage, SiteSettings],
  editor: lexicalEditor(),
  secret: isBuildPhase ? 'build-phase-placeholder' : requireSecret('PAYLOAD_SECRET'),
  db: postgresAdapter({
    pool: { connectionString: isBuildPhase ? '' : databaseUrl() },
    // Development: tables follow the content model automatically ("push").
    // Production: never altered silently. The CMS applies any new migrations
    // from src/migrations/ on startup. After changing fields, create one with:
    //   npm run payload migrate:create <short-description>
    prodMigrations: migrations,
  }),
  sharp,
  // Smaller attack surface: the site builder only needs the REST API.
  graphQL: { disable: true },
  // Don't send anonymous usage data to Payload.
  telemetry: false,
  upload: { limits: { fileSize: 50 * 1024 * 1024 } }, // 50 MB per file
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
})
