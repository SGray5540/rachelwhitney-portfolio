import fs from 'node:fs'

import { describe, expect, it } from 'vitest'

import { buildCatalogSource, OUTPUT } from '../../scripts/sync-brand.mjs'

describe('brand catalog copy', () => {
  it('matches brand/ (run `npm run brand:sync` in cms/ if this fails)', () => {
    expect(fs.readFileSync(OUTPUT, 'utf8')).toBe(buildCatalogSource())
  })
})
