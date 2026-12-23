# CMS (Payload + Postgres)

The private admin for rachelannwhitney.com. Rachel edits projects, pages and settings here;
the public site is built from this content.

## Run it on your Mac

Needs Node 24 (`.nvmrc`) and Docker (for the database).

```bash
cd cms
cp .env.example .env          # then put random values in it (see below)
npm install
npm run db:up                 # starts Postgres in Docker (127.0.0.1 only)
npm run dev                   # http://localhost:3000/admin
```

The first visit asks you to create the first editor account. After that, only a logged-in
editor can add accounts; there's no public sign-up.

Generate the values for `.env` with `openssl rand -base64 32`, and use the same password in
`POSTGRES_PASSWORD` and inside `DATABASE_URL`. If it contains `/`, `+` or `=`, use
`openssl rand -hex 24` instead so it's safe inside a URL.

**Import the current site content** (projects, images, bio, résumé, settings):

```bash
npm run import:site           # safe to re-run: skips anything already imported
```

Stop the database with `npm run db:down`. Its data stays in the `rachel_cms_dev_db` Docker
volume until you delete the volume.

## Where things live

| What | Where |
|---|---|
| Project pages | `src/collections/Projects.ts` |
| Images and files | `src/collections/Media.ts` (strips GPS/camera metadata on upload) |
| Editor accounts | `src/collections/Users.ts` |
| Home, About, Résumé pages | `src/globals/` |
| Home page sections Rachel can add and reorder | `src/blocks/index.ts` |
| Who can read and edit what | `src/lib/access.ts` |
| Reading secrets (dev `.env` vs production secret files) | `src/lib/env.ts` |
| Generated types (don't edit) | `src/payload-types.ts`: regenerate with `npm run generate:types` |

After changing fields, run `npm run generate:types` and, if you added custom admin components,
`npm run generate:importmap`.

## Checks

```bash
npm run lint
npm run typecheck
npm test                      # unit tests, no database needed
npm run test:int              # access rules and metadata stripping, needs `npm run db:up`
```

CI runs all of these on every pull request, plus the import script and a Docker image build.

## Secrets

| Setting | Secret? | Development | Production |
|---|---|---|---|
| `PAYLOAD_SECRET` (signs logins) | yes | `cms/.env` | `PAYLOAD_SECRET_FILE=/run/secrets/payload_secret` |
| Database password | yes | inside `DATABASE_URL` in `cms/.env` | `DB_PASSWORD_FILE=/run/secrets/db_password` |
| `SERVER_URL` | no | `cms/.env` | Compose environment |
| `MEDIA_DIR` | no | defaults to `cms/media/` (git-ignored) | `/app/media` on a Docker volume |

In production every secret is a file mounted by Docker Compose, readable only by the
container that needs it. The image itself never contains a secret: `next build` runs
with none.
