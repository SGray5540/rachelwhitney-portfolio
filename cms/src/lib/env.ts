import fs from 'node:fs'

/**
 * Reads a secret, the same way in development and production:
 *
 * - Production (Docker Compose secrets): FOO_FILE=/run/secrets/foo → reads that file.
 *   Files are only readable by the container that was given them, and they never
 *   appear in `docker inspect` or process listings the way environment variables do.
 * - Development: falls back to the plain FOO variable from cms/.env.
 */
export function readSecret(name: string): string {
  const filePath = process.env[`${name}_FILE`]
  if (filePath) {
    try {
      return fs.readFileSync(filePath, 'utf8').trim()
    } catch (err) {
      throw new Error(`Could not read secret ${name} from ${filePath}: ${(err as Error).message}`)
    }
  }
  return process.env[name]?.trim() ?? ''
}

/** Same as readSecret, but fails loudly at startup instead of running half-configured. */
export function requireSecret(name: string): string {
  const value = readSecret(name)
  if (!value) {
    throw new Error(
      `Missing required secret ${name}. Set ${name} in cms/.env (development) ` +
        `or ${name}_FILE pointing at a secrets file (production).`,
    )
  }
  return value
}

/**
 * Builds the Postgres connection string.
 *
 * Development: DATABASE_URL in cms/.env.
 * Production: built from parts, so the password can come from a secrets file
 * and never sits inside a connection string in an environment variable.
 */
export function databaseUrl(): string {
  const direct = readSecret('DATABASE_URL')
  if (direct) return direct

  const host = process.env.DB_HOST ?? 'db'
  const port = process.env.DB_PORT ?? '5432'
  const name = process.env.DB_NAME ?? 'payload'
  const user = process.env.DB_USER ?? 'payload'
  const password = requireSecret('DB_PASSWORD')
  return `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(name)}`
}
