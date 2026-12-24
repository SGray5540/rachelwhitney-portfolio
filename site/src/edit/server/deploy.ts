/**
 * Updating the live site after Publish (on the nucbox only).
 *
 * Publishing in the CMS only changes what the CMS considers "live". The public site is plain
 * files on Cloudflare, so after publishing, the edit server:
 *   1. builds the public site from the CMS's published content (`astro build` → dist/), then
 *   2. uploads it to Cloudflare (`wrangler deploy`).
 *
 * It runs in the background: Publish answers straight away, and the edit bar asks /edit-api/status
 * how it's going. Only one build runs at a time. Publishing again during a build queues one more
 * build afterwards, so the last change always makes it out. (Like a debounced job queue of length 1.)
 *
 * Turned on with SITE_DEPLOY=1 (set in deploy/compose.yaml). On a laptop it stays off, so testing
 * edit mode never touches the real site.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

export type SiteState = {
  state: 'idle' | 'running' | 'done' | 'failed';
  /** When the last build finished (ms since 1970), for "updated 2 minutes ago"-style messages. */
  finishedAt?: number;
  /** What went wrong, in one line, when state is 'failed'. */
  error?: string;
};

export const deployEnabled = process.env.SITE_DEPLOY === '1';

let current: SiteState = { state: 'idle' };
let running = false;
let again = false;

export function siteState(): SiteState | undefined {
  return deployEnabled ? current : undefined;
}

/** Ask for the live site to be rebuilt. Returns at once; the work happens in the background. */
export function requestDeploy() {
  if (!deployEnabled) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  void (async () => {
    do {
      again = false;
      current = { state: 'running' };
      try {
        await buildAndUpload();
        current = { state: 'done', finishedAt: Date.now() };
      } catch (err) {
        current = { state: 'failed', finishedAt: Date.now(), error: (err as Error).message };
        console.error(`[deploy] failed: ${(err as Error).message}`);
      }
    } while (again);
    running = false;
  })();
}

async function buildAndUpload() {
  const started = Date.now();
  // A small, explicit environment for the child processes: they get what they need and nothing
  // else from the edit server (no EDIT_MODE, so `astro build` makes the plain public site).
  const base = {
    PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin',
    HOME: '/tmp', // wrangler keeps a small settings file in the home folder
    NODE_ENV: 'production',
    ASTRO_TELEMETRY_DISABLED: '1',
  };

  await run('astro build', 'node_modules/.bin/astro', ['build'], {
    ...base,
    CMS_URL: process.env.CMS_URL ?? '',
    ...(process.env.ASTRO_CACHE_DIR && { ASTRO_CACHE_DIR: process.env.ASTRO_CACHE_DIR }),
  });

  // Only this step sees the Cloudflare token, read from its secrets file just before it's needed.
  await run('wrangler deploy', 'node_modules/.bin/wrangler', ['deploy'], {
    ...base,
    CLOUDFLARE_API_TOKEN: secret('CLOUDFLARE_API_TOKEN'),
    CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID ?? '',
    WRANGLER_SEND_METRICS: 'false',
    CI: '1', // never stop to ask a question
  });
  console.log(`[deploy] live site updated in ${Math.round((Date.now() - started) / 1000)} s`);
}

/** Reads a secret from the file named by NAME_FILE (Docker secrets), like the CMS does. */
function secret(name: string): string {
  const file = process.env[`${name}_FILE`];
  const value = file ? readFileSync(file, 'utf8').trim() : (process.env[name] ?? '').trim();
  if (!value) throw new Error(`${name} isn’t set up on the server`);
  return value;
}

/**
 * Runs one command, copying its output into the container's log (`docker compose logs editor`).
 * Rejects with the last meaningful output line if it fails or takes longer than 15 minutes.
 */
function run(label: string, command: string, args: string[], env: Record<string, string>): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log(`[deploy] ${label}…`);
    const child = spawn(command, args, { cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'pipe'] });
    const tail: string[] = [];
    const keep = (chunk: Buffer) => {
      for (const line of chunk.toString().split('\n')) {
        if (!line.trim()) continue;
        console.log(`[deploy] ${line}`);
        tail.push(line);
        if (tail.length > 30) tail.shift();
      }
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const timer = setTimeout(() => child.kill('SIGTERM'), 15 * 60_000);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(new Error(`${label} couldn’t start: ${err.message}`));
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (code === 0) return resolve();
      // The most useful line is usually the last one mentioning an error.
      const hint = [...tail].reverse().find((l) => /error|failed|✘/i.test(l)) ?? tail.at(-1) ?? '';
      // eslint-disable-next-line no-control-regex
      const clean = hint.replace(/\x1b\[[0-9;]*m/g, '').trim().slice(0, 300);
      reject(new Error(`${label} ${signal ? 'took too long' : 'failed'}${clean ? `: ${clean}` : ''}`));
    });
  });
}
