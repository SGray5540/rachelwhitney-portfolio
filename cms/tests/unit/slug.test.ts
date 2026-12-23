import type { TextField } from 'payload'
import { describe, expect, it } from 'vitest'

import { slugField } from '@/fields/slug'

const hook = (slugField() as TextField).hooks!.beforeValidate![0]
const run = (value: unknown, data: Record<string, unknown> = {}) =>
  hook({ value, data } as Parameters<typeof hook>[0])

describe('slug field', () => {
  it('fills in from the title when empty', () => {
    expect(run('', { title: 'The Meadows at Tank Farm' })).toBe('the-meadows-at-tank-farm')
  })

  it('cleans up a typed slug', () => {
    expect(run('  Channel Field Station! ')).toBe('channel-field-station')
  })

  it('handles accents, ampersands and symbols', () => {
    expect(run('', { title: 'Café & Résumé: 1:1' })).toBe('cafe-and-resume-1-1')
  })
})
