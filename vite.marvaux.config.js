// Build config for the Marvaux Halt test level (marvaux.html -> build/marvaux/index.html, one self-contained file).
// Usage: npx vite build -c vite.marvaux.config.js
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
import { existsSync, renameSync } from 'node:fs';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = fileURLToPath(new URL('./build/marvaux', import.meta.url));

// The entry is marvaux.html, so vite writes build/marvaux/marvaux.html. Rename it so the folder opens as a page.
const renameToIndex = {
  name: 'marvaux-rename-to-index',
  closeBundle() {
    const from = outDir + '/marvaux.html';
    if (existsSync(from)) renameSync(from, outDir + '/index.html');
  },
};

export default defineConfig({
  root,
  plugins: [viteSingleFile(), renameToIndex],
  build: {
    target: 'es2022',
    outDir: 'build/marvaux',
    emptyOutDir: true,
    chunkSizeWarningLimit: 8000,
    assetsInlineLimit: 100000000,
    rollupOptions: { input: root + 'marvaux.html' },
  },
});
