# syntax=docker/dockerfile:1
#
# Caddy with one add-in: proving domain ownership to Let's Encrypt through Cloudflare DNS
# (https://github.com/caddy-dns/cloudflare). The official image doesn't include it, so it's
# compiled in with xcaddy, Caddy's own build tool.

FROM caddy:2-builder AS build
RUN xcaddy build --with github.com/caddy-dns/cloudflare

FROM caddy:2
COPY --from=build /usr/bin/caddy /usr/bin/caddy
COPY entrypoint.sh /entrypoint.sh
ENTRYPOINT ["/entrypoint.sh"]
CMD ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
