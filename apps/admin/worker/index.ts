/**
 * Cloudflare Worker entrypoint for admin.sterova.tech:
 * 1. Serves the static Vite SPA assets from `env.ASSETS` (unchanged SPA fallback behavior).
 * 2. Runs a free 10-minute cron trigger to keep Render `billionbiz-api` warm and prevent cold-start 502s.
 */

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: AssetsBinding;
  API_HEALTH_URL?: string;
}

const DEFAULT_HEALTH_URL = 'https://api.sterova.tech/health';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return env.ASSETS.fetch(request);
  },

  async scheduled(_controller: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    const url = env.API_HEALTH_URL || DEFAULT_HEALTH_URL;
    ctx.waitUntil(
      fetch(url, {
        method: 'GET',
        headers: { 'User-Agent': 'billionbiz-keepalive/1.0' },
      })
        .then((res) => {
          if (!res.ok) {
            console.warn(`[keepalive] ${url} returned ${res.status}`);
          }
        })
        .catch((err) => {
          console.warn(`[keepalive] ${url} failed:`, err);
        }),
    );
  },
};
