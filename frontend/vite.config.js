import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { cachePolicy } from './cachePolicy.js';
import { catalogImages } from './catalogImages.js';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react(),
    catalogImages(),
    {
      name: 'preview-asset-cache',
      configurePreviewServer({ config, middlewares }) {
        const directory = resolve(config.root, config.build.outDir, 'assets');
        const files = new Set(readdirSync(directory).map(file => '/assets/' + file));
        middlewares.use((req, res, next) => {
          const path = req.url.split('?')[0];
          res.setHeader('Cache-Control', cachePolicy(path, files.has(path)));
          next();
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep the stable framework separate from frequently edited application modules.
          if (/\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(id)) return 'framework';
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/v1': 'http://127.0.0.1:5000',
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
  },
});
