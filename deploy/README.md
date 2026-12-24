# Running the editor and CMS on the nucbox

Rachel edits at **https://edit.rachelannwhitney.com** and the CMS admin is at **https://cms.rachelannwhitney.com**. Both work only on devices signed in to Tailscale. Publishing rebuilds the public site and uploads it to Cloudflare.

```
Postgres ── CMS ──┬── editor ── (Publish) ──► Cloudflare: rachelannwhitney.com
                  └──────────── Caddy ◄── HTTPS, tailnet only
```

## What's where on the nucbox

| Path | What |
| --- | --- |
| `/srv/rachel/app/` | A clone of this repo. Compose runs from `deploy/` inside it. |
| `/srv/rachel/app/deploy/.env` | Non-secret settings (copied from `.env.example`). |
| `/srv/rachel/secrets/` | One secret per file. The folder is root-only (700); each file can be read only by the container that needs it (400). |
| `/srv/rachel/backups/` | Nightly backups (root-only). |
| Docker volumes `rachel_*` | Database, photos, certificates, build cache. |

### Secrets

| File | Owner and mode | What |
| --- | --- | --- |
| `db_password` | 1001, group 70, mode 440 | Postgres password (random). Read by the CMS (uid 1001) and by Postgres, which runs as uid/gid 70. |
| `payload_secret` | 1001, mode 400 | Signs CMS logins (random). |
| `cloudflare_deploy_token` | 1000, mode 400 | Cloudflare API token: *Account → Workers Scripts → Edit* on Rachel's account, plus *Zone → Workers Routes → Edit* on rachelannwhitney.com. The editor runs as uid 1000. |
| `cloudflare_dns_token` | 0 (root), mode 400 | Cloudflare API token: *Zone → Zone → Read* and *Zone → DNS → Edit* on rachelannwhitney.com only. Caddy runs as root. |

Compose bind-mounts these files into the containers with the same owner and permissions, which is why each file is owned by its container's user.

## Everyday commands (from `/srv/rachel/app/deploy`)

```bash
sudo docker compose ps                  # what's running
sudo docker compose logs -f editor      # follow the editor's log (Publish progress shows here)
sudo docker compose restart editor      # restart one container
```

## Shipping a code change

1. Merge the pull request. The **Images** workflow builds new images and publishes them to GHCR (about 5 minutes).
2. On the nucbox:
   ```bash
   cd /srv/rachel/app && git pull          # newest compose.yaml, Caddyfile and scripts
   cd deploy && sudo docker compose pull   # newest images
   sudo docker compose up -d               # replaces only the containers whose image changed
   ```

**To roll back**, set `TAG=sha-<commit>` in `.env` (pick any earlier commit's tag from the repo's Packages page), then run `sudo docker compose up -d`. Set it back to `latest` afterwards.

## Backups

`backup.sh` saves the database (`pg_dump`) and the photos (`tar`) into `/srv/rachel/backups/`, keeping 14 of each. Install the nightly timer once:

```bash
sudo cp systemd/rachel-backup.* /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now rachel-backup.timer
systemctl list-timers rachel-backup.timer   # shows the next run
```

These backups live on the same disk, so they protect against mistakes but not against the disk failing. Copying them off the box comes later.

### Restoring

```bash
sudo docker compose stop cms editor
sudo docker compose exec -T db pg_restore -U payload -d payload --clean --if-exists < /srv/rachel/backups/db-<date>.dump
sudo docker compose run --rm --no-deps --entrypoint sh -v /srv/rachel/backups:/b:ro cms -c 'tar -xzf /b/media-<date>.tar.gz -C /app/media'
sudo docker compose start cms editor
```

## Adding another site later

1. In Cloudflare DNS, add `<name>.rachelannwhitney.com` → the nucbox's Tailscale IP, set to **DNS only**.
2. Add a `@name host …` / `handle @name { reverse_proxy … }` pair to `Caddyfile`.
3. Reload Caddy: `sudo docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile`

The wildcard certificate already covers the new name.
