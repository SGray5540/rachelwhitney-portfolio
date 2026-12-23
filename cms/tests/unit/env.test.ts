import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { databaseUrl, readSecret, requireSecret } from '@/lib/env'

const KEYS = ['TEST_SECRET', 'TEST_SECRET_FILE', 'DATABASE_URL', 'DATABASE_URL_FILE', 'DB_PASSWORD', 'DB_PASSWORD_FILE', 'DB_HOST', 'DB_USER', 'DB_NAME']
let saved: Record<string, string | undefined>
let dir: string

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]))
  KEYS.forEach((k) => delete process.env[k])
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'secrets-'))
})

afterEach(() => {
  KEYS.forEach((k) => (saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k])))
  fs.rmSync(dir, { recursive: true, force: true })
})

describe('readSecret', () => {
  it('reads from the plain variable in development', () => {
    process.env.TEST_SECRET = 'from-env'
    expect(readSecret('TEST_SECRET')).toBe('from-env')
  })

  it('prefers the _FILE variant and trims the trailing newline', () => {
    const file = path.join(dir, 'test_secret')
    fs.writeFileSync(file, 'from-file\n')
    process.env.TEST_SECRET = 'from-env'
    process.env.TEST_SECRET_FILE = file
    expect(readSecret('TEST_SECRET')).toBe('from-file')
  })

  it('fails loudly if the secrets file is missing', () => {
    process.env.TEST_SECRET_FILE = path.join(dir, 'nope')
    expect(() => readSecret('TEST_SECRET')).toThrow(/Could not read secret TEST_SECRET/)
  })

  it('requireSecret refuses to start without a value', () => {
    expect(() => requireSecret('TEST_SECRET')).toThrow(/Missing required secret TEST_SECRET/)
  })
})

describe('databaseUrl', () => {
  it('uses DATABASE_URL when set (development)', () => {
    process.env.DATABASE_URL = 'postgres://a:b@localhost:5432/c'
    expect(databaseUrl()).toBe('postgres://a:b@localhost:5432/c')
  })

  it('builds the URL from parts with the password from a file (production)', () => {
    const file = path.join(dir, 'db_password')
    fs.writeFileSync(file, 'p@ss/word+=\n')
    process.env.DB_PASSWORD_FILE = file
    // Special characters must be escaped, or they'd break the URL.
    expect(databaseUrl()).toBe('postgres://payload:p%40ss%2Fword%2B%3D@db:5432/payload')
  })

  it('refuses to build a URL without a password', () => {
    expect(() => databaseUrl()).toThrow(/DB_PASSWORD/)
  })
})
