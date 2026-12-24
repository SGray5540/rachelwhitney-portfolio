#!/bin/sh
# Hands Caddy its Cloudflare token from the Docker secret file. The token exists only in this
# process's environment, not in the container's settings (so `docker inspect` doesn't show it).
set -eu
CLOUDFLARE_API_TOKEN="$(cat /run/secrets/cloudflare_dns_token)"
export CLOUDFLARE_API_TOKEN
exec "$@"
