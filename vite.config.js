import { defineConfig } from 'vite';

/* the build date, shown as the version in Home's footer (features/home.js) */
const APP_VER = new Date().toISOString().slice(0,10).replace(/-/g,'.');
export default defineConfig({
  define: { __APP_VER__: JSON.stringify(APP_VER) },
  // Single-page app served from project root.
  // Build output goes to dist/ — deploy that folder to any static host
  // (Vercel, Netlify, Cloudflare Pages) or open dist/index.html directly.
  root: '.',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 100000000, // inline everything → optional single-file-ish output
  },
  server: {
    port: 5173,
    open: true,
  },
});
