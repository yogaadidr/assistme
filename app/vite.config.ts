import { getRequestListener } from '@hono/node-server';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Serves the API from the Vite dev server, so development uses one address like production. */
const devApi: Plugin = {
  name: 'dev-api',
  configureServer(vite) {
    const listener = getRequestListener(async (request) => {
      const { app } = await vite.ssrLoadModule('/server/app.ts');
      return app.fetch(request);
    });
    vite.middlewares.use((req, res, next) => {
      if (req.url?.startsWith('/api/')) void listener(req, res);
      else next();
    });
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), devApi],
  // Browser tests get their own cache so they can run beside "npm run dev".
  cacheDir: mode === 'e2e' ? 'node_modules/.vite-e2e' : 'node_modules/.vite',
  test: {
    // The files share one local database, which each test clears.
    fileParallelism: false,
    // Simultaneous changes to one document wait and retry.
    testTimeout: 20_000,
    env: { FIRST_ADMIN_EMAIL: 'First.Admin@example.com' },
    include: ['tests/api/**/*.test.ts', '{src,server,shared}/**/*.test.{ts,tsx}'],
  },
}));
