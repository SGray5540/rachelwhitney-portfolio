# rachelannwhitney.com

Rachel Whitney's architecture portfolio, plus the private admin she uses to edit it.

```
site/      Public website (Astro, static). Built into plain HTML and served by Cloudflare Pages.
cms/       Admin (Payload CMS + Postgres). Runs on a private home server, reachable only over Tailscale.
scripts/   Repo-wide checks (e.g. no GPS data in committed images).
.github/   CI: secret scanning, image checks, builds and tests on every pull request.
```

## How it fits together

```
 Rachel ──Tailscale──▶ CMS (home server) ──content──▶ site build (home server) ──upload──▶ Cloudflare Pages ◀── visitors
                         │
                         └─ Postgres + uploaded images on Docker volumes
```

- The **CMS is never on the public internet.** Only devices on the tailnet can reach it.
- The **public site is static files.** There's no server or database behind it for anyone to attack.
- Nothing reaches *into* the server: it pulls new images and pushes finished builds outward.

## Working on it

| | |
|---|---|
| Public site | [`site/README.md`](site/README.md) |
| CMS | [`cms/README.md`](cms/README.md) |

## Security rules for this repo (it's public)

1. **No secrets in git.** Real values live in `cms/.env` (local, git-ignored) and `/srv/rachel/secrets/` on the server. CI fails if gitleaks finds anything secret-looking.
2. **No personal details** beyond what the public site shows: no phone numbers, no personal email addresses.
3. **No location data in images.** Strip original photos before committing (`exiftool -all= -overwrite_original <file>`). CI checks every image.
4. **No database dumps or CMS uploads** in git. They're backed up separately.
